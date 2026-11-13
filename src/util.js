// Shared helpers: tokenization, deterministic RNG, school-calendar dates, formatting.

export const STOPWORDS = new Set(
  `a an the and or but if then so to of in on at for from by with without into onto over under is are was were be been
   being am i me my we our you your he she it its they them their this that these those there here can could would should
   will do does did done have has had just also very really any some all as up out about after before again get got
   since when what which who whom how why than too more most other such only own same s t now us im ive dont
   please help explain tell show give know need want understand mean means`.split(/\s+/)
);

export function words(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9.$%'\s-]/g, ' ')
    .split(/[\s-]+/)
    .map((w) => w.replace(/^[.']+|[.']+$/g, ''))
    .filter(Boolean);
}

/** Light stemmer: enough to match "proportions" ~ "proportional" ~ "proportion". */
export function stem(w) {
  return w
    .replace(/(ational|ality)$/, 'ate')
    .replace(/(ings|ing|edly|ed|ies|es|s|ly|al|ity|ion|ions|ive)$/, '')
    .replace(/(.)\1$/, '$1');
}

export function tokenize(text = '') {
  return words(text).filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

export const stems = (text) => new Set(tokenize(text).map(stem));

export function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

// Mulberry32: deterministic PRNG so seed data is reproducible.
export function rng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
export const between = (r, lo, hi) => Math.floor(lo + r() * (hi - lo + 1));
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const DAY = 24 * 60 * 60 * 1000;
export const iso = (ts) => (ts == null ? null : new Date(ts).toISOString());
export const dayKey = (ts) => new Date(ts).toISOString().slice(0, 10);
export const dayTs = (key) => Date.parse(`${key}T00:00:00Z`);
export const addDays = (key, n) => dayKey(dayTs(key) + n * DAY);
export const isWeekday = (key) => { const d = new Date(dayTs(key)).getUTCDay(); return d !== 0 && d !== 6; };

/** The school day "today" falls on: today if a weekday, else the previous Friday. */
export function schoolDay(ts) {
  let k = dayKey(ts);
  while (!isWeekday(k)) k = addDays(k, -1);
  return k;
}

/** The last `n` school days ending on (and including) `endKey`, oldest first. */
export function schoolDaysBack(endKey, n) {
  const out = [];
  let k = endKey;
  while (out.length < n) { if (isWeekday(k)) out.unshift(k); k = addDays(k, -1); }
  return out;
}

/** Weekdays strictly after `fromKey` up to and including `toKey`. */
export function schoolDaysBetween(fromKey, toKey) {
  const out = [];
  for (let k = addDays(fromKey, 1); k <= toKey; k = addDays(k, 1)) if (isWeekday(k)) out.push(k);
  return out;
}

export function round(n, d = 1) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

export const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + f(x), 0);
export const mean = (arr) => (arr.length ? sum(arr) / arr.length : 0);
export const pct = (part, whole, d = 1) => (whole ? round((part / whole) * 100, d) : 0);
export const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
export const gradeLabel = (g) => (g === 0 ? 'K' : String(g));

export function letter(p) {
  if (p == null) return '-';
  if (p >= 90) return 'A';
  if (p >= 80) return 'B';
  if (p >= 70) return 'C';
  if (p >= 60) return 'D';
  return 'F';
}

export function csvEscape(v) {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const toCsv = (columns, rows) => [columns.map((c) => csvEscape(c.label)).join(','), ...rows.map((r) => columns.map((c) => csvEscape(r[c.key])).join(','))].join('\n');

export function htmlEscape(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function groupBy(arr, f) {
  const m = new Map();
  for (const x of arr) {
    const k = f(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return m;
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
