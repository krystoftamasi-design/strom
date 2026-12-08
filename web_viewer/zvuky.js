const loopNames = ['wind', 'winter', 'spring', 'spring-late', 'leaves', 'rain', 'snow', 'flow', 'slider'];
const clamp = value => Math.max(0, Math.min(1, value));

export function createTreeAudio(button, onError) {
  let context, master, loading, suspendTimer;
  let enabled = false;
  let ringDistance = 0;
  let lastRingClick = -Infinity;
  let previousSlider = null;
  let leafFall = null;
  const buffers = new Map();
  const loops = new Map();

  function setEnabled(value) {
    enabled = value;
    button.setAttribute('aria-pressed', String(value));
    button.textContent = value ? 'Zvuk: zapnutý' : 'Zvuk: vypnutý';
  }

  function syncMaster() {
    if (!master) return;
    master.gain.setTargetAtTime(enabled && !document.hidden ? 0.8 : 0, context.currentTime, 0.025);
  }

  async function loadSounds() {
    const sounds = await Promise.all([...loopNames, 'click', 'ring', 'fall'].map(async name => {
      const version = name === 'fall' ? '?v=91' : '';
      const response = await fetch(new URL(`./web_assets/zvuky/${name}.wav${version}`, import.meta.url));
      if (!response.ok) throw new Error(`Zvuk ${name} se nepodařilo načíst.`);
      return [name, await context.decodeAudioData(await response.arrayBuffer())];
    }));
    for (const [name, buffer] of sounds) buffers.set(name, buffer);
    for (const name of loopNames) {
      const source = context.createBufferSource();
      const volume = context.createGain();
      volume.gain.value = 0;
      source.buffer = buffers.get(name);
      source.loop = true;
      source.connect(volume).connect(master);
      // The audio files already contain a crossfade across the loop boundary.
      source.start();
      loops.set(name, { source, gain: volume.gain, target: 0 });
    }
  }

  function makeCue(name, level) {
    const source = context.createBufferSource();
    const volume = context.createGain();
    volume.gain.value = level;
    source.buffer = buffers.get(name);
    source.connect(volume).connect(master);
    source.onended = () => { source.disconnect(); volume.disconnect(); };
    return { source, gain: volume.gain };
  }

  function play(name, level) {
    if (enabled && !document.hidden && buffers.has(name) && context.state === 'running') {
      makeCue(name, level).source.start();
    }
  }

  function setLeafFall(active, release = 0.11) {
    if (active === Boolean(leafFall)) return;
    if (!active) {
      const now = context.currentTime;
      leafFall.gain.setTargetAtTime(0, now, release);
      leafFall.source.stop(now + 5 * release);
      leafFall = null;
    } else if (buffers.has('fall') && context.state === 'running') {
      leafFall = makeCue('fall', 0);
      leafFall.source.loop = true;
      // Start at the original opening; repeat only after the blended boundary.
      leafFall.source.loopStart = 0.9;
      leafFall.gain.setTargetAtTime(0.20, context.currentTime, 0.08);
      leafFall.source.start();
    }
  }

  button.addEventListener('click', async () => {
    setEnabled(!enabled);
    clearTimeout(suspendTimer);
    syncMaster();
    if (!enabled) {
      setLeafFall(false, 0.025);
      if (context) suspendTimer = setTimeout(() => {
        if (!enabled) context.suspend().catch(() => {});
      }, 150);
      return;
    }
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
      }
      syncMaster();
      await context.resume();
      loading ??= loadSounds().catch(error => { loading = null; throw error; });
      await loading;
    } catch (error) {
      setEnabled(false);
      syncMaster();
      onError(error);
    }
  });

  document.addEventListener('visibilitychange', syncMaster);
  document.addEventListener('click', event => {
    const clicked = event.target.closest?.('button, summary, [role="button"], input[type="checkbox"], .intro-about-link');
    if (clicked && clicked !== button && !clicked.matches(':disabled, [aria-disabled="true"]')) play('click', 0.55);
  });
  document.addEventListener('input', event => {
    const slider = event.target;
    const track = loops.get('slider');
    // The custom touch sliders emit input themselves while holding pointer capture.
    if (!enabled || document.hidden || !track || !slider.matches?.('input[type="range"]') ||
      (!event.isTrusted && !('touchDrag' in slider.dataset))) return;
    const now = context.currentTime;
    const value = slider.valueAsNumber;
    const span = Number(slider.max || 100) - Number(slider.min || 0);
    const speed = previousSlider?.element === slider && now - previousSlider.time < 0.25
      ? clamp(Math.abs(value - previousSlider.value) / (span * Math.max(0.016, now - previousSlider.time))) : 0.25;
    previousSlider = { element: slider, value, time: now };
    track.source.playbackRate.setTargetAtTime(0.65 + 0.65 * speed, now, 0.03);
    track.gain.cancelScheduledValues(now);
    track.gain.setTargetAtTime(0.55 + 0.28 * speed, now, 0.025);
    track.gain.setTargetAtTime(0, now + 0.10, 0.025);
  });

  return {
    get enabled() { return enabled; },
    moveRing(distance) {
      if (!enabled || !buffers.has('ring') || distance <= 0) return;
      ringDistance += distance;
      const tooth = 0.04;
      if (ringDistance < tooth) return;
      ringDistance %= tooth;
      if (context.currentTime - lastRingClick < 0.10) return;
      lastRingClick = context.currentTime;
      play('ring', 0.5);
    },
    update({ summer, winter, spring, springBlend, foliage, wind, rain, snow, flow, fallingLeaves }) {
      if (!enabled || !loops.size) return;
      setLeafFall(Boolean(fallingLeaves) && !document.hidden);
      const wet = Math.max(rain, snow);
      const dry = 1 - 0.75 * wet;
      const targets = {
        wind: summer * (0.50 + 0.25 * wind) * dry,
        winter: winter * 0.72 * dry,
        spring: spring * (1 - springBlend) * 0.75 * dry,
        'spring-late': spring * springBlend * 0.75 * dry,
        leaves: foliage * (0.50 + 0.35 * wind) * dry,
        rain: rain * 0.95,
        snow: snow * 0.78,
        flow,
      };
      for (const [name, level] of Object.entries(targets)) {
        const track = loops.get(name);
        const target = level < 0.002 ? 0 : level;
        if (target === track.target || (target && Math.abs(target - track.target) < 0.002)) continue;
        track.target = target;
        const transition = name === 'flow' ? 0.075 : 0.42;
        track.gain.setTargetAtTime(target, context.currentTime, transition);
      }
    },
  };
}
