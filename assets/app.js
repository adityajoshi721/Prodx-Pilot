/* Product Odyssey, Night shift edition. Shows what the game server sends and sends back what the team decides.
   No case, answer, effect or scoring rule lives in this file. */
(function () {
  'use strict';
  const { esc, rs, lakh, one, kpi, tower, people, skyline, runway, waterfall, trends, funnel, journey, resources, path } = window.Viz, scene = window.Art.scene;
  const app = document.getElementById('app'), $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, calm() ? 0 : ms));
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } } };
  const S = { token: store.get('ns-token'), as: store.get('ns-as') || undefined, d: null, offset: 0, key: '', busy: false, L: null, fund: false, stage: null, floor: 0, practice: null, prevStep: null };
  const logo = '<img class="logo" src="assets/logo.png" alt="ProdX, the Product Management Club of IIM Raipur" width="120" height="42">';
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const say = t => { const e = $('#say'); e.textContent = ''; setTimeout(() => { e.textContent = t; }, 30); };
  let toastT; const toast = (t, ms = 4200) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); };

  /* ---------- server ---------- */
  async function api(action, body = {}) {
    let r, j;
    try { r = await fetch(window.ODYSSEY_API, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ action, token: S.token, as: S.as, ...body }) }); j = await r.json(); }
    catch { throw Object.assign(new Error('The connection dropped. Check your internet. Your saved answers are safe.'), { code: 'network' }); }
    if (!r.ok) throw Object.assign(new Error(j.error ? j.error.message : 'Something went wrong. Try again.'), { code: j.error && j.error.code, details: j.error && j.error.details });
    if (j.now) S.offset = j.now - Date.now();
    return j;
  }
  function take(j) { const keep = S.d && !j.kpis ? S.d : {}; S.d = { ...keep, ...j }; if (j.teamId && S.as !== undefined) S.as = j.teamId; }
  async function act(action, body = {}) {
    if (S.busy) return null; S.busy = true; app.setAttribute('aria-busy', 'true');
    try { const j = await api(action, body); take(j); return j; }
    catch (e) { if (e.code === 'signed_out') { signOut(true); toast(e.message); } else toast(e.message); return null; }
    finally { S.busy = false; app.removeAttribute('aria-busy'); }
  }
  function signOut(quiet) { if (!quiet && S.token) api('logout').catch(() => {}); store.set('ns-token', null); Object.assign(S, { token: null, d: null, L: null, stage: null, practice: null, key: '' }); gone = null; veil(null); closeBook(); draw(); }

  /* ---------- small parts ---------- */
  function countUp(el, from, to, ms = 380) { if (!el || from === to || calm()) { if (el) el.textContent = to; return; } const t0 = performance.now(); el.textContent = from; (function f(t) { const p = Math.min(1, (t - t0) / ms), e = 1 - (1 - p) ** 3; el.textContent = Math.round(from + (to - from) * e); if (p < 1 && el.isConnected) requestAnimationFrame(f); else el.textContent = to; })(t0); }
  const src = s => (s ? `<small class="src">${esc(s)}</small>` : '');
  function steps(n, state) { return `<ol class="path" aria-label="Round ${n} of 5">${[1, 2, 3, 4, 5].map(i => `<li class="${i < n || (i === n && state === 'done') ? 'past' : i === n ? 'now' : ''}"><i></i><span>Round ${i}</span></li>`).join('')}</ol>`; }
  function bar(run, { clock, practice } = {}) {
    const t = S.d && S.d.teams;
    return `<header class="bar">${logo}<span class="d evt">${esc(S.d ? S.d.team.name : 'Product Odyssey')}</span>${practice ? '<b class="pill">Practice: nothing here counts</b>' : run ? steps(run.n, run.step === 'result' || run.step === 'final' ? 'done' : '') : '<span class="grow"></span>'}
      ${run && !practice ? `<b class="hb">Health ${Math.round(run.health)}</b>` : ''}${clock ? '<div class="d clock" id="clock" role="timer" aria-label="Time left">0:00</div>' : ''}
      <div class="tools-top">${t ? `<select id="as" aria-label="Simulation to test">${t.map(x => `<option value="${esc(x.id)}"${x.id === S.d.team.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select><button class="b3" data-a="replay">Start over</button>` : ''}${S.d && !practice && run ? '<button class="b3" data-a="book">Reports and case</button>' : ''}${clock ? '' : '<button class="b3" data-a="out">Sign out</button>'}</div></header>`;
  }
  const left = (run, prev) => `<section class="hq" aria-label="Business Health and KPIs">${skyline}<div class="stk">${tower({ kpis: S.d.kpis, vals: run.vals, lights: run.lights, health: run.health, prev, crisis: run.crisis })}<div class="st"><div><b>User Trust ${run.trust}</b><p class="m">A full row of lights means a KPI is on target</p></div>${people(run.trust)}</div></div></section>`;
  const out = run => { const b = run.burn.salary + run.burn.ai - (run.income || 0); let l = run.loan; return () => { const p = Math.min(S.d.rules.repay, l); l -= p; return b + p; }; };
  const burnText = run => `About ${rs(run.burn.salary + run.burn.ai)} lakh goes every round: ${rs(run.burn.salary)} salaries, ${rs(run.burn.ai)} AI`;
  const resBar = (run, committed = 0) => `<section class="res" aria-label="Your resources"><div class="rc"><div><h3>Cash</h3><div class="d big">${rs(run.cash)}<small> lakh</small></div><p class="m">${burnText(run)}</p></div><div><p class="m">With no new bets, ₹ lakh</p>${runway(run.cash, out(run), run.step === 'result' ? run.n + 1 : run.n)}</div></div>
    <div><h3>Team</h3><div class="d big"><span id="wkleft">${run.weeks - committed}</span><small> weeks</small></div><div class="slots" id="slots" aria-hidden="true">${slots(run.weeks, committed)}</div></div><div><h3>Trust</h3><div class="d big">${run.trust}</div><p class="m">Low Trust weakens every gain</p></div></section>`;
  const slots = (n, used) => Array.from({ length: Math.max(n, 1) }, (_, i) => `<i class="${i < n - used ? 'h' : 'u'}"></i>`).join('');

  /* ---------- login ---------- */
  function city(name) {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const layer = (y0, c, w0, lit, minH, maxH) => { let x = -20, s = '', w = ''; while (x < 1640) { const bw = w0 + rnd() * w0 * .7, h = minH + rnd() * (maxH - minH), y = y0 - h; if (x + bw > 860 && x < 1250 && c === '#05282f') { x += bw; continue; } s += `M${x.toFixed(0)} ${y.toFixed(0)}h${bw.toFixed(0)}V900H${x.toFixed(0)}Z`; for (let i = 0; i < lit; i++) { const wx = x + 10 + Math.floor(rnd() * (bw - 26) / 18) * 18, wy = y + 14 + Math.floor(rnd() * (h - 30) / 24) * 24; w += `<rect class="lit" style="--t:${(rnd() * 1.5).toFixed(2)}s" x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="9" height="12"/>`; } x += bw + rnd() * 14; } return `<path d="${s}" fill="${c}"/><g fill="${c === '#05282f' ? '#ffc531' : c === '#083f49' ? '#c99a2a' : '#3d8c95'}">${w}</g>`; };
    let t = ''; for (let f = 0; f < 11; f++) for (let c = 0; c < 9; c++) { const on = rnd() < .62; t += `<rect class="${on ? 'lit' : ''}" style="--t:${(.5 + (10 - f) * .09 + rnd() * .2).toFixed(2)}s" x="${944 + c * 24}" y="${372 + f * 42}" width="17" height="26" fill="${on ? '#ffc531' : '#0c3a42'}"/>`; }
    const narrow = innerWidth / innerHeight < .9, lines = (name || 'Product Odyssey').length > 11 && /\s/.test(name || 'Product Odyssey') ? [(name || 'Product Odyssey').split(' ').slice(0, -1).join(' '), (name || 'Product Odyssey').split(' ').slice(-1)[0]] : [name || 'Product Odyssey'], big = Math.min(92, 560 / Math.max(...lines.map(l => l.length)) * 1.06);
    return `<svg class="city" viewBox="${narrow ? '820 60 456 900' : '0 0 1600 900'}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="1600" height="960" fill="#0e5560"/><circle cx="1390" cy="150" r="52" fill="#ffe9ae"/><circle cx="1412" cy="136" r="46" fill="#0e5560"/>${layer(900, '#0b4a55', 70, 3, 300, 560)}${layer(900, '#083f49', 90, 4, 190, 400)}${layer(900, '#05282f', 110, 4, 90, 250)}
      <g><path d="M1160 340h34v560h-34Z" fill="#03191e"/><rect x="930" y="352" width="230" height="548" fill="#05282f"/>${t}<path d="M960 300v52M1130 300v52" stroke="#03191e" stroke-width="10"/><g class="marquee"><rect x="${1045 - 200}" y="${lines.length > 1 ? 130 : 190}" width="400" height="${lines.length > 1 ? 176 : 116}" fill="#05282f" stroke="#ffc531" stroke-width="7"/>${lines.map((l, i) => `<text x="1045" y="${(lines.length > 1 ? 207 : 274) + i * 78}" font-size="${big}" text-anchor="middle">${esc(l)}</text>`).join('')}</g></g>
      <g class="tr"><rect x="-420" y="846" width="400" height="34" fill="#f2fbf7"/>${Array.from({ length: 14 }, (_, i) => `<rect x="${-412 + i * 28}" y="852" width="20" height="13" fill="#ffc531"/>`).join('')}<rect x="-420" y="872" width="400" height="5" fill="#ff6f4d"/></g><rect y="880" width="1600" height="80" fill="#03191e"/></svg>`;
  }
  function loginScreen(err) {
    paint('login', `<main class="login${S.seen ? ' skip' : ''}">${city()}<section class="gatebox">${logo}<h1>Keep the lights on for one quarter</h1><p>Your deck is now a company. Run it for five rounds, on a tight budget.</p>
      <form id="login" novalidate><label for="u">Team ID</label><input id="u" name="u" autocomplete="username" autocapitalize="none" spellcheck="false" required><label for="p">Password</label><div class="pw"><input id="p" name="p" type="password" autocomplete="current-password" required><button type="button" class="b3" data-a="eye" aria-pressed="false">Show</button></div><p class="err" id="err" role="alert">${esc(err || '')}</p><button class="go" id="enter">Sign in</button><p class="m">Lost your login? Ask a ProdX organiser.</p></form></section></main>`);
    S.seen = true;
  }
  async function signIn(f) {
    const u = f.u.value.trim(), p = f.p.value, err = $('#err'), b = $('#enter'); if (!u || !p) { err.textContent = 'Enter your team ID and password.'; (u ? f.p : f.u).focus(); return; }
    b.disabled = true; b.textContent = 'Signing in…'; err.textContent = '';
    try { const j = await api('login', { user: u, password: p, token: undefined }); S.token = j.token; store.set('ns-token', j.token); S.as = j.role === 'test' ? store.get('ns-as') || undefined : undefined; S.fresh = true; await boot(); }
    catch (e) { err.textContent = e.message; b.disabled = false; b.textContent = 'Sign in'; f.p.select(); }
  }
  function revealScreen() {
    const t = S.d.team; paint('reveal', `<main class="login reveal">${city(t.name)}<section class="gatebox"><p class="lead">The night shift is yours</p><h1>${esc(t.name)}</h1><p>${esc(t.deck)}</p><button class="go" data-a="brief">Read your briefing</button></section></main>`);
    say(`Signed in as ${t.name}`);
  }

  /* ---------- briefing: a lift with five floors ---------- */
  const FLOORS = ['The company', 'The learners', 'The problem', 'Your plan', 'Your starting line'];
  const table = (head, col) => { for (const s of S.d.case.sections) for (const b of s.blocks || []) if (b.type === 'table' && b.headers[0] === head) return col ? b.rows.map(r => r[col]) : b.rows; return []; };
  function floorBody(i) {
    const d = S.d, t = d.team, a = t.analysis || { stats: [], bets: [], notDoing: [] };
    if (i === 0) return `<div class="duo"><div><h1>${esc(d.case.company)} teaches spoken English to Hindi-first learners</h1><p>Lessons are free. A ₹299 monthly plan unlocks conversations with an AI coach, and every minute of that costs money.</p><dl class="facts big"><div><dt>Monthly users</dt><dd>9 lakh</dd></div><div><dt>Paying users</dt><dd>46,000</dd></div><div><dt>Monthly revenue</dt><dd>₹1.37 crore</dd></div><div><dt>AI cost</dt><dd>₹1.20 a minute</dd></div><div><dt>Cash in the bank</dt><dd>₹36 crore</dd></div><div><dt>Engineers</dt><dd>14</dd></div></dl><p class="m">${esc(d.case.company)} is a fictional company.</p></div>${scene('home; phone 196 212 1.5 mic; person 92 210 1.5 m long phone; bubble 92 46 .9 hindi; coach 292 208 1.2; bubble 292 92 .8 abc flip', 'A learner practising English with an AI coach')}</div>`;
    if (i === 1) { const L = [['College students', 'c cap', '“I do one lesson at 11:58 to save my streak.”'], ['Job seekers', 'y', '“My interview is next week. Why am I matching pictures of fruit?”'], ['Working professionals', 'm long', '“My manager asked one question in English and I froze.”'], ['Homemakers', 'w bun', '“Too many red marks. I feel stupid.”']], rows = table('Segment');
      return `<h1>Four kinds of learners, with four different reasons to pay</h1><div class="folk">${L.map(([n, p, q]) => { const r = rows.find(x => x[0] === n) || []; return `<figure>${scene(`${n === 'Homemakers' ? 'home' : n === 'College students' ? 'city' : n === 'Job seekers' ? 'office' : 'shop'}; person 180 212 1.75 ${p}`, n)}<figcaption><b>${n}</b><p>${q}</p><dl><div><dt>of users</dt><dd>${r[1]}</dd></div><div><dt>of payers</dt><dd>${r[2]}</dd></div><div><dt>renew</dt><dd>${r[3]}</dd></div></dl></figcaption></figure>`; }).join('')}</div>`; }
    if (i === 2) { const R = [['On a 7-day streak', 22, 31, '%'], ['Speak at least once a week', 35, 19, '%'], ['Minutes a speaker practises', 14, 6, ''], ['Renew in month two', 62, 44, '%'], ['Still active on day 30', 18, 12, '%']];
      return `<div class="duo"><div><h1>Streaks went up. Speaking went down.</h1><p>Learners open the app, tap one lesson and leave. Fewer of them speak, and fewer pay again. The board wants renewal at 60% and revenue at ₹4 crore a month within four quarters.</p><p class="m">Six months ago and now, from the case.</p></div><div class="shift" role="table" aria-label="Six months ago and now">${R.map(([l, x, y, u]) => `<div role="row"><span role="cell">${l}</span><div class="sb" aria-hidden="true"><i style="width:${x / .64}%"></i><i class="${y > x ? 'up' : 'dn'}" style="width:${y / .64}%"></i></div><b role="cell">${x}${u} → ${y}${u}</b></div>`).join('')}</div></div>`; }
    if (i === 3) return `<div class="duo"><div><h1>${esc(t.brief ? t.brief.bet : t.thesis)}</h1><p>${esc(a.summary || t.thesis)}</p><p><b>Your main measure:</b> ${esc(t.northStar)}</p></div>${scene(t.brief ? t.brief.scene : 'office', 'Your plan')}</div><div class="bets3">${a.bets.map(b => `<div><h3>${esc(b.title)}</h3><p class="m">${esc(b.team)}</p><p>${b.items.map(esc).join('. ')}.</p></div>`).join('')}</div>`;
    const k = Object.fromEntries(d.kpis.map(x => [x.id, x.baseline])), l = Object.fromEntries(d.kpis.map(x => [x.id, 40])), r = d.rules;
    return `<div class="duo line"><div><h1>This is what you take over</h1><p>Each floor of the tower is a KPI. Windows light up as it gets closer to its target.</p><dl class="give"><div><dt>Cash</dt><dd class="d">${lakh(r.cash)}</dd><dd class="m">About ${rs(d.start.burn.salary + d.start.burn.ai)} lakh goes every round on salaries and AI</dd></div><div><dt>Team</dt><dd class="d">${r.weeks} engineer-weeks</dd><dd class="m">${r.refill} more arrive each round</dd></div><div><dt>User Trust</dt><dd class="d">${r.trust} of 100</dd><dd class="m">Your choices move it up and down</dd></div></dl><p class="m">This pilot budget is assumed for the game.</p></div><div class="mini">${tower({ kpis: d.kpis, vals: k, lights: l, health: 40 })}<table class="tgt"><caption>Targets for the quarter</caption>${d.kpis.map(x => `<tr><th scope="row">${esc(x.short)}</th><td>${kpi(x, x.target)}</td></tr>`).join('')}</table></div></div>`;
  }
  function briefScreen() {
    const i = S.floor, last = i === FLOORS.length - 1;
    paint('brief', `${bar(null)}<main class="lift"><nav aria-label="Briefing"><ol>${FLOORS.map((f, j) => `<li><button data-a="floor" data-i="${j}" ${j === i ? 'aria-current="step"' : ''}><b class="d">${j + 1}</b><span>${f}</span></button></li>`).join('')}</ol><i class="car" style="--f:${i}"></i></nav><section class="floor" id="floor">${floorBody(i)}</section><footer class="liftbar">${i ? `<button class="b2" data-a="floor" data-i="${i - 1}"><b>Back</b></button>` : '<span></span>'}<button class="go" ${last ? 'data-a="how"' : `data-a="floor" data-i="${i + 1}"`}>${last ? 'Learn the rules' : 'Next: ' + FLOORS[i + 1].toLowerCase()}</button></footer></main>`, true);
  }

  /* ---------- how to play ---------- */
  function howScreen() {
    const r = S.d.rules, I = [
      ['Place a bet', 'Each round has four options. You see the cash and the planned build, not the result.', 'office; road 180 212 1.5'],
      ['Commit your team', 'Builds usually overrun. Too few weeks hurts the result. Extra weeks are wasted.', 'lab; box 130 212 x1.3 5; wrench 268 176 1.3'],
      ['Make the forecast', `One calculation each round, with a calculator on the page. Bets, team size and forecasts make up ${r.score.decisions} of 100 points.`, 'office; screen 180 212 1.7 bars'],
      ['Watch the cash', `Salaries and AI cost money every round. ₹${r.research} lakh buys one useful fact. Higher revenue pays some back.`, 'lab; coins 120 212 9; bill 236 214 150'],
      ['Expect surprises', 'KPIs slip a little every round. One shock hits everyone in round 3 or 4. Some choices come back later.', 'city; horn 180 172 1.6'],
      ['If money runs out', `Crisis Mode: two options, no research, weaker results. Funding works once, up to round ${r.fundUntil}.`, 'alarm; tower 180 212 1.4 1']];
    paint('how', `${bar(null)}<main class="how"><h1>How to play</h1><p class="lead">Five rounds, one attempt. Finish with a healthy business (${r.score.health} points) and with cash and Trust to spare (${r.score.resources} points).</p><div class="six">${I.map(([h, p, s]) => `<figure>${scene(s, h)}<figcaption><h2>${h}</h2><p>${p}</p></figcaption></figure>`).join('')}</div><div class="strip calm fair"><p><b>Stay on this page while the clock runs.</b> Each round lasts ${plural(r.seconds[1] / 60, 'minute')}. Switching tabs, opening another app or refreshing counts as leaving. Your first time is a warning, if you are back within 5 seconds. After that, leaving ends the round with your saved answers.</p><p><b>One attempt, on one device.</b> If a teammate signs in somewhere else, this device is signed out.</p></div><div class="end"><button class="b2" data-a="brief"><b>Back to the briefing</b></button><button class="b2" data-a="start"><b>Skip practice and go to round 1</b></button><button class="go" data-a="practice">Try a practice round</button></div></main>`);
  }

  /* ---------- between rounds ---------- */
  const change = x => [x.cash && `${x.cash > 0 ? '+' : '−'}₹${one(x.cash)} lakh`, x.weeks && `${x.weeks > 0 ? '+' : '−'}${Math.abs(x.weeks)} weeks`, x.trust && `${x.trust > 0 ? '+' : '−'}${Math.abs(x.trust)} Trust`].filter(Boolean).join(', ');
  const arrivals = run => [...run.arrive.map(x => [x.cause, x.bet, change(x), x.kind === 'good']), ...(run.fresh ? [['New engineer-weeks', 'Weeks you kept were added to these.', `+${run.fresh} weeks`, true]] : []), ...(run.cameBroke ? [['The money ran out', 'Learners heard about it.', '−6 Trust', false]] : [])];
  const fundBtns = r => `<button class="b2" data-a="fund" data-k="loan"><b>Take a loan: ₹${r.loan} lakh now</b><small>Pay back ₹${r.repay} lakh in each of the next three rounds</small></button><button class="b2" data-a="fund" data-k="investor"><b>Take an investor: ₹${r.invest} lakh now</b><small>Lose ${r.investCut} points from your final score, for good</small></button>`;
  function readyScreen() {
    const run = S.d.run, a = arrivals(run), r = S.d.rules;
    paint('ready' + run.n, `${bar(run)}<main class="ready${run.crisis ? ' crisis' : ''}"><div class="leaf l" aria-hidden="true"></div><div class="leaf r" aria-hidden="true"><span class="d">${run.n}</span></div><section class="card"><p class="lead">${esc(run.week)}</p><h1>Round ${run.n}: ${esc(run.title)}</h1>
      ${run.crisis ? '<div class="alarm"><b>Crisis Mode</b><p>The cash is gone. Only the two cheapest bets are open, research is closed, and results are weaker. You still play on.</p></div>' : ''}
      ${a.length ? `<h2>Since the last round</h2><ul class="arr">${a.map(([h, p, c, good]) => `<li class="${good ? 'good' : 'bad'}"><b>${esc(h)}</b><p>${esc(p)}</p><em>${esc(c)}</em></li>`).join('')}</ul>` : ''}
      <dl class="give row"><div><dt>Cash</dt><dd class="d">${lakh(run.cash)}</dd></div><div><dt>Team</dt><dd class="d">${run.weeks} weeks</dd></div><div><dt>Trust</dt><dd class="d">${run.trust}</dd></div></dl>
      ${run.crisis && !run.funded && run.n <= r.fundUntil ? `<h2>Emergency funding, once in the game</h2><div class="fund">${fundBtns(r)}</div>` : ''}
      <p>You will have ${plural(run.seconds / 60, 'minute')}. The clock starts when the doors open, for your whole team.</p><p class="stay${run.slips ? ' used' : ''}">${run.n === 1 ? '<b>This is your only attempt.</b> ' : ''}${run.slips ? '<b>Your one warning is used.</b> Leaving this page during the round will end it at once.' : 'Stay on this page until you lock in. Leaving it can end the round.'}</p><button class="go" data-a="begin">Open the doors</button></section></main>`);
  }
  async function doors() { if (calm()) return; const e = document.createElement('div'); e.className = 'doors'; e.innerHTML = '<i></i><i></i>'; document.body.append(e); void e.offsetWidth; e.classList.add('open'); setTimeout(() => e.remove(), 450); }

  /* ---------- the round ---------- */
  const isNum = t => /^\s*[-−]?[₹\s]*(\d[\d,]*\.?\d*|\.\d+)\s*%?\s*$/.test(t), R0 = () => (S.practice ? S.practice : S.d.run), ready = () => S.L && S.L.bet && (S.L.weeks > 0 || !R0().weeks) && isNum(S.L.forecast);
  function afterRound(run) { const b = run.round.bets.find(x => x.id === (S.L && S.L.bet)); return run.cash - (b ? Math.min(b.cash, run.crisis ? run.cash : b.cash) : 0) - out(run)(); }
  const pastLine = q => (q.builds ? '' : `<p class="m">Last builds like this: planned ${q.past[0]} weeks, took ${q.past[1]}.</p>`);
  const buildsTable = q => (q.builds ? `<table class="builds"><tr><th scope="row">Planned weeks</th>${q.builds.map(b => `<td>${b[0]}</td>`).join('')}</tr><tr><th scope="row">Weeks it took</th>${q.builds.map(b => `<td>${b[1]}</td>`).join('')}</tr></table>` : '');
  function toolsHtml(run) {
    const q = run.round, r = S.d.rules, no = run.crisis ? 'Closed in Crisis Mode' : run.cash < r.research && !run.know ? 'Not enough cash' : '';
    return `<button class="b2" data-a="research" ${run.know || no ? 'disabled' : ''}><b>${run.know ? 'Research bought' : `Buy research, ₹${r.research} lakh`}</b><small>${esc(no || q.ask)}</small></button>${S.practice ? '' : run.n > r.fundUntil && !run.funded ? '' : `<button class="b2" data-a="openfund" aria-expanded="${S.fund}" ${run.funded ? 'disabled' : ''}><b>${run.funded ? (run.funded.kind === 'loan' ? 'Loan taken' : 'Investor on board') : 'Emergency funding'}</b><small>${run.funded ? (run.loan ? `₹${run.loan} lakh left to repay` : run.funded.kind === 'loan' ? 'Repaid' : `Costs ${r.investCut} points at the end`) : 'You can use this once'}</small></button>`}`;
  }
  const betsHtml = run => run.round.bets.map(b => { const open = run.round.open.includes(b.id), on = S.L.bet === b.id; return `<label class="opt${on ? ' on' : ''}${open ? '' : ' off'}"><input type="radio" name="bet" value="${b.id}" ${on ? 'checked' : ''} ${open ? '' : 'disabled'}><span>${esc(b.text)}${open ? '' : `<small>${run.crisis ? 'Closed in Crisis Mode' : 'Not enough cash'}</small>`}</span><b>${rs(b.cash)} lakh</b><b>${plural(b.weeks, 'week')}</b></label>`; }).join('');
  const factsHtml = q => q.data.map(d => `<div><dt>${esc(d.label)}</dt><dd>${esc(d.value)}${src(d.source)}</dd></div>`).join('') + (q.find ? `<div class="know"><dt>Your research</dt><dd>${esc(q.find)}</dd></div>` : '');
  function roundScreen() {
    const run = R0(), q = run.round, P = !!S.practice; if (!S.L || S.L.key !== (P ? 'p' : S.d.team.id + run.n)) S.L = { key: P ? 'p' : S.d.team.id + run.n, bet: run.ans.bet, weeks: run.ans.weeks || 0, forecast: run.ans.forecast || '' };
    if (S.L.bet && !q.open.includes(S.L.bet)) S.L.bet = null; S.L.weeks = Math.min(S.L.weeks, run.weeks); const L = S.L;
    paint((P ? 'practice' : 'round') + run.n, `${bar(run, { clock: !P, practice: P })}<div class="grid${run.crisis ? ' crisis' : ''}">${left(run)}<main class="con">
      ${run.crisis ? '<p class="strip"><b>Crisis Mode.</b> Only the two cheapest bets are open, research is closed, and results are weaker.</p>' : ''}<div id="res">${resBar(run, L.weeks)}</div>
      <section class="sit"><div><h1>${esc(q.title)}</h1><p>${esc(q.scenario)}</p><dl class="facts" id="facts">${factsHtml(q)}</dl></div>${scene(q.scene, q.title)}</section>
      <section class="work"><fieldset><legend class="sr">Place your bet</legend><div class="hd" aria-hidden="true"><h2>Place your bet</h2><span>Cost now</span><span>Planned build</span></div><div id="bets">${betsHtml(run)}</div></fieldset>
      <div><div class="box"><div class="lr"><h2 id="ct">Commit your team</h2><b id="wktext"></b></div><div class="rng"><div id="pips" aria-hidden="true"></div><input type="range" id="wk" min="0" max="${run.weeks}" step="1" value="${L.weeks}" aria-labelledby="ct" ${run.weeks ? '' : 'disabled'}></div>${pastLine(q)}<p class="m">Weeks you keep carry over.</p></div>
      <div class="box"><h2 id="fl">Make the forecast</h2><p id="fq">${esc(q.forecast.prompt)}</p>${buildsTable(q)}<div class="ans"><input id="fc" inputmode="${/−|minus/i.test(q.forecast.prompt) ? 'text' : 'decimal'}" autocomplete="off" aria-labelledby="fl" aria-describedby="fq" value="${esc(L.forecast)}" maxlength="16"><b>${esc(q.forecast.unit || '')}</b><button class="b3" data-a="calc" id="cb" aria-expanded="${!!S.calc}" aria-controls="calcbox">Calculator</button></div><div class="calcbox" id="calcbox" ${S.calc ? '' : 'hidden'}>${calcHtml()}</div></div></div></section>
      <div class="deck"><div class="tools" id="tools">${toolsHtml(run)}</div><div class="foot"><div class="aft"><span class="m">Cash after this round, about</span><b id="aft"></b></div><button class="go" data-a="lock" id="lock">Lock in</button></div></div><div class="fundbox" id="fundbox" ${S.fund ? '' : 'hidden'}>${fundBtns(S.d.rules)}</div>
    </main></div>`); touch(); tick();
  }
  function touch() {
    const run = R0(), L = S.L; if (!L || !$('#pips')) return;
    $('#pips').innerHTML = Array.from({ length: Math.max(1, run.weeks) }, (_, i) => `<i class="${i < L.weeks ? 'u' : ''}"></i>`).join(''); $('#wktext').textContent = `${L.weeks} of ${run.weeks} weeks`; const wk = $('#wk'); wk.setAttribute('aria-valuetext', `${L.weeks} of ${run.weeks} engineer-weeks`);
    $('#wkleft').textContent = run.weeks - L.weeks; $('#slots').innerHTML = slots(run.weeks, L.weeks); $$('.opt').forEach(o => o.classList.toggle('on', $('input', o).checked));
    const a = afterRound(run), e = $('#aft'); e.textContent = a <= 0 ? 'You run out' : lakh(a); e.className = a <= 0 ? 'dn' : ''; $('#lock').disabled = !ready();
  }
  /* a calculator on the page, because opening another app would count as leaving */
  function calc(t) {
    const s = t.replace(/[,\s₹]/g, '').replace(/[×x]/gi, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/=+$/, ''); let i = 0;
    const atom = () => { if (s[i] === '-') { i++; return -atom(); } if (s[i] === '+') { i++; return atom(); } let v; if (s[i] === '(') { i++; v = sum(); if (s[i++] !== ')') throw 0; } else { const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; v = +m[0]; } while (s[i] === '%') { i++; v /= 100; } return v; };
    const prod = () => { let v = atom(); while (s[i] === '*' || s[i] === '/' || s[i] === '(') { const o = s[i] === '(' ? '*' : s[i++], w = atom(); v = o === '*' ? v * w : v / w; } return v; }, sum = () => { let v = prod(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], w = prod(); v = o === '+' ? v + w : v - w; } return v; };
    if (!s) return ''; try { const v = sum(); return i < s.length || !Number.isFinite(v) ? '…' : '= ' + (Math.round(v * 1e4) / 1e4).toLocaleString('en-IN', { maximumFractionDigits: 4 }); } catch { return '…'; }
  }
  const calcHtml = () => `<input id="cx" aria-label="Calculator" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" placeholder="For example: 1200 × 45%" value="${esc(S.cx || '')}"><output id="cr" for="cx">${calc(S.cx || '')}</output>`;
  let draftT; const draft = () => { if (S.practice) return; clearTimeout(draftT); draftT = setTimeout(() => { if (S.L && S.d && S.d.run && S.d.run.step === 'round') api('draft', { n: S.d.run.n, ans: answers() }).catch(() => {}); }, 500); };
  const answers = () => ({ bet: S.L.bet, weeks: S.L.weeks, forecast: S.L.forecast });
  let warned = 0;
  function tick() {
    const c = $('#clock'); if (!c || !S.d || !S.d.run || S.d.run.step !== 'round') return; const ms = S.d.run.round.deadline - (Date.now() + S.offset), s = Math.max(0, Math.ceil(ms / 1000)), t = mmss(s); if (c.textContent !== t) c.textContent = t; c.classList.toggle('hot', s <= 30); const k = $('#book[open] .bclock'); if (k) k.textContent = t;
    for (const w of [60, 15]) if (s === w && warned !== w + S.d.run.n * 100) { warned = w + S.d.run.n * 100; say(`${w} seconds left`); }
    if (ms <= 0 && !S.busy && !S.late) { S.late = true; lock(true).finally(() => setTimeout(() => { S.late = false; }, 1500)); }
  }
  async function lock(auto) {
    const run = R0(); if (!auto && !ready()) return; clearTimeout(draftT);
    if (S.practice) { if (S.busy) return; S.busy = true; try { const j = await api('practice', { know: S.practice.know, ans: answers() }); S.practice = { ...S.practice, ...j.practice }; S.L = null; draw(); scrollTo(0, 0); } catch (e) { toast(e.message); } finally { S.busy = false; } return; }
    const j = await act('lock', { n: run.n, ans: answers() }); if (j) { if (j.run.step !== 'round') S.L = null; S.fund = false; closeBook(); draw(); scrollTo(0, 0); }
  }

  /* ---------- result ---------- */
  function resultScreen() {
    const P = !!S.practice, run = R0(), h = run.hist[run.hist.length - 1], K = Object.fromEntries(S.d.kpis.map(k => [k.id, k])), a = Math.round(h.h0), b = Math.round(h.h1);
    const mv = up => h.moves.filter(m => m.up === up).map(m => `<li><span>${esc(K[m.id].label)}</span><b>${kpi(K[m.id], h.before[m.id])} → ${kpi(K[m.id], Math.round((h.before[m.id] + m.d) * 1000) / 1000)}</b></li>`).join('');
    const size = !h.bet ? '' : h.x < h.took * .95 ? `The build needed about ${Math.round(h.took)} weeks and had ${h.x}, so it came out weaker.` : h.x > h.took * 1.45 ? `The build needed about ${Math.round(h.took)} weeks. You sent ${h.x}, so some time was wasted.` : `The build needed about ${Math.round(h.took)} weeks, and your ${h.x} covered it.`;
    const head = h.left && !h.bet ? 'The round ended early' : h.timedOut && !h.bet ? 'Time ran out' : b > a ? `Health climbs from ${a} to ${b}` : b < a ? `Health slips from ${a} to ${b}` : `Health holds at ${b}`;
    paint('result' + (P ? 'p' : run.n), `${bar(run, { practice: P })}<div class="grid${run.crisis ? ' crisis' : ''}">${left(run, h.l0)}<main class="con resu"><h1>${head}</h1><p class="lead">${h.bet ? `You bet on “${esc(h.bet.text)}”. ${size}` : 'No bet was placed, and the salaries still went out.'}${h.timedOut && h.bet ? ' Time ran out, so your last saved answers were used.' : ''}</p>${h.left ? '<p class="strip"><b>You left the page, so this round ended.</b> Your last saved answers were used. Stay on this page while the clock runs.</p>' : ''}
      ${h.bet ? `<section class="mvs">${mv(true) ? `<div class="good"><h2>▲ What got better</h2><p>${esc(h.bet.up)}</p><ul>${mv(true)}</ul></div>` : ''}${mv(false) ? `<div class="bad"><h2>▼ What got worse</h2><p>${esc(h.bet.down)}</p><ul>${mv(false)}</ul></div>` : ''}</section>` : ''}<p class="m">Every KPI also slipped a little, as it does each round.</p>
      <section class="cost"><div><h2>What it cost, in ₹ lakh</h2>${waterfall(h.cash)}</div><dl class="give col"><div><dt>Team</dt><dd class="d">${h.weeks.start} → ${h.weeks.end} weeks</dd></div><div><dt>Trust</dt><dd class="d">${h.trust.start} → ${h.trust.end}</dd></div><div><dt>Forecast</dt><dd class="d">${h.forecast.given === null ? 'Left blank' : h.forecast.right ? 'Right' : 'Off'}</dd></div></dl></section>
      ${h.ran ? '<p class="strip"><b>The cash ran out.</b> Learners noticed, and Trust fell by 6. Unless money comes in, the next round starts in Crisis Mode.</p>' : ''}
      <section class="hint">${scene(h.waits ? 'city; sand 110 212 1.5; mail 250 206 1.4' : 'city; lamp 120 212 1.2; clock 250 200 9', h.waits ? 'An hourglass and a letter' : 'A street lamp and a clock')}<div><h2>Keep in mind</h2><p>${h.waits ? 'Something from this round has not finished with you. It may come back.' : 'Spare weeks carry over, and so do the problems you did not fix.'}</p></div></section>
      <div class="end">${P ? '<button class="b2" data-a="practice"><b>Practise again</b></button><button class="go" data-a="start">Start round 1 for real</button>' : run.n < 5 ? `<button class="b2" data-a="book"><b>See trends, funnel and your path</b></button><button class="go" data-a="next">Go to round ${run.n + 1}</button>` : '<button class="go" data-a="next">See your final score</button>'}</div></main></div>`);
    countUp($('.tower .sign b'), a, b); say(head);
  }

  /* ---------- shock ---------- */
  function shockScreen() {
    const run = S.d.run, s = run.shock, D = [['Cash', s.before.cash, s.after.cash, x => lakh(x)], ['Trust', s.before.trust, s.after.trust, x => String(x)], ['Business Health', Math.round(s.before.health), Math.round(s.after.health), x => String(x)]];
    paint('shock' + run.n, `<main class="shock"><div class="pic">${scene(s.scene, s.title)}</div><section><p class="lead">Market shock</p><h1>${esc(s.title)}</h1><p class="big">${esc(s.text)}</p><dl>${D.map(([l, a, b, f], i) => `<div style="--i:${i}"><dt>${l}</dt><dd class="d"><s>${f(a)}</s> ${f(b)}</dd></div>`).join('')}</dl><p>${esc(s.label)} cost ₹${one(s.cash)} lakh. Your clock has not started.</p><button class="go" data-a="ack">Get back to work</button></section></main>`);
    say(`Market shock. ${s.title}`);
  }

  /* ---------- debrief ---------- */
  function turning(run) {
    const t = [], H = run.hist, d = h => h.h1 - h.h0, up = [...H].sort((a, b) => d(b) - d(a))[0], dn = [...H].filter(h => h !== up).sort((a, b) => d(a) - d(b))[0];
    if (up && d(up) > .5) t.push([up.n, 'good', 'Your best round', `“${up.bet.text}” lifted Business Health by ${one(d(up))}.`]);
    if (dn && d(dn) < 0) t.push([dn.n, 'bad', 'Your hardest round', `Business Health fell by ${one(d(dn))} ${dn.bet ? `after “${dn.bet.text}”` : 'when no bet was placed'}.`]);
    H.forEach(h => { if (h.shock) t.push([h.n - .5, 'bad', h.shock.title, `The shock took ₹${one(h.shock.cash)} lakh and ${Math.abs(h.shock.trust)} Trust.`]); h.arrive.forEach(x => t.push([h.n - .4, x.kind, x.cause, `${x.bet} (${change(x).replace('−', '−\u2060').replace(/ /g, '\u00a0')})`])); if (h.cash.kind) t.push([h.n, 'mid', h.cash.kind === 'loan' ? 'You took a loan' : 'You took an investor', `₹${one(h.cash.funding)} lakh in round ${h.n}.`]); if (h.left) t.push([h.n + .05, 'bad', 'You left the page', `Round ${h.n} ended early with your last saved answers.`]); if (h.ran) t.push([h.n + .1, 'bad', 'The cash ran out', `Round ${h.n} ended with nothing in the bank.`]); });
    return t.sort((a, b) => a[0] - b[0]).slice(0, 8);
  }
  const PARTS = r => [['Decisions', r.decisions, 50, 'Your bets, team sizes and forecasts'], ['Business Health', r.health, 30, `Ended at ${Math.round(r.healthEnd)} of 100`], ['Cash', r.cash, 10, r.cashLeft <= 0 ? 'Nothing left after debts' : `${lakh(r.cashLeft)} left, enough for ${plural(r.runway, 'round')}`], ['Trust', r.trust, 10, 'How many learners still believe you']];
  function finalScreen() {
    const d = S.d, run = d.run, r = run.result, T = turning(run), K = d.kpis, board = d.board;
    paint('final', `${bar(run)}<main class="final"><section class="score"><div class="t">${skyline}${tower({ kpis: K, vals: run.vals, lights: run.lights, health: run.health })}</div><div><p class="lead">${esc(d.team.name)}, your quarter is over</p><h1><span class="num" id="num">${r.total}</span><small>out of 100</small></h1><p class="grade">${esc(run.grade ? run.grade.label : '')}</p>
      <ul class="parts">${PARTS(r).map(([l, v, m, p], i) => `<li style="--i:${i};--v:${v / m}"><b>${l}</b><span>${v} of ${m}</span><i></i><p class="m">${esc(p)}</p></li>`).join('')}${r.investor ? `<li class="cut"><b>Investor’s share</b><span>${r.investor} points</span></li>` : ''}${r.unpaid ? `<li class="cut"><b>Unpaid loan</b><span>${r.unpaid} points</span></li>` : ''}</ul></div></section>
      ${board ? `<section><h2>Leaderboard</h2><table class="board"><tr><th>Rank</th><th>Team</th><th>Score</th><th>Health</th></tr>${board.map(b => `<tr class="${b.you ? 'you' : ''}"><td>${b.rank}</td><td>${esc(b.name)}${b.you ? ' (you)' : ''}</td><td>${b.total}</td><td>${Math.round(b.healthEnd)}</td></tr>`).join('')}</table></section>` : '<p class="strip calm">The leaderboard appears here when the ProdX team reveals it.</p>'}
      <section><h2>How Business Health moved</h2>${journey(run.hist)}</section><section class="two"><div><h2>Turning points</h2><ol class="turn">${T.map(([n, c, h, p]) => `<li class="${c}"><b>${esc(h)}</b><p>${esc(p)}</p></li>`).join('')}</ol></div><div><h2>Your path</h2>${path(run.hist)}</div></section>
      <section><h2>How you used your resources</h2>${resources(run.hist, d.rules)}</section><section><h2>Every KPI, start to finish</h2>${trends(K, [run.hist[0].before, ...run.hist.map(h => h.after)], ['Start', ...run.hist.map(h => 'Round ' + h.n)])}</section><section><h2>The learner funnel now</h2>${funnel(K, run.vals)}</section></main>`);
    if (S.reveal) { S.reveal = false; const m = $('.score'); if (!calm()) { m.classList.add('play'); countUp($('#num'), 0, r.total, 1500); setTimeout(() => { const e = $('#num'); if (e) e.textContent = r.total; }, 1600); const stop = () => { m.classList.remove('play'); const e = $('#num'); if (e) e.textContent = r.total; removeEventListener('click', stop); removeEventListener('keydown', stop); }; setTimeout(() => { addEventListener('click', stop); addEventListener('keydown', stop); }, 50); } say(`Final score ${r.total} out of 100`); }
  }
  const closedScreen = () => paint('closed', `${bar(null)}<main class="ready"><section class="card"><p class="lead">${esc(S.d.team.name)}</p><h1>The building is not open yet</h1><p>You are signed in. This page opens by itself when the ProdX team starts the event.</p></section></main>`);

  /* ---------- reports and case file ---------- */
  const TABS = [['trends', 'KPI trends'], ['funnel', 'Learner funnel'], ['path', 'Decisions'], ['plan', 'Your plan'], ['case', 'Case'], ['rules', 'Rules']];
  const block = b => (b.type === 'p' ? `<p>${esc(b.text)}</p>` : b.type === 'list' ? `<ul>${b.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : b.type === 'quotes' ? `<ul class="q">${b.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : b.type === 'stats' ? `<dl class="facts">${b.items.map(x => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}</dl>` : b.type === 'callout' ? `<p class="strip calm"><b>${esc(b.title)}.</b> ${esc(b.text)}</p>` : b.type === 'table' ? `<div class="scroll" tabindex="0"><table class="tb"><tr>${b.headers.map(x => `<th>${esc(x)}</th>`).join('')}</tr>${b.rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table></div>` : '');
  function tabBody(t) {
    const d = S.d, run = d.run, r = d.rules, a = d.team.analysis;
    if (t === 'trends') { const first = run.hist.length ? run.hist[0].before : run.vals, s = [first, ...run.hist.map(h => h.after)]; return `<p class="m">Start, then the end of each round. The dashed line is the target.</p>${trends(d.kpis, s, ['Start', ...run.hist.map(h => 'Round ' + h.n)])}`; }
    if (t === 'funnel') return funnel(d.kpis, run.vals); if (t === 'path') return path(run.hist);
    if (t === 'plan') return `<h3>${esc(d.team.deck)}</h3><p>${esc(d.team.thesis)}</p><p><b>Main measure:</b> ${esc(d.team.northStar)}</p>${a ? `<p>${esc(a.summary)}</p>${a.bets.map(b => `<h4>${esc(b.title)}</h4><p class="m">${esc(b.team)}</p><ul>${b.items.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`).join('')}<h4>What you chose not to do</h4><ul>${a.notDoing.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}`;
    if (t === 'case') return d.case.sections.filter(s => !/Deliverable|Market and peers/.test(s.heading)).map(s => `<h3>${esc(s.heading)}</h3>${s.blocks.map(block).join('')}`).join('');
    return `<ul class="rules"><li>Cash, engineer-weeks and Trust carry over from round to round.</li><li>About ${rs(d.start.burn.salary + d.start.burn.ai)} lakh goes every round on salaries and AI at the start. More speaking means a bigger AI bill.</li><li>${r.refill} engineer-weeks arrive each round. You can store up to ${r.weeksMax}.</li><li>Research costs ₹${r.research} lakh, once a round.</li><li>Every ₹0.10 crore of extra monthly revenue pays back ₹${one(r.incomePerCr / 10)} lakh a round.</li><li>Loan: ₹${r.loan} lakh now, then ₹${r.repay} lakh in each of three rounds. Investor: ₹${r.invest} lakh now, and ${r.investCut} points off your final score. One of them, once, up to round ${r.fundUntil}.</li><li>Running out of cash starts Crisis Mode. You still play all five rounds.</li><li>Each round lasts ${plural(r.seconds[1] / 60, 'minute')}. Stay on this page while the clock runs. The first time you leave is a warning, if you are back within 5 seconds. After that, leaving ends the round.</li><li>One attempt per team, on one device at a time.</li><li>Score: ${r.score.decisions} for decisions, ${r.score.health} for Business Health, 10 for ending with 1 to 2.5 rounds of cash, 10 for Trust.</li><li>Ties go to higher Business Health, then to the faster team.</li></ul>`;
  }
  function openBook(t = S.tab || 'trends') { S.tab = t; const b = $('#book'), run = S.d.run; b.innerHTML = `<header><h2>Reports and case</h2>${run && run.step === 'round' ? '<span class="d bclock" aria-hidden="true"></span>' : ''}<button class="b3" data-a="closebook">Close</button></header><div class="tabs" role="tablist" aria-label="Reports">${TABS.map(([k, l]) => `<button role="tab" id="t-${k}" aria-selected="${k === t}" aria-controls="tp" tabindex="${k === t ? 0 : -1}" data-a="tab" data-t="${k}">${l}</button>`).join('')}</div><div id="tp" role="tabpanel" aria-labelledby="t-${t}" tabindex="0">${tabBody(t)}</div>`; if (!b.open) b.showModal(); tick(); }
  function closeBook() { const b = $('#book'); if (b && b.open) b.close(); }

  /* ---------- screens ---------- */
  function paint(key, html, soft) {
    const same = S.key === key; S.key = key; app.innerHTML = html; document.body.dataset.screen = key.replace(/\d+|p$/g, '');
    if (!same && !soft) scrollTo(0, 0); const h = $('h1', app); if (h && key !== 'login' && (!same || soft)) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  function draw() {
    if (!S.token) return loginScreen(); const d = S.d; if (!d) return paint('boot', '<p class="boot">Opening Product Odyssey…</p>');
    if (d.role === 'admin') return window.Desk.draw(app, d, { api, toast, signOut, logo, store: S });
    if (S.practice) return S.practice.step === 'result' ? resultScreen() : roundScreen();
    const run = d.run; if (!live() && !gone) veil(null); if (!run) { if (!d.open) return closedScreen(); return ({ brief: briefScreen, how: howScreen }[S.stage] || revealScreen)(); }
    const f = { ready: readyScreen, shock: shockScreen, round: roundScreen, result: resultScreen, final: finalScreen }[run.step]; if (S.prevStep && S.prevStep !== 'final' && run.step === 'final') S.reveal = true; S.prevStep = run.step; f();
  }
  async function boot() {
    if (!S.token) return draw();
    try { const w = await api('whoami'); S.role = w.role; if (w.role === 'admin') { S.d = await api('overview'); } else { if (w.role !== 'test') S.as = undefined; else if (!S.as) S.as = store.get('ns-as') || ''; const j = await api('state', { full: true }); S.d = null; take(j); if (w.role === 'test') S.as = j.teamId; S.stage = S.fresh ? 'reveal' : store.get('ns-stage:' + j.packVersion + j.teamId) || 'reveal'; } S.fresh = false; draw(); resume(); }
    catch (e) { if (e.code === 'signed_out') { store.set('ns-token', null); S.token = null; draw(); } else if (e.code === 'no_pack') { store.set('ns-token', null); S.token = null; loginScreen(e.message); } else { paint('boot', `<p class="boot">${esc(e.message)}</p><p class="boot"><button class="go" data-a="reload">Try again</button></p>`); } }
  }
  const stage = s => { S.stage = s; store.set('ns-stage:' + S.d.packVersion + S.d.team.id, s); draw(); };

  /* ---------- staying on the page while the clock runs ----------
     The page reports leaving and coming back. The server decides what happens, and keeps its own time. */
  const live = () => !!(S.token && S.role !== 'admin' && !S.practice && S.d && S.d.run && S.d.run.step === 'round'), mouse = () => matchMedia('(pointer: fine)').matches;
  let gone = null, blurT = 0, wake = null;
  function veil(kind) {
    const v = $('#veil'); app.inert = !!kind; if (!kind) { v.hidden = true; v.innerHTML = ''; v.dataset.k = ''; return; } if (v.dataset.k === kind) return; v.dataset.k = kind; v.hidden = false; closeBook();
    v.innerHTML = kind === 'away' ? '<section class="card"><h2 id="vh">Come back to the game</h2><p>The clock is still running.</p></section>' : `<section class="card"><h2 id="vh">That was your one warning</h2><p>You left the page while the clock was running. If you leave again, the round ends at once with your saved answers.</p><button class="go" data-a="unveil">Back to the round</button></section>`;
    if (kind === 'warn') { $('button', v).focus({ preventScroll: true }); say('That was your one warning. If you leave again, the round ends at once.'); }
  }
  const post = b => { const t = JSON.stringify({ token: S.token, as: S.as, ...b }); let sent = false; try { sent = navigator.sendBeacon(window.ODYSSEY_API, t); } catch { /* older browser */ } if (!sent) fetch(window.ODYSSEY_API, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: t, keepalive: true }).catch(() => {}); };
  function leave(why) {
    clearTimeout(blurT); if (gone) { if (why === 'load') post({ action: 'away', n: gone.n, id: gone.id, why }); return; } if (!live()) return;
    clearTimeout(draftT); gone = { id: Math.round(Date.now() + S.offset), t0: Date.now(), n: S.d.run.n };
    post({ action: 'away', n: gone.n, id: gone.id, why, ans: S.L ? answers() : undefined }); veil('away');
  }
  async function comeBack() {
    clearTimeout(blurT); if (!gone || gone.busy) return; const g = gone; g.busy = true;
    for (let first = true; gone === g; first = false) {
      try { const j = await api('back', { n: g.n, id: g.id, ms: Date.now() - g.t0 }); if (gone !== g) return; gone = null; take(j); break; }
      catch (e) { if (e.code === 'signed_out') { signOut(true); toast(e.message); return; } if (first) toast(e.message); await new Promise(r => setTimeout(r, 1500)); }
    }
    if (live()) { veil('warn'); if (document.hidden) leave('tab'); else tick(); } else { S.L = null; S.fund = false; S.key = ''; draw(); scrollTo(0, 0); }
  }
  /* after a refresh: the server still waits for this team to come back */
  const resume = () => { if (live() && S.d.run.away && !gone) { gone = { id: S.d.run.away, t0: Date.now(), n: S.d.run.n }; veil('away'); if (!document.hidden) comeBack(); } };
  async function keepAwake() { try { if (live() && !document.hidden && navigator.wakeLock && (!wake || wake.released)) wake = await navigator.wakeLock.request('screen'); else if (!live() && wake && !wake.released) { await wake.release(); wake = null; } } catch { /* not offered here */ } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave('tab'); else { comeBack(); tick(); sync(); } });
  addEventListener('blur', () => { if (!live() || !mouse()) return; clearTimeout(blurT); blurT = setTimeout(() => { if (!document.hasFocus()) leave('tab'); }, 900); });
  addEventListener('focus', () => { clearTimeout(blurT); if (!document.hidden) comeBack(); });
  document.addEventListener('pointerdown', () => { if (!document.hidden) comeBack(); });
  addEventListener('pagehide', () => leave('load')); addEventListener('pageshow', e => { if (e.persisted) comeBack(); });
  addEventListener('beforeunload', e => { if (live()) { e.preventDefault(); e.returnValue = ''; } });
  for (const k of ['copy', 'cut', 'contextmenu', 'dragstart']) document.addEventListener(k, e => { if (live()) { e.preventDefault(); if (k !== 'dragstart') toast('Copying is off while the clock runs.'); } });

  /* keep this page in step with the server */
  async function sync() {
    if (!S.token || S.busy || document.hidden || !S.d || S.practice || gone) return;
    try { if (S.role === 'admin') { S.d = { ...S.d, ...(await api('overview')) }; return draw(); }
      const o = S.d.run, sig = r => r && [r.step, r.n, r.cash, r.know, r.funded && r.funded.kind].join(), was = sig(o), wo = S.d.open, wb = JSON.stringify(S.d.board || 0); const j = await api('state'); if (S.busy || gone) return; take(j); resume(); if (sig(S.d.run) !== was || S.d.open !== wo || JSON.stringify(S.d.board || 0) !== wb) { if (!S.d.run || S.d.run.step !== 'round') S.L = null; S.key = ''; draw(); } }
    catch (e) { if (e.code === 'signed_out') { signOut(true); toast(e.message); } }
  }
  const partial = () => { const run = R0(); $('#res').innerHTML = resBar(run, S.L.weeks); $('#facts').innerHTML = factsHtml(run.round); $('#bets').innerHTML = betsHtml(run); $('#tools').innerHTML = toolsHtml(run); $('#fundbox').hidden = !S.fund || !!run.funded; touch(); };

  const DO = {
    out: () => signOut(), reload: () => location.reload(), eye: b => { const p = $('#p'), on = p.type === 'password'; p.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', on); },
    brief: () => { S.floor = 0; stage('brief'); }, how: () => stage('how'), floor: b => { S.floor = +b.dataset.i; briefScreen(); const f = $('#floor'); f.classList.add('go-in'); scrollTo(0, 0); },
    practice: async () => { try { const j = await api('practice'); S.practice = j.practice; S.L = null; S.key = ''; draw(); scrollTo(0, 0); } catch (e) { toast(e.message); } },
    start: async () => { S.practice = null; S.L = null; if (await act('start')) { draw(); scrollTo(0, 0); } },
    begin: async b => { b.disabled = true; const n = S.d.run.n; if (await act('begin', { n })) { S.L = null; S.fund = S.calc = false; S.cx = ''; draw(); scrollTo(0, 0); doors(); say(`Round ${n} has started.`); } else b.disabled = false; },
    research: async () => { if (S.practice) { const j = await api('practice', { know: true }).catch(e => toast(e.message)); if (j) { S.practice = { ...j.practice }; partial(); } } else if (await act('research', { n: S.d.run.n })) partial(); const k = $('.know'); if (k) { k.classList.add('flash'); say('Research: ' + $('dd', k).textContent); } },
    calc: b => { S.calc = !S.calc; const x = $('#calcbox'); x.hidden = !S.calc; b.setAttribute('aria-expanded', S.calc); if (S.calc) { $('#cx').focus({ preventScroll: true }); x.scrollIntoView({ block: 'nearest' }); } },
    openfund: () => { S.fund = !S.fund; partial(); if (S.fund) { const x = $('#fundbox'); x.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); $('button', x).focus({ preventScroll: true }); } },
    fund: async b => { const k = b.dataset.k, run = S.d.run; if (await act('fund', { n: run.n, kind: k })) { S.fund = false; toast(k === 'loan' ? '₹30 lakh received. Repayments start this round.' : '₹30 lakh received. 8 points will come off your final score.'); if (S.d.run.step === 'round') { if (run.crisis !== S.d.run.crisis) { S.key = ''; draw(); } else partial(); } else draw(); } },
    lock: () => lock(), next: async b => { b.disabled = true; const n = S.d.run.n; if (await act('next', { n })) { draw(); scrollTo(0, 0); } else b.disabled = false; }, ack: async () => { if (await act('ack', { n: S.d.run.n })) draw(); },
    unveil: () => { veil(null); const h = $('h1', app); if (h) h.focus({ preventScroll: true }); },
    replay: async () => { S.practice = null; S.L = null; if (await act('replay')) { S.prevStep = null; S.floor = 0; stage('how'); } }, book: () => openBook(), closebook: closeBook, tab: b => { openBook(b.dataset.t); $('#t-' + b.dataset.t).focus(); }
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && DO[b.dataset.a]) { e.preventDefault(); DO[b.dataset.a](b); } else if (e.target.id === 'book') closeBook(); });
  document.addEventListener('submit', e => { if (e.target.id === 'login') { e.preventDefault(); signIn(e.target); } });
  document.addEventListener('input', e => { const t = e.target; if (t.id === 'wk') { S.L.weeks = +t.value; touch(); draft(); } else if (t.id === 'cx') { S.cx = t.value; $('#cr').textContent = calc(t.value); } else if (t.id === 'fc') { S.L.forecast = t.value; touch(); draft(); } else if (t.name === 'bet') { S.L.bet = t.value; touch(); draft(); } });
  document.addEventListener('change', async e => { if (e.target.id === 'as') { S.as = e.target.value; store.set('ns-as', S.as); S.practice = null; S.L = null; S.prevStep = null; try { const j = await api('state', { full: true }); S.d = null; take(j); S.stage = 'reveal'; S.key = ''; draw(); } catch (x) { toast(x.message); } } });
  document.addEventListener('keydown', e => { const t = e.target; if (t.getAttribute && t.getAttribute('role') === 'tab' && ['ArrowRight', 'ArrowLeft'].includes(e.key)) { const i = TABS.findIndex(x => x[0] === S.tab), n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0]; openBook(n); $('#t-' + n).focus(); } if (e.key === 'Enter' && t.id === 'fc') { e.preventDefault(); if (ready()) $('#lock').focus(); } if (document.body.dataset.screen === 'login') $('.login')?.classList.add('skip'); });
  document.addEventListener('pointerdown', () => { const l = $('.login'); if (l) l.classList.add('skip'); });
  /* one tooltip for all charts */
  const tipEl = $('#tip'), showTip = (el, x, y) => { tipEl.textContent = el.dataset.tip; tipEl.classList.add('on'); const w = tipEl.offsetWidth; tipEl.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))}px,${Math.max(8, y - tipEl.offsetHeight - 12)}px)`; };
  document.addEventListener('pointermove', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) showTip(el, e.clientX, e.clientY); else tipEl.classList.remove('on'); });
  document.addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); } else tipEl.classList.remove('on'); });
  setInterval(tick, 250); setInterval(sync, 7000); setInterval(keepAwake, 3000);
  boot();
})();
