import { progress, leafTasks, newIncomeForMonth, currentRung, canActivate, cleanPlan, cleanSteps, localDate } from './logic.js';

const COLLS = ['projects', 'tasks', 'income', 'ideas', 'changes'];
const DEFAULT_SETTINGS = {
  baseIncome: 10000,
  ladder: [
    { by: '2027-03-31', newIncome: 15000 },
    { by: '2027-06-30', newIncome: 40000 },
    { by: '2027-09-30', newIncome: 100000 },
  ],
};
const LANE_COLORS = { uthon: '#B4573A', academy: '#3B8EE0', marginbird: '#2E46E6', floor: '#6b7a86' };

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
const laneColor = p => LANE_COLORS[p?.lane] || '#00a862';
const today = () => localDate();
const live = () => S.projects.filter(p => p.status === 'active');

function nextTask(pid) {
  return leafTasks(S.tasks, pid).filter(t => !t.done)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt || 0) - (b.createdAt || 0))[0];
}

/* ---------- render ---------- */
function render() {
  const t = today();
  $('today-label').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  // Income meter
  const st = settings();
  const ym = t.slice(0, 7);
  const fresh = newIncomeForMonth(S.income, ym);
  const rung = currentRung(st.ladder, t);
  $('meter-new').textContent = tk(fresh) + ' new this month';
  $('meter-goal').textContent = `target ${tk(rung.newIncome)} a month by ${fmtDate(rung.by)}`;
  $('meter-bar').style.width = Math.min(100, (fresh / rung.newIncome) * 100) + '%';
  $('meter-total').textContent = `With your ${tk(st.baseIncome)} base: ${tk(st.baseIncome + fresh)} this month. Family floor Tk 35,000–40,000.`;

  // Today
  const plan = st.plan && st.plan.date === t ? st.plan : null;
  const item = id => {
    const k = S.tasks.find(x => x.id === id);
    if (!k) return '';
    const p = proj(k.projectId);
    const parent = S.tasks.some(c => c.parentId === k.id);
    return `<label class="item${k.done ? ' done' : ''}"><input type="checkbox" data-tick="${esc(k.id)}"${k.done ? ' checked' : ''}${parent ? ' disabled' : ''}><span><span class="t">${esc(k.title)}</span><br><span class="lane-dot">${esc(p?.name || '')}</span></span></label>`;
  };
  $('must').innerHTML = plan && plan.must.length ? plan.must.map(item).join('') : '<p class="small muted">No plan yet for today. Tap Plan my day, or pick from your projects.</p>';
  $('maybe').innerHTML = plan && plan.maybe.length ? plan.maybe.map(item).join('') : '<p class="small muted">Nothing extra.</p>';
  $('plan-note').textContent = plan?.note || '';

  // Cards
  const order = p => (p.lane === 'floor' ? 1 : 0);
  const card = p => {
    const pr = progress(S.tasks, p.id);
    const n = nextTask(p.id);
    return `<button class="card" data-open="${esc(p.id)}" style="--c:${laneColor(p)}">
      <div class="row"><h3>${esc(p.name)}</h3><span class="pct">${pr.pct}%</span></div>
      <div class="bar"><i style="width:${pr.pct}%"></i></div>
      <div class="row"><span class="tag">${p.lane === 'floor' ? 'Floor' : 'Business'} · ${esc(p.status)}</span><span class="tag">${pr.done}/${pr.total} done</span></div>
      <div class="next">${n ? 'Next: <b>' + esc(n.title) + '</b>' : 'No open tasks'}</div></button>`;
  };
  const shown = S.projects.filter(p => p.status === 'active').sort((a, b) => order(a) - order(b) || (a.order || 0) - (b.order || 0));
  const shelf = S.projects.filter(p => p.status !== 'active');
  $('cards').innerHTML = shown.length ? shown.map(card).join('') : '<p class="muted">No projects yet. Add one, or ask Claude to set them up from your plans.</p>';
  $('shelf').innerHTML = shelf.map(card).join('');
  $('shelf-sum').textContent = `Finished and parked (${shelf.length})`;
  const used = live().filter(p => p.lane !== 'floor').length;
  $('slots').textContent = `${used} of 3 business slots in use.`;

  // Ideas
  const ideas = S.ideas.filter(i => i.status === 'parked').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  $('ideas').innerHTML = ideas.map(i => `<div class="idea"><span>${esc(i.text)}</span><button class="btn ghost promote" data-promote="${esc(i.id)}">Start</button><button class="btn ghost" data-drop="${esc(i.id)}" aria-label="Drop idea">✕</button></div>`).join('') || '<p class="small muted">Empty. Good.</p>';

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
}

function renderPanel() {
  const p = openId && proj(openId);
  document.body.classList.toggle('open', !!p);
  $('panel').setAttribute('aria-hidden', p ? 'false' : 'true');
  if (!p) return;
  $('panel').style.setProperty('--c', laneColor(p));
  $('p-name').textContent = p.name;
  const pr = progress(S.tasks, p.id);
  $('p-pct').textContent = pr.pct + '%';
  $('p-bar').style.width = pr.pct + '%';
  $('p-count').textContent = `${pr.done} of ${pr.total} steps done`;
  $('p-status').value = p.status;
  const mine = S.tasks.filter(x => x.projectId === p.id);
  const byOrder = (a, b) => Number(a.done) - Number(b.done) || (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt || 0) - (b.createdAt || 0);
  const kids = id => mine.filter(x => x.parentId === id).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const t = today();
  const row = (k, sub) => {
    const ch = kids(k.id);
    const late = k.due && !k.done && k.due < t;
    const extra = ch.length ? ` <span class="due">${ch.filter(c => c.done).length}/${ch.length}</span>` : '';
    return `<div class="task${sub ? ' sub' : ''}${k.done ? ' done' : ''}">
      <input type="checkbox" data-tick="${esc(k.id)}"${k.done ? ' checked' : ''}${ch.length ? ' disabled title="Ticks itself when its steps are done"' : ''} aria-label="Done">
      <span class="t">${esc(k.title)}${extra}${k.due ? ` <span class="due${late ? ' late' : ''}">${esc(fmtDate(k.due))}</span>` : ''}</span>
      ${!sub && !ch.length && !k.done && sample ? `<button class="btn ghost" data-break="${esc(k.id)}">Break down</button>` : ''}
      <button class="btn ghost" data-deltask="${esc(k.id)}" aria-label="Delete task">✕</button></div>` + ch.map(c => row(c, true)).join('');
  };
  $('p-tasks').innerHTML = mine.filter(x => !x.parentId).sort(byOrder).map(k => row(k, false)).join('') || '<p class="small muted">No tasks yet. Add the first step above.</p>';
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
  await write(() => store.put('tasks', id, { ...k, done, doneAt: done ? Date.now() : null }));
  if (k.parentId) {
    const parent = S.tasks.find(x => x.id === k.parentId);
    const sibs = S.tasks.filter(x => x.parentId === k.parentId).map(x => (x.id === id ? { ...x, done } : x));
    const all = sibs.every(x => x.done);
    if (parent && parent.done !== all) await write(() => store.put('tasks', parent.id, { ...parent, done: all, doneAt: all ? Date.now() : null }));
  }
}

async function addTask(projectId, title, due, parentId) {
  const id = newId();
  const t = { projectId, title, done: false, due: due || null, createdAt: Date.now() };
  if (parentId) t.parentId = parentId;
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
      'Break this task into 3 to 6 small, concrete steps. Each step should take 60 minutes or less and start with a verb. ' +
      'The person works an internship 8am to 7pm Sunday to Thursday in Dhaka, so steps should fit an evening or a weekend block. ' +
      'Reply as JSON: {"steps": ["..."]}.\n\n' +
      JSON.stringify({ project: p?.name, task: k.title, due: k.due || null }),
      { modelTier: 'quick' });
    const steps = cleanSteps(raw);
    if (!steps.length) { toast('Claude did not return usable steps. Try again.'); return; }
    for (const s of steps) await addTask(k.projectId, s, null, k.id);
    toast(`Split into ${steps.length} steps.`);
  } catch (e) {
    toast(e?.code === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : 'Could not break it down right now.');
  } finally { renderPanel(); }
}

async function planDay() {
  if (!sample) return;
  if (!S.settingsReady || !store) { toast('Still loading your settings. Try again in a moment.'); return; }
  const btn = $('plan-btn');
  btn.disabled = true; btn.textContent = 'Planning…';
  const open = S.tasks.filter(k => !k.done && !S.tasks.some(c => c.parentId === k.id))
    .filter(k => proj(k.projectId)?.status === 'active')
    .map(k => ({ id: k.id, title: k.title, project: proj(k.projectId)?.name, lane: proj(k.projectId)?.lane, due: k.due || null }));
  try {
    const raw = await sample.json(
      'You plan one day for a person in Dhaka who interns 8am to 7pm Sunday to Thursday (Friday and Saturday are free) and runs up to 3 small businesses. ' +
      'From the open tasks, choose at most 3 "must" tasks and at most 2 "maybe" tasks for today. Prefer overdue and soon-due tasks, ' +
      'small tasks that unblock bigger ones, and do not put all picks in one project. On a weekday keep the total to about 2 hours. ' +
      'Use only ids from the list. Reply as JSON: {"must": [ids], "maybe": [ids], "note": "one short sentence on why"}.\n\n' +
      JSON.stringify({ today: today(), weekday: new Date().toLocaleDateString('en-GB', { weekday: 'long' }), tasks: open }),
      { modelTier: 'default' });
    const plan = { ...cleanPlan(raw, open), date: today() };
    await write(() => store.setSettings({ ...settings(), plan }));
  } catch (e) {
    toast(e?.code === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : 'Could not plan right now.');
  } finally { btn.disabled = false; btn.textContent = 'Plan my day'; }
}

/* ---------- events ---------- */
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.tick) tick(t.dataset.tick, t.checked);
});

document.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-open]');
  if (!b) return;
  const d = b.dataset;
  if (d.open) { openId = d.open; renderPanel(); $('nt-title').focus(); }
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
  await addTask(openId, title, $('nt-due').value || null);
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
    window.claude.use('sample').then(s => { sample = s; $('plan-btn').hidden = !s; renderPanel(); });
  }
}
