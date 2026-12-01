import assert from 'node:assert/strict';
import { crossedSpring, advanceVisibleGrowth, leafFallTimeStep } from '../listy/leaf_growth_timing.js';
import { BEECH_CALENDAR, beechLeafFallProgress, seasonDayForPosition, seasonPositionForDay } from '../obdobi/beech_phenology.js';

assert.equal(crossedSpring(3.8, 5.5), true, 'A fast winter-to-summer move still detects spring');
assert.equal(crossedSpring(0.3, 0.5), false, 'Before budburst growth is not triggered');
assert.equal(crossedSpring(0.7, 1.5), false, 'A move within the same growing season does not restart growth');
assert.equal(crossedSpring(5, 1), false, 'A backward jump does not start another year');
for (const year of [0, 1, 2]) {
  const budburst = seasonPositionForDay(BEECH_CALENDAR.budburst + 365 * year);
  assert.equal(Math.floor(seasonDayForPosition(budburst)), BEECH_CALENDAR.budburst, 'The ring lands on the first day of budburst');
  assert.ok(crossedSpring(budburst - 0.001, budburst), 'The spring transition triggers at the ring stop');
  assert.equal(beechLeafFallProgress(budburst), 0, 'The winter leaf fall is over on that date');
  assert.equal(beechLeafFallProgress(budburst - 0.001), 1, 'The canopy still follows the end of winter before budburst');
}
const normal = advanceVisibleGrowth(0, 1, 0.1, 1, 1);
const fast = advanceVisibleGrowth(0, 1, 0.1, 4, 1);
assert.ok(normal > 0 && normal < 1, 'A skipped calendar interval does not skip the visual growth');
assert.ok(fast > normal && fast < 1, 'Faster playback accelerates growth without making it instant');
assert.equal(advanceVisibleGrowth(0.8, 0.3, 0.1, 1, 1), 0.8, 'Growth does not shrink after a calendar jump');
assert.equal(advanceVisibleGrowth(0.95, 1, 0.1, 4, 1), 1, 'Growth reaches a full canopy');
const normalFall = leafFallTimeStep(0.016, 0.016, 2.2, 0, true);
const spunFall = leafFallTimeStep(0.016, 0.016, 2.2, 2.5, true);
const pausedSpinFall = leafFallTimeStep(0.016, 0, 2.6, 1.5, true);
assert.ok(spunFall > normalFall * 5, 'Fast ring spinning accelerates leaf fall instead of stalling');
assert.ok(pausedSpinFall > 0, 'Leaf fall still advances when spinning the ring while paused');
console.log('PASS: fast season changes retain visible leaf growth and accelerated leaf fall.');
