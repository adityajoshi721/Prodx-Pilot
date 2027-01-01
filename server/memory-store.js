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
