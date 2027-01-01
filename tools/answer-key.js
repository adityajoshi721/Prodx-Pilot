#!/usr/bin/env node
/* Judges' answer key. Usage: node tools/answer-key.js packs/your_pack.json key.html
   Open the HTML and print it to PDF. Do not commit the key for a real event: this repo is public. */
const fs = require('fs'), path = require('path');
const O = require(path.join(__dirname, '..', 'assets', 'engine.js'));
const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('Usage: node tools/answer-key.js pack.json key.html'); process.exit(1); }
const { pack, error } = O.parse(fs.readFileSync(src, 'utf8')); if (error) { console.error(error); process.exit(1); }
const bad = O.validate(pack).errors; if (bad.length) { bad.forEach(e => console.error(e.where + ': ' + e.msg)); process.exit(1); }
const e = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const u = (v, unit) => { const a = Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 3 }), s = v < 0 ? '−' : ''; unit = unit || ''; return unit[0] === '₹' ? s + '₹' + a + (unit.slice(1).trim() ? ' ' + unit.slice(1).trim() : '') : unit === '%' ? s + a + '%' : s + a + (unit ? ' ' + (v === 1 && /^[a-z]+s$/.test(unit) ? unit.slice(0, -1) : unit) : ''); };
const K = Object.fromEntries(pack.kpis.map(k => [k.id, k]));
const delta = d => Object.entries(d || {}).filter(x => x[1]).map(([id, v]) => `<span class="${O.isBetter(K[id], v) ? 'g' : 'b'}">${e(K[id].short || K[id].label)} ${v > 0 ? '+' : '−'}${u(Math.abs(v), K[id].unit === '%' ? 'pts' : K[id].unit)}</span>`).join('<br>') || 'None';
const S = O.settings(pack);
const round = r => {
  const m = O.input(r, 'mcq'), s = O.input(r, 'slider'), b = O.input(r, 'blank'); let lo = s.min;
  const ver = /strong$/.test(r.id) ? 'Building on success' : /recovery$/.test(r.id) ? 'Recovery' : 'Everyone';
  return `<section class="r"><h3>${e(r.week || '')}: ${e(r.title)} <em>${ver}</em></h3><p>${e(r.scenario)}</p>
  ${r.data ? `<p class="d">${r.data.map(d => `${e(d.label)}: <b>${e(d.value)}</b>${d.source === 'assumed' ? ' (assumed)' : ''}`).join(' &nbsp;|&nbsp; ')}</p>` : ''}
  <h4>1. ${e(m.prompt)}</h4><table><tr><th>Option</th><th>Pts</th><th>KPI changes</th><th>Why</th></tr>${m.options.map(o => `<tr class="${o.points === 6 ? 'top' : ''}"><td>${e(o.id)}. ${e(o.text)}</td><td>${o.points}</td><td>${delta(o.kpi)}</td><td>${e(o.why)}</td></tr>`).join('')}</table>
  <h4>2. ${e(s.prompt)}</h4><table><tr><th>Range</th><th>Pts</th><th>KPI changes</th><th>Why</th></tr>${s.bands.map(x => { const a = lo; lo = O.round3(x.upTo + s.step); return `<tr class="${x.points === 5 ? 'top' : ''}"><td>${a === x.upTo ? '' : u(a, s.unit[0] === '₹' ? '₹' : '') + ' to '}${u(x.upTo, s.unit)}</td><td>${x.points}</td><td>${delta(x.kpi)}</td><td>${e(x.why)}</td></tr>`; }).join('')}</table>
  <h4>3. ${e(b.prompt)}</h4><p><b>Answer: ${u(b.answer, b.unit)}</b> (3 points; accept within ${b.tolerance} either side). ${e(b.working)}</p>
  ${r.next ? '' : '<p class="d">Last round. The final score follows.</p>'}</section>`;
};
const html = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Judges' answer key</title><style>
@page{size:A4;margin:12mm 14mm}body{font:11pt/1.45 Inter,Arial,"Noto Sans",sans-serif;color:#17171a;margin:0 auto;max-width:190mm}h1,h2{color:#b5041a;line-height:1.15;margin:0 0 6px}h2{margin-top:0;font-size:19pt}h3{font-size:14pt;margin:0 0 4px;color:#b5041a}h3 em{font:600 9.5pt sans-serif;color:#555;margin-left:6px}h4{margin:12px 0 4px;font-size:11pt}p{margin:0 0 6px}.d{color:#444;font-size:10pt}
table{border-collapse:collapse;width:100%;font-size:10pt}th{text-align:left;border-bottom:1.5px solid #b5041a;padding:3px 6px}td{border-bottom:1px solid #e4d8d9;padding:3px 6px;vertical-align:top}td:first-child{width:29%}td:nth-child(2){width:7%}.r td:nth-child(3){width:24%;font-size:9.5pt;line-height:1.35}tr{break-inside:avoid}.top td{background:#e9f6ec;font-weight:600}.g{color:#0a6b1f}.b{color:#b03a0a}.r{break-before:page}.t{break-before:page}h4{break-after:avoid}</style>
<h1>Judges' answer key</h1><p>${e(pack.title)}</p><p>Keep this private until the event ends. Shaded rows earn full points.</p>
<p><b>Scoring.</b> ${S.decision} points for decisions (${S.rounds} rounds of 14) and ${S.health} for Business Health. Health starts at ${S.base} and is 100 when every KPI reaches its target. A round score of 8 or more leads to the stronger version of the next round. Ties go to higher health, then faster total time.</p>
<table><tr><th>KPI</th><th>Weight</th><th>Start</th><th>Target</th><th>Where the target comes from</th></tr>${pack.kpis.map(k => `<tr><td>${e(k.label)}</td><td>${k.weight}%</td><td>${u(k.baseline, k.unit)}</td><td>${u(k.target, k.unit)}</td><td>${e(k.basis || '')}</td></tr>`).join('')}</table>
${pack.teams.map(t => `<div class="t"><h2>${e(t.name)}</h2><p>${e(t.deck || '')}</p><p><b>${e(t.thesis || '')}</b></p><h4>Path to 100</h4><table><tr><th>Round</th><th></th><th>Choice</th><th>Slider</th><th>Calculation</th></tr>${(() => { const o = []; let r = t.rounds.find(x => x.id === t.start); while (r) { const m = O.input(r, 'mcq').options.find(x => x.points === 6), s = O.input(r, 'slider'), i = s.bands.findIndex(x => x.points === 5), b = O.input(r, 'blank'); o.push(`<tr><td>${e(r.title)}</td><td></td><td>${e(m.id)}</td><td>${u(i ? O.round3(s.bands[i - 1].upTo + s.step) : s.min, s.unit[0] === '₹' ? '₹' : '')} to ${u(s.bands[i].upTo, s.unit)}</td><td>${u(b.answer, b.unit)}</td></tr>`); r = r.next && t.rounds.find(x => x.id === r.next.strong); } return o.join(''); })()}</table></div>${t.rounds.map(round).join('')}`).join('')}</html>`;
fs.writeFileSync(out, html); console.log('Saved ' + out);
