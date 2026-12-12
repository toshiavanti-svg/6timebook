import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS, emptyDay, todayString, formatDateJa,
  currentSlotIndex, previousBad, createStore,
} from '../store.js';

function fakeStorage(opts = {}) {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (opts.failSet) throw new Error('quota'); m.set(k, String(v)); },
    key: (i) => [...m.keys()][i],
    get length() { return m.size; },
    _m: m,
  };
}

const T = DEFAULT_SETTINGS.times;

test('currentSlotIndex', () => {
  const at = (h, mi) => new Date(2026, 11, 12, h, mi);
  assert.equal(currentSlotIndex(at(6, 59), T), 0);
  assert.equal(currentSlotIndex(at(7, 0), T), 0);
  assert.equal(currentSlotIndex(at(11, 59), T), 1);
  assert.equal(currentSlotIndex(at(12, 0), T), 2);
  assert.equal(currentSlotIndex(at(23, 30), T), 5);
});

test('todayString uses local date', () => {
  assert.equal(todayString(new Date(2026, 11, 12, 0, 30)), '2026-12-12');
});

test('formatDateJa', () => {
  assert.equal(formatDateJa('2026-12-12'), '12月12日(土)');
});

test('previousBad', () => {
  const d = emptyDay('2026-12-12');
  d.slots[0].bad = 'x';
  assert.equal(previousBad(d, 1), 'x');
  assert.equal(previousBad(d, 0), '');
});

test('getDay: missing and corrupt give empty day', () => {
  const s = createStore(fakeStorage());
  assert.deepEqual(s.getDay('2026-12-12'), emptyDay('2026-12-12'));
  const st = fakeStorage();
  st.setItem('6tb:day:2026-12-12', '{{');
  assert.deepEqual(createStore(st).getDay('2026-12-12'), emptyDay('2026-12-12'));
});

test('saveDay roundtrip and listDates newest first', () => {
  const s = createStore(fakeStorage());
  const a = emptyDay('2026-12-10'); a.intention = 'a';
  const b = emptyDay('2026-12-12'); b.reflection = 'b';
  assert.equal(s.saveDay(a), true);
  s.saveDay(b);
  assert.deepEqual(s.getDay('2026-12-10'), a);
  assert.deepEqual(s.listDates(), ['2026-12-12', '2026-12-10']);
});

test('changing times keeps saved slots', () => {
  const s = createStore(fakeStorage());
  const d = emptyDay('2026-12-12'); d.slots[5].good = 'g';
  s.saveDay(d);
  const set = s.getSettings(); set.times = ['06:00', '09:00', '11:00', '14:00', '16:00', '18:00'];
  assert.equal(s.saveSettings(set), true);
  const got = s.getDay('2026-12-12');
  assert.equal(got.slots.length, 6);
  assert.equal(got.slots[5].good, 'g');
});

test('getSettings: corrupt gives defaults', () => {
  const st = fakeStorage(); st.setItem('6tb:settings', 'nope');
  assert.deepEqual(createStore(st).getSettings(), DEFAULT_SETTINGS);
});

test('saveDay returns false when storage throws', () => {
  const s = createStore(fakeStorage({ failSet: true }));
  assert.equal(s.saveDay(emptyDay('2026-12-12')), false);
});

test('exportJSON includes days and settings', () => {
  const s = createStore(fakeStorage());
  s.saveDay(emptyDay('2026-12-12'));
  const o = JSON.parse(s.exportJSON());
  assert.ok(o.days['2026-12-12']);
  assert.deepEqual(o.settings, DEFAULT_SETTINGS);
});
