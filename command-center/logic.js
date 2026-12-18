// Pure functions for the Command Center. No DOM, no storage.

const pad = n => String(n).padStart(2, '0');

export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Leaf tasks only: a task that has been broken down counts through its steps.
export function leafTasks(tasks, projectId) {
  const mine = tasks.filter(t => t.projectId === projectId);
  const parents = new Set(mine.map(t => t.parentId).filter(Boolean));
  return mine.filter(t => !parents.has(t.id));
}

export function progress(tasks, projectId) {
  const leaves = leafTasks(tasks, projectId);
  const done = leaves.filter(t => t.done).length;
  const total = leaves.length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

export function newIncomeForMonth(income, ym) {
  return income
    .filter(e => e.source !== 'akij' && String(e.date).startsWith(ym))
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);
}

export function currentRung(ladder, today) {
  return ladder.find(r => r.by >= today) || ladder[ladder.length - 1];
}

export const MAX_ACTIVE = 3;

export function canActivate(projects) {
  return projects.filter(p => p.lane !== 'floor' && p.status === 'active').length < MAX_ACTIVE;
}

export function cleanPlan(raw, tasks) {
  const open = new Set(tasks.filter(t => !t.done).map(t => t.id));
  const pick = (list, max, skip) => {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const id of list) {
      if (typeof id === 'string' && open.has(id) && !out.includes(id) && !skip.includes(id)) out.push(id);
      if (out.length === max) break;
    }
    return out;
  };
  const must = pick(raw?.must, 3, []);
  const maybe = pick(raw?.maybe, 2, must);
  const note = typeof raw?.note === 'string' ? raw.note : '';
  return { must, maybe, note };
}

export function cleanSteps(raw) {
  if (!Array.isArray(raw?.steps)) return [];
  return raw.steps
    .map(s => (typeof s === 'string' ? { title: s } : s && typeof s === 'object' ? s : null))
    .filter(s => s && typeof s.title === 'string' && s.title.trim())
    .map(s => ({ title: s.title.trim(), minutes: Number.isFinite(s.minutes) && s.minutes > 0 ? Math.round(s.minutes) : null }))
    .slice(0, 6);
}

/* ---------- days ---------- */
export function addDays(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + n));
}

export function stripDays(today, back, fwd) {
  const out = [];
  for (let i = -back; i <= fwd; i++) out.push(addDays(today, i));
  return out;
}

export function leaves(tasks) {
  const parents = new Set(tasks.map(t => t.parentId).filter(Boolean));
  return tasks.filter(t => !parents.has(t.id));
}

// Day views work on items: top-level tasks. A broken-down task is one item; its steps follow it.
export const items = tasks => tasks.filter(t => !t.parentId);
export const stepsOf = (tasks, id) => tasks.filter(t => t.parentId === id).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

export const onDay = (tasks, day) => items(tasks).filter(t => t.day === day);

export const missedCount = (tasks, day, today) => (day < today ? onDay(tasks, day).filter(t => !t.done).length : 0);

export function dayDone(tasks, day, today) {
  if (day > today) return false;
  const list = onDay(tasks, day);
  return list.length > 0 && list.every(t => t.done);
}

export function dayProgress(tasks, day) {
  const list = onDay(tasks, day);
  let credit = 0, done = 0;
  for (const t of list) {
    const st = stepsOf(tasks, t.id);
    const f = t.done ? 1 : st.length ? st.filter(s => s.done).length / st.length : 0;
    credit += f;
    if (f === 1) done++;
  }
  return { done, total: list.length, pct: list.length ? Math.round((credit / list.length) * 100) : 0 };
}

export const carryOver = (tasks, today) => items(tasks).filter(t => !t.done && t.day && t.day < today);

export const unscheduled = tasks => items(tasks).filter(t => !t.done && !t.day);

export function weekDone(tasks, today) {
  let n = 0;
  for (let i = 0; i < 7; i++) if (dayDone(tasks, addDays(today, -i), today)) n++;
  return n;
}
