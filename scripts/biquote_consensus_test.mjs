import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeRecords} from '../supabase/functions/wave-data/macro-consensus.ts';

const row = {series:'cpi', event_id:'a:840030007', name:'CPI y/y', period:'2026-09-01', release_time:'2026-10-14T12:30:00Z', value:3.5, unit:'% YoY', sa:'NSA'};
const release = Date.parse(row.release_time);

test('edge refresh keeps the pre-release forecast and labels history backfill', () => {
  const live = mergeRecords([], [row], release - 86400000);
  assert.equal(live[0].provenance, 'biquote pre-release capture');
  assert.equal(live[0].source, 'https://biquote.io/api/calendar');
  assert.equal(mergeRecords(live, [row], release - 3600000)[0].captured_at, live[0].captured_at);
  const changed = mergeRecords(live, [{...row, value:3.6}], release - 3600000);
  assert.equal(changed[0].value, 3.6);
  assert.equal(mergeRecords(changed, [{...row, value:9}], release + 1000)[0].value, 3.6);
  const backfill = mergeRecords([], [row], release + 1000);
  assert.equal(backfill[0].provenance, 'biquote history backfill');
  assert.match(backfill[0].source, /\/history$/);
  assert.equal(Date.parse(backfill[0].captured_at), release - 3600000);
  const other = {...row, release_time:'2026-11-10T13:30:00Z', value:4.2};
  assert.equal(mergeRecords([], [row, other], release + 1000).length, 2);
});
