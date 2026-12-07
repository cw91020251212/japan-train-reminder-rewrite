import test from 'node:test';
import assert from 'node:assert/strict';
import { stationListVisible } from './line-list.mjs';

test('the along-line list stays closed after a start station until 完善 is opened', () => {
  assert.equal(stationListVisible('', false, true), false);
  assert.equal(stationListVisible('', true, true), true);
  assert.equal(stationListVisible('東京', false, true), true);
  assert.equal(stationListVisible('', true, false), false);
});
