import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const code = fs.readFileSync(new URL('apps/terminal/public/commodities-book-calc.js', root), 'utf8');
const context = {window:{}, console};
vm.runInNewContext(code, context);
const calc = context.window.WaveCommoditiesCalc;
const cot = JSON.parse(fs.readFileSync(new URL('apps/terminal/public/data/commodities/comex-gold-cot.json', root), 'utf8'));
const finra = JSON.parse(fs.readFileSync(new URL('apps/terminal/public/data/commodities/finra-margin.json', root), 'utf8'));
const perps = JSON.parse(fs.readFileSync(new URL('apps/terminal/public/data/commodities/gold-perps.json', root), 'utf8'));

function percentile(values){
  const current = values[values.length - 1];
  const le = values.filter(value => value <= current).length;
  return Math.round(100 * le / values.length);
}

test('percentile counts values at or below the latest report', () => {
  const values = Array(27).fill(1).concat(Array(128).fill(9), [5]);
  assert.equal(values.length, 156);
  assert.equal(calc.percentileInclusive(values), 18);
  assert.equal(calc.percentileInclusive([1, 2, 3, 4, 10]), 100);
});

test('sentiment config is one object and missing inputs are reweighted', () => {
  const weights = calc.config.weights;
  assert.equal(weights.mmNet + weights.perpsOi7d + weights.marginDebt, 100);
  assert.equal(calc.config.accumulateBelow, 30);
  assert.equal(calc.config.cautionAbove, 70);
  const reading = calc.sentimentIndex({mmNet:45, perpsOi7d:null, marginDebt:98});
  assert.equal(reading.renormalized, true);
  assert.equal(reading.dropped.join(','), 'perpsOi7d');
  assert.ok(Math.abs(reading.value - ((45 * 40) + (98 * 30)) / 70) < 1e-9);
  assert.equal(reading.zone, null);
  assert.equal(calc.zone(29.9), 'accumulate');
  assert.equal(calc.zone(30), null);
  assert.equal(calc.zone(70), null);
  assert.equal(calc.zone(70.1), 'caution');
  assert.equal(calc.sentimentIndex({mmNet:null, perpsOi7d:null, marginDebt:null}).value, null);
});

test('live COT and FINRA series stay internally consistent', () => {
  assert.equal(cot.code, '088691');
  assert.equal(cot.report, 'Disaggregated Futures Only');
  assert.ok(cot.rows.length >= 1000);
  cot.rows.forEach((row, index) => {
    assert.equal(row.mmNet, row.mmLong - row.mmShort);
    if(index) assert.ok(row.date > cot.rows[index - 1].date);
  });
  assert.equal(cot.asOf, cot.rows[cot.rows.length - 1].date);
  finra.rows.forEach((row, index) => {
    assert.equal(typeof row.debitMillions, 'number');
    if(index) assert.ok(row.month > finra.rows[index - 1].month);
  });
  const model = calc.buildBook(cot, finra, perps);
  const nets = cot.rows.map(row => row.mmNet);
  assert.equal(model.cot.percentile5, percentile(nets.slice(-260)));
  assert.equal(model.cot.percentile3, percentile(nets.slice(-156)));
  assert.equal(model.cot.reports5, 260);
  assert.equal(model.cot.reports3, 156);
  assert.equal(model.cot.peakAll.value, Math.max(...nets));
  assert.equal(model.cot.shorter20, false);
  assert.equal(model.margin.shorter20, false);
  assert.equal(model.perps.oiChange7dPct, null);
  assert.equal(model.perps.history, null);
  assert.equal(model.liquidation.contractsAbove, null);
  assert.equal(model.liquidation.contractsBelow, null);
  assert.equal(model.liquidation.clusters, null);
  assert.equal(model.sentiment.dropped.includes('perpsOi7d'), true);
  assert.equal(model.sentiment.used.length, 2);
  const nov = model.cot.nov;
  assert.equal(nov.fromDate, '2026-11-17');
  assert.equal(nov.toDate, '2026-12-01');
  assert.equal(calc.fmtPct(nov.changePct), calc.fmtPct((nov.toOi - nov.fromOi) / nov.fromOi * 100));
  assert.equal(perps.leverageShare.reduce((sum, row) => sum + row.sharePct, 0), 99);
});

test('formatters keep signs and do not invent a 7-day change', () => {
  assert.equal(calc.fmtPct(-6.051396061752603), '-6.1%');
  assert.equal(calc.fmtPct(12.055543797727289), '+12.1%');
  assert.equal(calc.fmtPct(-14.24623743974264), '-14.2%');
  assert.equal(calc.fmtUsd(1500000000), '$1.5B');
  assert.equal(calc.fmtLev(15.48), '15.48x');
  assert.equal(calc.fmtLev(14.6), '14.6x');
  assert.equal(calc.fmtIndex(67.71428571428571), '67.7');
});
