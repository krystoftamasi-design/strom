import assert from 'node:assert/strict';
import { TreeEcology } from '../ekologie/tree_ecology.js';
import { simulateAnnualStocks } from '../ekologie/rocni_zasoba_cukru.js';
import { seasonForMonthClock } from '../obdobi/beech_phenology.js';
import { createSugarStockHistory } from '../okna/sugar_stock_history.js';

const tree = new TreeEcology();
tree.configure({ height: 26, woodVolume: 4, crownArea: 100 });
assert.equal(tree.capacity, 1000, 'Water storage capacity is 1,000 litres');
const capacity = 40000;
const reserveBeforePreview = tree.sugarReserve;
const waterBeforePreview = tree.reserve;
const { sugar: simulatedYear, water } = simulateAnnualStocks(tree, capacity);
assert.equal(simulatedYear.length, 366, 'One reading per day plus the end of December');
assert.equal(tree.sugarReserve, reserveBeforePreview, 'The reference run does not alter the live tree');
assert.equal(tree.reserve, waterBeforePreview, 'The reference run does not alter the live water supply');
assert.equal(water.length, 366);
assert.ok(water.every(day => day.start >= 0 && day.start <= tree.capacity));
assert.ok(water.some(day => day.start !== water[0].start), 'The reference water reserve changes over the year');
for (const [year, limit] of [[simulatedYear, capacity], [water, tree.capacity]]) {
  const history = createSugarStockHistory();
  const outerEdge = geometry => geometry.path.split('Z')[0].slice(1).split('L');
  history.sample(seasonForMonthClock(6.2), limit * 0.3);
  const before = outerEdge(history.geometry(limit, year));
  history.sample(seasonForMonthClock(12), limit * 0.8);
  const after = history.geometry(limit, year);
  const afterEdge = outerEdge(after);
  assert.equal(after.angle, 0);
  assert.equal(afterEdge[0], after.dot.join(' '));
  assert.deepEqual(afterEdge.slice(1, 188), before.slice(1, 188), 'Seeking across New Year preserves days outside the seek');

  history.clear();
  history.sample(seasonForMonthClock(11), 0);
  const beforeDrySeek = outerEdge(history.geometry(limit, year));
  history.sample(seasonForMonthClock(12.25), 0);
  const afterDrySeek = outerEdge(history.geometry(limit, year));
  assert.deepEqual(afterDrySeek.slice(8, 334), beforeDrySeek.slice(8, 334), 'Only dates crossed by the seek are updated');
  for (const point of [...afterDrySeek.slice(334), ...afterDrySeek.slice(0, 8)]) {
    const [x, y] = point.split(' ').map(Number);
    assert.ok(Math.abs(Math.hypot(x - 50, y - 50) - 24) < 0.01, 'Skipped days between zero readings have no spikes');
  }
}
const firstFullDay = simulatedYear.findIndex(day => day.start >= capacity);
assert.ok(firstFullDay >= 265 && firstFullDay < 334, 'The reference tree first fills its store in autumn');
console.log('PASS: annual reference stocks and circular stock history behave as expected.');
