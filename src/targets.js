export const TARGET_SCHEDULE = [
  {
    from: '0000-01-01',
    gym:  { cal: 2500, p: 180, c: 270, f: 85 },
    rest: { cal: 2200, p: 180, c: 210, f: 75 },
  },
  {
    from: '2026-12-01',
    gym:  { cal: 2500, p: 150, c: 285, f: 85 },
    rest: { cal: 2200, p: 150, c: 230, f: 75 },
  },
];

export function getTargets(dateStr, isGym) {
  let active = TARGET_SCHEDULE[0];
  for (const s of TARGET_SCHEDULE) if (s.from <= dateStr) active = s;
  return { ...(isGym ? active.gym : active.rest) };
}

export function fatStatus(fat, fatTarget) {
  return fat >= fatTarget * 0.51 && fat <= fatTarget * 1.05 ? 'hit' : 'over';
}

export function scoreDay(totals, targets) {
  return [
    Math.abs(totals.cal / targets.cal - 1) <= 0.05,
    Math.abs(totals.p   / targets.p   - 1) <= 0.05,
    Math.abs(totals.c   / targets.c   - 1) <= 0.05,
    fatStatus(totals.f, targets.f) === 'hit',
  ].filter(Boolean).length;
}
