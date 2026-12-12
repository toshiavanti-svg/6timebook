export const DEFAULT_SETTINGS = {
  times: ['07:00', '10:00', '12:00', '15:00', '17:00', '19:00'],
  seeds: [
    '命を守る',
    '他人のものを尊重する',
    '他の人の人間関係を尊重する',
    '真実を話す',
    '人々をつなげる発言をする',
    '優しく話す',
    '意味のあることを話す',
    '他の人が欲しいものを手に入れられたらそれを喜ぶ',
    '他の人が問題を抱えていたら親身になる',
    '物事が本当はどこから来ているかを理解する',
  ],
};

const SLOTS = 6;
const emptySlot = () => ({ theme: '', good: '', bad: '', todo: '' });

export function emptyDay(date) {
  return {
    date, intention: '',
    slots: Array.from({ length: SLOTS }, emptySlot),
    reflection: '',
  };
}

const pad = (n) => String(n).padStart(2, '0');

export function todayString(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function formatDateJa(date) {
  const [y, m, d] = date.split('-').map(Number);
  const w = '日月火水木金土'[new Date(y, m - 1, d).getDay()];
  return `${m}月${d}日(${w})`;
}

export function currentSlotIndex(now, times) {
  const cur = now.getHours() * 60 + now.getMinutes();
  let idx = 0;
  times.forEach((t, i) => {
    const [h, m] = t.split(':').map(Number);
    if (h * 60 + m <= cur) idx = i;
  });
  return idx;
}

export function previousBad(day, i) {
  return i > 0 ? day.slots[i - 1].bad : '';
}

const str = (v) => (typeof v === 'string' ? v : '');

function normalizeDay(date, raw) {
  const d = emptyDay(date);
  if (!raw || typeof raw !== 'object') return d;
  d.intention = str(raw.intention);
  d.reflection = str(raw.reflection);
  if (Array.isArray(raw.slots)) {
    for (let i = 0; i < SLOTS; i++) {
      const s = raw.slots[i] || {};
      d.slots[i] = { theme: str(s.theme), good: str(s.good), bad: str(s.bad), todo: str(s.todo) };
    }
  }
  return d;
}

const DAY_PREFIX = '6tb:day:';
const SETTINGS_KEY = '6tb:settings';

function parse(text) {
  try { return JSON.parse(text); } catch { return null; }
}

export function createStore(storage) {
  const write = (k, v) => {
    try { storage.setItem(k, JSON.stringify(v)); return true; } catch { return false; }
  };
  const getDay = (date) => normalizeDay(date, parse(storage.getItem(DAY_PREFIX + date)));
  const listDates = () => {
    const out = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(DAY_PREFIX)) out.push(k.slice(DAY_PREFIX.length));
    }
    return out.sort().reverse();
  };
  const getSettings = () => {
    const raw = parse(storage.getItem(SETTINGS_KEY));
    const times = raw && Array.isArray(raw.times) && raw.times.length === SLOTS
      && raw.times.every((t) => /^\d{2}:\d{2}$/.test(t)) ? raw.times : DEFAULT_SETTINGS.times;
    const seeds = raw && Array.isArray(raw.seeds) ? raw.seeds.filter((s) => typeof s === 'string') : DEFAULT_SETTINGS.seeds;
    return { times: [...times], seeds: [...seeds] };
  };
  return {
    getDay,
    saveDay: (day) => write(DAY_PREFIX + day.date, day),
    listDates,
    getSettings,
    saveSettings: (s) => write(SETTINGS_KEY, s),
    exportJSON: () => JSON.stringify({
      exportedAt: new Date().toISOString(),
      settings: getSettings(),
      days: Object.fromEntries(listDates().map((d) => [d, getDay(d)])),
    }, null, 2),
  };
}
