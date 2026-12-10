import { test } from 'node:test';
import assert from 'node:assert/strict';
import { progress, newIncomeForMonth, currentRung, canActivate, cleanPlan, localDate, cleanSteps } from '../logic.js';

const LADDER = [
  { by: '2027-03-31', newIncome: 15000 },
  { by: '2027-06-30', newIncome: 40000 },
  { by: '2027-09-30', newIncome: 100000 },
];

test('progress counts done over total for a project', () => {
  const tasks = [
    { id: '1', projectId: 'p', done: true }, { id: '2', projectId: 'p', done: true },
    { id: '3', projectId: 'p', done: false }, { id: '4', projectId: 'p', done: false },
    { id: '5', projectId: 'other', done: true },
  ];
  assert.deepEqual(progress(tasks, 'p'), { done: 2, total: 4, pct: 50 });
});

test('progress of a project with no tasks is 0, not NaN', () => {
  assert.deepEqual(progress([], 'p'), { done: 0, total: 0, pct: 0 });
});

test('progress counts only leaf tasks once a task is broken down', () => {
  const tasks = [
    { id: 'big', projectId: 'p', done: false },
    { id: 's1', projectId: 'p', parentId: 'big', done: true },
    { id: 's2', projectId: 'p', parentId: 'big', done: false },
    { id: 'x', projectId: 'p', done: true },
  ];
  assert.deepEqual(progress(tasks, 'p'), { done: 2, total: 3, pct: 67 });
});

test('new income for a month excludes Akij and other months', () => {
  const income = [
    { date: '2026-12-05', amount: 5000, source: 'uthon' },
    { date: '2026-12-01', amount: 10000, source: 'akij' },
    { date: '2026-11-30', amount: 3000, source: 'academy' },
  ];
  assert.equal(newIncomeForMonth(income, '2026-12'), 5000);
});

test('current rung is the first target not yet passed', () => {
  assert.equal(currentRung(LADDER, '2026-12-10').newIncome, 15000);
  assert.equal(currentRung(LADDER, '2027-04-01').newIncome, 40000);
  assert.equal(currentRung(LADDER, '2028-01-01').newIncome, 100000);
});

test('cannot activate a 4th business project; floor does not count', () => {
  const p = (lane, status = 'active') => ({ lane, status });
  assert.equal(canActivate([p('uthon'), p('academy'), p('marginbird'), p('floor')]), false);
  assert.equal(canActivate([p('uthon'), p('academy'), p('floor'), p('marginbird', 'parked')]), true);
});

test('cleanPlan keeps only real open tasks, dedupes and caps 3 must / 2 maybe', () => {
  const tasks = 'abcdefg'.split('').map(id => ({ id, done: id === 'd' }));
  const out = cleanPlan({ must: ['a', 'a', 'zz', 'b', 'c', 'd'], maybe: ['b', 'e', 'f', 'g'], note: 'hi' }, tasks);
  assert.deepEqual(out, { must: ['a', 'b', 'c'], maybe: ['e', 'f'], note: 'hi' });
});

test('cleanPlan survives junk from Claude', () => {
  assert.deepEqual(cleanPlan(null, []), { must: [], maybe: [], note: '' });
  assert.deepEqual(cleanPlan({ must: 'a', maybe: [1, null] }, [{ id: 'a', done: false }]), { must: [], maybe: [], note: '' });
});

test('cleanSteps returns 1 to 8 trimmed non-empty titles', () => {
  assert.deepEqual(cleanSteps({ steps: [' Call workshop ', '', 42, 'Get quote'] }), ['Call workshop', 'Get quote']);
  assert.equal(cleanSteps({ steps: Array(12).fill('x') }).length, 8);
  assert.deepEqual(cleanSteps('nope'), []);
});

test('localDate uses local calendar date', () => {
  assert.equal(localDate(new Date(2026, 11, 10, 23, 30)), '2026-12-10');
});
