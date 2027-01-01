#!/usr/bin/env node
/* Rules and security test. Usage: node tools/test-server.mjs path/to/pack.json */
import fs from 'node:fs'; import assert from 'node:assert/strict';
import O from '../assets/engine.js'; import { createGame, makeAccount } from '../server/core.js'; import { memoryStore } from '../server/memory-store.js';
const src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (src.teams.length < 2) src.teams = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta'].map(id => { const t = structuredClone(src.teams[0]); t.id = id; t.name = 'Team ' + id; t.rounds.forEach(r => { r.title += ` [${id}]`; }); return t; });
let clock = Date.now(), n = 0; const store = memoryStore(), game = createGame({ O, store, now: () => clock });
const call = async (b, ip = '1') => { const r = await game.handle(b, ip); return { status: r.status, ...r.body }; };
const ok = (name, c) => { assert.ok(c, name); n++; console.log('ok  ' + name); };
const { created } = await game.loadPack(JSON.stringify(src));
await store.putAccount(await makeAccount('admin', 'admin', null, 'ADMIN')); await store.putAccount(await makeAccount('test', 'test', null, 'TEST'));
ok('one login per team, all passwords different', created.length === src.teams.length && new Set(created.map(c => c.password)).size === created.length);
const signin = async (u, p) => (await call({ action: 'login', user: u, password: p })).token;
const T = await Promise.all(created.map(c => signin(c.user, c.password))), A = await signin('admin', 'ADMIN'), X = await signin('test', 'test');
ok('password ignores case and hyphens', !!(await signin(created[0].user.toUpperCase() + ' ', created[0].password.toLowerCase().replace(/-/g, ' '))));
ok('wrong password refused', (await call({ action: 'login', user: created[0].user, password: 'x' })).status === 401);
ok("another team's password refused", (await call({ action: 'login', user: created[0].user, password: created[1].password })).status === 401);
ok('unknown user gets the same answer', (await call({ action: 'login', user: 'nobody', password: 'x' })).error.message === (await call({ action: 'login', user: created[1].user, password: 'x' })).error.message);
for (let i = 0; i < 10; i++) await call({ action: 'login', user: 'admin', password: 'guess' + i }, '9');
ok('guessing is blocked after 10 tries', (await call({ action: 'login', user: 'admin', password: 'ADMIN' }, '9')).status === 429);
ok('no token, no data', (await call({ action: 'state' })).status === 401 && (await call({ action: 'overview', token: 'f'.repeat(64) })).status === 401);
ok('closed event cannot be started', (await call({ action: 'start', token: T[0] })).error.code === 'closed');
ok('closed event hides the plan analysis', (await call({ action: 'state', token: T[0], full: true })).team.analysis === null);
for (const action of ['overview', 'open', 'reveal', 'reset', 'resetAll', 'password', 'pack']) assert.equal((await call({ action, token: T[0], team: 'x', value: true })).status, 400);
ok('teams cannot use organiser actions', !(await store.getSettings()).open);
await call({ action: 'open', token: A, value: true });
const secret = /"(why|points|upTo|bands|answer|tolerance|working|calc|passMark|strong|recovery|kpi)":/;
let s = await call({ action: 'start', token: T[0], as: src.teams[1].id, full: true });
ok('a team asking for another team still gets its own', s.team.id === src.teams[0].id);
ok('an open round holds no answers, points or future rounds', !secret.test(JSON.stringify(s.run)) && !src.teams[0].rounds.slice(1).some(r => JSON.stringify(s).includes(JSON.stringify(r.scenario).slice(1, -1))));
ok('no other team is mentioned', !src.teams.slice(1).some(t => JSON.stringify(s).includes(t.name)));
const best = r => { const m = O.input(r, 'mcq'), sl = O.input(r, 'slider'), i = sl.bands.findIndex(b => b.points === 5), b = O.input(r, 'blank'); return { mcq: m.options.find(o => o.points === 6).id, slider: sl.bands[i].upTo, blank: String(b.answer) }; };
const start = s.run.round.deadline;
s = await call({ action: 'start', token: T[0] }); ok('starting twice does not restart the clock', s.run.round.deadline === start);
ok('locking with gaps is refused', (await call({ action: 'lock', token: T[0], n: 1, ans: { mcq: 'A' } })).error.code === 'incomplete');
await call({ action: 'draft', token: T[0], n: 1, ans: { mcq: 'C', slider: 9999, blank: '36' } });
s = await call({ action: 'state', token: T[0] }); ok('drafts are saved, impossible slider values are dropped', s.run.ans.mcq === 'C' && s.run.ans.slider === null);
clock += src.teams[0].rounds[0].timeLimitSec * 1000 + 5000;
s = await call({ action: 'state', token: T[0] }); ok('time out is enforced by the server using the saved draft', s.run.step === 'reveal' && s.run.hist[0].timedOut && s.run.hist[0].mcq.id === 'C');
const before = JSON.stringify(s.run.hist); s = await call({ action: 'lock', token: T[0], n: 1, ans: best(src.teams[0].rounds[0]) });
ok('answers cannot be changed after the round', JSON.stringify(s.run.hist) === before);
/* all other teams play at once, each request sent twice as if two teammates clicked together */
await Promise.all(T.slice(1).map(async (token, i) => {
  const team = src.teams[i + 1]; let id = team.start, [st] = await Promise.all([call({ action: 'start', token }), call({ action: 'start', token })]);
  for (let k = 1; k <= 5; k++) {
    const r = team.rounds.find(x => x.id === id); assert.equal(st.run.round.title, r.title); assert.ok(!secret.test(JSON.stringify(st.run.round)));
    const both = await Promise.all([1, 2].map(() => call({ action: 'lock', token, n: k, ans: best(r) }))); st = both[0];
    assert.equal(both[1].run.hist.length, k); assert.equal(st.run.hist[k - 1].total, 14); id = r.next && r.next.strong;
    [st] = await Promise.all([call({ action: 'next', token, n: k }), call({ action: 'next', token, n: k })]);
  }
  assert.equal(st.run.result.total, 100); assert.equal(st.run.step, 'final');
  assert.equal((await call({ action: 'replay', token })).status, 403); assert.equal((await call({ action: 'start', token })).run.step, 'final');
}));
ok('every other team plays its own five rounds at once and best play scores 100', true); ok('a second attempt is refused', true);
let o = await call({ action: 'overview', token: A }); ok('organiser sees every team', o.teams.length === src.teams.length && o.board.length === src.teams.length - 1);
ok('teams see no leaderboard until it is revealed', !(await call({ action: 'state', token: T[1] })).board);
await call({ action: 'reveal', token: A, value: true }); s = await call({ action: 'state', token: T[1] }); ok('revealed leaderboard marks your own team only', s.board.filter(b => b.you).length === 1);
await call({ action: 'start', token: X, as: src.teams[1].id }); o = await call({ action: 'overview', token: A });
ok('test runs never touch real results', o.board.length === src.teams.length - 1); await call({ action: 'replay', token: X, as: src.teams[1].id }); ok('test login can replay', (await call({ action: 'start', token: X, as: src.teams[1].id })).run.hist.length === 0);
await call({ action: 'open', token: A, value: false }); const changed = structuredClone(src); changed.teams[1].rounds[0].title = 'x';
const flip = v => Array.isArray(v) ? v.map(flip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, flip(x)])) : v;
await store.setPack(flip(await store.getPack())); await store.setSettings({ packVersion: 'reordered' });   // the real database returns fields in its own order
ok('a file cannot change simulations already played', (await call({ action: 'pack', token: A, text: JSON.stringify(changed) })).error.code === 'played');
const more = structuredClone(src); more.teams.push({ ...structuredClone(src.teams[0]), id: 'late', name: 'Late team' });
const added = await call({ action: 'pack', token: A, text: JSON.stringify(more) }); ok('a late team can be added with its own login', added.created.length === 1 && added.board.length === src.teams.length - 1);
const np = await call({ action: 'password', token: A, team: src.teams[1].id }); ok('a new password signs the old one out', (await call({ action: 'state', token: T[1] })).status === 401 && !!(await signin(np.user, np.password)));
await call({ action: 'reset', token: A, team: src.teams[2].id }); o = await call({ action: 'overview', token: A }); ok('reset clears one team only', o.board.length === src.teams.length - 2);
console.log(`\n${n} checks passed`);
