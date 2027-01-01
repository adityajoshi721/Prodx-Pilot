/* Product Odyssey website. It shows what the game server sends; scoring and timing happen on the server. */
(() => {
'use strict';
const O = window.Odyssey, API = window.ODYSSEY_API;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const keep = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
let token = keep.get('odyssey-token'), offset = 0;
let me = null;          // case, KPIs and plan: sent once after sign in
let st = null;          // the part that changes
let ans = null, edited = 0, dirty = false, saving = false, saveT = 0, saveState = '';
let tab = 'briefing', as = keep.get('odyssey-as'), busy = false, pollT = 0, armed = null, once = null, packErr = null, fresh = false;

/* ---------- server ---------- */
class ApiError extends Error {}
async function api(action, body = {}) {
  let r, j; const sent = Date.now();
  try {
    r = await fetch(API, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ action, token, as, ...body }), cache: 'no-store' });
    j = await r.json();
  } catch (e) { throw Object.assign(new ApiError('No connection to the server. Check your internet.'), { code: 'offline' }); }
  if (!r.ok) {
    const e = j.error || {};
    if (r.status === 401 && action !== 'login') { signOut(e.message); }
    throw Object.assign(new ApiError(e.message || 'The server could not do that. Try again.'), { code: e.code || 'server', details: e.details });
  }
  if (j.now) offset = j.now - (sent + Date.now()) / 2;
  return j;
}
const now = () => Date.now() + offset;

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
  return (d > 0 ? '+' : '−') + withUnit(Math.abs(d), k.unit === '%' ? 'pts' : k.unit, dec);
}
const goal = k => (O.lowerIsBetter(k) ? 'at most ' : 'at least ') + fmt(k, k.target);
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const one = v => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');
const minutes = s => (s % 60 ? mmss(s * 1000) + ' minutes' : s / 60 + (s === 60 ? ' minute' : ' minutes'));
const pack = () => ({ kpis: me.kpis, scoring: { decisionWeight: me.scoring.decision, healthWeight: me.scoring.health, healthAtBaseline: me.scoring.base, rounds: me.scoring.rounds } });
const healthOf = vals => O.round1(O.health(pack(), vals));

/* ---------- the voice: one group of bars per round, louder as Business Health rises ---------- */
const shape = i => .28 + .72 * Math.abs(Math.sin(i * 1.71 + .6) * Math.cos(i * .53 + 1.1));
const loud = h => Math.max(.1, Math.min(1, (h - 22) / 74));
const bars = (n, from, amp) => Array.from({ length: n }, (_, i) => `<i style="--a:${(typeof amp === 'function' ? amp(i) : amp * shape(from + i)).toFixed(3)};--d:${i}"></i>`).join('');

/* ---------- sign in ---------- */
function gate(message) {
  clearTimeout(pollT); me = st = ans = null;
  document.title = 'Product Odyssey';
  $('#app').innerHTML = `<div class="gate"><header><img src="assets/logo.png" alt="prodX, The Product Management Club"></header>
  <main><div><h1>Product Odyssey</h1><p class="lead">Vaktaa teaches people to speak, but it has gone quiet. You have one quarter to bring back its voice.</p></div>
  <form id="login" novalidate><h2>Sign in with your team</h2>
    <label class="fld">User ID<input id="user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
    <div class="fld"><label for="pass">Password</label><div class="pw"><input id="pass" name="password" type="password" autocomplete="current-password" autocapitalize="characters" spellcheck="false" required><button type="button" id="peek" aria-pressed="false">Show</button></div></div>
    <p class="err" id="gateErr" role="alert">${esc(message || '')}</p>
    <button class="btn pri" id="btnLogin">Sign in</button>
    <p class="small">Your team lead has the login. Capitals and hyphens in the password don't matter.</p></form></main>
  <div class="sound" aria-hidden="true"><div class="wave">${bars(96, 3, i => (.03 + .97 * Math.pow(i / 95, 2.1)) * shape(i))}</div></div></div>`;
  knock();
}
/* wakes the server while people type, and says so early if it cannot be reached */
async function knock() {
  try { await fetch(API, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{"action":"ping"}', cache: 'no-store' }); if ($('#gateErr')?.dataset.net) { $('#gateErr').textContent = ''; delete $('#gateErr').dataset.net; } }
  catch (e) { const el = $('#gateErr'); if (el && (!el.textContent || el.dataset.net)) { el.dataset.net = 1; el.textContent = 'Can’t reach the game server. Check your internet. Trying again…'; setTimeout(knock, 4000); } }
}
async function signIn() {
  const user = $('#user').value.trim(), password = $('#pass').value, b = $('#btnLogin'), e = $('#gateErr');
  if (!user || !password) { e.textContent = 'Enter your user ID and password.'; (user ? $('#pass') : $('#user')).focus(); return; }
  b.disabled = true; b.textContent = 'Signing in…'; e.textContent = '';
  try { const r = await api('login', { user, password }); token = r.token; keep.set('odyssey-token', token); await enter(); }
  catch (x) { if ($('#gateErr')) { $('#gateErr').textContent = x.message; b.disabled = false; b.textContent = 'Sign in'; $('#pass').select(); } }
}
function signOut(message) { token = null; as = null; keep.set('odyssey-as', null); tab = 'briefing'; once = packErr = null; keep.set('odyssey-token', null); $$('dialog[open]').forEach(d => d.close()); gate(message); }
async function enter() {
  const { role } = await api('whoami');
  if (role === 'admin') { me = { role }; await adminLoad(); return; }
  take(await api('state', { full: true })); draw(true); poll();
}
/* store a server answer; the full one also carries the case and plan */
function take(r) {
  if (r.team) me = r;
  const was = st; st = r;
  if (r.run && r.run.step === 'round') { if (!ans || !was?.run?.round || was.run.round.n !== r.run.round.n || !dirty) ans = { ...r.run.ans }; }
  else { ans = null; dirty = false; }
  return was;
}
const phase = r => (!r || !r.run ? 'lobby:' + (r ? r.open : '') : r.run.step + r.run.hist.length) + (r && r.revealed) + (r && r.packVersion);
function poll() {
  clearTimeout(pollT);
  pollT = setTimeout(async () => {
    if (!token || !st) return;
    if (!busy && !document.hidden) try {
      const old = phase(st), wasOpen = st.open, blank = JSON.stringify(ans), r = await api('state');
      if (!busy) {
        const quiet = Date.now() - edited > 4000 && !dirty; take(r);
        if (phase(st) !== old) { if (st.open !== wasOpen || me.packVersion !== st.packVersion) take(await api('state', { full: true })); draw(true); }
        else if (st.run?.step === 'round' && quiet && JSON.stringify(ans) !== blank && document.activeElement?.id !== 'blk') draw();   // a teammate changed an answer
      }
    } catch (e) { /* the next poll tries again */ }
    if (st) poll();
  }, st?.run ? 8000 : 5000);
}
/* run one player action with the button held */
async function act(action, body) {
  if (busy) return; busy = true; const b = document.activeElement; if (b?.tagName === 'BUTTON') b.disabled = true;
  try { take(await api(action, body)); draw(true); }
  catch (e) { if (token) { toast(e.message); if (b) b.disabled = false; } }
  finally { busy = false; }
}

/* ---------- frame ---------- */
function frame(inner, solo) {
  const testing = me.role === 'test', playing = st.run?.step === 'round';
  return `<header class="top${st.run ? ' playing' : ''}"><img src="assets/logo.png" alt="prodX"><span class="who">${testing ? 'Test login' : esc(me.team.name)}</span>
    ${testing ? `<select id="as" aria-label="Simulation to test"${playing ? ' disabled' : ''}>${me.teams.map(t => `<option value="${esc(t.id)}"${t.id === me.team.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select>${st.run ? '<button id="btnReplay">Replay</button>' : ''}` : ''}
    ${st.run ? '<button id="btnCase">Case file</button>' : ''}<button id="btnTheme">${dark() ? 'Light' : 'Dark'} mode</button><button id="btnOut">Sign out</button></header>
    ${st.run ? band() : ''}<main class="room${solo ? ' solo' : ''}">${solo ? '' : wall()}<section class="sheet" id="sheet">${inner}</section></main>`;
}
function band() {
  const r = st.run, n = r.rounds, live = r.step === 'round', h = healthOf(r.vals);
  const segs = Array.from({ length: n }, (_, i) => {
    const x = r.hist[i], on = live && i === r.hist.length, a = x ? loud(healthOf(x.after)) : on ? loud(h) * .55 : .05;
    return `<div class="seg ${x ? 'played' : on ? 'now' : ''}"${on ? ' aria-current="step"' : ''}><div class="sw" aria-hidden="true"><div class="wave">${bars(18, i * 18, x || on ? a : () => .05)}</div></div><p><span>Round ${i + 1}</span><span>${x ? x.total + '<span class="sr"> points</span>/14' : on ? 'Now' : ''}</span></p></div>`;
  }).join('');
  return `<div class="band"><div class="hv" data-tip="All KPIs combined by weight. ${me.scoring.base} at the start, 100 when every target is met."><b id="hv">${one(h)}</b><span>Business Health</span></div>
  <div class="segs">${segs}</div><div class="ck" id="ck">${live ? `<b id="ckv">${mmss(r.round.deadline - now())}</b><span>left</span>` : ''}</div></div>`;
}
function wall() {
  const r = st.run, last = r.step === 'reveal' ? r.hist[r.hist.length - 1] : null, base = me.scoring.base;
  return `<aside class="kpis" aria-label="KPIs" tabindex="0"><h3>The business right now</h3><div class="kl">${me.kpis.map(k => {
    const v = r.vals[k.id], d = last ? last.delta[k.id] : 0, met = O.meets(k, v), up = O.isBetter(k, v - k.baseline);
    return `<div class="kpi${d ? ' moved' : ''}" style="--s:${base}%" data-tip="${esc(`${k.label}. Started at ${fmt(k, k.baseline)}. Target: ${goal(k)}. Counts for ${k.weight}% of Business Health.`)}"><span class="kn">${esc(k.short || k.label)}</span><b>${esc(fmt(k, v))}</b><span class="kt">${met ? 'Target met' : 'Target ' + esc(fmt(k, k.target))}</span><span class="kd ${d ? (O.isBetter(k, d) ? 'good' : 'bad') : ''}">${d ? esc(fmtD(k, d)) : ''}</span><span class="bar2"><i class="${met ? 'met' : up ? 'up' : Math.abs(v - k.baseline) > 1e-9 ? 'low' : ''}" data-w="${O.kpiHealth(k, v, base)}" style="width:${O.kpiHealth(k, fresh && last ? last.before[k.id] : v, base)}%"></i></span></div>`;
  }).join('')}</div></aside>`;
}
function draw(top) {
  fresh = !!top; const r = st.run, x = scrollX, y = scrollY;
  document.title = (me.role === 'test' ? 'Test: ' : '') + me.team.name + ', Product Odyssey';
  $('#app').innerHTML = !r ? frame(lobby(), true) : r.step === 'round' ? frame(round()) : r.step === 'reveal' ? frame(reveal()) : frame(final(), true);
  fresh = false; $('.sheet').scrollTop = 0;
  if (r?.step === 'round') { showSlider(); showLock(); tick(); }
  requestAnimationFrame(() => $$('.bar2 i').forEach(i => { i.style.width = i.dataset.w + '%'; }));
  if (top) { scrollTo(0, 0); $('#sheet h1,#sheet h2')?.focus({ preventScroll: true }); } else scrollTo(x, y);
}

/* ---------- before the clock ---------- */
function lobby() {
  const tabs = [['briefing', 'Briefing'], ['case', 'Case file'], ['plan', 'Your plan']], s = me.scoring;
  const start = `<div class="go"><div><h3>Ready for round 1?</h3><p>The ${minutes(me.firstRound)} start when you press the button. ${me.role === 'test' ? 'This is a test run, so you can replay it.' : 'Your team has one attempt.'}</p></div><button class="btn pri" id="btnStart">Start round 1</button></div>`;
  const wait = `<div class="go wait"><div><h3>The simulation is not open yet</h3><p>The ProdX team will open it for everyone together. This page updates by itself, so keep it open.</p></div></div>`;
  const cta = st.open ? start : wait, to = (id, t) => `<div class="go"><p>${id === 'case' ? 'Next, go over the case so the numbers are fresh.' : 'Next, see how we read your plan.'}</p><button class="btn pri" data-tab="${id}">${t}</button></div>`;
  const body = tab === 'case' ? caseHTML() + to('plan', 'See your plan') : tab === 'plan' ? planHTML() + cta : `
    <h1 class="hello" tabindex="-1">${esc(me.team.name)}</h1>
    <p class="intro">Your proposal for ${esc(me.case.company || 'the company')} goes live today. Over one quarter, ${s.rounds} decisions will show whether it holds up.</p>
    <div class="rules">
      <div><h3>${s.rounds} rounds, ${minutes(me.firstRound)} each</h3><p>Every round has one choice, one slider and one calculation. Keep a calculator ready.</p></div>
      <div><h3>One decision leads to the next</h3><p>Score 8 of 14 or more and you build on success. Score less and you get a recovery round.</p></div>
      <div><h3>${s.decision} points for decisions, ${s.health} for the business</h3><p>Good choices move the KPIs. Business Health starts at ${s.base} and reaches 100 when every target is met.</p></div>
      <div><h3>The clock never stops</h3><p>If you refresh or lose connection, sign in again. Your answers are saved, but time keeps running.</p></div>
      <div><h3>Lock in to submit</h3><p>You can't change an answer after locking in. If time runs out, whatever you have entered is submitted.</p></div>
      <div><h3>Play on one device</h3><p>Teammates can sign in and follow along, but the last answer entered on any device is the one that counts.</p></div>
    </div>${to('case', 'Read the case')}`;
  return `<nav class="tabs" aria-label="Before you start">${tabs.map(([id, t]) => `<button data-tab="${id}"${tab === id ? ' aria-current="page"' : ''}>${t}</button>`).join('')}</nav>${body}`;
}
function block(b) {
  switch (b.type) {
    case 'p': return `<p>${esc(b.text)}</p>`;
    case 'stats': return `<div class="stats">${(b.items || []).map(s => `<div class="stat"><div class="v ${s.tone === 'bad' ? 'bad' : ''}">${esc(s.value)}</div><div class="l">${esc(s.label)}</div></div>`).join('')}</div>`;
    case 'table': return `${b.title ? `<div class="tcap">${esc(b.title)}</div>` : ''}<table class="stack"><thead><tr>${(b.headers || []).map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${(b.rows || []).map(r => `<tr>${r.map((c, i) => `<td${i && r.length > 2 ? ` data-h="${esc(b.headers[i])}"` : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    case 'quotes': return `<div class="quotes">${(b.items || []).map(q => `<q>${esc(q)}</q>`).join('')}</div>`;
    case 'callout': return `<div class="callout">${b.title ? `<b>${esc(b.title)}</b>` : ''}${esc(b.text)}</div>`;
    case 'list': return `<ul>${(b.items || []).map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
    default: return '';
  }
}
function caseHTML() {
  const c = me.case, secs = c.sections || [];
  return `<div class="doc"><h2 tabindex="-1">${esc(c.title)}</h2><p>${esc(c.subtitle)}</p>${c.question ? `<p class="ques">${esc(c.question)}</p>` : ''}
  <nav class="jump" aria-label="Case sections">${secs.map((s, i) => `<button class="btn sm" data-sec="${i}">${esc(s.heading)}</button>`).join('')}</nav>
  ${secs.map((s, i) => `<section data-csec="${i}"><h3>${esc(s.heading)}</h3>${(s.blocks || []).map(block).join('')}</section>`).join('')}</div>`;
}
function planHTML() {
  const t = me.team, a = t.analysis;
  if (!a) return `<div class="doc"><h2 tabindex="-1">Your plan</h2><p>How we read your deck will appear here when the simulation opens.</p></div>`;
  const list = x => `<ul>${x.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
  return `<div class="doc"><h2 tabindex="-1">${esc(t.thesis || 'Your plan')}</h2>${t.northStar ? `<p class="ns">North star: ${esc(t.northStar)}</p>` : ''}${a.summary ? `<p>${esc(a.summary)}</p>` : ''}
  ${a.stats ? `<div class="stats">${a.stats.map(s => `<div class="stat"><div class="v ${s.tone === 'bad' ? 'bad' : ''}">${esc(s.value)}</div><div class="l">${esc(s.label)}</div>${s.note ? `<div class="n">${esc(s.note)}</div>` : ''}</div>`).join('')}</div>` : ''}
  ${a.bets ? `<h3>What you propose to build</h3><div class="bets">${a.bets.map(b => `<div class="bet"><h4 style="margin:0">${esc(b.title)}</h4><div class="small">${esc(b.team || '')}</div>${list(b.points || [])}<div class="mv">${esc(b.moves || '')}</div></div>`).join('')}</div>` : ''}
  ${a.notDoing ? `<p><b>Not doing:</b> ${a.notDoing.map(esc).join(', ')}.</p>` : ''}
  ${a.charts ? `<h3>The numbers behind it</h3><div class="charts">${a.charts.map(window.OdysseyChart).join('')}</div>` : ''}
  ${a.strengths || a.probes ? `<div class="two">${a.strengths ? `<div><h3>What holds up</h3>${list(a.strengths)}</div>` : ''}${a.probes ? `<div><h3>What we will test</h3>${list(a.probes)}</div>` : ''}</div>` : ''}</div>`;
}

/* ---------- a live round ---------- */
const SRC = { case: 'from the case', proposal: 'from your plan', assumed: 'assumed', 'worked out': 'worked out' };
function round() {
  const r = st.run, q = r.round, { mcq: m, slider: s, blank: b } = q, u = b.unit.startsWith('₹') ? b.unit.slice(1).trim() : b.unit;
  return `<div class="rh"><span>Round ${q.n} of ${r.rounds}</span>${q.week ? `<span>${esc(q.week)}</span>` : ''}${r.version ? `<span>${r.version === 'strong' ? 'Building on success' : 'Recovery round'}</span>` : ''}</div>
  <h2 tabindex="-1">${esc(q.title)}</h2><p class="scen">${esc(q.scenario)}</p>
  ${q.data.length ? `<dl class="dat">${q.data.map(d => `<div><dt>${esc(d.label)}</dt><dd>${esc(d.value)}${d.source ? `<small>${esc(SRC[d.source] || d.source)}</small>` : ''}</dd></div>`).join('')}</dl>` : ''}
  <section class="q"><div class="qh"><h3 id="mq">${esc(m.prompt)}</h3><span>Choice, 6 points</span></div>
    <div class="opts" role="radiogroup" aria-labelledby="mq">${m.options.map((o, i) => `<button class="opt" role="radio" data-opt="${esc(o.id)}" aria-checked="${o.id === ans.mcq}" tabindex="${o.id === ans.mcq || (!ans.mcq && !i) ? 0 : -1}"><span class="lt">${esc(o.id)}</span><span>${esc(o.text)}</span></button>`).join('')}</div></section>
  <section class="q"><div class="qh"><h3 id="sq">${esc(s.prompt)}</h3><span>Slider, 5 points</span></div>
    <div class="sli" id="sli"><output id="sv" for="si"></output><div class="slr"><button class="stp" data-step="-1" aria-label="Less">−</button><input type="range" id="si" min="${s.min}" max="${s.max}" step="${s.step}" value="${ans.slider ?? s.min}" aria-labelledby="sq"><button class="stp" data-step="1" aria-label="More">+</button></div>
    <div class="sle"><span>${esc(withUnit(s.min, s.unit))}</span><span>${esc(withUnit(s.max, s.unit))}</span></div></div></section>
  <section class="q"><div class="qh"><h3 id="bq">${esc(b.prompt)}</h3><span>Calculation, 3 points</span></div>
    <div class="bf"><button class="stp" id="sign" aria-label="Switch between plus and minus">±</button><label>${b.unit.startsWith('₹') ? '<span>₹</span>' : ''}<input id="blk" type="text" inputmode="decimal" autocomplete="off" placeholder="Your answer" value="${esc(ans.blank)}" aria-labelledby="bq">${u ? `<span>${esc(u)}</span>` : ''}</label></div></section>
  <div class="lockbar"><p id="hint" aria-live="polite"></p><button class="btn pri" id="btnLock">Lock in</button></div>`;
}
const live = () => st?.run?.step === 'round' && !!ans;
const missing = () => { const m = []; if (!ans.mcq) m.push('the choice'); if (ans.slider === null) m.push('the slider'); if (O.parseBlank(ans.blank) === null) m.push('the calculation'); return m; };
function showSlider() {
  const s = st.run.round.slider, el = $('#si'), v = Number(el.value), set = ans.slider !== null, t = set ? withUnit(v, s.unit) : 'Move to set';
  $('#sli').classList.toggle('unset', !set); $('#sv').textContent = t; el.setAttribute('aria-valuetext', set ? t : 'Not set yet');
  el.style.setProperty('--p', set ? (v - s.min) / (s.max - s.min) * 100 + '%' : '0%');
}
function showLock() {
  if (!$('#btnLock')) return; const m = missing();
  $('#btnLock').disabled = m.length > 0 || busy;
  $('#hint').textContent = saveState || (m.length ? 'Still to fill in: ' + m.join(', ') + '.' : 'All three answered. You can’t change them after locking in.');
}
function touched() { edited = Date.now(); dirty = true; showLock(); clearTimeout(saveT); saveT = setTimeout(saveDraft, 450); }
async function saveDraft() {
  if (!live() || !dirty || busy) return; if (saving) { saveT = setTimeout(saveDraft, 250); return; }
  saving = true; const n = st.run.round.n, sent = JSON.stringify(ans);
  try {
    const r = await api('draft', { n, ans });
    saveState = ''; if (live() && st.run.round.n === n) { if (JSON.stringify(ans) === sent) dirty = false; if (phase(r) !== phase(st)) { take(r); draw(true); } }
  } catch (e) { if (token && live()) { saveState = 'Not saved yet. Reconnecting…'; clearTimeout(saveT); saveT = setTimeout(saveDraft, 1500); } }
  finally { saving = false; if (live()) showLock(); }
}
function choose(id, focus) {
  if (!live() || busy) return; ans.mcq = id;
  $$('.opt').forEach(o => { const on = o.dataset.opt === id; o.setAttribute('aria-checked', on); o.tabIndex = on ? 0 : -1; if (on && focus) o.focus(); }); touched();
}
function setSlider() { if (!live() || busy) return; ans.slider = Number($('#si').value); showSlider(); touched(); }
function setBlank(raw) {
  if (!live() || busy) return;
  let t = raw.replace(/[−–]/g, '-').replace(/[^\d.\-]/g, ''); const neg = t.startsWith('-'); t = t.replace(/-/g, '');
  const i = t.indexOf('.'); if (i >= 0) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, '');
  const c = (neg ? '-' : '') + t.slice(0, 14), el = $('#blk');
  if (el.value !== c) { const p = Math.max(0, el.selectionStart - (el.value.length - c.length)); el.value = c; try { el.setSelectionRange(p, p); } catch (e) {} }
  ans.blank = c; touched();
}
async function lock(timeUp) {
  if (!live() || busy || (!timeUp && missing().length)) return;
  busy = true; clearTimeout(saveT); const n = st.run.round.n, mine = { ...ans }; showLock(); $('#btnLock').textContent = 'Locking in…';
  while (token && st?.run?.step === 'round' && st.run.round.n === n) {
    try { const r = await api('lock', { n, ans: mine }); if (r.run.step === 'round' && r.run.round.n === n) { await new Promise(f => setTimeout(f, 400)); continue; } dirty = false; saveState = ''; take(r); draw(true); }
    catch (e) {
      if (!token) break;
      if (e.code !== 'offline' && e.code !== 'busy' && e.code !== 'server') { toast(e.message); break; }
      $('#hint').textContent = 'No connection. Trying again…'; await new Promise(f => setTimeout(f, 1500));
    }
  }
  busy = false; if (live() && $('#btnLock')) { $('#btnLock').textContent = 'Lock in'; showLock(); }
}

/* ---------- consequence ---------- */
function moves(kpi) {
  const l = me.kpis.filter(k => kpi && kpi[k.id]);
  return l.length ? `<ul class="moves">${l.map(k => `<li class="${O.isBetter(k, kpi[k.id]) ? 'good' : 'bad'}">${O.isBetter(k, kpi[k.id]) ? '▲' : '▼'} ${esc(k.short || k.label)} ${esc(fmtD(k, kpi[k.id]))}</li>`).join('')}</ul>` : '';
}
function reveal() {
  const r = st.run, h = r.hist[r.hist.length - 1], a = healthOf(h.before), b = healthOf(h.after), d = O.round1(b - a), last = !h.next;
  const say = h.total >= 12 ? 'The plan is landing' : h.total >= 8 ? 'Good progress, with gaps' : d < 0 ? 'The business took a hit' : 'A weak round';
  const row = (pt, max, given, why, kpi) => `<div class="why"><div class="pt">${pt}<small>of ${max}</small></div><div><h3>${given}</h3><p>${why}</p>${moves(kpi)}</div></div>`;
  return `<div class="rh"><span>Round ${r.hist.length} of ${r.rounds}</span>${h.week ? `<span>${esc(h.week)}</span>` : ''}<span>${h.timedOut ? 'Time ran out' : 'Used ' + mmss(h.timeMs)}</span></div>
  <div class="verdict"><b aria-hidden="true">${h.total}</b><div><h2 tabindex="-1"><span class="sr">${h.total} of 14 points. </span>${say}</h2><p class="small">of 14 points. Business Health ${d === 0 ? 'did not move' : `went ${d > 0 ? 'up' : 'down'} ${one(Math.abs(d))} to ${one(b)}`}.</p></div></div>
  ${h.timedOut ? '<p class="err" style="margin-top:18px">Your answers were submitted as they were when time ran out. Anything left empty scored zero.</p>' : ''}
  ${h.mcq ? row(h.points.mcq, 6, `${esc(h.mcq.id)}. ${esc(h.mcq.text)}`, esc(h.mcq.why), h.mcq.kpi) : row(0, 6, 'No choice made', 'Nothing was selected, so nothing changed.')}
  ${h.slider ? row(h.points.slider, 5, esc(withUnit(h.slider.value, h.slider.unit)), esc(h.slider.why), h.slider.kpi) : row(0, 5, 'Slider not set', 'Nobody set this, so nothing changed.')}
  ${row(h.points.blank, 3, h.blank.given === null ? 'No calculation entered' : `${esc(withUnit(h.blank.given, h.blank.unit))}, ${h.blank.right ? 'correct' : 'not correct'}`, `The answer is ${esc(withUnit(h.blank.answer, h.blank.unit))}. ${esc(h.blank.working)}`)}
  <div class="go">${last ? '<div><h3>The quarter is over</h3><p>See your final score and where the business ended up.</p></div>' : `<div><h3>${h.next.version === 'strong' ? 'Next, build on success' : 'Next, a recovery round'}</h3><p>${st.open ? `${h.next.week ? esc(h.next.week) + '. ' : ''}The ${minutes(h.next.seconds)} start when you press the button.` : 'The ProdX team has paused the simulation. You can carry on when it opens again.'}</p></div>`}
  <button class="btn pri" id="btnNext"${st.open ? '' : ' disabled'}>${last ? 'See the final report' : 'Start round ' + (r.hist.length + 1)}</button></div>`;
}

/* ---------- final report ---------- */
const boardRows = (rows, big) => rows.map(r => `<div class="lbr${r.you ? ' you' : ''}"><span class="rk">${r.rank}</span><div class="nm">${esc(r.name)}${r.you ? ' (you)' : ''}<small>Decisions ${one(r.decision)} of 70, Business Health ${one(r.health)}, time ${mmss(r.timeMs)}</small></div><span class="sc">${one(r.total)}</span></div>`).join('');
function final() {
  const r = st.run, R = r.result, s = me.scoring, hit = me.kpis.filter(k => O.meets(k, r.vals[k.id])).length;
  return `<div class="final"><div class="sum"><div class="big" aria-hidden="true">${one(R.total)}</div><div><p class="small">${esc(me.team.name)}, out of 100</p><h2 tabindex="-1"><span class="sr">${one(R.total)} out of 100. </span>${esc(r.grade ? r.grade.label : 'Final report')}</h2>
  <p style="margin-top:8px">${one(R.decision)} of ${s.decision} for decisions and ${one(R.healthPoints)} of ${s.health} for Business Health. ${hit} of ${me.kpis.length} KPIs met their target. Total time ${mmss(R.timeMs)}.</p></div></div>
  <div class="wv" aria-hidden="true"><div class="wave">${r.hist.map((h, i) => bars(18, i * 18, loud(healthOf(h.after)))).join('')}</div></div>
  <p class="small">The company's voice over the quarter. Business Health went from ${s.base} to ${one(R.health)}.</p>
  <div class="act"><button class="btn" id="btnPrint">Save or print this report</button>${me.role === 'test' ? '<button class="btn pri" id="btnReplay2">Replay</button>' : ''}</div>
  ${st.board ? `<h3>Leaderboard</h3>${boardRows(st.board)}` : me.role === 'team' ? '<h3>Leaderboard</h3><p>It appears here once the ProdX team announces the result.</p>' : ''}
  <h3>Your five decisions</h3><ol class="five">${r.hist.map((h, i) => `<li><b>Round ${i + 1}. ${esc(h.title)}</b><b class="p">${h.total}<span class="small"> of 14</span></b><span>${h.mcq ? esc(h.mcq.text) : 'No choice made'}</span><span class="small">Slider: ${h.slider ? esc(withUnit(h.slider.value, h.slider.unit)) : 'not set'}. Calculation: ${h.blank.right ? 'correct' : 'not correct'}. Time: ${mmss(h.timeMs)}${h.version ? '. ' + (h.version === 'strong' ? 'Built on success' : 'Recovery round') : ''}.</span></li>`).join('')}</ol>
  <h3>Where the business ended up</h3><table class="stack"><thead><tr><th>KPI</th><th class="num">Start</th><th class="num">Final</th><th class="num">Target</th><th>Result</th></tr></thead><tbody>${me.kpis.map(k => { const v = r.vals[k.id], ok = O.meets(k, v); return `<tr><td>${esc(k.label)}</td><td class="num" data-h="Start">${esc(fmt(k, k.baseline))}</td><td class="num" data-h="Final"><b>${esc(fmt(k, v))}</b></td><td class="num" data-h="Target">${esc(goal(k))}</td><td class="${ok ? 'good' : 'bad'}">${ok ? 'Met' : 'Missed'}</td></tr>`; }).join('')}</tbody></table></div>`;
}

/* ---------- clock ---------- */
let said = '';
function tick() {
  if (!live() || !$('#ckv')) return;
  const left = st.run.round.deadline - now();
  if (left <= 0) { $('#ckv').textContent = '0:00'; return void lock(true); }
  $('#ckv').textContent = mmss(left); $('#ck').classList.toggle('hot', left <= 30000);
  const s = Math.ceil(left / 1000), id = st.run.round.n + ':' + s;
  if ([60, 30, 10].includes(s) && said !== id) { said = id; $('#say').textContent = s + ' seconds left'; }
}
setInterval(() => { tick(); $$('[data-until]').forEach(e => { e.textContent = mmss(e.dataset.until - now()); }); }, 200);

/* ---------- organisers ---------- */
async function adminLoad(action = 'overview', body) {
  clearTimeout(pollT);
  try { st = await api(action, body); drawAdmin(); }
  catch (e) { if (!token) return; if (action === 'pack') { packErr = e; drawAdmin(); } else toast(e.message); if (!st) throw e; }
  pollT = setTimeout(function again() { if (!token || me?.role !== 'admin') return; if (armed || document.hidden || $('#podium').open) pollT = setTimeout(again, 1000); else adminLoad(); }, 4000);
}
const ago = t => { const s = Math.round((now() - t) / 1000); return s < 45 ? 'here now' : s < 3600 ? `seen ${Math.max(1, Math.round(s / 60))} min ago` : `seen ${Math.round(s / 3600)} h ago`; };
const arm = (id, label, sure, cls = '') => `<button class="btn sm ${cls}${armed === id ? ' armed' : ''}" data-arm="${esc(id)}">${armed === id ? sure : label}</button>`;
function drawAdmin() {
  const s = st, T = s.teams, done = T.filter(t => t.result).length, playing = T.filter(t => t.step && !t.result).length, y = scrollY, x = $('.roster')?.scrollLeft || 0;
  document.title = 'Organiser desk, Product Odyssey';
  const state = t => t.result ? 'Finished' : !t.step ? 'Not started' : t.step === 'round' ? `Round ${t.played + 1}, <span class="tn" data-until="${t.deadline}">${mmss(t.deadline - now())}</span> left` : `Between rounds ${t.played} and ${t.played + 1}`;
  $('#app').innerHTML = `<header class="top"><img src="assets/logo.png" alt="prodX"><span class="who">Organiser desk</span><button id="btnTheme">${dark() ? 'Light' : 'Dark'} mode</button><button id="btnOut">Sign out</button></header>
  <main class="desk"><div class="ctl"><div><h2>${!T.length ? 'Load the simulations to begin' : s.open ? 'The event is open' : 'The event is closed'}</h2><p>${T.length ? `${done} of ${T.length} teams finished, ${playing} playing. ${s.open ? 'Teams can start and carry on.' : 'Teams can sign in and read the case, but cannot start a round.'}` : 'Choose the JSON file below.'}</p></div>
  ${T.length ? `<div class="rowx">${s.open ? arm('close', 'Close the event', 'Yes, close it') : '<button class="btn sm pri" data-do="open">Open the event</button>'}<button class="btn sm" data-do="show"${s.board.length ? '' : ' disabled'}>Show leaderboard</button>${s.revealed ? '<button class="btn sm" data-do="hide">Hide it from teams</button>' : arm('reveal', 'Reveal it to teams', 'Yes, reveal it')}<button class="btn sm" data-do="csv"${T.some(t => t.played) ? '' : ' disabled'}>Export CSV</button></div>` : ''}</div>
  ${once ? `<div class="once"><h3>${once.length > 1 ? 'New logins' : 'New login for ' + esc(once[0].name)}</h3><p>Copy ${once.length > 1 ? 'these' : 'this'} now. Passwords are not shown again.</p><ul>${once.map(c => `<li>${once.length > 1 ? esc(c.name) + ': ' : ''}user ID <code>${esc(c.user)}</code>, password <code>${esc(c.password)}</code></li>`).join('')}</ul><button class="btn sm" data-do="seen">I have copied ${once.length > 1 ? 'them' : 'it'}</button></div>` : ''}
  ${T.length ? `<div class="roster"><table><thead><tr><th>Team</th><th>Status</th><th class="num">Decision points</th><th class="num">Business Health</th><th class="num">Final score</th><th></th></tr></thead><tbody>${T.map(t => `<tr><td><b>${esc(t.name)}</b><div class="small"><span class="dot${t.seen && now() - t.seen < 45e3 ? ' on' : ''}"></span>${esc(t.user || 'no login')}, ${t.seen ? ago(t.seen) : 'not signed in yet'}</div></td><td class="st">${state(t)}</td><td class="num">${t.step ? `${t.points} of ${t.played * 14}` : ''}</td><td class="num">${t.step ? one(t.health) : ''}</td><td class="num"><b>${t.result ? one(t.result.total) : ''}</b></td><td><div class="rowx" style="justify-content:flex-end">${arm('password:' + t.id, 'New password', 'Replace password?')}${t.step ? arm('reset:' + t.id, 'Reset attempt', 'Erase this attempt?') : ''}</div></td></tr>`).join('')}</tbody></table></div>` : ''}
  <div class="more"><div><h3>Load simulations</h3><p>One JSON file holds the case, the KPIs and every team. It is checked before it replaces the current one. New teams get a login automatically.</p><label class="btn sm" style="display:inline-block">Choose a JSON file<input type="file" id="file" accept=".json,application/json" class="sr"></label>
  ${packErr ? `<div role="alert"><p class="err" style="color:var(--bad)">${esc(packErr.message)}</p>${packErr.details ? `<ul class="errs">${packErr.details.map(d => `<li><b>${esc(d.where)}</b>: ${esc(d.msg)}</li>`).join('')}</ul>` : ''}</div>` : ''}</div>
  ${T.some(t => t.step) ? `<div><h3>Clear everything</h3><p>Erases every team's attempt and hides the leaderboard. Export the CSV first if you need the scores.</p>${arm('resetAll', 'Reset all attempts', 'Erase every attempt?')}</div>` : ''}</div></main>`;
  scrollTo(0, y); if ($('.roster')) $('.roster').scrollLeft = x; if (armed) $(`[data-arm="${CSS.escape(armed)}"]`)?.focus({ preventScroll: true });
}
let armT = 0;
async function confirmArm(id) {
  clearTimeout(armT);
  if (armed !== id) { armed = id; drawAdmin(); armT = setTimeout(() => { armed = null; if (me?.role === 'admin') drawAdmin(); }, 6000); return; }
  armed = null; const [what, team] = id.split(/:(.*)/s);
  if (what === 'password') { try { const r = await api('password', { team }); once = [{ ...r, name: st.teams.find(t => t.id === team).name }]; await adminLoad(); scrollTo(0, 0); } catch (e) { toast(e.message); drawAdmin(); } return; }
  return adminLoad(what === 'close' ? 'open' : what, { team, value: what === 'reveal' });
}
function podium() {
  $('#podium').innerHTML = `<div class="dh"><h2 tabindex="-1">Leaderboard</h2><button class="btn sm" data-close>Close</button></div>${boardRows(st.board)}`; $('#podium').showModal();
}
function csv() {
  const n = st.scoring.rounds, per = Array.from({ length: n }, (_, i) => i), rk = Object.fromEntries(st.board.map(b => [b.id, b.rank]));
  const head = ['Rank', 'Team', 'Status', 'Total score', 'Decision points', 'Health points', 'Business Health', 'Total time (sec)', ...per.flatMap(i => ['version', 'points', 'choice', 'slider', 'calculation', 'time (sec)'].map(x => `R${i + 1} ${x}`)), ...st.kpis.map(k => 'Final ' + k.label), 'Finished at'];
  const body = [...st.teams].sort((a, b) => (rk[a.id] || 99) - (rk[b.id] || 99)).map(t => { const R = t.result || {}; return [rk[t.id] || '', t.name, t.result ? 'Finished' : t.step ? 'In progress' : 'Not started', R.total, R.decision, R.healthPoints, R.health, t.result ? Math.round(R.timeMs / 1000) : '',
    ...per.flatMap(i => { const h = t.hist[i]; return h ? [h.version || 'start', h.total, h.mcq ? h.mcq.id : 'none', h.slider ? withUnit(h.slider.value, h.slider.unit) : 'not set', (h.blank.given ?? 'empty') + (h.blank.right ? ' (correct)' : ' (wrong)'), Math.round(h.timeMs / 1000)] : ['', '', '', '', '', '']; }), ...st.kpis.map(k => (t.vals ? t.vals[k.id] : '')), R.at]; });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([O.toCSV([head, ...body])], { type: 'text/csv;charset=utf-8' })); a.download = 'product_odyssey_results.csv';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- small helpers ---------- */
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 6000); }
const dark = () => document.documentElement.dataset.mode === 'dark';
function theme(m) { document.documentElement.dataset.mode = m; if ($('#btnTheme')) $('#btnTheme').textContent = (dark() ? 'Light' : 'Dark') + ' mode'; }
const replay = async () => { tab = 'briefing'; await act('replay'); };

/* ---------- events ---------- */
document.addEventListener('submit', e => { if (e.target.id === 'login') { e.preventDefault(); signIn(); } });
document.addEventListener('click', e => {
  if (e.target.tagName === 'DIALOG') return e.target.close();
  const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset;
  if (d.close !== undefined) return t.closest('dialog').close();
  if (d.tab) { tab = d.tab; return draw(true); }
  if (d.sec !== undefined) return t.closest('.doc').querySelector(`[data-csec="${d.sec}"]`).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  if (d.opt) return choose(d.opt);
  if (d.step) { const i = $('#si'); if (!live()) return; if (ans.slider !== null) d.step > 0 ? i.stepUp() : i.stepDown(); return setSlider(); }
  if (d.arm) return void confirmArm(d.arm);
  if (d.do) switch (d.do) { case 'open': return void adminLoad('open', { value: true }); case 'hide': return void adminLoad('reveal', { value: false }); case 'show': return podium(); case 'csv': return csv(); case 'seen': once = null; return drawAdmin(); }
  switch (t.id) {
    case 'peek': { const p = $('#pass'), on = p.type === 'password'; p.type = on ? 'text' : 'password'; t.textContent = on ? 'Hide' : 'Show'; t.setAttribute('aria-pressed', on); return p.focus(); }
    case 'btnTheme': theme(dark() ? 'light' : 'dark'); return keep.set('odyssey-theme', document.documentElement.dataset.mode);
    case 'btnOut': api('logout').catch(() => {}); return signOut('');
    case 'btnStart': return void act('start'); case 'btnNext': return void act('next', { n: st.run.hist.length }); case 'btnLock': return void lock(false);
    case 'btnReplay': case 'btnReplay2': return void replay(); case 'btnPrint': return print();
    case 'btnCase': $('#drawer').innerHTML = `<div class="dh"><h3>Case file</h3><button class="btn sm" data-close>Close</button></div>${caseHTML()}`; return $('#drawer').showModal();
    case 'sign': { const b = $('#blk'); return setBlank(b.value.startsWith('-') ? b.value.slice(1) : '-' + b.value); }
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'as') { as = e.target.value; keep.set('odyssey-as', as); tab = 'briefing'; api('state', { full: true }).then(r => { take(r); draw(true); }, x => toast(x.message)); }
  if (e.target.id === 'file' && e.target.files[0]) e.target.files[0].text().then(text => { packErr = null; return adminLoad('pack', { text }).then(() => { if (!packErr && st.created) { once = st.created.length ? st.created : null; drawAdmin(); toast(`Loaded ${st.teams.length} teams.`); } }); });
});
document.addEventListener('input', e => { if (e.target.id === 'si') setSlider(); else if (e.target.id === 'blk') setBlank(e.target.value); });
document.addEventListener('pointerup', e => { if (e.target.id === 'si') setSlider(); });   // a tap accepts the value already shown
document.addEventListener('keydown', e => {
  if (!live() || $('dialog[open]')) return; const id = e.target.id;
  if (id === 'si') { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSlider(); } return; }
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  const o = st.run.round.mcq.options, k = e.key.toUpperCase();
  if (o.some(x => x.id === k)) return choose(k, true);
  if (e.target.dataset?.opt && /^Arrow/.test(e.key)) { e.preventDefault(); const i = o.findIndex(x => x.id === e.target.dataset.opt), n = o.length; choose(o[(i + (/Down|Right/.test(e.key) ? 1 : n - 1)) % n].id, true); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && st && me?.role !== 'admin') { tick(); if (!busy && !dirty) api('state').then(r => { const o = phase(st); take(r); if (phase(st) !== o) draw(true); }, () => {}); } });
const tip = $('#tip');
document.addEventListener('pointermove', e => {
  const t = e.pointerType === 'mouse' && e.target.closest?.('[data-tip]'); if (!t) { tip.style.opacity = 0; return; }
  tip.textContent = t.dataset.tip; tip.style.opacity = 1; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14)) + 'px'; tip.style.top = Math.min(innerHeight - tip.offsetHeight - 8, e.clientY + 16) + 'px';
});

/* ---------- start ---------- */
theme(keep.get('odyssey-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
if (!token) gate(); else (async function resume() {
  try { await enter(); } catch (e) { if (token) { $('#app').innerHTML = `<p class="boot">${esc(e.message)} Trying again…</p>`; setTimeout(resume, 2500); } }
})();
})();
