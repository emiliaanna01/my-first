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
    .filter(s => typeof s === 'string')
    .map(s => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}
