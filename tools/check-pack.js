#!/usr/bin/env node
/* Fairness check. Usage: node tools/check-pack.js packs/your_pack.json
   Plays every path of every team: 4 options x every slider band x blank right/wrong, over 5 rounds. */
const fs = require('fs'), path = require('path');
const O = require(path.join(__dirname, '..', 'assets', 'engine.js'));
const file = process.argv[2];
if (!file) { console.error('Give the path of the JSON file to check.'); process.exit(1); }
const { pack, error } = O.parse(fs.readFileSync(file, 'utf8'));
if (error) { console.error(error); process.exit(1); }
const v = O.validate(pack);
v.warnings.forEach(w => console.log('Warning  ' + w.where + ': ' + w.msg));
if (v.errors.length) { v.errors.forEach(e => console.log('ERROR    ' + e.where + ': ' + e.msg)); process.exit(1); }
console.log('Format   OK\n');
let failed = false;
const fail = m => { failed = true; console.log('FAIL     ' + m); };

/* blanks: work out "calc" and compare with "answer" */
let nb = 0;
for (const t of pack.teams) for (const r of t.rounds) {
  const b = O.input(r, 'blank');
  if (typeof b.calc !== 'string' || !/^[\d\s.+\-*/()]+$/.test(b.calc)) { console.log(`Warning  ${t.name}, ${r.id}: blank has no "calc" formula, so it was not checked.`); continue; }
  const x = Function('"use strict";return (' + b.calc + ')')(); nb++;
  if (Math.abs(x - b.answer) > b.tolerance) fail(`${t.name}, ${r.id}: calc gives ${x}, answer says ${b.answer}`);
}
console.log(`Blanks   ${nb} recalculated\n`);

const K = pack.kpis, S = O.settings(pack), n = K.length, SC = 1000;
const tw = K.reduce((a, k) => a + k.weight, 0);
const span = K.map(k => (k.target - k.baseline) * SC), wt = K.map(k => k.weight / tw);
const results = pack.teams.map(t => {
  const map = {};
  t.rounds.forEach(r => {
    const m = O.input(r, 'mcq'), s = O.input(r, 'slider'), b = O.input(r, 'blank'), c = [];
    m.options.forEach(o => s.bands.forEach(d => [1, 0].forEach(ok => {
      const pts = o.points + d.points + (ok ? b.points : 0), nx = O.nextRound(r, pts);
      c.push({ pts, d: K.map(k => Math.round((((o.kpi || {})[k.id] || 0) + ((d.kpi || {})[k.id] || 0)) * SC)), next: nx && nx.id, tag: o.id + '/' + d.upTo + '/' + (ok ? '✓' : '✕') });
    })));
    map[r.id] = c;
  });
  let best = -1, worst = 1e9, sum = 0, count = 0, bestN = 0, bp, wp; const trail = [], cum = Array.from({ length: S.rounds + 1 }, () => new Float64Array(n));
  (function go(id, lvl, pts) {
    const cs = map[id], from = cum[lvl], to = cum[lvl + 1];
    for (const c of cs) {
      for (let i = 0; i < n; i++) to[i] = from[i] + c.d[i];
      trail[lvl] = c;
      if (c.next) { go(c.next, lvl + 1, pts + c.pts); continue; }
      let h = 0;
      for (let i = 0; i < n; i++) { const p = S.base + (100 - S.base) * to[i] / span[i]; h += wt[i] * (p < 0 ? 0 : p > 100 ? 100 : p); }
      const dec = (pts + c.pts) / (S.rounds * 14) * S.decision, score = dec + h / 100 * S.health;
      sum += score; count++;
      if (score > best + 1e-9) { best = score; bestN = 0; bp = trail.map(x => x.tag); }
      if (Math.abs(score - best) <= 1e-9) bestN++;
      if (score < worst - 1e-9) { worst = score; wp = trail.map(x => x.tag); }
    }
  })(t.start, 0, 0);
  return { t, best, worst, avg: sum / count, count, bestN, bp, wp };
});
const all = results.reduce((a, r) => a + r.avg, 0) / results.length;
console.log('Team'.padEnd(28) + 'Best'.padStart(8) + 'Average'.padStart(9) + 'Worst'.padStart(8) + 'Paths'.padStart(13) + '  Gap to overall average');
results.forEach(r => {
  console.log(r.t.name.slice(0, 27).padEnd(28) + r.best.toFixed(2).padStart(8) + r.avg.toFixed(1).padStart(9) + r.worst.toFixed(1).padStart(8) + r.count.toLocaleString('en-IN').padStart(13) + '  ' + (r.avg - all >= 0 ? '+' : '') + (r.avg - all).toFixed(1));
  if (Math.abs(r.best - 100) > 1e-6) fail(`${r.t.name}: best path scores ${r.best.toFixed(3)}, not 100`);
  if (Math.abs(r.avg - all) > 5) fail(`${r.t.name}: average is more than 5 points from the overall average`);
});
console.log('\nOverall average ' + all.toFixed(1) + '. Every option, band and blank result is treated as equally likely.');
results.forEach(r => console.log(`\n${r.t.name}\n  best   ${r.bp.join('  ')}   (${r.bestN} path${r.bestN > 1 ? 's' : ''})\n  worst  ${r.wp.join('  ')}`));
console.log(failed ? '\nRESULT: problems found' : '\nRESULT: all checks passed');
process.exit(failed ? 1 : 0);
