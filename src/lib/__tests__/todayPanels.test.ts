import assert from 'node:assert/strict';
import { it } from 'node:test';
import { DEFAULT_TODAY_PANELS, readTodayPanels, replaceTodayPanel } from '../todayPanels.ts';

it('restores the chosen layout when storage is empty, corrupted or out of date', () => {
  assert.deepEqual(readTodayPanels(null), ['calendar', 'todos', 'meals']);
  assert.deepEqual(readTodayPanels('{broken'), DEFAULT_TODAY_PANELS);
  assert.deepEqual(readTodayPanels('["unknown","money","money"]'), ['money', 'calendar', 'todos']);
  assert.deepEqual(readTodayPanels('["habits","workout","reading","money"]'), ['habits', 'workout', 'reading']);
});

it('swaps two slots when an already-pinned section is selected', () => {
  assert.deepEqual(replaceTodayPanel(DEFAULT_TODAY_PANELS, 0, 'meals'), ['meals', 'todos', 'calendar']);
  assert.deepEqual(replaceTodayPanel(DEFAULT_TODAY_PANELS, 1, 'money'), ['calendar', 'money', 'meals']);
  assert.deepEqual(replaceTodayPanel(DEFAULT_TODAY_PANELS, 2, 'meals'), DEFAULT_TODAY_PANELS);
});
