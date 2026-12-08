import { BEECH_CALENDAR, seasonDayForPosition, seasonPositionForDay } from '../obdobi/beech_phenology.js?v=month-clock-5';

const steps = {
  seasons: [
    { text: 'Slunce zapadá. Zastav ho, než ti zmizí.', show: ['pause', 'sun'], action: 'pause' },
    { text: 'Čas stojí. Stiskni znovu a nech slunce zapadnout.', show: ['pause', 'sun'], action: 'resume' },
    { text: 'Sleduj, jak se den mění v noc.', show: ['whole-tree'], action: 'night' },
    { text: 'Zase je ráno. Otoč kruhem přes rok až k jarnímu rašení.',
      show: ['ring', 'tree'], action: 'ring', day: BEECH_CALENDAR.budburst + 7, stopAtTarget: true },
    { text: 'Sleduj, jak raší listy. Teď už víš, jak ovládat čas stromu. Zkus si to! Až budeš chtít zjistit, z čeho strom roste, přejdi v menu do Fotosyntézy.',
      show: ['crown'], finish: true },
  ],
  photosynthesis: [
    { text: 'Přečti si, proč strom tvoří cukry.', show: ['intro'] },
    { text: 'Klikni na Cukry. Je to hlavní okno téhle kapitoly.', show: ['sugar'], action: 'sugar' },
    { text: 'Horní pruh ukazuje tvorbu cukrů v gramech za minutu, spodní jejich spotřebu.', show: ['sugar-intro'] },
    { text: 'Posuň červený konec do barevné části horního pruhu a omez tvorbu cukrů.',
      show: ['sugar-production'], action: 'sugar-limit' },
    { text: 'Žlutý pruh ukazuje zásobu z předešlé bilance cukrů. Posuň rok na začátek rašení a sleduj její změnu.',
      show: ['ring', 'stock'], action: 'ring', day: BEECH_CALENDAR.budburst + 6, stopAtTarget: true },
    { text: 'Při rašení strom čerpá ze zásoby, aby vytvořil listy.',
      show: ['ring', 'crown'], ringCardOffset: .1, playForMs: 8000 },
    { text: 'Můžeš mít otevřených víc oken najednou. Zkus otevřít dvě z těchto oken.',
      show: ['other-windows'] },
    { text: 'Teď už víš, jak to funguje. Experimentuj a sleduj, jak spolu jednotlivé hodnoty souvisí.',
      show: ['whole-tree'], cardRight: true, finish: true },
  ],
};

const storageKey = 'strom.guide.v1';
const modelDay = position => seasonDayForPosition(position) + 365 * Math.floor(position / 4);

export function createChapterGuide({ shell, model, scene, select, resetWindowHover, closeSugarDetails }) {
  const pause = document.getElementById('btnTimePause');
  const canvas = document.getElementById('canvas3d');
  const sugar = shell.querySelector('[data-window-id="cukry"]');
  const sugarHeader = sugar.querySelector('.element-ui-readout > header');
  const sugarButton = sugarHeader.querySelector('button');
  const sugarBars = sugar.querySelector('.element-ui-values');
  const sugarLimit = sugarBars.querySelector('[data-limit-target="cukry"]');
  const photo = shell.querySelector('article[data-chapter="photosynthesis"]');
  const photoText = photo.querySelector('.chapter-context-guide');
  const help = document.createElement('button');
  help.type = 'button';
  help.className = 'chapter-guide-help';
  help.textContent = '?';
  help.setAttribute('aria-label', 'Spustit průvodce kapitolou');
  help.hidden = true;
  help.addEventListener('click', () => start(help.dataset.chapter, help));
  document.querySelector('.chapter-nav .ui-test-window-button').before(help);
  const guide = document.createElement('div');
  guide.className = 'chapter-guide';
  guide.hidden = true;
  guide.innerHTML = `
    <svg class="chapter-guide-mask" aria-hidden="true">
      <defs>
        <g id="chapter-guide-holes" fill="black"></g>
        <filter id="chapter-guide-irregular-edge" filterUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".009" numOctaves="1" seed="23"
            x="0" y="0" width="640" height="640" stitchTiles="stitch"/>
          <feTile result="edgeShape"/>
          <feDisplacementMap in="SourceGraphic" in2="edgeShape" scale="26" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
        <filter id="chapter-guide-graphite" filterUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <feComposite in="SourceAlpha" in2="SourceAlpha" operator="arithmetic" k1="-1" k2="1" result="softEdges"/>
          <feTurbulence type="fractalNoise" baseFrequency=".66" numOctaves="2" seed="11"
            x="0" y="0" width="128" height="128" stitchTiles="stitch"/>
          <feTile/>
          <feComponentTransfer>
            <feFuncA type="table" tableValues="0 0 .08 .36 .82 1"/>
          </feComponentTransfer>
          <feComposite in2="softEdges" operator="in" result="grain"/>
          <feComposite in="SourceGraphic" in2="grain" operator="out"/>
        </filter>
        <mask id="chapter-guide-cutouts" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <rect width="100%" height="100%" fill="white"/>
          <use href="#chapter-guide-holes" filter="url(#chapter-guide-graphite)"/>
        </mask>
      </defs>
    </svg>
    <div class="chapter-guide-shade" aria-hidden="true"></div>
    <section class="chapter-guide-text" role="region" aria-label="Průvodce">
      <small data-guide-step></small>
      <p aria-live="polite" aria-atomic="true"></p>
      <div class="chapter-guide-actions">
        <button type="button" data-guide-back>Zpět</button>
        <button type="button" data-guide-next>Další</button>
      </div>
    </section>`;
  document.body.append(guide);
  const card = guide.querySelector('.chapter-guide-text');
  const stepNumber = card.querySelector('[data-guide-step]');
  const text = card.querySelector('p');
  const back = card.querySelector('[data-guide-back]');
  const next = card.querySelector('[data-guide-next]');
  const soundToggle = document.getElementById('btnSound');
  const holes = guide.querySelector('#chapter-guide-holes');
  const ringKeys = document.createElement('span');
  ringKeys.id = 'chapter-guide-ring-keys';
  ringKeys.hidden = true;
  ringKeys.textContent = 'Posuň rok šipkou doprava.';
  guide.append(ringKeys);
  let seen = new Set();
  try { seen = new Set(JSON.parse(localStorage.getItem(storageKey) || '[]')); } catch { /* Optional storage. */ }
  let chapter = null;
  let index = 0;
  let retryAt = null;
  let nightSeen = false;
  let ringTarget = null;
  let ringComplete = false;
  let ringCardPosition = null;
  let returnFocus = null;
  let canvasAttributes = null;
  let previousHoles = '';
  let nextPaint = 0;
  let interactive = null;
  let savedSugarLimit = null;
  let sugarProductionAtStepStart;
  let sugarLimitAdvanceAt = null;
  let windowsAdvanceAt = null;
  let playbackAdvanceAt = null;
  let restoringSugarLimit = false;
  const step = () => steps[chapter]?.[index];
  const isWindowStep = () => chapter === 'photosynthesis' && index === 6;
  const keyboardTarget = () => {
    if (retryAt !== null) return next;
    switch (step()?.action) {
      case 'pause':
      case 'resume': return pause;
      case 'sugar': return sugarButton;
      case 'sugar-limit': return sugarLimit;
      case 'ring': return ringComplete ? next : canvas;
      default: return next;
    }
  };

  function setInteractive(target) {
    interactive?.removeAttribute('data-guide-interactive');
    interactive = target;
    interactive?.setAttribute('data-guide-interactive', '');
    resetWindowHover();
  }

  function restoreCanvas() {
    if (!canvasAttributes) return;
    for (const [name, value] of canvasAttributes) {
      if (value === null) canvas.removeAttribute(name);
      else canvas.setAttribute(name, value);
    }
    canvasAttributes = null;
  }

  function restoreSugarLimit() {
    if (savedSugarLimit === null) return;
    sugarLimit.value = savedSugarLimit;
    savedSugarLimit = null;
    sugarLimitAdvanceAt = null;
    restoringSugarLimit = true;
    sugarLimit.dispatchEvent(new Event('input', { bubbles: true }));
    restoringSugarLimit = false;
  }

  function setStep() {
    const current = step();
    windowsAdvanceAt = null;
    restoreSugarLimit();
    playbackAdvanceAt = current.playForMs ? performance.now() + current.playForMs : null;
    sugarLimit.inert = current.action !== 'sugar-limit';
    if (current.action === 'sugar-limit') {
      savedSugarLimit = sugarLimit.value;
      sugarProductionAtStepStart = model.totalSugarProduction;
    }
    restoreCanvas();
    stepNumber.textContent = `${index + 1} / ${steps[chapter].length}`;
    text.textContent = current.text;
    back.hidden = index === 0;
    if (chapter === 'photosynthesis') {
      const beforeSugarBars = index < 2;
      if (beforeSugarBars) closeSugarDetails?.();
      sugarBars.hidden = beforeSugarBars;
    }
    ringComplete = false;
    if (current.action === 'ring') {
      if (ringTarget === null) {
        const day = modelDay(model.seasonPosition);
        const year = Math.floor((day - current.day) / 365);
        const lastTargetDay = current.day + 365 * year;
        const onTargetDay = chapter === 'photosynthesis' && day < lastTargetDay + 1;
        const targetDay = onTargetDay ? lastTargetDay : lastTargetDay + 365;
        ringTarget = seasonPositionForDay(targetDay);
      }
      ringComplete = model.seasonPosition >= ringTarget;
      if (ringComplete) {
        text.textContent = chapter === 'seasons' ? 'Strom už raší.' : 'Posun je hotový.';
      } else {
        canvasAttributes = ['tabindex', 'aria-label', 'aria-describedby'].map(name => [name, canvas.getAttribute(name)]);
        canvas.tabIndex = 0;
        canvas.setAttribute('aria-label', 'Kruh ročních období');
        canvas.setAttribute('aria-describedby', ringKeys.id);
      }
    }
    scene.setRingLimit(current.stopAtTarget && !ringComplete ? ringTarget : null);
    const target = keyboardTarget();
    const pointerTarget = chapter === 'photosynthesis' && index === 0
      ? photoText : chapter === 'photosynthesis' && index === 2
        ? sugar : target === sugarButton ? sugarHeader : target;
    setInteractive(isWindowStep() ? photo : guide.contains(pointerTarget) ? null : pointerTarget);
    if (target === sugarButton || target === sugarLimit) target.scrollIntoView({ block: 'nearest' });
    target.focus({ preventScroll: true });
    paint();
  }

  function start(id, trigger = shell.querySelector('article:not([hidden]) h2')) {
    returnFocus = trigger;
    chapter = id;
    index = 0;
    ringTarget = null;
    ringCardPosition = null;
    scene.prepare(id);
    guide.hidden = false;
    document.body.classList.add('chapter-guide-active');
    setStep();
    if (!seen.has(id)) {
      seen.add(id);
      try { localStorage.setItem(storageKey, JSON.stringify([...seen])); } catch { /* Optional storage. */ }
    }
  }

  function close() {
    if (!chapter) return;
    restoreSugarLimit();
    playbackAdvanceAt = null;
    sugarLimit.inert = false;
    if (chapter === 'photosynthesis') sugarBars.hidden = false;
    chapter = null;
    retryAt = null;
    nightSeen = false;
    scene.setRingLimit(null);
    guide.hidden = true;
    document.body.classList.remove('chapter-guide-active');
    setInteractive(null);
    restoreCanvas();
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }

  function advance() {
    retryAt = null;
    nightSeen = false;
    if (step().finish) {
      close();
      return;
    }
    if (step().chapter) {
      const destination = step().chapter;
      close();
      select(destination);
      if (!chapter) shell.querySelector('article:not([hidden]) h2')?.focus({ preventScroll: true });
      return;
    }
    index++;
    setStep();
  }

  function previous() {
    if (index === 0) return;
    index--;
    nightSeen = false;
    const { action } = step();
    if (['pause', 'resume', 'night'].includes(action)) scene.prepare(chapter, action === 'resume');
    setStep();
  }

  function elementsFor(target) {
    switch (target) {
      case 'pause': return [pause];
      case 'intro': return [...photo.querySelectorAll('.photosynthesis-title, .chapter-context-guide')];
      case 'sugar': return [sugarHeader];
      case 'sugar-intro': return [sugarHeader, sugarBars];
      case 'sugar-production': return [...sugarBars.querySelectorAll('.element-ui-balance-lane-top, .element-ui-balance-limit')];
      case 'other-windows': return [...photo.querySelectorAll('[data-window-id]:not([data-window-id="cukry"])')];
      case 'stock': return [shell.querySelector('.season-sugar-stock')];
      default: return [];
    }
  }

  function enclosingBounds(first, second) {
    return {
      left: Math.min(first.left, second.left),
      top: Math.min(first.top, second.top),
      right: Math.max(first.right, second.right),
      bottom: Math.max(first.bottom, second.bottom),
    };
  }

  function paint() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const bounds = (retryAt === null ? step().show : []).flatMap(target => {
      if (target === 'whole-tree') {
        const tree = scene.bounds('tree');
        const ring = scene.bounds('ring');
        if (tree && ring) return enclosingBounds(tree, ring);
        return tree || ring || [];
      }
      if (['ring', 'sun', 'crown', 'tree'].includes(target)) return scene.bounds(target) || [];
      const boxes = elementsFor(target).filter(el => el && !el.hidden).map(el => el.getBoundingClientRect())
        .filter(box => box.width > 0 && box.height > 0);
      if (['intro', 'sugar-intro', 'sugar-production'].includes(target) && boxes.length === 2) return enclosingBounds(...boxes);
      return boxes;
    }).filter(box => box.right > box.left && box.bottom > box.top).map(box => ({
      left: Math.max(0, Math.floor(box.left - 9)),
      top: Math.max(0, Math.floor(box.top - 9)),
      right: Math.min(width, Math.ceil(box.right + 9)),
      bottom: Math.min(height, Math.ceil(box.bottom + 9)),
    })).filter(box => box.right > box.left && box.bottom > box.top);
    const largeCutouts = [];
    const smallCutouts = [];
    for (const box of bounds) {
      const boxWidth = box.right - box.left;
      const boxHeight = box.bottom - box.top;
      const shortSide = Math.min(boxWidth, boxHeight);
      const blur = Math.min(34, shortSide * .15);
      const inset = Math.round(blur * .48);
      const radius = Math.min(120, Math.round(shortSide * .32));
      const rect = `<rect x="${box.left + inset}" y="${box.top + inset}" width="${boxWidth - 2 * inset}" height="${boxHeight - 2 * inset}" rx="${radius}" style="filter: blur(${blur}px)"/>`;
      const irregular = shortSide >= 54 && Math.max(boxWidth, boxHeight) >= 150;
      (irregular ? largeCutouts : smallCutouts).push(rect);
    }
    // The transparent rectangle extends the filter input to the viewport.
    const irregularGroup = largeCutouts.length
      ? `<g filter="url(#chapter-guide-irregular-edge)">
          <rect width="100%" height="100%" fill-opacity="0"/>
          ${largeCutouts.join('')}
        </g>`
      : '';
    const cutouts = irregularGroup + smallCutouts.join('');
    if (previousHoles !== cutouts) {
      previousHoles = cutouts;
      holes.innerHTML = cutouts;
    }
    if (retryAt !== null) return;
    const { width: cardWidth, height: cardHeight } = card.getBoundingClientRect();
    if (step().action === 'night') {
      card.style.translate = `${Math.max(14, width - cardWidth - 0.06 * width)}px ${Math.max(14, height * 0.25)}px`;
      return;
    }
    const anchor = bounds[0];
    const gap = 14;
    const clampX = x => Math.round(Math.max(gap, Math.min(width - cardWidth - gap, x)));
    const clampY = y => Math.round(Math.max(gap, Math.min(height - cardHeight - gap, y)));
    if (step().ringCardOffset && ringCardPosition) {
      const [x, y] = ringCardPosition;
      card.style.translate = `${clampX(x)}px ${clampY(y + height * step().ringCardOffset)}px`;
      return;
    }
    if (step().cardRight && anchor && anchor.right + cardWidth + 2 * gap <= width) {
      card.style.translate = `${clampX(anchor.right + gap)}px ${clampY((height - cardHeight) / 2)}px`;
      return;
    }
    const left = anchor?.left ?? gap;
    const top = anchor?.top ?? gap;
    const right = anchor?.right ?? gap;
    const bottom = anchor?.bottom ?? gap;
    const positions = [[left, top - cardHeight - gap], [right + gap, top], [left - cardWidth - gap, top],
      [left, bottom + gap], [gap, gap], [width - cardWidth - gap, height - cardHeight - gap]];
    const overlap = ([x, y]) => bounds.reduce((area, box) => area +
      Math.max(0, Math.min(box.right, x + cardWidth) - Math.max(box.left, x)) *
      Math.max(0, Math.min(box.bottom, y + cardHeight) - Math.max(box.top, y)), 0);
    const [x, y] = positions.map(([x, y]) => [clampX(x), clampY(y)])
      .reduce((best, point) => overlap(point) < overlap(best) ? point : best);
    if (chapter === 'photosynthesis' && step().action === 'ring') ringCardPosition = [x, y];
    card.style.translate = `${x}px ${y}px`;
  }

  back.addEventListener('click', previous);
  sugarLimit.addEventListener('input', event => {
    if (!chapter || restoringSugarLimit || step().action === 'sugar-limit') return;
    sugarLimit.valueAsNumber = Math.round(model.sugarProductionCap * 100);
    event.stopImmediatePropagation();
  }, true);
  sugarLimit.addEventListener('input', () => {
    if (restoringSugarLimit || step()?.action !== 'sugar-limit') return;
    sugarLimitAdvanceAt = model.totalSugarProduction < sugarProductionAtStepStart
      ? performance.now() + 2000
      : null;
  });
  next.addEventListener('click', () => {
    const { action } = step();
    if (retryAt !== null) {
      scene.prepare(chapter, true);
    } else if (action === 'pause' || action === 'resume') {
      const paused = pause.getAttribute('aria-pressed') === 'true';
      if (paused !== (action === 'pause')) pause.click();
    }
    advance();
  });
  guide.addEventListener('click', event => event.stopPropagation());
  const block = event => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  for (const type of ['pointerdown', 'click', 'wheel', 'contextmenu']) {
    document.addEventListener(type, event => {
      const action = step()?.action;
      if (!chapter || guide.contains(event.target) || event.target === soundToggle) return;
      if (isWindowStep() && photo.contains(event.target) && !event.target.closest('input')) {
        const toggle = event.target.closest('.element-ui-readout')?.querySelector('.element-ui-trigger');
        if (toggle && (type === 'pointerdown' || type === 'click')) {
          if (type === 'click' && toggle.getAttribute('aria-expanded') === 'false') {
            requestAnimationFrame(() => {
              if (!isWindowStep() || toggle.getAttribute('aria-expanded') !== 'true') return;
              const openWindows = photo.querySelectorAll('[data-window-id]:not([data-window-id="cukry"]) .element-ui-trigger[aria-expanded="true"]');
              if (openWindows.length >= 2 && windowsAdvanceAt === null) windowsAdvanceAt = performance.now() + 4000;
            });
          }
          return;
        }
      }
      if (chapter === 'photosynthesis' && index === 0 && photoText.contains(event.target)) {
        if (type === 'click') {
          block(event);
          advance();
        }
        return;
      }
      if (chapter === 'photosynthesis' && index === 2 &&
          (sugarHeader.contains(event.target) || sugarBars.contains(event.target))) {
        if (type === 'click') {
          block(event);
          advance();
        }
        return;
      }
      if (type === 'click' && step().finish) close();
      if (retryAt === null && (action === 'pause' || action === 'resume') && pause.contains(event.target)) return;
      if (action === 'sugar' && sugarHeader.contains(event.target)) return;
      if (action === 'sugar-limit' && event.target === sugarLimit && (type === 'pointerdown' || type === 'click')) return;
      if (action === 'ring' && !ringComplete && event.target === canvas && (type === 'click' ||
        (type === 'pointerdown' && event.button === 0 && event.isPrimary) ||
        (type === 'wheel' && !event.ctrlKey)) && (type === 'click' || scene.hitsRing(event))) return;
      block(event);
    }, { capture: true, passive: false });
  }
  document.addEventListener('focusin', event => {
    if (event.target === soundToggle) return;
    if (isWindowStep() && photo.contains(event.target) && event.target.matches('.element-ui-trigger')) return;
    if (chapter && !guide.contains(event.target) && event.target !== keyboardTarget()) {
      keyboardTarget().focus({ preventScroll: true });
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (!chapter) return;
    if (event.key === 'Escape') {
      block(event);
      close();
    } else if (event.key === 'Tab') {
      block(event);
      const windows = isWindowStep() ? [...photo.querySelectorAll('.element-ui-trigger')] : [];
      const order = [...new Set([keyboardTarget(), back, next, ...windows, soundToggle])].filter(button => button && !button.hidden);
      const shift = event.shiftKey ? order.length - 1 : 1;
      order[(order.indexOf(document.activeElement) + shift) % order.length].focus({ preventScroll: true });
    } else if (event.target === canvas) {
      if (event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ') scene.advanceRing();
      block(event);
    }
  }, true);

  return {
    get active() { return Boolean(chapter); },
    get playsTime() { return playbackAdvanceAt !== null; },
    get holdsTime() {
      return retryAt !== null || (chapter === 'photosynthesis' && playbackAdvanceAt === null) || step()?.action === 'ring';
    },
    showChapter(id) {
      if (chapter === id) return;
      close();
      help.hidden = !Object.hasOwn(steps, id);
      help.dataset.chapter = id;
      if (!help.hidden && !seen.has(id)) start(id);
    },
    update(now) {
      if (!chapter) return;
      const advanceAt = playbackAdvanceAt ?? sugarLimitAdvanceAt ?? windowsAdvanceAt;
      if (advanceAt !== null && now >= advanceAt) {
        advance();
        return;
      }
      if (retryAt !== null) {
        if (now >= retryAt) {
          retryAt = null;
          scene.prepare(chapter);
          setStep();
        }
        return;
      }
      const { action } = step();
      const paused = pause.getAttribute('aria-pressed') === 'true';
      if (action === 'night' && model.sunElevation <= -10) nightSeen = true;
      if (action === 'pause' && model.sunElevation <= -6) {
        retryAt = now + 3500;
        text.textContent = 'Nevadí, zkus to znova.';
        setInteractive(null);
        next.focus({ preventScroll: true });
        paint();
      } else if (action === 'pause' && paused) {
        advance();
      } else if ((action === 'resume' && !paused) || (action === 'night' && nightSeen && model.sunElevation >= 25) ||
        (action === 'sugar' && sugarButton.getAttribute('aria-expanded') === 'true') ||
        (action === 'ring' && !ringComplete && !scene.seekingRing() && model.seasonPosition >= ringTarget)) {
        advance();
      } else if (now >= nextPaint) {
        nextPaint = now + 50;
        paint();
      }
    },
  };
}
