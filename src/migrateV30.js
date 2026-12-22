// src/migrateV30.js
import { scoreDay } from './targets.js';

const FLAG = 'macro_migration_v30';
export const SKINLESS = {
  'Chicken Leg - Skinless':       { cal: 85, p: 11.6, c: 0, f: 4.2 },
  'Chicken Thigh - Skinless':     { cal: 96, p: 11.7, c: 0, f: 5.5 },
  'Chicken Drumstick - Skinless': { cal: 67, p: 11.8, c: 0, f: 2.1 },
};

const norm = (s) => String(s || '').replace(/\s*[‒-―-]\s*/g, ' - ').trim();
const r1 = (n) => Math.round(n * 10) / 10;

function patchEntries(entries) {
  let changed = 0;
  const out = entries.map((e) => {
    const v = e.food && SKINLESS[norm(e.food.name)];
    if (!v) return e;
    changed++;
    const k = Number(e.qty) / 100; // qty is grams
    const food = { ...e.food };
    const fk = 'cal' in food ? 'cal' : 'kcal';
    Object.assign(food, { [fk]: v.cal, p: v.p, c: v.c, f: v.f });
    const macros = { ...e.macros };
    const mk = 'cal' in macros ? 'cal' : 'kcal';
    Object.assign(macros, { [mk]: r1(v.cal * k), p: r1(v.p * k), c: r1(v.c * k), f: r1(v.f * k) });
    return { ...e, food, macros };
  });
  return { out, changed };
}

function sumTotals(entries, previous = {}) {
  const ek = 'cal' in previous ? 'cal' : 'kcal';
  const t = { [ek]: 0, p: 0, c: 0, f: 0 };
  for (const e of entries) {
    t[ek] += e.macros.cal ?? e.macros.kcal ?? 0;
    t.p += e.macros.p; t.c += e.macros.c; t.f += e.macros.f;
  }
  for (const key in t) t[key] = r1(t[key]);
  return t;
}

export function migrateV30(storage = localStorage) {
  if (storage.getItem(FLAG)) return;
  const keys = [];
  for (let i = 0; i < storage.length; i++) keys.push(storage.key(i));
  const months = new Set();
  let days = 0, entries = 0;

  for (const key of keys) {
    if (!/^day_\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    let day; try { day = JSON.parse(storage.getItem(key)); } catch { continue; }
    if (!day || !Array.isArray(day.entries)) continue;
    const { out, changed } = patchEntries(day.entries);
    if (!changed) continue;
    day.entries = out;
    day.totals = sumTotals(out, day.totals);
    if (day.targets) day.score = scoreDay(day.totals, day.targets);
    storage.setItem(key, JSON.stringify(day));
    months.add(key.slice(4, 11));
    days++; entries += changed;
  }

  try {
    const cur = JSON.parse(storage.getItem('macroTracker') || 'null');
    if (cur && Array.isArray(cur.log)) {
      const { out, changed } = patchEntries(cur.log);
      if (changed) { cur.log = out; storage.setItem('macroTracker', JSON.stringify(cur)); entries += changed; }
    }
  } catch {}

  for (const m of months) storage.removeItem(`month_${m}`);
  storage.setItem(FLAG, '1');
  console.log(`migrateV30: ${entries} entries updated, ${days} saved days`);
}
