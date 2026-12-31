/* Product Odyssey game server. Runs unchanged in Supabase Edge Functions and in Node (tools/dev-server.mjs).
   It never sends a browser an unplayed round, a point value, a slider band or a correct answer before lock-in.
   `store` hides the database; `O` is assets/engine.js. */
const GRACE = 2500;                 // ms allowed for a lock-in sent just before the clock ended
const SESSION = 7 * 864e5;
const LOGIN_WINDOW = 5 * 60e3, LOGIN_MAX = 10;
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const enc = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
const fail = (status, code, message, extra) => Object.assign(new Error(message), { status, code, extra, expected: true });
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

export function randomCode(groups = 3, size = 4) {
  let out = '';
  while (out.length < groups * size) for (const x of crypto.getRandomValues(new Uint8Array(32))) {
    if (x < ALPHABET.length * 8 && out.length < groups * size) out += ALPHABET[x % ALPHABET.length];
  }
  return out.match(new RegExp(`.{${size}}`, 'g')).join('-');
}
/* Passwords ignore case, spaces and hyphens, so they are easy to type on a phone. */
const tidyPassword = p => String(p ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const tidyUser = u => String(u ?? '').trim().toLowerCase().slice(0, 60);
async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(tidyPassword(password)), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: 100000 }, key, 256));
}
const sha = async t => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
function same(a, b) { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length); return d === 0; }
export async function makeAccount(user, role, teamId, password) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { user: tidyUser(user), role, team: teamId || null, salt, hash: await hashPassword(password, salt) };
}

export function createGame({ O, store, now = () => Date.now() }) {
  let cached = { version: null, pack: null };
  async function context() {
    const settings = await store.getSettings();
    if (!settings.packVersion) throw fail(503, 'no_pack', 'The simulations have not been loaded yet.');
    if (cached.version !== settings.packVersion) cached = { version: settings.packVersion, pack: await store.getPack() };
    return { settings, pack: cached.pack };
  }

  /* ---------- sign in ---------- */
  async function login({ user, password }, ip) {
    const id = tidyUser(user), key = `login:${id}:${ip}`, t = now();
    if (await store.hit(key, LOGIN_WINDOW, t) > LOGIN_MAX) throw fail(429, 'slow_down', 'Too many attempts. Wait five minutes, then try again.');
    const acc = id ? await store.getAccount(id) : null;
    const hash = await hashPassword(password, acc ? acc.salt : '00'.repeat(16));   // same work for unknown users
    if (!acc || !same(hash, acc.hash)) throw fail(401, 'bad_login', 'That user ID and password do not match. Check both and try again.');
    await store.clearHits(key);
    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    await store.putSession({ hash: await sha(token), user: acc.user, expires: t + SESSION });
    return { token, role: acc.role };
  }
  async function identify(token) {
    const s = typeof token === 'string' && token.length === 64 ? await store.getSession(await sha(token)) : null;
    const acc = s && s.expires > now() ? await store.getAccount(s.user) : null;
    if (!acc) throw fail(401, 'signed_out', 'You have been signed out. Sign in again to carry on.');
    if (!acc.seen || now() - acc.seen > 20e3) await store.touch(acc.user, now());
    return acc;
  }

  /* ---------- playing ---------- */
  const roundOf = (team, id) => team.rounds.find(r => r.id === id);
  function cleanAnswers(round, a) {
    const m = O.input(round, 'mcq'), s = O.input(round, 'slider'), x = isObj(a) ? a : {};
    const v = x.slider, n = (v - s.min) / s.step;
    return {
      mcq: m.options.some(o => o.id === x.mcq) ? x.mcq : null,
      slider: typeof v === 'number' && v >= s.min - 1e-9 && v <= s.max + 1e-9 && Math.abs(n - Math.round(n)) < 1e-6 ? v : null,
      blank: typeof x.blank === 'string' ? x.blank.slice(0, 20) : ''
    };
  }
  function open(run, team, id) {
    const t = now(), q = roundOf(team, id);
    return { ...run, step: 'round', rid: id, startedAt: t, deadline: t + q.timeLimitSec * 1000, ans: { mcq: null, slider: null, blank: '' } };
  }
  function score(pack, team, run, timedOut) {
    const q = roundOf(team, run.rid), limit = q.timeLimitSec * 1000, s = O.input(q, 'slider'), b = O.input(q, 'blank');
    const x = O.scoreRound(q, run.ans), nx = O.nextRound(q, x.total), vals = O.applyDelta(run.vals, x.delta);
    const entry = {
      id: q.id, week: q.week || '', title: q.title, version: run.version, timedOut, points: x.points, total: x.total,
      timeMs: timedOut ? limit : Math.min(limit, Math.max(0, now() - run.startedAt)), before: run.vals, after: vals, delta: x.delta,
      mcq: x.option && { id: x.option.id, text: x.option.text, why: x.option.why, kpi: x.option.kpi || {} },
      slider: x.band && { value: run.ans.slider, unit: s.unit, why: x.band.why, kpi: x.band.kpi || {} },
      blank: { given: x.blankValue, right: x.blankRight, answer: b.answer, unit: b.unit, working: b.working }, next: nx
    };
    const out = { step: 'reveal', hist: [...run.hist, entry], vals, version: run.version };
    if (!nx) {
      const pts = out.hist.reduce((a, h) => a + h.total, 0);
      out.result = { ...O.finalScore(pack, pts, vals), points: pts, timeMs: out.hist.reduce((a, h) => a + h.timeMs, 0), at: new Date(now()).toISOString() };
    }
    return out;
  }
  const overdue = run => run && run.step === 'round' && now() > run.deadline + GRACE;
  /* Load, change and save one run. If another device saved first, start again from its version. */
  async function change(key, pack, team, fn) {
    for (let i = 0; i < 6; i++) {
      const row = await store.getRun(key);
      let run = row ? row.data : null, dirty = false;
      if (overdue(run)) { run = score(pack, team, run, true); dirty = true; }
      const next = fn ? fn(run) : undefined;
      if (next !== undefined) { run = next; dirty = true; }
      if (!dirty) return run;
      if (await store.saveRun(key, run, row ? row.version : null)) return run;
    }
    throw fail(409, 'busy', 'Another device is saving for this team. Try again.');
  }

  /* ---------- what a team may see ---------- */
  const kpiView = k => ({ id: k.id, label: k.label, short: k.short, category: k.category, unit: k.unit, decimals: k.decimals, baseline: k.baseline, target: k.target, weight: k.weight });
  function runView(pack, team, run) {
    if (!run) return null;
    const { rounds } = O.settings(pack);
    const v = {
      step: run.step, version: run.version, vals: run.vals, result: run.result || null, rounds,
      hist: run.hist.map(({ id, next, ...h }) => ({ ...h, next: next && { version: next.version, week: roundOf(team, next.id).week, seconds: roundOf(team, next.id).timeLimitSec } }))
    };
    if (run.step === 'round') {
      const q = roundOf(team, run.rid), m = O.input(q, 'mcq'), s = O.input(q, 'slider'), b = O.input(q, 'blank');
      v.round = {
        n: run.hist.length + 1, week: q.week, title: q.title, scenario: q.scenario, data: q.data || [], seconds: q.timeLimitSec, deadline: run.deadline,
        mcq: { prompt: m.prompt, options: m.options.map(o => ({ id: o.id, text: o.text })) },
        slider: { prompt: s.prompt, min: s.min, max: s.max, step: s.step, unit: s.unit }, blank: { prompt: b.prompt, unit: b.unit }
      };
      v.ans = run.ans;
    }
    if (run.result) v.grade = [...(pack.grades || [])].sort((a, b) => b.min - a.min).find(g => run.result.total >= g.min) || null;
    return v;
  }
  async function board(pack) {
    const rows = (await store.listRuns()).filter(r => r.key.startsWith('team:') && r.data.result);
    return O.rank(rows.map(r => ({ id: r.key.slice(5), ...r.data.result })))
      .map(r => ({ rank: r.rank, name: (pack.teams.find(t => t.id === r.id) || {}).name, id: r.id, total: r.total, decision: r.decision, health: r.health, timeMs: r.timeMs })).filter(r => r.name);
  }
  async function view(acc, { pack, settings }, team, run, full) {
    const live = settings.open || acc.role === 'test';
    const out = { now: now(), role: acc.role, open: live, revealed: settings.revealed, packVersion: settings.packVersion, run: runView(pack, team, run) };
    if (settings.revealed && acc.role === 'team') out.board = (await board(pack)).map(({ id, ...r }) => ({ ...r, you: id === team.id }));
    if (full) Object.assign(out, {
      title: pack.title, event: pack.event, scoring: O.settings(pack), kpis: pack.kpis.map(kpiView), case: pack.case, firstRound: roundOf(team, team.start).timeLimitSec,
      team: { id: team.id, name: team.name, deck: team.deck, thesis: live ? team.thesis : '', northStar: live ? team.northStar : '', analysis: live ? team.analysis : null },
      teams: acc.role === 'test' ? pack.teams.map(t => ({ id: t.id, name: t.name })) : undefined
    });
    return out;
  }

  async function play(acc, body) {
    const ctx = await context(), { pack, settings } = ctx, test = acc.role === 'test';
    const team = pack.teams.find(t => t.id === (test ? body.as : acc.team)) || (test ? pack.teams[0] : null);   // a team can never name another team
    if (!team) throw fail(403, 'no_team', 'This login has no simulation yet. Ask the ProdX team.');
    const key = (test ? 'test:' : 'team:') + team.id;
    const mayPlay = () => { if (!settings.open && !test) throw fail(403, 'closed', 'The simulation is not open right now. Wait for the ProdX team.'); };
    let run;
    switch (body.action) {
      case 'state': run = await change(key, pack, team); break;
      case 'start':
        mayPlay();
        run = await change(key, pack, team, r => (r ? undefined : open({ hist: [], vals: O.startValues(pack), version: null }, team, team.start)));
        break;
      case 'draft':
        run = await change(key, pack, team, r => (r && r.step === 'round' && r.hist.length + 1 === body.n ? { ...r, ans: cleanAnswers(roundOf(team, r.rid), body.ans) } : undefined));
        break;
      case 'lock':
        run = await change(key, pack, team, r => {
          if (!r || r.step !== 'round' || r.hist.length + 1 !== body.n) return undefined;      // already locked, for example by a teammate
          const ans = cleanAnswers(roundOf(team, r.rid), body.ans), late = now() >= r.deadline - 300;
          if (!late && (ans.mcq === null || ans.slider === null || O.parseBlank(ans.blank) === null)) throw fail(400, 'incomplete', 'Fill in all three answers before locking in.');
          return score(pack, team, { ...r, ans }, late);
        });
        break;
      case 'next':
        mayPlay();
        run = await change(key, pack, team, r => {
          if (!r || r.step !== 'reveal' || r.hist.length !== body.n) return undefined;
          const h = r.hist[r.hist.length - 1];
          return h.next ? open({ hist: r.hist, vals: r.vals, version: h.next.version }, team, h.next.id) : { ...r, step: 'final' };
        });
        break;
      case 'replay':
        if (!test) throw fail(403, 'one_attempt', 'Each team has one attempt.');
        await store.deleteRun(key); run = null; break;
      default: throw fail(400, 'unknown', 'Unknown request.');
    }
    return view(acc, ctx, team, run, !!body.full);
  }

  /* ---------- organisers ---------- */
  async function overview() {
    const settings = await store.getSettings(), base = { now: now(), role: 'admin', open: settings.open, revealed: settings.revealed, packVersion: settings.packVersion, teams: [], board: [] };
    if (!settings.packVersion) return base;
    const { pack } = await context(), accs = await store.listAccounts();
    for (const team of pack.teams) {
      const run = await change('team:' + team.id, pack, team), acc = accs.find(a => a.team === team.id && a.role === 'team');
      base.teams.push({ id: team.id, name: team.name, user: acc ? acc.user : null, seen: acc ? acc.seen : null, step: run ? run.step : null, played: run ? run.hist.length : 0,
        deadline: run && run.step === 'round' ? run.deadline : null, points: run ? run.hist.reduce((a, h) => a + h.total, 0) : 0,
        health: run ? O.round1(O.health(pack, run.vals)) : null, result: (run && run.result) || null, hist: run ? run.hist : [], vals: run ? run.vals : null });
    }
    return { ...base, title: pack.title, event: pack.event, scoring: O.settings(pack), kpis: pack.kpis.map(kpiView), board: await board(pack) };
  }
  async function loadPack(text) {
    const { pack, error } = O.parse(text);
    if (error) throw fail(400, 'bad_pack', error);
    const { errors, warnings } = O.validate(pack);
    if (errors.length) throw fail(400, 'bad_pack', `Not loaded. ${errors.length} problem${errors.length > 1 ? 's' : ''} to fix.`, errors.slice(0, 40));
    const settings = await store.getSettings();
    if (settings.open) throw fail(409, 'open', 'Close the event before loading a new file.');
    if (settings.packVersion) {
      const old = (await context()).pack, played = new Set((await store.listRuns()).filter(r => r.key.startsWith('team:')).map(r => r.key.slice(5)));
      const shape = (p, id) => JSON.stringify([p.kpis, p.scoring, p.teams.find(t => t.id === id)]);
      const hurt = old.teams.filter(t => played.has(t.id) && shape(old, t.id) !== shape(pack, t.id));
      if (hurt.length) throw fail(409, 'played', `This file changes simulations that have been played: ${hurt.map(t => t.name).join(', ')}. Reset those attempts first.`);
    }
    await store.setPack(pack);
    await store.setSettings({ packVersion: hex(crypto.getRandomValues(new Uint8Array(8))) });
    for (const r of await store.listRuns()) if (r.key.startsWith('test:')) await store.deleteRun(r.key);
    /* a login for every team that has none */
    const accs = await store.listAccounts(), created = [];
    for (const t of pack.teams) if (!accs.some(a => a.team === t.id && a.role === 'team')) {
      const password = randomCode(), user = t.login || t.id;
      if (accs.some(a => a.user === tidyUser(user))) throw fail(409, 'user_taken', `The user ID "${user}" is already in use.`);
      await store.putAccount(await makeAccount(user, 'team', t.id, password)); created.push({ name: t.name, user: tidyUser(user), password });
    }
    return { created, warnings };
  }
  async function admin(body) {
    const key = 'team:' + body.team;
    switch (body.action) {
      case 'overview': return overview();
      case 'open': await store.setSettings({ open: !!body.value }); return overview();
      case 'reveal': await store.setSettings({ revealed: !!body.value }); return overview();
      case 'reset': await store.deleteRun(key); return overview();
      case 'resetAll': for (const r of await store.listRuns()) await store.deleteRun(r.key); await store.setSettings({ revealed: false }); return overview();
      case 'password': {
        const acc = (await store.listAccounts()).find(a => a.team === body.team && a.role === 'team');
        if (!acc) throw fail(404, 'no_account', 'This team has no login.');
        const password = randomCode();
        await store.putAccount(await makeAccount(acc.user, 'team', acc.team, password)); await store.dropSessions(acc.user);
        return { user: acc.user, password };
      }
      case 'pack': { const r = await loadPack(body.text); return { ...(await overview()), ...r }; }
      default: throw fail(400, 'unknown', 'Unknown request.');
    }
  }

  /* one entry point: returns { status, body } */
  async function handle(body, ip = '') {
    try {
      if (!isObj(body)) throw fail(400, 'bad_request', 'Bad request.');
      if (body.action === 'login') return { status: 200, body: await login(body, ip) };
      const acc = await identify(body.token);
      if (body.action === 'logout') { await store.dropSession(await sha(body.token)); return { status: 200, body: {} }; }
      if (body.action === 'whoami') return { status: 200, body: { role: acc.role } };
      return { status: 200, body: acc.role === 'admin' ? await admin(body) : await play(acc, body) };
    } catch (e) {
      if (!e.expected) console.error(e);
      return { status: e.expected ? e.status : 500, body: { error: { code: e.expected ? e.code : 'server', message: e.expected ? e.message : 'Something went wrong on the server. Try again.', details: e.extra } } };
    }
  }
  return { handle, loadPack };
}

/* in-memory store for local tests; same behaviour as the database one */
export function memoryStore() {
  const copy = v => (v === undefined || v === null ? null : structuredClone(v));
  const S = { settings: { open: false, revealed: false, packVersion: null }, pack: null, accounts: new Map(), sessions: new Map(), runs: new Map(), hits: new Map() };
  return {
    getSettings: async () => copy(S.settings), setSettings: async p => { Object.assign(S.settings, p); },
    getPack: async () => copy(S.pack), setPack: async p => { S.pack = copy(p); },
    getAccount: async u => copy(S.accounts.get(u)), listAccounts: async () => [...S.accounts.values()].map(copy),
    putAccount: async a => { S.accounts.set(a.user, copy(a)); }, touch: async (u, t) => { if (S.accounts.has(u)) S.accounts.get(u).seen = t; },
    putSession: async s => { S.sessions.set(s.hash, copy(s)); }, getSession: async h => copy(S.sessions.get(h)), dropSession: async h => { S.sessions.delete(h); },
    dropSessions: async u => { for (const [h, s] of S.sessions) if (s.user === u) S.sessions.delete(h); },
    hit: async (k, w, t) => { const h = S.hits.get(k); const n = h && t - h.since < w ? { since: h.since, count: h.count + 1 } : { since: t, count: 1 }; S.hits.set(k, n); return n.count; },
    clearHits: async k => { S.hits.delete(k); },
    getRun: async k => copy(S.runs.get(k)), listRuns: async () => [...S.runs].map(([key, r]) => ({ key, ...copy(r) })),
    saveRun: async (k, data, version) => {
      const cur = S.runs.get(k); if ((cur ? cur.version : null) !== version) return false;
      S.runs.set(k, { version: version === null ? Date.now() : version + 1, data: copy(data) }); return true;
    },
    deleteRun: async k => { S.runs.delete(k); }
  };
}
