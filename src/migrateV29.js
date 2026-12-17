// src/migrateV29.js
import { scoreDay } from './targets.js';

const FLAG = 'macro_migration_v29';
const NAME = 'Fish & Chips';
export const FISH_AND_CHIPS = { cal: 976, p: 54.9, c: 105.3, f: 36.1 };

const r1 = (n) => Math.round(n * 10) / 10;

function sumTotals(entries) {
  const t = { cal: 0, p: 0, c: 0, f: 0 };
  for (const e of entries) {
    t.cal += e.macros.cal; t.p += e.macros.p; t.c += e.macros.c; t.f += e.macros.f;
  }
  return { cal: r1(t.cal), p: r1(t.p), c: r1(t.c), f: r1(t.f) };
}

function patchEntries(entries) {
  let changed = false;
  const out = entries.map((e) => {
    if (!e.food || e.food.name !== NAME) return e;
    changed = true;
    const q = e.qty ?? 1;
    return {
      ...e,
      food: { ...e.food, ...FISH_AND_CHIPS },
      macros: { cal: r1(FISH_AND_CHIPS.cal * q), p: r1(FISH_AND_CHIPS.p * q), c: r1(FISH_AND_CHIPS.c * q), f: r1(FISH_AND_CHIPS.f * q) },
    };
  });
  return { out, changed };
}

export function migrateV29(storage = localStorage) {
  if (storage.getItem(FLAG)) return;
  const months = new Set();
  const keys = [];
  for (let i = 0; i < storage.length; i++) keys.push(storage.key(i));

  for (const k of keys) {
    if (!/^day_\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    let day; try { day = JSON.parse(storage.getItem(k)); } catch { continue; }
    if (!day || !Array.isArray(day.entries)) continue;
    const { out, changed } = patchEntries(day.entries);
    if (!changed) continue;
    day.entries = out;
    day.totals = sumTotals(out);
    if (day.targets) day.score = scoreDay(day.totals, day.targets);
    storage.setItem(k, JSON.stringify(day));
    months.add(k.slice(4, 11)); // YYYY-MM
  }

  // in-progress day
  try {
    const cur = JSON.parse(storage.getItem('macroTracker') || 'null');
    if (cur && Array.isArray(cur.log)) {
      const { out, changed } = patchEntries(cur.log);
      if (changed) { cur.log = out; storage.setItem('macroTracker', JSON.stringify(cur)); }
    }
  } catch {}

  // month summaries are never recomputed, so clear affected ones
  for (const m of months) storage.removeItem(`month_${m}`);
  storage.setItem(FLAG, '1');
}
