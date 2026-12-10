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

test('cleanSteps returns at most 6 trimmed non-empty steps', () => {
  assert.deepEqual(cleanSteps({ steps: [' Call workshop ', '', 42, 'Get quote'] }), [{ title: 'Call workshop', minutes: null }, { title: 'Get quote', minutes: null }]);
  assert.equal(cleanSteps({ steps: Array(12).fill('x') }).length, 6);
  assert.deepEqual(cleanSteps('nope'), []);
});

test('localDate uses local calendar date', () => {
  assert.equal(localDate(new Date(2026, 11, 10, 23, 30)), '2026-12-10');
});

import { addDays, stripDays, onDay, missedCount, dayDone, carryOver, unscheduled, weekDone, stepsOf, dayProgress } from '../logic.js';

const T = '2026-12-10';
const D = [
  { id: 'big', projectId: 'p', done: false, day: '2026-12-08' },
  { id: 's1', projectId: 'p', parentId: 'big', done: false, day: '2026-12-08' },
  { id: 's2', projectId: 'p', parentId: 'big', done: true, day: '2026-12-09' },
  { id: 'y', projectId: 'p', done: false, day: '2026-12-08' },
  { id: 't1', projectId: 'p', done: false, day: T },
  { id: 'n', projectId: 'p', done: false },
  { id: 'nd', projectId: 'p', done: true },
  { id: 'f', projectId: 'p', done: false, day: '2026-12-12', due: '2026-12-20' },
];

test('addDays crosses month and year', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
});

test('stripDays lists dates around today in order', () => {
  assert.deepEqual(stripDays(T, 1, 1), ['2026-12-09', T, '2026-12-11']);
});

test('onDay lists a broken-down task once, as one item; steps follow it', () => {
  assert.deepEqual(onDay(D, '2026-12-08').map(t => t.id), ['big', 'y']);
  assert.deepEqual(onDay(D, '2026-12-09').map(t => t.id), []);
  assert.deepEqual(stepsOf(D, 'big').map(t => t.id), ['s1', 's2']);
});

test('dayProgress gives partial credit for steps done', () => {
  // big: 1 of 2 steps (0.5), y: 0 -> 0.5 of 2 items, 0 fully done
  assert.deepEqual(dayProgress(D, '2026-12-08'), { done: 0, total: 2, pct: 25 });
  assert.deepEqual(dayProgress([], '2026-12-08'), { done: 0, total: 0, pct: 0 });
});

test('missedCount counts undone past tasks only', () => {
  assert.equal(missedCount(D, '2026-12-08', T), 2);
  assert.equal(missedCount(D, T, T), 0);
  assert.equal(missedCount(D, '2026-12-12', T), 0);
});

test('dayDone needs tasks, all done, not in the future', () => {
  assert.equal(dayDone([{ id: 'a', day: '2026-12-09', done: true }], '2026-12-09', T), true);
  assert.equal(dayDone(D, '2026-12-09', T), false);
  assert.equal(dayDone(D, '2026-12-08', T), false);
  assert.equal(dayDone(D, '2026-12-07', T), false);
  assert.equal(dayDone([{ id: 'a', day: '2026-12-12', done: true }], '2026-12-12', T), false);
});

test('carryOver is undone leaves from past days', () => {
  assert.deepEqual(carryOver(D, T).map(t => t.id), ['big', 'y']);
});

test('unscheduled is undone items with no day', () => {
  assert.deepEqual(unscheduled(D).map(t => t.id), ['n']);
});

test('weekDone counts fully done days in the last 7', () => {
  const tasks = [
    { id: 'a', day: '2026-12-04', done: true }, { id: 'b', day: '2026-12-09', done: true },
    { id: 'c', day: '2026-12-03', done: true }, { id: 'd', day: '2026-12-08', done: false },
  ];
  assert.equal(weekDone(tasks, T), 2);
});

test('cleanSteps accepts short step objects with minutes', () => {
  assert.deepEqual(cleanSteps({ steps: [{ title: ' Draft flyer text ', minutes: 60 }, { title: '' }, 'Call Rafi', { title: 'Pin flyers', minutes: 'x' }, 5] }),
    [{ title: 'Draft flyer text', minutes: 60 }, { title: 'Call Rafi', minutes: null }, { title: 'Pin flyers', minutes: null }]);
});
