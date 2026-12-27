/* Product Odyssey website. All case, KPI and team content comes from the JSON pack. */
(async () => {
'use strict';
const O = window.Odyssey;
const DEFAULT_PACK = 'packs/vaktaa_pack.json';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => Number(v) || 0;
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const PACK_KEY = 'odyssey-pack', runsKey = () => 'odyssey-runs:' + pack.id, atKey = () => 'odyssey-at:' + pack.id;
let pack = null, team = null, runs = {}, view = store.get('prodx-view') || 'split', revealed = false;
const run = () => (team ? runs[team.id] : null);
const live = () => { const r = run(); return !!r && r.step === 'round'; };
const roundById = id => team.rounds.find(r => r.id === id);
const save = () => { if (!store.set(runsKey(), runs)) toast('This browser is not saving progress. Do not refresh during the event.'); };

/* ---------- formatting ---------- */
const plain = (v, dec) => Math.abs(v).toLocaleString('en-IN', dec === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: dec, maximumFractionDigits: dec });
function withUnit(v, unit, dec) {
  const a = plain(v, dec), u = unit || '', s = v < 0 ? '−' : '';
  if (u.startsWith('₹')) return s + '₹' + a + (u.slice(1).trim() ? ' ' + u.slice(1).trim() : '');
  if (u === '%') return s + a + '%';
  return s + a + (u ? ' ' + (v === 1 && /^[a-z]+s$/.test(u) ? u.slice(0, -1) : u) : '');
}
const fmt = (k, v) => withUnit(v, k.unit, k.decimals ?? 0);
function fmtD(k, d) {
  const need = (String(O.round3(Math.abs(d))).split('.')[1] || '').length, dec = Math.max(k.decimals ?? 0, need);
  const u = k.unit === '%' ? 'pts' : k.unit;
  return (d > 0 ? '+' : '−') + withUnit(Math.abs(d), u, dec);
}
const goal = k => (O.lowerIsBetter(k) ? '≤ ' : '≥ ') + fmt(k, k.target);
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const one = v => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');

/* ---------- case window ---------- */
function blockHTML(b){
  switch(b.type){
    case 'p':return `<p>${esc(b.text)}</p>`;
    case 'stats':return `<div class="stats">${(b.items||[]).map(s=>`<div class="stat"><div class="v ${s.tone==='bad'?'bad':''}">${esc(s.value)}</div><div class="l">${esc(s.label)}</div></div>`).join('')}</div>`;
    case 'table':return `${b.title?`<div class="tcap">${esc(b.title)}</div>`:''}<table class="stack"><thead><tr>${(b.headers||[]).map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${(b.rows||[]).map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    case 'quotes':return `<div class="quotes">${(b.items||[]).map(q=>`<q>${esc(q)}</q>`).join('')}</div>`;
    case 'callout':return `<div class="callout">${b.title?`<b>${esc(b.title)}</b>`:''}${esc(b.text)}</div>`;
    case 'list':return `<ul class="clist">${(b.items||[]).map(i=>`<li>${esc(i)}</li>`).join('')}</ul>`;
    default:return '';
  }
}
function renderCase(){
  const c=pack.case||{};
  $('#caseCo').textContent=c.company?'· '+c.company:'';
  const secs=c.sections||[];
  $('#caseBody').innerHTML=`
   <div class="case-hero"><div class="co">${esc(c.company)}</div><h2>${esc(c.title)}</h2><p>${esc(c.subtitle)}</p>
   ${c.question?`<div class="cq"><span>The case question</span>${esc(c.question)}</div>`:''}</div>
   <nav class="cnav" aria-label="Case sections">${secs.map((s,i)=>`<button data-sec="${i}">${esc(s.heading)}</button>`).join('')}</nav>
   ${secs.map((s,i)=>`<section class="csec" id="csec${i}"><h3>${esc(s.heading)}</h3>${(s.blocks||[]).map(blockHTML).join('')}</section>`).join('')}`;
}


/* ---------- charts ---------- */
const v1=(v,u)=>(v<0?'−':'')+(u==='₹'?'₹':'')+Math.abs(v)+(u==='%'?'%':u&&u!=='₹'?u:'');
const CH={
  beforeAfter(c){
    const lab=c.labels||['Before','After'];
    return `<div class="legend"><span><i style="background:var(--c2)"></i>${esc(lab[0])}</span><span><i style="background:var(--data)"></i>${esc(lab[1])}</span></div>`+
    (c.rows||[]).map(r=>{const m=Math.max(r.before,r.after)*1.15||1,d=+(r.after-r.before).toFixed(2),g=r.better==='down'?d<0:d>0;
      const pct=r.before?Math.round(Math.abs(d)/r.before*100):0;
      return `<div class="ba-row"><div class="ba-l">${esc(r.label)}<span class="chg ${g?'good':'bad'}">${g?'▲ better':'▼ worse'} · ${pct}%</span></div>
      <div class="bars"><div class="bl" data-tip="${esc(lab[0]+': '+v1(r.before,r.unit))}"><div class="bar s2" style="width:${r.before/m*100}%"></div>${esc(v1(r.before,r.unit))}</div>
      <div class="bl" data-tip="${esc(lab[1]+': '+v1(r.after,r.unit))}"><div class="bar" style="width:${r.after/m*100}%"></div><b>${esc(v1(r.after,r.unit))}</b></div></div></div>`}).join('');
  },
  funnel(c){
    const s=c.steps||[],f=s[0]?.value||1;
    return `<div class="fun">${s.map((x,i)=>`${i?`<div class="fr"><span class="fc">↓ ${Math.round(x.value/s[i-1].value*100)}% carry on</span></div>`:''}<div class="fr" data-tip="${esc(x.label+': '+x.value)}"><div class="fb" style="width:${Math.max(12,x.value/f*100)}%">${esc(x.value)}</div><span class="fl">${esc(x.label)}</span></div>`).join('')}</div>`;
  },
  grouped(c){
    const ser=c.series||[],m=Math.max(...(c.rows||[]).flatMap(r=>r.values))*1.15||1;
    return `<div class="legend">${ser.map((n,i)=>`<span><i style="background:${i?'var(--c2)':'var(--data)'}"></i>${esc(n)}</span>`).join('')}</div>`+
    (c.rows||[]).map(r=>`<div class="ba-row"><div class="ba-l">${esc(r.label)}</div><div class="bars">${r.values.map((v,i)=>`<div class="bl" data-tip="${esc(r.label+' · '+(ser[i]||'')+': '+v1(v,c.unit))}"><div class="bar ${i?'s2':''}" style="width:${v/m*100}%"></div>${i?'':'<b>'}${esc(v1(v,c.unit))}${i?'':'</b>'}</div>`).join('')}</div></div>`).join('');
  },
  targets(c){
    return `<div class="legend"><span><i style="background:var(--ink);border-radius:50%"></i>Today</span><span><i style="background:var(--red);transform:rotate(45deg) scale(.8)"></i>Quarter target</span><span><i style="border:2px solid var(--ink);border-radius:50%;width:8px;height:8px"></i>Board goal</span><span>Right = better</span></div>`+
    (c.rows||[]).map(r=>{const vs=[r.today,r.target,r.goal],lo=Math.min(...vs),hi=Math.max(...vs),pad=(hi-lo)*.12||1,L=lo-pad,H=hi+pad;
      const p=v=>{const x=(v-L)/(H-L)*100;return r.better==='down'?100-x:x};
      const a=Math.min(p(r.today),p(r.target)),b=Math.max(p(r.today),p(r.target));
      return `<div class="trow"><div class="tl">${esc(r.label)}<span>${esc(v1(r.today,r.unit))} → ${esc(v1(r.target,r.unit))} → ${esc(v1(r.goal,r.unit))}</span></div>
      <div class="track"><div class="gap" style="left:${a}%;width:${b-a}%"></div><i class="mk t" style="left:${p(r.today)}%" data-tip="${esc('Today: '+v1(r.today,r.unit))}"></i><i class="mk q" style="left:${p(r.target)}%" data-tip="${esc('Quarter target: '+v1(r.target,r.unit))}"></i><i class="mk g" style="left:${p(r.goal)}%" data-tip="${esc('Board goal: '+v1(r.goal,r.unit))}"></i></div></div>`}).join('');
  },
  waterfall(c){
    let cum=num(c.start?.value);const cols=[{l:c.start?.label||'Start',a:0,b:cum,t:'s',v:cum}];
    (c.steps||[]).forEach(s=>{cols.push({l:s.label,a:cum,b:cum+s.delta,t:s.delta>=0?'up':'dn',v:s.delta,d:1});cum+=s.delta});
    cols.push({l:c.end?.label||'End',a:0,b:cum,t:'end',v:cum});
    const all=cols.flatMap(x=>[x.a,x.b]),lo0=Math.min(0,...all),hi0=Math.max(0,...all),pd=((hi0-lo0)||1)*.14,lo=lo0-pd,hi=hi0+pd,R=hi-lo,y=v=>(hi-v)/R*100;
    const lbl=x=>((x.d||x.t==='end')&&x.v>0?'+':'')+v1(x.v,c.unit);
    return `<div class="wf"><div class="zero" style="top:${y(0)}%"></div>${cols.map(x=>{const t=y(Math.max(x.a,x.b)),h=Math.max(1.5,Math.abs(x.b-x.a)/R*100),neg=Math.max(x.a,x.b)<=0&&!x.d||x.t==='dn';
      return `<div class="col" data-tip="${esc(x.l+': '+lbl(x))}"><div class="wb ${x.t==='up'?'up':x.t==='dn'?'dn':x.t==='end'?'end':''}" style="top:${t}%;height:${h}%"></div><div class="wv" style="${neg?`top:calc(${t+h}% + 2px)`:`top:calc(${t}% - 18px)`}">${esc(lbl(x))}</div></div>`}).join('')}</div>
      <div class="wfl">${cols.map(x=>`<span>${esc(x.l)}</span>`).join('')}</div>`;
  },
  allocation(c){
    const it=c.items||[],tot=it.reduce((a,b)=>a+b.value,0)||1,op=[100,74,52,34,22];
    const col=i=>`color-mix(in srgb,var(--data) ${op[i%op.length]}%,var(--c2))`;
    return `<div class="alloc">${it.map((x,i)=>`<div style="flex:${x.value};background:${col(i)}" data-tip="${esc(x.label+': '+x.value+(c.unit||''))}">${esc(x.value)}</div>`).join('')}</div>
    <div class="akey">${it.map((x,i)=>`<span><i style="background:${col(i)}"></i>${esc(x.label)} · <b>${Math.round(x.value/tot*100)}%</b></span>`).join('')}</div>`;
  },
  timeline(c){
    const n=c.weeks||12;
    return `<div class="tl-grid"><span class="sp"></span><div class="tl-weeks" style="grid-template-columns:repeat(${n},1fr)">${Array.from({length:n},(_,i)=>`<span>W${i+1}</span>`).join('')}</div>
    ${(c.rows||[]).map(r=>`<span class="tl-n">${esc(r.label)}</span><div class="tl-lane" style="--n:${n}" data-tip="${esc(r.label+': W'+r.start+'–W'+r.end)}"><div class="tb" style="left:${(r.start-1)/n*100}%;width:${(r.end-r.start+1)/n*100}%"></div>${(c.gates||[]).map(g=>`<i class="gt" style="left:${g.week/n*100}%"></i>`).join('')}</div>`).join('')}</div>
    <div class="gates">${(c.gates||[]).map(g=>`<span><b>│ W${esc(g.week)}</b> ${esc(g.label)}</span>`).join('')}</div>`;
  }
};
const chartHTML=c=>CH[c.type]?`<div class="chart ${c.type==='timeline'?'wide':''}"><h4>${esc(c.title)}</h4>${c.subtitle?`<div class="sub">${esc(c.subtitle)}</div>`:''}${CH[c.type](c)}${c.note?`<div class="note">${esc(c.note)}</div>`:''}</div>`:'';


/* ---------- KPI bar ---------- */
function kpiBar(flash) {
  const el = $('#kbar'), r = run();
  el.hidden = !team; if (!team) return;
  const vals = r ? r.vals : O.startValues(pack), h = O.health(pack, vals);
  el.innerHTML = `<div class="kh" data-tip="All KPIs combined by weight. ${O.settings(pack).base} at the start, 100 when every target is met."><span class="kl">Business Health</span><b>${one(O.round1(h))}</b><span class="kg">of 100</span></div>
  <div class="ks">${pack.kpis.map(k => {
    const v = vals[k.id], d = v - k.baseline, ok = O.meets(k, v), p = O.kpiHealth(k, v, O.settings(pack).base), f = flash && flash[k.id] ? (O.isBetter(k, flash[k.id]) ? 'flash-good' : 'flash-bad') : '';
    return `<div class="kc ${f}" data-tip="${esc(`${k.label}. Now ${fmt(k, v)}, started at ${fmt(k, k.baseline)}, target ${goal(k)}`)}"><span class="kl">${esc(k.short || k.label)}</span><b>${esc(fmt(k, v))}${ok ? '<i class="ok" aria-label="on target">✓</i>' : ''}</b><span class="kg">${esc(goal(k))}</span><span class="meter"><i class="${ok ? 'met' : Math.abs(d) > 1e-9 && !O.isBetter(k, d) ? 'low' : ''}" style="width:${p}%"></i></span></div>`;
  }).join('')}</div>`;
}

/* ---------- team list ---------- */
const doneRuns = () => pack.teams.filter(t => runs[t.id]?.result);
function steps() {
  const r = run(), n = O.settings(pack).rounds, labs = ['Deck', ...Array.from({ length: n }, (_, i) => 'R' + (i + 1)), 'Result'];
  const cur = !r ? 0 : r.step === 'final' ? n + 1 : r.step === 'round' ? r.hist.length + 1 : r.hist.length;
  $('#steps').innerHTML = team ? labs.map((l, i) => `<span class="${i === cur ? 'on' : i < cur ? 'done' : ''}"${i === cur ? ' aria-current="step"' : ''}>${l}</span>`).join('') : '';
}
const stateOf = t => { const r = runs[t.id]; return !r ? '' : r.result ? (revealed ? one(r.result.total) + ' / 100' : 'Finished') : 'In progress'; };
function fillTeams() {
  $('#teamSel').innerHTML = `<option value="">Select a team…</option>` + pack.teams.map(t => `<option value="${esc(t.id)}">${esc(t.name)}${stateOf(t) ? ' (' + stateOf(t) + ')' : ''}</option>`).join('');
  $('#teamSel').value = team ? team.id : '';
  $('#arenaSub').hidden = !!team; $('#arenaSub').textContent = pack.teams.length + ' team' + (pack.teams.length > 1 ? 's' : '') + ' loaded';
}
function lockControls() {
  const on = live();
  $('#teamSel').disabled = on; $('#teamSel').title = on ? 'Lock in this round first' : '';
  $('#btnReset').hidden = !run(); disarm($('#btnReset'), 'Reset team');
}
function home() {
  const s = O.settings(pack);
  $('#stage').innerHTML = `<div class="empty"><h2 tabindex="-1">Select a team to begin</h2><p>Each team starts with a short analysis of its deck, then plays ${s.rounds} timed rounds built from its own proposal.</p>
  <div class="tgrid">${pack.teams.map(t => `<button class="tcard" data-team="${esc(t.id)}">${stateOf(t) ? `<em>${esc(stateOf(t))}</em>` : ''}<b>${esc(t.name)}</b><span>${esc(t.thesis || t.deck || '')}</span></button>`).join('')}</div></div>
  <h3 class="h3s">How scoring works</h3>
  <div class="two"><div class="panel"><h4>${s.decision} points for decisions</h4><p>${s.rounds} rounds of 14 points: a choice (6), a slider (5) and a calculation (3).</p></div>
  <div class="panel"><h4>${s.health} points for Business Health</h4><p>Choices and sliders move the KPIs below. Health starts at ${s.base} and reaches 100 when every target is met.</p></div></div>
  <p class="small">Score 8 or more in a round and the next one builds on success. Score less and it becomes a recovery round. Ties go to the higher Business Health, then the faster total time.</p>
  <table class="stack"><thead><tr><th>KPI</th><th>Area</th><th class="num">Start</th><th class="num">Target</th><th class="num">Weight</th></tr></thead><tbody>${pack.kpis.map(k => `<tr><td>${esc(k.label)}</td><td>${esc(k.category || '')}</td><td class="num">${esc(fmt(k, k.baseline))}</td><td class="num">${esc(goal(k))}</td><td class="num">${esc(k.weight)}%</td></tr>`).join('')}</tbody></table>`;
}
function pickTeam(id) {
  if (live() && id !== team.id) return;
  team = pack.teams.find(t => t.id === id) || null;
  store.set(atKey(), team ? team.id : null);
  draw(true);
}
/* one entry point for whatever the current state is */
function draw(top) {
  const r = run();
  $('#timer').hidden = true;
  if (!team) home(); else if (!r) analysis(); else if (r.step === 'round') roundView(); else if (r.step === 'reveal') revealView(); else finalView();
  kpiBar(r && r.step === 'reveal' ? r.hist[r.hist.length - 1].delta : null); fillTeams(); steps(); lockControls();
  if (top) { $('#stage').scrollTop = 0; if (innerWidth < 1000 && $('#arenaWin').getBoundingClientRect().top < 0) $('#arenaWin').scrollIntoView(); }
}

/* ---------- deck analysis ---------- */
function analysis() {
  const a = team.analysis || {}, first = roundById(team.start);
  $('#stage').innerHTML = `
  <div class="ahead"><div class="k">${esc(team.deck || '')}</div><h2 tabindex="-1">${esc(team.name)}</h2>
   ${team.thesis ? `<p style="font-size:18px;font-weight:600">${esc(team.thesis)}</p>` : ''}
   ${team.northStar ? `<span class="ns">North star: ${esc(team.northStar)}</span>` : ''}
   ${a.summary ? `<p>${esc(a.summary)}</p>` : ''}</div>
  ${a.stats ? `<div class="stats">${a.stats.map(s => `<div class="stat"><div class="v ${s.tone === 'bad' ? 'bad' : ''}">${esc(s.value)}</div><div class="l">${esc(s.label)}</div>${s.note ? `<div class="n">${esc(s.note)}</div>` : ''}</div>`).join('')}</div>` : ''}
  ${a.bets ? `<h3 class="h3s">What they propose to build</h3><div class="bets">${a.bets.map(b => `<div class="bet"><h4>${esc(b.title)}</h4><div class="pod">${esc(b.team || '')}</div><ul>${(b.points || []).map(p => `<li>${esc(p)}</li>`).join('')}</ul><div class="mv">${esc(b.moves || '')}</div></div>`).join('')}</div>` : ''}
  ${a.notDoing ? `<div class="chips" style="margin-top:10px"><span class="small" style="align-self:center">Not doing:</span>${a.notDoing.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div>` : ''}
  ${a.charts ? `<h3 class="h3s">The numbers behind it</h3><div class="charts">${a.charts.map(chartHTML).join('')}</div>` : ''}
  ${(a.strengths || a.probes) ? `<h3 class="h3s">Panel view</h3><div class="two">
    ${a.strengths ? `<div class="panel"><h4 class="good">✓ What holds up</h4><ul>${a.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${a.probes ? `<div class="panel"><h4 class="warn">? What we will test</h4><ul>${a.probes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</div>` : ''}
  <div class="cta"><div><h3>Ready for round 1?</h3><p>The ${mmss(first.timeLimitSec * 1000)} clock starts as soon as you press the button. Answers cannot be changed after you lock them in.</p></div><button class="btn" id="btnStart">Start round 1</button></div>`;
}

/* ---------- a live round ---------- */
function openRound(id) {
  const r = run(), q = roundById(id), now = Date.now();
  Object.assign(r, { step: 'round', rid: id, startedAt: now, deadline: now + q.timeLimitSec * 1000, ans: { mcq: null, slider: null, blank: '' } });
  save(); draw(true); $('#stage h2')?.focus({ preventScroll: true });
}
function start() {
  if (run()) return;
  runs[team.id] = { step: 'round', hist: [], vals: O.startValues(pack), version: null };
  openRound(team.start);
}
const missing = () => { const a = run().ans, m = []; if (!a.mcq) m.push('the choice'); if (a.slider === null) m.push('the slider'); if (O.parseBlank(a.blank) === null) m.push('the calculation'); return m; };
const TAG = { case: 'Case', proposal: 'Proposal', assumed: 'Assumed', 'worked out': 'Worked out' };
function roundView() {
  const r = run(), q = roundById(r.rid), a = r.ans, m = O.input(q, 'mcq'), s = O.input(q, 'slider'), b = O.input(q, 'blank'), n = O.settings(pack).rounds;
  const at = a.slider === null ? s.min : a.slider;
  $('#stage').innerHTML = `<div class="rhead">Round ${r.hist.length + 1} of ${n}<span>${esc(q.week || '')}</span>${r.version ? `<span class="ver">${r.version === 'strong' ? 'Building on success' : 'Recovery round'}</span>` : ''}</div>
  <h2 class="rtitle" tabindex="-1">${esc(q.title)}</h2>
  <p class="scen">${esc(q.scenario)}</p>
  ${q.data?.length ? `<dl class="dat">${q.data.map(d => `<div><dt>${esc(d.label)}</dt><dd>${esc(d.value)}</dd>${d.source ? `<span class="src ${d.source === 'assumed' ? 'as' : ''}">${esc(TAG[d.source] || d.source)}</span>` : ''}</div>`).join('')}</dl>` : ''}
  <section class="inp"><div class="ih"><h3 id="mcqQ">${esc(m.prompt)}</h3><span>${O.POINTS.mcq} points</span></div>
   <div class="opts" role="radiogroup" aria-labelledby="mcqQ">${m.options.map((o, i) => `<button class="opt" role="radio" data-opt="${esc(o.id)}" aria-checked="${o.id === a.mcq}" tabindex="${o.id === a.mcq || (!a.mcq && !i) ? 0 : -1}"><span class="lt">${esc(o.id)}</span><span>${esc(o.text)}</span></button>`).join('')}</div></section>
  <section class="inp"><div class="ih"><h3 id="sliQ">${esc(s.prompt)}</h3><span>${O.POINTS.slider} points</span></div>
   <div class="sli ${a.slider === null ? 'unset' : ''}" id="sli"><output id="sliV" for="sliI"></output>
   <div class="slr"><button class="stp" data-step="-1" aria-label="Less">−</button><input type="range" id="sliI" min="${s.min}" max="${s.max}" step="${s.step}" value="${at}" aria-labelledby="sliQ"><button class="stp" data-step="1" aria-label="More">+</button></div>
   <div class="sle"><span>${esc(withUnit(s.min, s.unit))}</span><span>${esc(withUnit(s.max, s.unit))}</span></div></div></section>
  <section class="inp"><div class="ih"><h3><label for="blk">${esc(b.prompt)}</label></h3><span>${O.POINTS.blank} points</span></div>
   <div class="blk"><button class="stp" id="sign" aria-label="Switch between plus and minus">±</button><div class="bf">${b.unit.startsWith('₹') ? '<span>₹</span>' : ''}<input id="blk" type="text" inputmode="decimal" autocomplete="off" placeholder="Your answer" value="${esc(a.blank)}">${(u => u ? `<span>${esc(u)}</span>` : '')(b.unit.startsWith('₹') ? b.unit.slice(1).trim() : b.unit)}</div></div>
   <p class="small" id="blkMsg">Numbers only. This affects your score, not the KPIs.</p></section>
  <div class="lockrow"><button class="btn pri" id="btnLock">Lock in</button><span class="hint" id="lockHint" aria-live="polite"></span></div>`;
  showSlider(); showLock(); tick();
}
function showSlider() {
  const s = O.input(roundById(run().rid), 'slider'), el = $('#sliI'), v = Number(el.value), set = run().ans.slider !== null, t = withUnit(v, s.unit);
  $('#sli').classList.toggle('unset', !set);
  $('#sliV').textContent = set ? t : 'Not set yet';
  el.setAttribute('aria-valuetext', set ? t : 'Not set yet');
  el.style.setProperty('--p', (v - s.min) / (s.max - s.min) * 100 + '%');
}
function showLock() {
  const m = missing();
  $('#btnLock').disabled = m.length > 0;
  $('#lockHint').textContent = m.length ? 'Still to fill in: ' + m.join(', ') + '.' : 'You cannot change your answers after this.';
}
function choose(id, focus) {
  if (!live()) return; run().ans.mcq = id; save();
  document.querySelectorAll('.opt').forEach(o => { const on = o.dataset.opt === id; o.setAttribute('aria-checked', on); o.tabIndex = on ? 0 : -1; if (on && focus) o.focus(); });
  showLock();
}
function setSlider() { if (!live()) return; run().ans.slider = Number($('#sliI').value); save(); showSlider(); showLock(); }
function cleanNumber(t) {
  t = t.replace(/[−–]/g, '-').replace(/[^\d.\-]/g, '');
  const neg = t.startsWith('-'); t = t.replace(/-/g, '');
  const i = t.indexOf('.'); if (i >= 0) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, '');
  return (neg ? '-' : '') + t.slice(0, 14);
}
function setBlank(raw) {
  const el = $('#blk'), c = cleanNumber(raw), bad = /[^\d.,\s₹%\-−–]/.test(raw);
  if (el.value !== c) { const p = Math.max(0, el.selectionStart - (el.value.length - c.length)); el.value = c; try { el.setSelectionRange(p, p); } catch (e) {} }
  $('#blkMsg').textContent = bad ? 'Only numbers work here.' : 'Numbers only. This affects your score, not the KPIs.';
  $('#blkMsg').classList.toggle('bad', bad);
  run().ans.blank = c; save(); showLock();
}
function lock(timedOut) {
  const r = run(); if (!r || r.step !== 'round' || (!timedOut && missing().length)) return;
  const q = roundById(r.rid), s = O.input(q, 'slider'), b = O.input(q, 'blank'), limit = q.timeLimitSec * 1000;
  const x = O.scoreRound(q, r.ans), nx = O.nextRound(q, x.total), before = { ...r.vals };
  r.vals = O.applyDelta(r.vals, x.delta);
  const lo = x.bandIndex > 0 ? s.bands[x.bandIndex - 1].upTo : null;
  /* a self-contained record, so results survive a reload or an edited pack */
  r.hist.push({
    id: q.id, week: q.week || '', title: q.title, version: r.version, timedOut: !!timedOut, timeMs: timedOut ? limit : Math.min(limit, Math.max(0, Date.now() - r.startedAt)),
    points: x.points, total: x.total, delta: x.delta, before, after: { ...r.vals },
    mcq: x.option && { id: x.option.id, text: x.option.text, why: x.option.why },
    slider: x.band && { value: withUnit(r.ans.slider, s.unit), why: x.band.why, lo, hi: x.band.upTo },
    blank: { given: x.blankValue === null ? null : withUnit(x.blankValue, b.unit), right: x.blankRight, answer: withUnit(b.answer, b.unit), working: b.working },
    next: nx
  });
  r.step = 'reveal'; delete r.ans; delete r.deadline; delete r.startedAt;
  if (!nx) finish(r);
  save(); draw(true); $('#stage h2')?.focus({ preventScroll: true });
}
function finish(r) {
  const pts = r.hist.reduce((a, h) => a + h.total, 0);
  r.result = { ...O.finalScore(pack, pts, r.vals), points: pts, timeMs: r.hist.reduce((a, h) => a + h.timeMs, 0), at: new Date().toISOString() };
}

/* ---------- after lock in ---------- */
function revealView() {
  const r = run(), h = r.hist[r.hist.length - 1], n = O.settings(pack).rounds, last = !h.next, q = last ? null : roundById(h.next.id);
  const tone = p => (p >= 1 ? 'good' : p > 0 ? 'warn' : 'bad');
  const row = (name, pts, max, given, why) => `<div class="rv"><div class="rvp ${tone(pts / max)}"><b>${pts}</b><span>of ${max}</span></div><div><div class="small">${name}</div><div class="rvg">${given}</div><p>${why}</p></div></div>`;
  const hb = O.round1(O.health(pack, h.before)), ha = O.round1(O.health(pack, h.after)), moved = pack.kpis.filter(k => num(h.delta[k.id]));
  $('#stage').innerHTML = `<div class="rhead">Round ${r.hist.length} of ${n}<span>${esc(h.week)}</span></div>
  <div class="rtop"><h2 class="rtitle" tabindex="-1">You scored ${h.total} of 14</h2><span class="small">${h.timedOut ? 'Time ran out' : 'Time used: ' + mmss(h.timeMs)}</span></div>
  ${h.timedOut ? '<p class="msg err">Time ran out, so your answers were submitted as they were. Empty inputs scored zero.</p>' : ''}
  <div class="rvs">
   ${row('Your choice', h.points.mcq, O.POINTS.mcq, h.mcq ? `${esc(h.mcq.id)}. ${esc(h.mcq.text)}` : 'No choice made', h.mcq ? esc(h.mcq.why) : 'Nothing was selected.')}
   ${row('Your slider', h.points.slider, O.POINTS.slider, h.slider ? esc(h.slider.value) : 'Not set', h.slider ? esc(h.slider.why) : 'The slider was not moved.')}
   ${row('Your calculation', h.points.blank, O.POINTS.blank, h.blank.given === null ? 'No answer' : esc(h.blank.given) + (h.blank.right ? ', correct' : ', not correct'), `<b>Answer: ${esc(h.blank.answer)}.</b> ${esc(h.blank.working)}`)}
  </div>
  <h3 class="h3s">What changed</h3>
  <div class="impact"><div class="imp hl"><div class="il">Business Health<span class="${ha >= hb ? 'good' : 'bad'}">${ha >= hb ? '▲' : '▼'} ${one(Math.abs(ha - hb))}</span></div><div class="iv"><s>${one(hb)} →</s> ${one(ha)}</div></div>
  ${moved.map(k => { const d = h.delta[k.id]; return `<div class="imp"><div class="il">${esc(k.label)}<span class="${O.isBetter(k, d) ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${esc(fmtD(k, d))}</span></div><div class="iv"><s>${esc(fmt(k, h.before[k.id]))} →</s> ${esc(fmt(k, h.after[k.id]))}</div></div>`; }).join('')}</div>
  <div class="cta"><div>${last ? '<h3>All rounds done</h3><p>See the final score and how the business ended up.</p>' : `<h3>${h.next.version === 'strong' ? 'Next: build on success' : 'Next: a recovery round'}</h3><p>${h.next.version === 'strong' ? 'You passed 8 points.' : 'You scored below 8 points.'} The ${mmss(q.timeLimitSec * 1000)} clock starts when you press the button.</p>`}</div><button class="btn" id="btnNext">${last ? 'See the result' : 'Start round ' + (r.hist.length + 1)}</button></div>`;
}
function next() {
  const r = run(); if (!r || r.step !== 'reveal') return;
  const h = r.hist[r.hist.length - 1];
  if (!h.next) { r.step = 'final'; save(); draw(true); $('#stage h2')?.focus({ preventScroll: true }); return; }
  r.version = h.next.version; openRound(h.next.id);
}

/* ---------- result ---------- */
function gradeOf(t) { return [...(pack.grades || [])].sort((a, b) => b.min - a.min).find(g => t >= g.min) || { label: 'Final score', tone: 'info' }; }
function finalView() {
  const r = run(), R = r.result, s = O.settings(pack), g = gradeOf(R.total), C = 2 * Math.PI * 52, hit = pack.kpis.filter(k => O.meets(k, r.vals[k.id])).length;
  const tone = /^(good|info|warn|bad)$/.test(g.tone) ? g.tone : 'info';
  const bar = (l, v, m) => `<div><div class="bt">${l}<b>${one(v)} / ${m}</b></div><div class="tr"><i style="width:${v / m * 100}%"></i></div></div>`;
  $('#stage').innerHTML = `<div class="fin"><div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--track)" stroke-width="12"/><circle cx="60" cy="60" r="52" fill="none" stroke="var(--red)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - R.total / 100)}"/></svg><div class="rc"><b>${one(R.total)}</b><span>out of 100</span></div></div>
   <div><div class="small">${esc(team.name)}, final result</div><h2 class="grade ${tone}" tabindex="-1">${esc(g.label)}</h2>
   <p style="margin:6px 0 0">${hit} of ${pack.kpis.length} KPIs reached their target. Total time ${mmss(R.timeMs)}.</p>
   <div class="brk">${bar('Decisions', R.decision, s.decision)}${bar(`Business Health (${one(R.health)} of 100)`, R.healthPoints, s.health)}</div></div></div>
  <h3 class="h3s">The five decisions</h3><div class="path">${r.hist.map((h, i) => `<div class="pr"><span class="pn">R${i + 1}</span><div><div class="pq">${esc(h.week)}. ${esc(h.title)}${h.version ? (h.version === 'strong' ? ' (building on success)' : ' (recovery)') : ''}</div><div class="pc">${h.mcq ? esc(h.mcq.text) : 'No choice made'}</div><div class="pq">Slider: ${h.slider ? esc(h.slider.value) : 'not set'}. Calculation: ${h.blank.right ? 'correct' : 'not correct'}. Time: ${mmss(h.timeMs)}</div></div><div class="pp">${h.total}<small>of 14</small></div></div>`).join('')}</div>
  <h3 class="h3s">Where the business ended up</h3>
  <table class="stack"><thead><tr><th>KPI</th><th class="num">Start</th><th class="num">Final</th><th class="num">Target</th><th>Result</th></tr></thead><tbody>
  ${pack.kpis.map(k => { const f = r.vals[k.id], ok = O.meets(k, f); return `<tr><td>${esc(k.label)}</td><td class="num">${esc(fmt(k, k.baseline))}</td><td class="num"><b>${esc(fmt(k, f))}</b></td><td class="num">${esc(goal(k))}</td><td class="${ok ? 'good' : 'bad'}">${ok ? '✓ Reached' : '✕ Missed'}</td></tr>`; }).join('')}</tbody></table>
  <div class="factions"><button class="btn pri" id="btnHome">Choose another team</button></div>`;
}

/* ---------- clock ---------- */
let said = null;
function tick() {
  if (!pack || !live()) return;
  const r = run(), left = r.deadline - Date.now(), el = $('#timer');
  if (left <= 0) { el.hidden = true; return lock(true); }
  el.hidden = false; $('#timerV').textContent = mmss(left);
  el.classList.toggle('hot', left <= 30000);
  const s = Math.ceil(left / 1000), mark = [60, 30, 10].find(m => s === m);
  if (mark && said !== r.rid + mark) { said = r.rid + mark; $('#timerSay').textContent = mark + ' seconds left'; }
}
setInterval(tick, 200);
document.addEventListener('visibilitychange', tick);

/* ---------- leaderboard ---------- */
function rows() { return O.rank(doneRuns().map(t => ({ team: t, run: runs[t.id], ...runs[t.id].result }))); }
function board() {
  const n = doneRuns().length, m = pack.teams.length;
  $('#lbNote').textContent = `${n} of ${m} team${m > 1 ? 's have' : ' has'} finished. Scores are saved in this browser only.`;
  $('#btnReveal').textContent = revealed ? 'Hide leaderboard' : 'Reveal leaderboard'; $('#btnReveal').disabled = !n && !revealed; $('#btnCSV').disabled = !n;
  disarm($('#btnClear'), 'Clear all scores');
  $('#lbList').innerHTML = !revealed ? `<div class="lbh"><b>The leaderboard is hidden</b><span>Reveal it when you are ready to announce the ranking.</span></div>`
    : rows().map(r => `<div class="lbr"><span class="rk">${r.rank}</span><div class="nm">${esc(r.team.name)}<small>Decisions ${one(r.decision)}, health ${one(r.health)}, time ${mmss(r.timeMs)}</small></div><span class="sc">${one(r.total)}</span><div class="tr"><i style="width:${r.total}%"></i></div></div>`).join('') || '<p class="small">No team has finished yet.</p>';
}
function csv() {
  const n = O.settings(pack).rounds, per = Array.from({ length: n }, (_, i) => i + 1);
  const head = ['Rank', 'Team', 'Total score', 'Decision points', 'Health points', 'Business Health Score', 'Total time (sec)', ...per.flatMap(i => [`R${i} version`, `R${i} points`, `R${i} choice`, `R${i} slider`, `R${i} calculation`, `R${i} time (sec)`]), ...pack.kpis.map(k => 'Final ' + k.label), 'Finished at'];
  const body = rows().map(r => [r.rank, r.team.name, r.total, r.decision, r.healthPoints, r.health, Math.round(r.timeMs / 1000),
    ...per.flatMap(i => { const h = r.run.hist[i - 1]; return h ? [h.version || 'start', h.total, h.mcq ? h.mcq.id : 'none', h.slider ? h.slider.value : 'not set', (h.blank.given ?? 'empty') + (h.blank.right ? ' (correct)' : ' (wrong)'), Math.round(h.timeMs / 1000)] : ['', '', '', '', '', '']; }),
    ...pack.kpis.map(k => r.run.vals[k.id]), r.run.result.at]);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([O.toCSV([head, ...body])], { type: 'text/csv;charset=utf-8' })); a.download = 'product_odyssey_leaderboard.csv';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- small helpers ---------- */
function disarm(b, text) { b.dataset.arm = ''; b.textContent = text; b.classList.remove('armed'); }
function armed(b, text) { if (b.dataset.arm) return true; b.dataset.arm = '1'; b.textContent = text; b.classList.add('armed'); return false; }
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 6000); }
const msg = (c, h) => { $('#loadMsg').innerHTML = `<div class="msg ${c}" role="${c === 'err' ? 'alert' : 'status'}">${h}</div>`; };

/* ---------- pack loading ---------- */
function usePack(p) {
  pack = p; team = null; revealed = false; runs = store.get(runsKey()) || {};
  /* drop unfinished runs whose rounds no longer exist in this pack */
  Object.entries(runs).forEach(([id, r]) => {
    const t = p.teams.find(x => x.id === id), has = i => t.rounds.some(q => q.id === i);
    if (!t) return;
    const last = r.hist?.[r.hist.length - 1];
    if (!Array.isArray(r.hist) || !r.vals || p.kpis.some(k => typeof r.vals[k.id] !== 'number') || (r.step === 'round' && !has(r.rid)) || (r.step === 'reveal' && last?.next && !has(last.next.id))) delete runs[id];
  });
  $('#packName').textContent = [p.title, p.event].filter(Boolean).join(', ');
  document.title = p.title;
  renderCase();
  const at = store.get(atKey()); team = p.teams.find(t => t.id === at) || null;
  draw(true); tick();
}
function tryLoad(text) {
  if (live()) return msg('err', 'A round is being played. Lock it in before loading another pack.');
  const { pack: p, error } = O.parse(text);
  if (error) return msg('err', esc(error));
  const { errors, warnings } = O.validate(p), li = a => `<ul>${a.slice(0, 30).map(e => `<li><b>${esc(e.where)}</b>: ${esc(e.msg)}</li>`).join('')}</ul>${a.length > 30 ? `<p>And ${a.length - 30} more.</p>` : ''}`;
  if (errors.length) return msg('err', `<b>Not loaded. ${errors.length} problem${errors.length > 1 ? 's' : ''} to fix:</b>${li(errors)}`);
  const kept = store.set(PACK_KEY, p);
  usePack(p); if (team && !run()) pickTeam('');
  msg(kept ? 'ok' : 'err', `Loaded ${esc(p.title)} with ${p.teams.length} team${p.teams.length > 1 ? 's' : ''}.${kept ? '' : ' This browser could not save it, so load it again after a refresh.'}${warnings.length ? li(warnings) : ''}`);
  $('#paste').value = '';
  if (kept && !warnings.length) setTimeout(() => $('#dlgLoad').close(), 1200);
}
async function loadDefault() {
  const r = await fetch(DEFAULT_PACK, { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const { pack: p, error } = O.parse(await r.text()); if (error) throw new Error(error);
  const { errors } = O.validate(p); if (errors.length) throw new Error(errors[0].where + ': ' + errors[0].msg);
  return p;
}
const openLoad = () => { $('#loadMsg').innerHTML = ''; $('#dlgLoad').showModal(); };

/* ---------- view and theme ---------- */
function setView(v) { view = v; store.set('prodx-view', v); $('#desk').className = 'desk v-' + v; document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); }
function setTheme(th, keep) { document.documentElement.dataset.mode = th; if (keep) store.set('prodx-theme', th); const b = $('#btnTheme'), d = th === 'dark'; b.textContent = d ? '☀ Light' : '☾ Dark'; b.setAttribute('aria-label', 'Switch to ' + (d ? 'light' : 'dark') + ' theme'); }

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return;
  const d = t.dataset;
  if (d.view) return setView(d.view);
  if (d.close !== undefined) return t.closest('dialog').close();
  if (t.id === 'btnTheme') return setTheme(document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark', true);
  if (t.id === 'btnLoad' || t.id === 'btnLoad2') return openLoad();
  if (t.id === 'btnPaste') return tryLoad($('#paste').value);
  if (t.id === 'btnSample') {
    if (live()) return msg('err', 'A round is being played. Lock it in before loading another pack.');
    return void loadDefault().then(p => { store.del(PACK_KEY); usePack(p); msg('ok', 'The built-in practice pack is back.'); }, x => msg('err', 'Could not load the practice pack. ' + esc(x.message)));
  }
  if (t.id === 'btnFull') { try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {}); } catch (x) {} return; }
  if (!pack) return;
  if (d.team) return pickTeam(d.team);
  if (d.sec !== undefined) { const s = $('#csec' + d.sec), b = $('#caseBody'), how = calm() ? 'auto' : 'smooth'; if (b.scrollHeight > b.clientHeight + 4) b.scrollTo({ top: s.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - 56, behavior: how }); else s.scrollIntoView({ behavior: how }); return; }
  if (d.opt) return choose(d.opt);
  if (d.step) { const i = $('#sliI'); if (!live()) return; d.step > 0 ? i.stepUp() : i.stepDown(); return setSlider(); }
  switch (t.id) {
    case 'btnStart': return start();
    case 'btnLock': return lock(false);
    case 'btnNext': return next();
    case 'btnHome': return pickTeam('');
    case 'sign': { const b = $('#blk'); return setBlank(b.value.startsWith('-') ? b.value.slice(1) : '-' + b.value); }
    case 'btnReset': if (!armed(t, `Erase ${team.name}'s run?`)) return; delete runs[team.id]; save(); return draw(true);
    case 'btnBoard': board(); return $('#dlgBoard').showModal();
    case 'btnReveal': revealed = !revealed; board(); fillTeams(); if (!team) home(); return;
    case 'btnCSV': return csv();
    case 'btnClear': if (live()) { $('#lbNote').textContent = 'A round is being played. Lock it in first.'; return; } if (!armed(t, 'Erase every score?')) return; runs = {}; save(); revealed = false; board(); return draw(true);
  }
});
document.addEventListener('input', e => {
  if (!live()) return;
  if (e.target.id === 'sliI') setSlider(); else if (e.target.id === 'blk') setBlank(e.target.value);
});
/* a click or Enter on the slider accepts the value it already shows */
document.addEventListener('pointerup', e => { if (e.target.id === 'sliI') setSlider(); });
document.addEventListener('keydown', e => {
  if (!pack || !live() || $('dialog[open]')) return;
  const id = e.target.id;
  if (id === 'sliI') { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSlider(); } return; }
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  const o = O.input(roundById(run().rid), 'mcq').options, k = e.key.toUpperCase();
  if (o.some(x => x.id === k)) return choose(k, true);
  if (e.target.dataset?.opt && /^Arrow/.test(e.key)) { e.preventDefault(); const i = o.findIndex(x => x.id === e.target.dataset.opt), n = o.length; choose(o[(i + (/Down|Right/.test(e.key) ? 1 : n - 1)) % n].id, true); }
});
$('#teamSel').addEventListener('change', e => pickTeam(e.target.value));
const readFile = f => { if (f) f.text().then(tryLoad, () => msg('err', 'That file could not be read.')); };
$('#file').addEventListener('change', e => { readFile(e.target.files[0]); e.target.value = ''; });
const drop = $('#drop');
['dragenter', 'dragover'].forEach(n => drop.addEventListener(n, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(n => drop.addEventListener(n, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => readFile(e.dataTransfer.files[0]));
['dragover', 'drop'].forEach(n => addEventListener(n, e => e.preventDefault()));
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
const tip = $('#tip');
document.addEventListener('pointermove', e => {
  const t = e.target.closest?.('[data-tip]'); if (!t) { tip.style.opacity = 0; return; }
  tip.textContent = t.dataset.tip; tip.style.opacity = 1; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14)) + 'px'; tip.style.top = (e.clientY + 16) + 'px';
});

/* ---------- start ---------- */
['prodx-pack', 'prodx-lb:nukkad-round2'].forEach(store.del);   /* the old case, saved by the earlier version */
setTheme(store.get('prodx-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
setView(view);
const saved = store.get(PACK_KEY);
if (saved && !O.validate(saved).errors.length) usePack(saved);
else {
  try { usePack(await loadDefault()); } catch (x) {
    $('#packName').textContent = 'No question pack loaded'; $('#caseBody').innerHTML = '<p class="small">The case appears here once a question pack is loaded.</p>';
    $('#stage').innerHTML = '<div class="empty"><h2>Load a question pack</h2><p>Choose the JSON file for your event to begin.</p><button class="btn pri" id="btnLoad2">Load question pack</button></div>';
  }
}
})();
