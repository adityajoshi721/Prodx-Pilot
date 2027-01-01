// Live check of the deployed game server with throwaway teams. It only runs while the loaded simulations are marked "selftest",
// so it can never touch a real event, and it removes everything it makes.
import { createClient } from 'npm:@supabase/supabase-js@2';
// Load the real server file and keep its request handler instead of starting it, so every check runs the code that is live.
const serve = Deno.serve; let handler: (r: Request) => Promise<Response>;
Object.defineProperty(Deno, 'serve', { configurable: true, writable: true, value: (h: any) => { handler = h; } });
await import('./prod.ts');
Object.defineProperty(Deno, 'serve', { configurable: true, writable: true, value: serve });
const BASE = Deno.env.get('SUPABASE_URL')!;
const db = createClient(BASE, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b as ArrayBuffer), x => x.toString(16).padStart(2, '0')).join('');
const rnd = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));
const times: number[] = [];
async function call(body: unknown, origin = 'https://adityajoshi721.github.io') {
  const t = Date.now();
  const r = await handler(new Request('http://local/', { method: 'POST', headers: { 'content-type': 'text/plain', origin }, body: JSON.stringify(body) }));
  const j = await r.json(); times.push(Date.now() - t);
  return { status: r.status, allow: r.headers.get('access-control-allow-origin'), ...j };
}
async function account(user: string, role: string, team: string | null) {
  const word = rnd(8).toUpperCase(), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(word), 'PBKDF2', false, ['deriveBits']);
  const hash = hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
  const { error } = await db.from('odyssey_accounts').insert({ user_id: user, role, team_id: team, salt: hex(salt), hash });
  if (error) throw new Error(error.message);
  return { user, word };
}
Deno.serve(async () => {
  const { data: s } = await db.from('odyssey_settings').select('pack_version,pack').eq('id', 1).single();
  if (!s || s.pack_version !== 'selftest') return new Response('not in test mode');
  const out: string[] = []; let bad = 0;
  const ok = (name: string, c: boolean) => { out.push((c ? 'ok    ' : 'FAIL  ') + name); if (!c) bad++; };
  const teams = s.pack.teams, secret = /"(why|points|upTo|bands|answer|tolerance|working|passMark|strong|recovery|kpi)":/;
  try {
    const acc = await Promise.all(teams.map((t: any, i: number) => account('zz' + i, 'team', t.id))), boss = await account('zzboss', 'admin', null);
    const login = (user: string, word: string) => call({ action: 'login', user, password: word });
    ok('wrong password refused', (await login('zz0', 'nope')).status === 401);
    ok("another team's password refused", (await login('zz0', acc[1].word)).status === 401);
    ok('no login, no data', (await call({ action: 'state' })).status === 401 && (await call({ action: 'overview', token: 'f'.repeat(64) })).status === 401);
    const T = (await Promise.all(acc.map((a: any) => login(a.user, a.word)))).map((r: any) => r.token), A = (await login(boss.user, boss.word)).token;
    ok('six teams sign in together', T.every((t: string) => t && t.length === 64) && !!A);
    ok('only the Product Odyssey site may call the server', (await call({ action: 'state', token: T[0] })).allow === 'https://adityajoshi721.github.io' && (await call({ action: 'state', token: T[0] }, 'https://example.com')).allow === null);
    ok('closed event cannot be started', (await call({ action: 'start', token: T[0] })).error?.code === 'closed');
    ok('a team cannot open the event', (await call({ action: 'open', token: T[0], value: true })).status === 400);
    ok('organiser opens the event', (await call({ action: 'open', token: A, value: true })).open === true);
    const own = await call({ action: 'start', token: T[0], as: teams[1].id, full: true });
    ok('a team asking for another team gets its own', own.team.id === teams[0].id && !teams.slice(1).some((t: any) => JSON.stringify(own).includes(t.name)));
    ok('an open round holds no answers or points', !secret.test(JSON.stringify(own.run)));
    await call({ action: 'draft', token: T[0], n: 1, ans: { mcq: 'C', slider: null, blank: '12' } });
    const back = await call({ action: 'state', token: T[0] }); ok('answers survive a refresh and the clock does not restart', back.run.ans.mcq === 'C' && back.run.ans.blank === '12' && back.run.round.deadline === own.run.round.deadline);
    const row = (await db.from('odyssey_runs').select('data').eq('key', 'team:' + teams[0].id).single()).data!;
    await db.from('odyssey_runs').update({ data: { ...row.data, deadline: Date.now() - 9000 } }).eq('key', 'team:' + teams[0].id);
    const late = await call({ action: 'lock', token: T[0], n: 1, ans: { mcq: 'A', slider: 0, blank: '1' } }); ok('time out is enforced, late answers are ignored', late.run.hist[0].timedOut && late.run.hist[0].mcq.id === 'C');
    const inp = (r: any, t: string) => r.inputs.find((x: any) => x.type === t);
    const results = await Promise.all(T.slice(1).map(async (token: string, i: number) => {
      const team = teams[i + 1]; let id = team.start, [st] = await Promise.all([call({ action: 'start', token }), call({ action: 'start', token })]);
      for (let k = 1; k <= 5; k++) {
        const r = team.rounds.find((x: any) => x.id === id), ans = { mcq: inp(r, 'mcq').options.find((o: any) => o.points === 6).id, slider: inp(r, 'slider').bands.find((b: any) => b.points === 5).upTo, blank: String(inp(r, 'blank').answer) };
        const both = await Promise.all([1, 2].map(() => call({ action: 'lock', token, n: k, ans })));
        if (both.some(b => b.run?.hist.length !== k || b.run.hist[k - 1].total !== 14)) return 'round ' + k + ' ' + JSON.stringify(both[0].error || both[1].error || 'wrong score');
        id = r.next && r.next.strong; [st] = await Promise.all([call({ action: 'next', token, n: k }), call({ action: 'next', token, n: k })]);
      }
      const again = await call({ action: 'replay', token }), restart = await call({ action: 'start', token });
      return st.run.step === 'final' && st.run.result.total === 100 && again.status === 403 && restart.run.step === 'final' ? '' : 'wrong ending';
    }));
    ok('five teams play all five rounds at once, every click doubled, best play scores 100 ' + results.filter(Boolean).join('; '), results.every(r => !r));
    const o = await call({ action: 'overview', token: A }); ok('organiser sees all six, five finished', o.teams.length === 6 && o.board.length === 5);
    ok('leaderboard hidden until revealed', !(await call({ action: 'state', token: T[1] })).board);
    await call({ action: 'reveal', token: A, value: true }); ok('leaderboard appears after reveal', (await call({ action: 'state', token: T[1] })).board?.length === 5);
    await call({ action: 'reset', token: A, team: teams[1].id }); ok('reset clears one attempt', (await call({ action: 'state', token: T[1] })).run === null);
    times.sort((a, b) => a - b); out.push(`${times.length} requests, typical ${times[times.length >> 1]} ms, slowest ${times[times.length - 1]} ms`);
  } catch (e) { ok('stopped: ' + (e as Error).message, false); }
  await db.from('odyssey_runs').delete().like('key', 'team:%');
  await db.from('odyssey_accounts').delete().like('user_id', 'zz%');
  await db.from('odyssey_hits').delete().like('key', 'login:zz%');
  await db.from('odyssey_settings').update({ open: false, revealed: false }).eq('id', 1);
  return new Response(out.join('\n') + `\n${bad ? bad + ' FAILED' : 'all passed'}`);
});
