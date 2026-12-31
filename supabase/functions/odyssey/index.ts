// Supabase Edge Function for Product Odyssey. Deploy with JWT checking off: the game has its own logins.
import { createClient } from 'npm:@supabase/supabase-js@2';
import './engine.js';            // copy of assets/engine.js, sets globalThis.Odyssey
import { createGame } from './core.js';   // copy of server/core.js

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const ok = (r: any) => { if (r.error) throw new Error(r.error.message); return r.data; };
const T = (n: string) => db.from('odyssey_' + n);
const acc = (a: any) => a && { user: a.user_id, role: a.role, team: a.team_id, salt: a.salt, hash: a.hash, seen: a.seen };

const store = {
  getSettings: async () => { const s = ok(await T('settings').select('open,revealed,pack_version').eq('id', 1).single()); return { open: s.open, revealed: s.revealed, packVersion: s.pack_version }; },
  setSettings: async (p: any) => { const u: any = {}; if ('open' in p) u.open = p.open; if ('revealed' in p) u.revealed = p.revealed; if ('packVersion' in p) u.pack_version = p.packVersion; ok(await T('settings').update(u).eq('id', 1)); },
  getPack: async () => ok(await T('settings').select('pack').eq('id', 1).single()).pack,
  setPack: async (pack: any) => { ok(await T('settings').update({ pack }).eq('id', 1)); },
  getAccount: async (u: string) => acc(ok(await T('accounts').select('*').eq('user_id', u).maybeSingle())),
  listAccounts: async () => ok(await T('accounts').select('*')).map(acc),
  putAccount: async (a: any) => { ok(await T('accounts').upsert({ user_id: a.user, role: a.role, team_id: a.team, salt: a.salt, hash: a.hash })); },
  touch: async (u: string, t: number) => { ok(await T('accounts').update({ seen: t }).eq('user_id', u)); },
  putSession: async (s: any) => { ok(await T('sessions').insert({ token_hash: s.hash, user_id: s.user, expires: s.expires })); },
  getSession: async (h: string) => { const s = ok(await T('sessions').select('*').eq('token_hash', h).maybeSingle()); return s && { user: s.user_id, expires: s.expires }; },
  dropSession: async (h: string) => { ok(await T('sessions').delete().eq('token_hash', h)); },
  dropSessions: async (u: string) => { ok(await T('sessions').delete().eq('user_id', u)); },
  hit: async (k: string, w: number, t: number) => ok(await db.rpc('odyssey_hit', { k, w, t })),
  clearHits: async (k: string) => { ok(await T('hits').delete().eq('key', k)); },
  getRun: async (k: string) => ok(await T('runs').select('version,data').eq('key', k).maybeSingle()),
  listRuns: async () => ok(await T('runs').select('key,version,data')),
  saveRun: async (k: string, data: any, version: number | null) => {
    if (version === null) { const r = await T('runs').insert({ key: k, version: Date.now(), data }); if (r.error && r.error.code !== '23505') throw new Error(r.error.message); return !r.error; }
    return ok(await T('runs').update({ data, version: version + 1, updated_at: new Date().toISOString() }).eq('key', k).eq('version', version).select('key')).length === 1;
  },
  deleteRun: async (k: string) => { ok(await T('runs').delete().eq('key', k)); }
};
const game = createGame({ O: (globalThis as any).Odyssey, store });
const ORIGINS = ['https://adityajoshi721.github.io'];

Deno.serve(async req => {
  const origin = req.headers.get('origin') || '';
  const headers: Record<string, string> = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin' };
  if (ORIGINS.includes(origin)) Object.assign(headers, { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return new Response('{}', { status: 405, headers });
  const text = await req.text();
  if (text.length > 4_000_000) return new Response('{}', { status: 413, headers });
  let body: any = null; try { body = JSON.parse(text); } catch { /* handled below */ }
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const r = await game.handle(body, ip);
  return new Response(JSON.stringify(r.body), { status: r.status, headers });
});
