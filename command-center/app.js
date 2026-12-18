import { progress, leafTasks, newIncomeForMonth, currentRung, canActivate, cleanPlan, cleanSteps, localDate,
  addDays, stripDays, items, stepsOf, onDay, missedCount, dayDone, dayProgress, carryOver, unscheduled, weekDone } from './logic.js';

const COLLS = ['projects', 'tasks', 'income', 'ideas', 'changes'];
const DEFAULT_SETTINGS = {
  baseIncome: 10000,
  ladder: [
    { by: '2027-03-31', newIncome: 15000 },
    { by: '2027-06-30', newIncome: 40000 },
    { by: '2027-09-30', newIncome: 100000 },
  ],
};
const LANE_COLORS = { uthon: '#c8743f', academy: '#2f80ed', marginbird: '#5856d6', floor: '#8e8e93' };

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tk = n => 'Tk ' + Math.round(n).toLocaleString('en-US');
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const fmtDate = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };

let S = { projects: [], tasks: [], income: [], ideas: [], changes: [], settings: null };
let store = null;
let sample = null;
let openId = null;

/* ---------- stores ---------- */
function localStore() {
  const KEY = 'command-center-local-v1';
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch {}
  data = data || {};
  for (const c of [...COLLS, 'meta']) data[c] = data[c] || {};
  let cb = () => {};
  const snap = () => {
    const out = { settings: data.meta.settings || null, settingsReady: true };
    for (const c of COLLS) out[c] = Object.entries(data[c]).map(([id, v]) => ({ ...v, id }));
    return out;
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} cb(snap()); };
  return {
    mode: 'local',
    watch(f) { cb = f; f(snap()); },
    async put(c, id, v) { data[c][id] = v; save(); },
    async del(c, id) { delete data[c][id]; save(); },
    async setSettings(v) { data.meta.settings = v; save(); },
  };
}

function dbStore(db) {
  const cur = { settings: null, settingsReady: false };
  return {
    mode: 'db',
    watch(f, onError, onConfirmed) {
      const fire = () => f({ ...cur });
      for (const c of COLLS) {
        cur[c] = [];
        db.collection(c).onSnapshot(s => {
          cur[c] = s.docs.map(d => ({ ...d.data(), id: d.id }));
          if (!s.metadata.fromCache) onConfirmed();
          fire();
        }, onError);
      }
      db.doc('meta/settings').onSnapshot(s => { cur.settings = s.exists ? s.data() : null; cur.settingsReady = true; fire(); }, onError);
    },
    put: (c, id, v) => db.collection(c).doc(id).set(v),
    del: (c, id) => db.collection(c).doc(id).delete(),
    setSettings: v => db.doc('meta/settings').set(v),
  };
}

async function write(fn) {
  if (!store) { toast('Still loading. Try again in a moment.'); return; }
  try { await fn(); } catch (e) { toast('Could not save: ' + (e?.message || e?.code || 'unknown error')); }
}

/* ---------- derived ---------- */
const settings = () => ({ ...DEFAULT_SETTINGS, ...(S.settings || {}) });
const proj = id => S.projects.find(p => p.id === id);
const laneColor = p => LANE_COLORS[p?.lane] || '#34c759';
const today = () => localDate();
const live = () => S.projects.filter(p => p.status === 'active');
const activeTasks = () => { const ids = new Set(live().map(p => p.id)); return S.tasks.filter(k => ids.has(k.projectId)); };
const projTasks = pid => S.tasks.filter(k => k.projectId === pid);
let selDay = localDate();
let centerStrips = true;
const byOrder = (a, b) => Number(!!a.done) - Number(!!b.done) || (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt || 0) - (b.createdAt || 0);

function nextTask(pid) {
  const t = today();
  return leafTasks(S.tasks, pid).filter(k => !k.done)
    .sort((a, b) => Number(a.day !== t) - Number(b.day !== t) || (a.day || '9999').localeCompare(b.day || '9999') || byOrder(a, b))[0];
}

function dayName(d) {
  const t = today();
  if (d === t) return 'Today';
  if (d === addDays(t, -1)) return 'Yesterday';
  if (d === addDays(t, 1)) return 'Tomorrow';
  const [y, m, n] = d.split('-').map(Number);
  return new Date(y, m - 1, n).toLocaleDateString('en-GB', { weekday: 'long' });
}

/* ---------- render pieces ---------- */
function stripHTML(tasks) {
  const t = today();
  return stripDays(t, 21, 21).map(d => {
    const [y, m, n] = d.split('-').map(Number);
    const wd = new Date(y, m - 1, n).toLocaleDateString('en-GB', { weekday: 'short' });
    const miss = missedCount(tasks, d, t);
    const mk = miss ? `<span class="miss" aria-label="${miss} missed">${miss}</span>`
      : dayDone(tasks, d, t) ? '<span class="ok" aria-label="all done">✓</span>'
      : d >= t && onDay(tasks, d).some(k => !k.done) ? '<span class="dot"></span>' : '';
    return `<button class="day${d === t ? ' today' : ''}${d === selDay ? ' sel' : ''}" data-day="${d}" role="tab" aria-selected="${d === selDay}"><span class="wd">${esc(wd)}</span><span class="dn">${n}</span><span class="mk">${mk}</span></button>`;
  }).join('');
}

function paintStrip(el, tasks) {
  const keep = el.scrollLeft;
  el.innerHTML = stripHTML(tasks);
  const sel = el.querySelector('.day.sel');
  if (centerStrips && sel && el.clientWidth) el.scrollLeft = sel.offsetLeft - el.offsetLeft - el.clientWidth / 2 + sel.offsetWidth / 2;
  else el.scrollLeft = keep;
}

let folded = new Set();
try { folded = new Set(JSON.parse(localStorage.getItem('cc-folded') || '[]')); } catch {}
const saveFolded = () => { try { localStorage.setItem('cc-folded', JSON.stringify([...folded])); } catch {} };

function miniRing(f) {
  const C = 2 * Math.PI * 9;
  return `<svg class="mring" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle class="bg" cx="12" cy="12" r="9"/><circle class="fg" cx="12" cy="12" r="9" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - f)}"/></svg>`;
}

function menu(btns) {
  return `<details class="more"><summary aria-label="More actions">⋯</summary><div class="menu">${btns.join('')}</div></details>`;
}

function stepRow(k) {
  return `<div class="task sub step${k.done ? ' done' : ''}">
    <input type="checkbox" class="chk sm" data-tick="${esc(k.id)}"${k.done ? ' checked' : ''} aria-label="Done: ${esc(k.title)}">
    <span class="t">${esc(k.title)}</span>${k.minutes ? `<span class="min">${esc(k.minutes)}m</span>` : ''}
    ${menu([`<button class="btn ghost" data-deltask="${esc(k.id)}">Delete step</button>`])}</div>`;
}

function row(k, { showProject = false, actions = '' } = {}) {
  const t = today();
  const p = proj(k.projectId);
  const steps = stepsOf(S.tasks, k.id);
  const meta = [];
  if (showProject && p) meta.push(`<span class="lane" style="--c:${laneColor(p)}">${esc(p.name)}</span>`);
  if (k.day && k.day !== selDay) meta.push(`<span>${esc(k.day < t ? 'was ' + fmtShort(k.day) : fmtShort(k.day))}</span>`);
  if (k.due) meta.push(`<span class="${!k.done && k.due < t ? 'late' : ''}">due ${esc(fmtShort(k.due))}</span>`);
  const btns = [];
  if (!steps.length && !k.done && sample) btns.push(`<button class="btn ghost" data-break="${esc(k.id)}">Break down</button>`);
  if (!k.done) btns.push(`<button class="btn ghost" data-tomorrow="${esc(k.id)}">Move to tomorrow</button>`);
  btns.push(`<button class="btn ghost danger" data-deltask="${esc(k.id)}">Delete${steps.length ? ' with steps' : ''}</button>`);
  let lead, below = '', side = '';
  if (steps.length) {
    const d = steps.filter(x => x.done).length;
    const isFolded = folded.has(k.id);
    lead = `<span class="lead">${miniRing(k.done ? 1 : d / steps.length)}</span>`;
    side = `<span class="step-count">${d}/${steps.length}</span><button class="btn ghost fold${isFolded ? ' shut' : ''}" data-fold="${esc(k.id)}" aria-label="${isFolded ? 'Show steps' : 'Hide steps'}" aria-expanded="${!isFolded}">⌄</button>`;
    const nxt = steps.find(x => !x.done);
    below = isFolded ? (nxt ? `<div class="next-step">Next: ${esc(nxt.title)}</div>` : '') : `<div class="steps">${steps.map(stepRow).join('')}</div>`;
  } else {
    lead = `<input type="checkbox" class="chk" data-tick="${esc(k.id)}"${k.done ? ' checked' : ''} aria-label="Done: ${esc(k.title)}">`;
  }
  return `<div class="task item${k.done ? ' done' : ''}${steps.length ? ' grp' : ''}">
    <div class="row">${lead}
      <div class="tx"><span class="t">${esc(k.title)}</span>${meta.length ? `<span class="meta">${meta.join('<span>·</span>')}</span>` : ''}</div>
      <div class="acts">${actions}${side}${menu(btns)}</div>
    </div>${below}</div>`;
}

function listHTML(list, groupByProject) {
  if (!groupByProject) return list.map(k => row(k, { showProject: true })).join('');
  const rank = p => live().sort((a, b) => (a.lane === 'floor') - (b.lane === 'floor') || (a.order || 0) - (b.order || 0)).indexOf(p);
  const groups = new Map();
  for (const k of list) { if (!groups.has(k.projectId)) groups.set(k.projectId, []); groups.get(k.projectId).push(k); }
  return [...groups.entries()].sort((a, b) => rank(proj(a[0])) - rank(proj(b[0])))
    .map(([pid, ks]) => { const p = proj(pid); return `<div class="grp-h" style="--c:${laneColor(p)}">${esc(p?.name || '')}</div>` + ks.map(k => row(k)).join(''); }).join('');
}
const fmtShort = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
const targetDay = () => (selDay < today() ? today() : selDay);
const schedBtn = k => `<button class="btn mini" data-sched="${esc(k.id)}">+ ${esc(targetDay() === today() ? 'Today' : fmtShort(targetDay()))}</button>`;

function ringHTML(pct, total) {
  const C = 2 * Math.PI * 26, f = total ? pct / 100 : 0;
  return `<svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><circle class="bg" cx="32" cy="32" r="26"/><circle class="fg" cx="32" cy="32" r="26" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - f)}"/></svg><b>${total ? Math.round(f * 100) + '%' : '–'}</b>`;
}

/* ---------- render ---------- */
function render() {
  const t = today();
  const st = settings();
  $('today-label').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  // Day card
  const at = activeTasks();
  paintStrip($('strip'), at);
  $('day-title').textContent = dayName(selDay);
  $('day-sub').textContent = fmtDate(selDay);
  const list = onDay(at, selDay).sort(byOrder);
  const dp = dayProgress(at, selDay);
  $('ring').innerHTML = ringHTML(dp.pct, dp.total);
  $('ring-label').textContent = dp.total ? `${dp.done} of ${dp.total} done` : '';
  $('day-list').innerHTML = listHTML(list, true) ||
    `<p class="empty">${selDay < t ? 'Nothing was planned for this day.' : 'Nothing planned yet. Tap Plan my day, or add tasks from a project.'}</p>`;
  $('day-done').classList.toggle('on', selDay <= t && dayDone(at, selDay, t));
  const plan = st.plan && st.plan.date === selDay ? st.plan : null;
  $('plan-note').textContent = plan?.note || '';
  const sug = (plan?.maybe || []).map(id => S.tasks.find(k => k.id === id)).filter(k => k && !k.done && k.day !== selDay);
  $('suggest-sec').hidden = !sug.length;
  $('suggest').innerHTML = sug.map(k => row(k, { showProject: true, actions: schedBtn(k) })).join('');
  const early = selDay === t ? carryOver(at, t).sort(byOrder) : [];
  $('earlier').hidden = !early.length;
  $('earlier-h').textContent = `From earlier (${early.length})`;
  $('earlier-list').innerHTML = early.map(k => row(k, { showProject: true })).join('');
  const wk = [...Array(7)].map((_, i) => addDays(t, i - 6));
  $('week').innerHTML = wk.map(d => `<i class="${dayDone(at, d, t) ? 'on' : ''}" title="${esc(fmtShort(d))}"></i>`).join('') + `<span>${weekDone(at, t)} of 7 days done</span>`;
  $('plan-btn').hidden = !sample || selDay < t;
  $('plan-btn').textContent = selDay === t ? 'Plan my day' : `Plan ${dayName(selDay) === 'Tomorrow' ? 'tomorrow' : fmtShort(selDay)}`;

  // Income meter
  const ym = t.slice(0, 7);
  const fresh = newIncomeForMonth(S.income, ym);
  const rung = currentRung(st.ladder, t);
  $('meter-new').textContent = tk(fresh);
  $('meter-goal').textContent = `Target ${tk(rung.newIncome)} a month by ${fmtDate(rung.by)}`;
  $('meter-bar').style.width = Math.min(100, (fresh / rung.newIncome) * 100) + '%';
  $('meter-total').textContent = `With your ${tk(st.baseIncome)} base: ${tk(st.baseIncome + fresh)} this month. Family floor Tk 35,000–40,000.`;

  // Cards
  const order = p => (p.lane === 'floor' ? 1 : 0);
  const card = p => {
    const pr = progress(S.tasks, p.id);
    const n = nextTask(p.id);
    const left = onDay(projTasks(p.id), t).filter(k => !k.done).length;
    return `<button class="card" data-open="${esc(p.id)}" style="--c:${laneColor(p)}">
      <div class="row"><h3>${esc(p.name)}</h3><span class="pct">${pr.pct}%</span></div>
      <div class="bar"><i style="width:${pr.pct}%"></i></div>
      <div class="row"><span class="tag">${left ? left + ' for today' : p.status === 'active' ? 'Nothing for today' : esc(p.status)}</span><span class="tag">${pr.done}/${pr.total}</span></div>
      <div class="next">${n ? 'Next: <b>' + esc(n.title) + '</b>' : 'No open tasks'}</div></button>`;
  };
  const shown = live().sort((a, b) => order(a) - order(b) || (a.order || 0) - (b.order || 0));
  const shelf = S.projects.filter(p => p.status !== 'active');
  $('cards').innerHTML = shown.length ? shown.map(card).join('') : '<p class="muted">No projects yet. Add one, or ask Claude to set them up from your plans.</p>';
  $('shelf').innerHTML = shelf.map(card).join('');
  $('shelf-sum').textContent = `Finished and parked (${shelf.length})`;
  const used = live().filter(p => p.lane !== 'floor').length;
  $('slots').textContent = `${used} of 3 business slots in use.`;

  // Ideas
  const ideas = S.ideas.filter(i => i.status === 'parked').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  $('ideas').innerHTML = ideas.map(i => `<div class="idea"><span>${esc(i.text)}</span><button class="btn mini promote" data-promote="${esc(i.id)}">Start</button><button class="btn ghost" data-drop="${esc(i.id)}" aria-label="Drop idea">✕</button></div>`).join('') || '<p class="small muted">Empty. Good.</p>';

  // Income source + log
  const src = $('in-source');
  const keep = src.value;
  src.innerHTML = '<option value="akij">Akij salary</option>' + S.projects.filter(p => p.lane !== 'floor').map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('') + '<option value="other">Other</option>';
  if ([...src.options].some(o => o.value === keep)) src.value = keep;
  if (!$('in-date').value) $('in-date').value = t;
  const name = s => s === 'akij' ? 'Akij' : s === 'other' ? 'Other' : (proj(s)?.name || 'Removed project');
  $('income-log').innerHTML = [...S.income].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6)
    .map(e => `<div><span>${esc(fmtDate(e.date))} · ${esc(name(e.source))}${e.note ? ' · ' + esc(e.note) : ''}</span><span class="amt">${esc(tk(Number(e.amount) || 0))} <button class="btn ghost" data-delinc="${esc(e.id)}" aria-label="Delete entry">✕</button></span></div>`).join('');

  // Changes
  $('changes').innerHTML = [...S.changes].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 10)
    .map(c => `<div><span>${esc(c.text)}</span><span class="muted amt">${esc(String(c.at || '').slice(0, 10))}</span></div>`).join('') || '<p class="small muted">Nothing yet.</p>';

  renderPanel();
  centerStrips = false;
}

function renderPanel() {
  const p = openId && proj(openId);
  document.body.classList.toggle('open', !!p);
  $('panel').setAttribute('aria-hidden', p ? 'false' : 'true');
  if (!p) return;
  const t = today();
  $('panel').style.setProperty('--c', laneColor(p));
  $('p-name').textContent = p.name;
  const pr = progress(S.tasks, p.id);
  $('p-pct').textContent = pr.pct + '%';
  $('p-bar').style.width = pr.pct + '%';
  $('p-count').textContent = `${pr.done} of ${pr.total} steps done`;
  $('p-status').value = p.status;
  const mine = projTasks(p.id);
  paintStrip($('p-strip'), mine);
  $('p-day-title').textContent = `${dayName(selDay)} · ${fmtShort(selDay)}`;
  $('p-tasks').innerHTML = onDay(mine, selDay).sort(byOrder).map(k => row(k)).join('') || '<p class="empty">Nothing on this day. Add a task above, or pick one from Not scheduled.</p>';
  const early = selDay === t ? carryOver(mine, t).sort(byOrder) : [];
  $('p-earlier').hidden = !early.length;
  $('p-earlier-list').innerHTML = early.map(k => row(k)).join('');
  $('p-move-all').dataset.moveall = p.id;
  const un = unscheduled(mine).sort(byOrder);
  $('p-unsched-sum').textContent = `Not scheduled (${un.length})`;
  $('p-unsched').innerHTML = un.map(k => row(k, { actions: schedBtn(k) })).join('') || '<p class="small muted">Everything has a day.</p>';
}

/* ---------- actions ---------- */
let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 4000);
}

async function tick(id, done) {
  const k = S.tasks.find(x => x.id === id);
  if (!k) return;
  await write(() => store.put('tasks', id, { ...k, done, doneAt: done ? Date.now() : null, ...(done && !k.day ? { day: today() } : {}) }));
  if (k.parentId) {
    const parent = S.tasks.find(x => x.id === k.parentId);
    const sibs = S.tasks.filter(x => x.parentId === k.parentId).map(x => (x.id === id ? { ...x, done } : x));
    const all = sibs.every(x => x.done);
    if (parent && parent.done !== all) await write(() => store.put('tasks', parent.id, { ...parent, done: all, doneAt: all ? Date.now() : null }));
  }
}

async function setDay(ids, day) {
  for (const id of ids) {
    const k = S.tasks.find(x => x.id === id);
    if (k) await write(() => store.put('tasks', id, { ...k, day }));
  }
}

async function addTask(projectId, title, due, parentId, day, minutes) {
  const id = newId();
  const t = { projectId, title, done: false, due: due || null, createdAt: Date.now() };
  if (minutes) t.minutes = minutes;
  if (parentId) t.parentId = parentId;
  if (day) t.day = day;
  await write(() => store.put('tasks', id, t));
}

async function createProject(name, kind, extra = {}) {
  const lane = kind === 'floor' ? 'floor' : (extra.lane || 'other');
  const business = lane !== 'floor';
  const status = business && !canActivate(S.projects) ? 'parked' : 'active';
  const id = newId();
  await write(() => store.put('projects', id, { name, lane, status, order: S.projects.length, createdAt: Date.now() }));
  if (status === 'parked') toast('3 projects are already active, so this one is parked. Finish or park one to start it.');
  return id;
}

async function breakDown(id) {
  const k = S.tasks.find(x => x.id === id);
  if (!k || !sample) return;
  const p = proj(k.projectId);
  const btn = document.querySelector(`[data-break="${CSS.escape(id)}"]`);
  if (btn) { btn.disabled = true; btn.textContent = 'Thinking…'; }
  try {
    const raw = await sample.json(
      'Break this task into 3 to 6 small, concrete steps, in the order they should be done. Each step takes 60 minutes or less. ' +
      'Each title is at most 8 words, starts with a verb, and contains no times, days or durations; put the estimated minutes in "minutes". ' +
      'Reply as JSON: {"steps": [{"title": "...", "minutes": 30}]}.\n\n' +
      JSON.stringify({ project: p?.name, task: k.title, due: k.due || null }),
      { modelTier: 'quick' });
    const steps = cleanSteps(raw);
    if (!steps.length) { toast('Claude did not return usable steps. Try again.'); return; }
    for (const s of steps) await addTask(k.projectId, s.title, null, k.id, null, s.minutes);
    toast(`Split into ${steps.length} steps.`);
  } catch (e) {
    toast(e?.code === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : 'Could not break it down right now.');
  } finally { renderPanel(); }
}

async function planDay() {
  if (!sample) return;
  if (selDay < today()) return;
  if (!S.settingsReady || !store) { toast('Still loading your settings. Try again in a moment.'); return; }
  const day = selDay;
  const btn = $('plan-btn');
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Planning…';
  const at = activeTasks();
  const already = onDay(at, day).map(k => k.title);
  const t0 = today();
  const open = items(at).filter(k => !k.done && (!k.day || k.day < t0))
    .map(k => ({ id: k.id, title: k.title, project: proj(k.projectId)?.name, lane: proj(k.projectId)?.lane, due: k.due || null, day: k.day || null }));
  const [y, m, d] = day.split('-').map(Number);
  try {
    const raw = await sample.json(
      'You plan one day for a person in Dhaka who interns 8am to 7pm Sunday to Thursday (Friday and Saturday are free) and runs up to 3 small businesses. ' +
      'From the open tasks, choose at most 3 "must" tasks to put on this day and at most 2 "maybe" tasks. Tasks whose "day" is before "today" were missed: prefer them, then near deadlines, ' +
      'then small tasks that unblock bigger ones, and do not put all picks in one project. Count the tasks already on the day; on a weekday keep the day to about 2 hours in total. ' +
      'Use only ids from the list. Reply as JSON: {"must": [ids], "maybe": [ids], "note": "one short, warm sentence on why"}.\n\n' +
      JSON.stringify({ today: t0, day, weekday: new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long' }), alreadyOnThisDay: already, tasks: open }),
      { modelTier: 'default' });
    const plan = cleanPlan(raw, open);
    await setDay(plan.must, day);
    await write(() => store.setSettings({ ...settings(), plan: { date: day, must: plan.must, maybe: plan.maybe, note: plan.note } }));
  } catch (e) {
    toast(e?.code === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : 'Could not plan right now.');
  } finally { btn.disabled = false; btn.textContent = label; render(); }
}

/* ---------- events ---------- */
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.tick) tick(t.dataset.tick, t.checked);
});

document.addEventListener('click', e => {
  for (const m of document.querySelectorAll('details.more[open]')) if (!m.contains(e.target) || e.target.closest('.menu .btn')) m.open = false;
}, true);

document.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-open]');
  if (!b) return;
  const d = b.dataset;
  if (d.day) { selDay = d.day; render(); }
  else if (d.open) { openId = d.open; centerStrips = true; renderPanel(); centerStrips = false; }
  else if (d.sched) await setDay([d.sched], targetDay());
  else if (d.fold) { folded.has(d.fold) ? folded.delete(d.fold) : folded.add(d.fold); saveFolded(); render(); }
  else if (d.tomorrow) await setDay([d.tomorrow], addDays(today(), 1));
  else if (d.moveall) {
    const t = today();
    const pool = d.moveall === '*' ? activeTasks() : projTasks(d.moveall);
    await setDay(carryOver(pool, t).map(k => k.id), t);
  }
  else if (d.promote) {
    const idea = S.ideas.find(i => i.id === d.promote);
    if (!idea) return;
    if (!canActivate(S.projects)) { toast('3 projects are already active. Finish or park one before starting this idea.'); return; }
    await createProject(idea.text, 'business');
    await write(() => store.put('ideas', idea.id, { ...idea, status: 'promoted' }));
  } else if (d.drop) {
    const idea = S.ideas.find(i => i.id === d.drop);
    if (idea) await write(() => store.put('ideas', idea.id, { ...idea, status: 'dropped' }));
  } else if (d.deltask) {
    for (const k of S.tasks.filter(x => x.id === d.deltask || x.parentId === d.deltask)) await write(() => store.del('tasks', k.id));
  } else if (d.delinc) await write(() => store.del('income', d.delinc));
  else if (d.break) breakDown(d.break);
});

$('panel-close').onclick = () => { openId = null; renderPanel(); };
$('scrim').onclick = () => { openId = null; renderPanel(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') { openId = null; renderPanel(); $('np').classList.remove('on'); } });

$('nt-title').addEventListener('keydown', async e => {
  if (e.key !== 'Enter' || !openId) return;
  const title = e.target.value.trim();
  if (!title) return;
  e.target.value = '';
  await addTask(openId, title, $('nt-due').value || null, null, targetDay());
  $('nt-due').value = '';
});

$('p-status').onchange = async e => {
  const p = proj(openId);
  if (!p) return;
  const status = e.target.value;
  if (status === 'active' && p.lane !== 'floor' && p.status !== 'active' && !canActivate(S.projects)) {
    toast('3 projects are already active. Finish or park one first.');
    e.target.value = p.status;
    return;
  }
  await write(() => store.put('projects', p.id, { ...p, status }));
};

$('add-project').onclick = () => { $('np').classList.add('on'); $('np-name').value = ''; $('np-name').focus(); };
$('np-cancel').onclick = () => $('np').classList.remove('on');
$('np-save').onclick = async () => {
  const name = $('np-name').value.trim();
  if (!name) { $('np-name').focus(); return; }
  $('np').classList.remove('on');
  await createProject(name, $('np-kind').value);
};

$('idea-add').onclick = async () => {
  const text = $('idea-text').value.trim();
  if (!text) return;
  $('idea-text').value = '';
  await write(() => store.put('ideas', newId(), { text, status: 'parked', createdAt: Date.now() }));
};
$('idea-text').addEventListener('keydown', e => { if (e.key === 'Enter') $('idea-add').click(); });

$('in-save').onclick = async () => {
  const amount = Number($('in-amount').value);
  if (!(amount > 0)) { toast('Enter an amount above zero.'); return; }
  const entry = { date: $('in-date').value || today(), amount, source: $('in-source').value, note: $('in-note').value.trim() };
  $('in-amount').value = ''; $('in-note').value = '';
  await write(() => store.put('income', newId(), entry));
};

$('plan-btn').onclick = planDay;

/* ---------- start ---------- */
{
  const apply = snap => { S = { ...S, ...snap }; render(); };
  render();
  const hasRuntime = typeof window.claude === 'object' && window.claude && typeof window.claude.use === 'function';
  if (!hasRuntime) {
    store = localStore();
    $('sync').textContent = 'Preview mode: saved in this browser only.';
    store.watch(apply);
  } else {
    $('sync').textContent = 'Loading…';
    const timer = setTimeout(() => { $('sync').textContent = 'Still loading. Your data may be out of date.'; }, 10000);
    window.claude.use('db').then(db => {
      if (!db) {
        clearTimeout(timer);
        store = localStore();
        $('sync').textContent = 'Sign in to sync. Saved in this browser only for now.';
        store.watch(apply);
        return;
      }
      store = dbStore(db);
      store.watch(apply,
        err => { clearTimeout(timer); $('sync').textContent = 'Sync problem: ' + (err?.code || 'unknown'); },
        () => { clearTimeout(timer); $('sync').textContent = 'Synced'; });
    }).catch(err => {
      clearTimeout(timer);
      store = localStore();
      $('sync').textContent = 'Could not reach sync (' + (err?.code || 'error') + '). Saved in this browser only for now.';
      store.watch(apply);
    });
    window.claude.use('sample').then(s => { sample = s; render(); });
  }
}
