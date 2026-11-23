// The shared season position advances by four units per year.
const SPRING_BURST_POSITION = (114 - 59) / (151 - 59);

export function crossedSpring(previous, current) {
  if (!Number.isFinite(previous) || !Number.isFinite(current) || current <= previous) return false;
  return Math.floor((current - SPRING_BURST_POSITION) / 4)
    > Math.floor((previous - SPRING_BURST_POSITION) / 4);
}

export function advanceVisibleGrowth(current, target, realDelta, playbackSpeed, growthSpeed) {
  const limit = Math.max(0, realDelta) * 0.75
    * Math.sqrt(Math.max(1, playbackSpeed)) * Math.max(0.1, growthSpeed);
  return Math.max(current, Math.min(1, target, current + limit));
}

// Scale leaf-fall clock with season-ring spin speed so airborne leaves accelerate
// and land naturally instead of freezing or getting cut off on fast scrubs.
export function leafFallTimeStep(realDelta, playbackDelta, fallSeasonPhase, seasonSpeed = 0, active = false) {
  const safeReal = Math.max(0, realDelta);
  const safePlayback = Math.max(0, playbackDelta);
  const t = Math.max(0, Math.min(1, (fallSeasonPhase - 2.5) / 0.5));
  const winterFallSpeed = 1 + 7 * (t * t * (3 - 2 * t));
  const spinBoost = Math.max(0, seasonSpeed) * 5.0;
  const baseDelta = safePlayback > 0 ? safePlayback : (active || spinBoost > 0.001 ? safeReal : 0);
  if (baseDelta <= 0) return 0;
  const speed = Math.max(winterFallSpeed, 1 + spinBoost);
  const maxStep = spinBoost > 0.05 ? 0.5 : 0.05;
  return Math.min(baseDelta * speed, maxStep);
}
