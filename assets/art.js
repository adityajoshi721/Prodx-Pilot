/* Scene kit for the Night shift look. Small drawn props; the server sends a short list that says which ones to place and where.
   Nothing here knows which situation a scene belongs to. */
(function () {
  'use strict';
  const C = { y: '#ffc531', yd: '#d79a10', m: '#8feabb', md: '#4fb98a', c: '#ff6f4d', cd: '#c94726', w: '#f2fbf7', wd: '#b9d8d3', d: '#05282f', k: '#03191e', b: '#0f4a53', u: '#1b6a75', l: '#33838c', s1: '#c98a5e', s2: '#9a6240', s3: '#e3ab7d' };
  const P = {};
  const g = (t, s) => `<g${t ? ` transform="${t}"` : ''}>${s}</g>`, r = (x, y, w, h, f, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${e}/>`, p = (d, f, e = '') => `<path d="${d}" fill="${f}" ${e}/>`, o = (x, y, a, f, e = '') => `<circle cx="${x}" cy="${y}" r="${a}" fill="${f}" ${e}/>`;
  const ln = (d, c, w = 4, e = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${e}/>`, has = (a, ...x) => x.some(i => a.includes(i));

  /* people: 100 high, feet at 0 */
  P.person = a => {
    const t = has(a, 'm') ? C.m : has(a, 'c') ? C.c : has(a, 'w') ? C.w : C.y, td = has(a, 'm') ? C.md : has(a, 'c') ? C.cd : has(a, 'w') ? C.wd : C.yd, sk = has(a, 's2') ? C.s2 : has(a, 's3') ? C.s3 : C.s1, hr = has(a, 'grey') ? '#9fb8b6' : '#1b0f14';
    const hair = has(a, 'bun') ? o(9, -101, 5, hr) + p('M-11-88c-1-13 23-14 22 0l-3-5h-15Z', hr) : has(a, 'long') ? p('M-12-72c-3-30 27-31 24 0l-4 3V-86H-7v15Z', hr) : has(a, 'cap') ? p('M-11-90c0-12 22-12 22 0h7v4h-29Z', C.c) : has(a, 'scarf') ? '' : p('M-11-87c-2-14 23-15 22 0l-3-5-15-1Z', hr);
    const sad = has(a, 'sad'), face = sad ? ln('M-3-77q3-3 6 0', C.k, 1.6) : ln('M-3-79q3 3 6 0', C.k, 1.6);
    const legs = has(a, 'sit') ? p('M-9-34h18v10h14v24h-8v-15H-9Z', C.k) : r(-8, -36, 7, 36, C.k) + r(2, -36, 7, 36, C.k);
    let arm = ln('M-10-60L-13-36', td, 6) + ln('M10-60L13-36', td, 6);
    if (has(a, 'phone')) arm = ln('M-10-60L-12-38', td, 6) + ln('M10-60L17-50L16-62', td, 6) + r(12, -74, 9, 15, C.w) + r(14, -72, 5, 10, C.u);
    if (has(a, 'point')) arm = ln('M-10-60L-12-38', td, 6) + ln('M10-60L30-68', td, 6) + o(32, -69, 3.4, sk);
    if (has(a, 'up')) arm = ln('M-10-60L-20-84', td, 6) + ln('M10-60L20-84', td, 6) + o(-21, -87, 3.4, sk) + o(21, -87, 3.4, sk);
    if (has(a, 'board')) arm = ln('M-10-60L-4-44', td, 6) + ln('M10-60L8-44', td, 6) + r(-10, -58, 20, 24, C.w) + ln('M-6-52H6M-6-47H6M-6-42H2', C.l, 2);
    if (has(a, 'ear')) arm = ln('M-10-60L-12-38', td, 6) + ln('M10-60L19-68L13-78', td, 6) + o(12, -80, 3.4, sk);
    const body = p('M-11-64h22l2 32h-26Z', t) + p('M3-64h8l2 32H6Z', td), head = (has(a, 'scarf') ? p('M-15-64c-5-40 35-40 30 0Z', td) + o(0, -81, 9, sk) : r(-3.5, -70, 7, 8, sk) + o(0, -82, 10.5, sk));
    return g(has(a, 'flip') ? 'scale(-1 1)' : '', legs + body + arm + head + hair + face + o(-3.500, -83, 1.3, C.k) + o(3.500, -83, 1.3, C.k));
  };
  P.crowd = a => { const n = +a[0] || 10, lit = +(a[1] || 0), per = Math.min(n, +a[2] || 10); let s = ''; for (let i = 0; i < n; i++) { const x = (i % per) * 15, y = -Math.floor(i / per) * 34, c = i < lit ? C.y : C.l; s += g(`translate(${x - per * 7.5 + 7.5} ${y})`, o(0, -25, 4.6, c) + p('M-6-18h12v11h-2v7h-8v-7h-2Z', c)); } return s; };

  /* screens */
  const screen = { wave: (w, h) => [.3, .7, 1, .55, .8, .35].map((v, i) => r(-w * .36 + i * w * .13, -v * h * .17, w * .075, v * h * .34, C.y, 'class="a-eq"')).join(''),
    flat: w => r(-w * .36, -2, w * .72, 3, C.c), x: () => ln('M-11-11L11 11M11-11L-11 11', C.c, 7), ok: () => ln('M-12 0L-3 9L13-9', C.m, 7),
    mic: () => r(-6, -17, 12, 22, C.y, 'rx="6"') + ln('M-11-4v3a11 11 0 0 0 22 0v-3M0 10v8M-7 18H7', C.y, 3), nomic: () => screen.mic() + ln('M-16-18L16 20', C.c, 5),
    bars: w => [14, 22, 18, 30].map((v, i) => r(-w * .32 + i * w * .18, 15 - v, w * .12, v, i === 3 ? C.y : C.m)).join(''), list: w => [-14, -4, 6, 16].map((y, i) => r(-w * .32, y, w * (i % 2 ? .5 : .64), 4, i ? C.l : C.y)).join(''),
    marks: () => [[-9, -14], [6, -6], [-4, 4], [9, 12], [-10, 16]].map(([x, y]) => ln(`M${x - 4} ${y - 4}l8 8m0-8l-8 8`, C.c, 3)).join(''), chat: w => r(-w * .32, -17, w * .5, 9, C.w) + r(-w * .1, -4, w * .44, 9, C.y) + r(-w * .32, 9, w * .36, 9, C.w),
    lock: () => r(-10, -3, 20, 16, C.y) + ln('M-6-3v-6a6 6 0 0 1 12 0v6', C.y, 3.5), star: () => p('M0-16l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2Z', C.y), score: () => ln('M-15 8a15 15 0 1 1 30 0', C.l, 5) + ln('M-15 8a15 15 0 0 1 21-14', C.y, 5),
    play: () => p('M-9-13L14 0L-9 13Z', C.y), clock: () => o(0, 0, 15, C.w) + ln('M0-9V0L7 4', C.k, 3), bell: () => p('M-11 8h22l-4-5v-8a7 7 0 0 0-14 0v8ZM-3 11h6v3h-6Z', C.y), rs: () => ln('M-9-13H9M-9-5H9M-9-13h6q8 1 7 8t-8 8h-4L6 14', C.y, 3.6), off: () => '', q: () => ln('M-7-7q0-8 8-8t8 7q0 5-8 8v5', C.y, 4.5) + o(1, 13, 3, C.y), key: () => [0, 1, 2].map(i => [0, 1, 2, 3].map(j => r(-15 + j * 8, -2 + i * 7, 6, 5, C.w)).join('')).join('') + r(-15, -14, 20, 5, C.y) };
  const on = (a, w, h, fb) => { const k = a.find(x => screen[x]); return k ? screen[k](w, h) : screen[fb](w, h); };
  P.phone = a => { const s = has(a, 'dark') ? C.k : C.b; return r(-20, -84, 46, 84, C.k) + r(-25, -88, 46, 84, C.w) + r(-21, -81, 38, 68, s) + g('translate(-2 -47)', on(a, 38, 68, 'wave')) + (has(a, 'crack') ? ln('M17-81L4-62L10-54L-2-40', C.w, 2) : ''); };
  P.screen = a => r(-62, -92, 130, 78, C.k) + r(-66, -96, 130, 78, C.w) + r(-60, -90, 118, 66, C.b) + g('translate(-1 -57) scale(1.35)', on(a, 74, 46, 'bars')) + r(-6, -18, 12, 12, C.wd) + r(-26, -6, 52, 6, C.w);
  P.bubble = a => { const c = has(a, 'y') ? C.y : has(a, 'c') ? C.c : has(a, 'm') ? C.m : C.w, t = has(a, 'flip') ? 'M10 16l16 14V16Z' : 'M-10 16l-16 14V16Z', i = has(a, 'dots') ? [-12, 0, 12].map(x => o(x, -2, 4, C.k, 'class="a-dot"')).join('') : has(a, 'hindi') ? ln('M-12-13H14M7-13V10M-9-7q9-4 8 3q-1 4-5 4q7 0 6 6q-3 6-10 2M-1 0H7', C.k, 3.4) : has(a, 'abc') ? ln('M-15 9L-8-12L-1 9M-13 2H-3M5-12V9M5-12h6q5 1 4 5t-4 5H5h7q6 1 5 6t-5 5H5', C.k, 3.2) : has(a, 'bad') ? ln('M-9-10L9 8M9-10L-9 8', c === C.c ? C.w : C.c, 5.5) : has(a, 'good') ? ln('M-11-1L-3 7L12-9', C.k, 5) : has(a, 'q') ? g('scale(.95)', ln('M-7-8q0-7 8-7t8 7q0 5-8 7v5', C.k, 4.4) + o(1, 11, 3, C.k)) : has(a, 'bang') ? r(-2.500, -15, 5, 15, C.k) + o(0, 7, 3, C.k) : has(a, 'rs') ? g('scale(.85)', ln('M-9-13H9M-9-5H9M-9-13h6q8 1 7 8t-8 8h-4L6 14', C.k, 3.8)) : ln('M-17-8H17M-17 0H11M-17 8H3', C.k, 3.6); return p(t, c) + r(-28, -20, 56, 37, c) + i; };
  P.coach = a => { const c = has(a, 'c') ? C.c : has(a, 'off') ? C.l : C.m, cd = has(a, 'c') ? C.cd : has(a, 'off') ? C.u : C.md; return r(-27, -66, 60, 66, C.k) + r(-32, -70, 60, 66, c) + r(18, -70, 10, 66, cd) + r(-24, -60, 38, 26, C.d) + (has(a, 'off') ? ln('M-18-50l6 6m0-6l-6 6M2-50l6 6m0-6l-6 6', C.wd, 3) : has(a, 'angry') ? ln('M-19-53l9 4M9-53l-9 4', C.c, 3.5) + o(-13, -45, 3, C.w) + o(3, -45, 3, C.w) : o(-14, -49, 5, C.y) + o(4, -49, 5, C.y) + ln('M-10-41q5 4 10 0', C.y, 2.4)) + [0, 1, 2, 3].map(i => r(-22 + i * 10, -27 + (i % 2 ? 2 : 0), 6, has(a, 'off') ? 3 : i % 2 ? 14 : 18, C.d, has(a, 'off') ? '' : 'class="a-eq"')).join('') + r(-4, -82, 4, 12, cd) + o(-2, -84, 5, has(a, 'off') ? C.l : C.y); };
  /* time */
  P.clock = a => { const h = +a[0] || 2; return o(4, -28, 30, C.k) + o(0, -32, 30, C.w) + o(0, -32, 24, has(a, 'c') ? C.c : C.b) + ln('M0-32V-48', C.w, 4) + g(`rotate(${h * 30} 0 -32)`, ln('M0-32V-44', C.y, 4)) + o(0, -32, 3, C.y); };
  P.watch = a => { const d = +a[0] || 90; return r(-5, -76, 10, 10, C.wd) + o(4, -30, 34, C.k) + o(0, -34, 34, has(a, 'y') ? C.y : C.w) + o(0, -34, 26, C.d) + p(`M0-34V-58A24 24 0 ${d > 180 ? 1 : 0} 1 ${(24 * Math.sin(d * Math.PI / 180)).toFixed(1)} ${(-34 - 24 * Math.cos(d * Math.PI / 180)).toFixed(1)}Z`, has(a, 'c') ? C.c : C.m) + o(0, -34, 3.500, C.w); };
  P.calendar = a => { const d = +a[0] || 12, n = +a[1] || 1; let s = ''; for (let i = 0; i < 15; i++) s += r(-27 + (i % 5) * 11.5, -48 + Math.floor(i / 5) * 13, 8, 9, i >= d - 1 && i < d - 1 + n ? C.c : i < d ? C.l : C.wd); return r(-29, -66, 66, 66, C.k) + r(-33, -70, 66, 66, C.w) + r(-33, -70, 66, 14, C.y) + s; };
  P.sand = () => p('M-20-70h40v8L5-36l15 28v8h-40v-8L-5-36l-15-26Z', C.w) + p('M-13-58h26L0-38Z', C.y) + p('M-14-6L0-20L14-6Z', C.y) + r(-24, -74, 48, 7, C.yd) + r(-24, -3, 48, 7, C.yd) + ln('M0-38V-18', C.y, 2);
  /* money */
  P.coins = a => { const n = +a[0] || 5, c = has(a, 'c'); let s = ''; for (let i = 0; i < n; i++) s += `<ellipse cx="${i % 2 ? 1 : -1}" cy="${-5 - i * 8}" rx="19" ry="7" fill="${c ? C.cd : C.yd}"/><ellipse cx="${i % 2 ? 1 : -1}" cy="${-8 - i * 8}" rx="19" ry="7" fill="${c ? C.c : C.y}"/>`; return s; };
  P.bill = a => { const h = +a[0] || 84; return p(`M-20 ${-h}H24V4l-7-6-7 6-8-6-7 6-8-6-7 6Z`, C.k) + p(`M-24 ${-h - 4}H20V0l-7-6-7 6-8-6-7 6-8-6-7 6Z`, C.w) + Array.from({ length: Math.floor((h - 26) / 11) }, (_, i) => r(-17, -h + 6 + i * 11, i % 3 ? 20 : 28, 4, i % 3 ? C.wd : C.l)).join('') + r(-17, -18, 30, 6, C.c); };
  P.tag = a => { const c = has(a, 'c') ? C.c : C.y; return g('rotate(-12 0 -30)', p('M-36-46H20L40-28 20-10H-36Z', C.k, 'transform="translate(4 4)"') + p('M-36-46H20L40-28 20-10H-36Z', c) + o(22, -28, 5, C.d) + g('translate(-10 -28) scale(.9)', ln('M-9-13H9M-9-5H9M-9-13h6q8 1 7 8t-8 8h-4L6 14', C.k, 4))); };
  /* places */
  P.desk = a => { const w = +a[0] || 120; return r(-w / 2 + 6, -34, 8, 34, C.k) + r(w / 2 - 14, -34, 8, 34, C.k) + r(-w / 2, -42, w, 9, C.l) + r(-w / 2, -33, w, 3, C.k); };
  P.counter = a => { const w = +a[0] || 130; return r(-w / 2, -44, w, 44, C.cd) + r(-w / 2 - 5, -52, w + 10, 10, C.c) + [0, 1, 2, 3].map(i => r(-w / 2 + 10 + i * (w - 20) / 4, -34, (w - 20) / 4 - 7, 24, '#a93a1d')).join(''); };
  P.door = a => { const lit = has(a, 'lit'); return r(-30, -112, 64, 112, C.k) + r(-34, -116, 64, 116, C.w) + (lit ? r(-28, -110, 52, 110, C.y) : r(-28, -110, 52, 110, C.u) + o(16, -54, 4, C.y)) + (has(a, 'x') ? g('translate(-2 -58)', screen.x()) : '') + (lit ? p('M-28 0h52l34 20h-120Z', C.y, 'opacity=".28"') : ''); };
  P.gate = a => { const open = has(a, 'open'); return r(-54, -56, 12, 56, C.w) + r(-58, -8, 20, 8, C.wd) + g(`rotate(${open ? -52 : 0} -48 -48)`, r(-48, -53, 106, 11, C.w) + [0, 1, 2, 3, 4].map(i => p(`M${-40 + i * 21}-53h11l-7 11h-11Z`, C.c)).join('')) + o(-48, -48, 6, C.y) + (open ? '' : r(50, -42, 6, 42, C.wd)); };
  P.board = a => r(-56, -104, 116, 72, C.k) + r(-60, -108, 116, 72, C.w) + r(-54, -102, 104, 60, C.d) + g('translate(-2 -72) scale(1.25)', on(a, 70, 42, 'list')) + ln('M-40-36L-50 0M36-36L46 0', C.wd, 5);
  P.table = a => { const n = +a[0] || 3; return Array.from({ length: n }, (_, i) => g(`translate(${(i - (n - 1) / 2) * 46} -30) scale(.82)`, P.person([['w', 'grey'], ['m', 'long'], ['c'], ['y', 'bun']][i % 4].join(' ').split(' ')))).join('') + p(`M${-n * 27}-34H${n * 27}L${n * 31}-22H${-n * 31}Z`, C.l) + r(-n * 29, -22, n * 58, 22, C.k); };
  P.shelf = () => [0, 1, 2].map(i => r(-60, -40 - i * 34, 120, 5, C.l) + [0, 1, 2, 3, 4].map(j => r(-54 + j * 23, -40 - i * 34 - 14 - ((i + j) % 3) * 4, 15, 14 + ((i + j) % 3) * 4, [C.y, C.m, C.c, C.wd][(i * 2 + j) % 4])).join('')).join('');
  P.stall = a => r(-50, -78, 5, 78, C.wd) + r(45, -78, 5, 78, C.wd) + [0, 1, 2, 3, 4, 5].map(i => p(`M${-60 + i * 20}-96h20v20q-10 10-20 0Z`, i % 2 ? C.w : has(a, 'm') ? C.md : C.c)).join('') + r(-54, -38, 108, 38, C.u) + r(-58, -44, 116, 8, C.w);
  P.tower = a => { const n = +a[0] || 5; return r(-26, -128, 60, 128, C.k) + r(-32, -132, 60, 132, C.d) + Array.from({ length: 21 }, (_, i) => r(-26 + (i % 3) * 17, -124 + Math.floor(i / 3) * 17, 13, 11, i % 7 < n ? C.y : C.b)).join(''); };
  P.road = a => { const one = has(a, 'one'); return r(-4, -98, 8, 98, C.wd) + p('M-4-92H46L58-79 46-66H-4Z', C.y) + (one ? '' : p('M4-60H-46L-58-47-46-34H4Z', C.m)) + ln('M10-79H36', C.k, 4) + (one ? '' : ln('M-36-47H-10', C.k, 4)); };
  P.stage = () => p('M-90 0L-74-18H74L90 0Z', C.l) + r(-90, 0, 180, 8, C.k);
  /* objects */
  P.mic = a => { const c = has(a, 'c') ? C.c : C.y; return r(-16, -100, 32, 52, C.w, 'rx="16"') + [0, 1, 2].map(i => r(-16, -88 + i * 12, 32, 4, C.wd)).join('') + ln('M-26-74v10a26 26 0 0 0 52 0v-10M0-38V-8', c, 6) + r(-22, -8, 44, 8, c); };
  P.chart = a => { const up = has(a, 'up'), flat = has(a, 'flat'), d = up ? 'M-44-20L-20-34 2-30 24-58 46-76' : flat ? 'M-44-42L-20-46 2-40 24-44 46-42' : 'M-44-76L-20-64 2-66 24-36 46-20'; return ln('M-54-90V-8H58', C.wd, 5) + ln(d, up ? C.m : flat ? C.y : C.c, 7) + (flat ? '' : up ? p('M52-86L54-64 34-74Z', C.m) : p('M54-12L50-34 34-22Z', C.c)); };
  P.cross = () => ln('M-54-90V-8H58', C.wd, 5) + ln('M-46-28L-14-38 16-56 48-78', C.m, 7) + ln('M-46-76L-14-62 16-40 48-22', C.c, 7);
  P.columns = a => { const v = a.map(Number).filter(x => x > 0); return v.map((h, i) => r(-v.length * 15 + i * 30, -h, 22, h, [C.m, C.y, C.c, C.w][i % 4]) + r(-v.length * 15 + i * 30 + 16, -h, 6, h, [C.md, C.yd, C.cd, C.wd][i % 4])).join('') + r(-v.length * 15 - 8, 0, v.length * 30 + 10, 4, C.w); };
  P.funnel = () => [[56, C.w], [42, C.m], [26, C.y], [12, C.c]].map(([w, c], i) => p(`M${-w}${-92 + i * 23}H${w}L${w - 9}${-73 + i * 23}H${-w + 9}Z`, c)).join('');
  P.scale = a => { const t = +(a[0] || 0); return r(-4, -88, 8, 88, C.wd) + r(-26, -6, 52, 6, C.w) + g(`rotate(${t} 0 -84)`, r(-52, -87, 104, 6, C.y) + [-48, 48].map((x, i) => ln(`M${x}-82L${x - 16}-52M${x}-82L${x + 16}-52`, C.wd, 2) + p(`M${x - 20}-52h40q-4 16-20 16t-20-16Z`, i ? C.m : C.c)).join('')) + o(0, -88, 7, C.y); };
  P.gauge = a => { const t = +(a[0] || 50); return p('M-50 0a50 50 0 0 1 100 0Z', C.k, 'transform="translate(4 3)"') + p('M-50 0a50 50 0 0 1 100 0Z', C.w) + [[180, 120, C.m], [120, 60, C.y], [60, 0, C.c]].map(([a0, a1, c]) => { const q = x => [(40 * Math.cos(x * Math.PI / 180)).toFixed(1), (-40 * Math.sin(x * Math.PI / 180)).toFixed(1)]; return `<path d="M${q(a0)}A40 40 0 0 1 ${q(a1)}" stroke="${c}" stroke-width="13" fill="none"/>`; }).join('') + g(`rotate(${t * 1.8 - 90})`, p('M-4 0L0-36 4 0Z', C.k)) + o(0, 0, 6, C.k); };
  P.clip = a => r(-26, -72, 60, 72, C.k) + r(-31, -76, 60, 72, C.w) + r(-14, -82, 26, 11, C.yd) + [0, 1, 2, 3].map(i => (has(a, 'bad') && i > 1 ? ln(`M${-24}${-58 + i * 14}l7 7m0-7l-7 7`, C.c, 3) : ln(`M${-25}${-55 + i * 14}l3 3 6-6`, C.md, 3)) + r(-11, -57 + i * 14, 30, 4, C.wd)).join('');
  P.lens = () => ln('M14-28L36-4', C.yd, 10) + o(0, -46, 26, C.w) + o(0, -46, 19, C.u) + ln('M-10-52a12 12 0 0 1 9-7', C.w, 4);
  P.horn = () => p('M-30-58L24-86V-16L-30-44Z', C.y) + p('M24-86h9v70h-9Z', C.yd) + r(-44, -60, 14, 18, C.w) + p('M-20-42l6 26h10l-4-22Z', C.wd) + ln('M44-70l14-8M46-51h16M44-32l14 8', C.c, 5);
  P.cup = () => p('M-22-66H22V-44q-3 20-22 20T-22-44Z', C.y) + ln('M-22-58h-13q0 20 16 20M22-58h13q0 20-16 20', C.yd, 5) + r(-4, -26, 8, 14, C.yd) + r(-18, -12, 36, 12, C.w);
  P.badge = () => p('M-14-34L-22 0-8-8 0 2 8-8 22 0 14-34Z', C.cd) + o(0, -50, 27, C.y) + o(0, -50, 19, C.w) + g('translate(0 -50) scale(.72)', screen.star());
  P.gear = a => { const c = has(a, 'c') ? C.c : C.m; return g('translate(0 -30)', [0, 45, 90, 135].map(d => g(`rotate(${d})`, r(-7, -32, 14, 64, c))).join('') + o(0, 0, 23, c) + o(0, 0, 10, C.d)); };
  P.wrench = () => g('rotate(38 0 -30)', r(-6, -56, 12, 58, C.w) + p('M-16-78l8 4v12h16v-12l8-4q7 22-8 28H-8q-15-6-8-28Z', C.w));
  P.box = a => { const n = +a[0] || 3; return Array.from({ length: n }, (_, i) => { const row = i < 3 ? 0 : i < 5 ? 1 : 2, k = row === 0 ? i : row === 1 ? i - 3 : 0, off = row * 19; return g(`translate(${-38 + off + k * 38} ${-row * 34})`, r(-17, -33, 34, 33, [C.y, C.m, C.c, C.w, C.yd, C.md][i % 6]) + r(-4, -33, 8, 12, C.d)); }).join(''); };
  P.robotarm = () => r(-30, -12, 60, 12, C.k) + ln('M0-12L-18-52 16-84 40-62', C.y, 9) + o(-18, -52, 8, C.w) + o(16, -84, 7, C.w) + ln('M40-62l-4 14M40-62l12 10', C.w, 5);
  P.head = () => ln('M-26-36v-8a26 26 0 0 1 52 0v8', C.w, 7) + r(-34, -40, 15, 30, C.c, 'rx="5"') + r(19, -40, 15, 30, C.c, 'rx="5"') + ln('M26-12q0 12-18 12', C.w, 4) + o(6, 0, 5, C.y);
  P.mail = () => r(-34, -50, 76, 50, C.k) + r(-38, -54, 76, 50, C.w) + ln('M-38-54L0-24 38-54', C.l, 5) + o(36, -54, 11, C.c);
  P.paper = a => g('rotate(4 0 -40)', r(-32, -84, 72, 84, C.k) + r(-36, -88, 72, 84, C.w) + r(-28, -80, 56, 12, has(a, 'c') ? C.c : C.d) + r(-28, -62, 26, 26, C.l) + [0, 1, 2, 3].map(i => r(4, -62 + i * 8, 24, 4, C.wd)).join('') + [0, 1, 2].map(i => r(-28, -28 + i * 8, 56, 4, C.wd)).join(''));
  P.ladder = () => ln('M-16 0L-8-108M20 0L12-108', C.y, 6) + [0, 1, 2, 3, 4, 5].map(i => ln(`M${-14 + i * 1.3}${-12 - i * 17}H${18 - i * 1.3}`, C.yd, 5)).join('');
  P.bridge = () => p('M-90 0V-30Q0-78 90-30V0H76V-20Q0-58-76-20V0Z', C.w) + [-50, -25, 0, 25, 50].map(x => ln(`M${x}${-44 + Math.abs(x) * .16}V-8`, C.wd, 4)).join('') + r(-90, -12, 180, 8, C.y);
  P.seat = () => r(-20, -62, 10, 62, C.c) + r(-20, -32, 42, 9, C.c) + r(14, -24, 8, 24, C.cd);
  P.lamp = a => r(-3, -118, 6, 118, C.k) + p('M-3-118h34v6H-3Z', C.k) + p('M18-112h24l6 12H12Z', has(a, 'off') ? C.l : C.y) + (has(a, 'off') ? '' : p('M12-100h36L74 0H-14Z', C.y, 'opacity=".2"'));
  P.chain = () => [0, 1, 2, 3, 4].map(i => `<rect x="${-58 + i * 24}" y="-34" width="26" height="15" rx="7" fill="none" stroke="${i === 2 ? C.c : C.w}" stroke-width="6" ${i === 2 ? 'transform="rotate(16 4 -26)"' : ''}/>`).join('');
  P.flame = a => { const n = +a[0] || 1; return p('M0-70Q26-44 20-20 14 0 0 0T-20-20Q-22-36-8-46-6-34 0-32-4-52 0-70Z', has(a, 'off') ? C.l : C.c) + p('M1-38q13 14 9 26-3 10-10 10t-10-10q-2-10 6-14 1 5 3 5-1-9 2-17Z', has(a, 'off') ? C.u : C.y) + (n > 1 ? `<text x="28" y="-6" font-family="Big Shoulders,Impact,sans-serif" font-weight="800" font-size="34" fill="${C.w}">${n}</text>` : ''); };
  P.num = a => `<text text-anchor="middle" font-family="Big Shoulders,Impact,sans-serif" font-weight="900" font-size="58" fill="${has(a, 'c') ? C.c : has(a, 'm') ? C.m : has(a, 'w') ? C.w : C.y}">${a[0].replace(/_/g, ' ').replace(/[<&]/g, '')}</text>`;
  P.arrow = a => g(`rotate(${+(a[0] || 0)})`, p('M-34-6H10V-18L38 0 10 18V6H-34Z', has(a, 'c') ? C.c : has(a, 'm') ? C.m : C.y));
  P.no = () => o(0, -30, 30, 'none', `stroke="${C.c}" stroke-width="8"`) + ln('M-20-50L20-10', C.c, 8);
  P.sofa = () => r(-56, -46, 112, 30, C.cd) + r(-64, -36, 18, 36, C.c) + r(46, -36, 18, 36, C.c) + r(-48, -24, 96, 18, C.c) + r(-54, 0, 8, 5, C.k) + r(46, 0, 8, 5, C.k);
  P.train = () => r(-80, -44, 160, 36, C.w) + [0, 1, 2, 3, 4, 5].map(i => r(-72 + i * 25, -38, 18, 15, C.y)).join('') + r(-80, -16, 160, 5, C.c) + [-58, -38, 38, 58].map(x => o(x, -5, 6, C.k)).join('');

  /* rooms */
  const sky = '<path d="M0 88h26V60h22v40h20V44h30v56h24V72h24v28h18V52h32v48h26V78h28v22h20V58h28v42h22V70h20v30h20v70H0Z" fill="#0b4a55"/><g fill="#1f7d89"><path d="M76 54h6v7h-6zM86 54h6v7h-6zM76 68h6v7h-6zM190 62h6v7h-6zM200 74h6v7h-6zM296 68h6v7h-6zM306 80h6v7h-6zM32 70h6v7h-6z"/></g>';
  const room = {
    city: sky + '<rect y="196" width="360" height="44" fill="#03191e"/>',
    office: '<rect width="360" height="196" fill="#0c4650"/><rect x="18" y="20" width="96" height="92" fill="#0a3a42"/><path d="M18 84h16V62h14v26h14V52h20v36h12V70h20v42H18Z" fill="#145c67"/><path d="M62 20h8v92h-8zM18 60h96v6H18z" fill="#0c4650"/><rect y="196" width="360" height="44" fill="#052c34"/>',
    shop: '<rect width="360" height="196" fill="#0d4d57"/><path d="M0 46h360v5H0zM0 92h360v5H0z" fill="#1b6a75"/><g fill="#156069"><path d="M14 26h18v20H14zM40 20h14v26H40zM62 30h22v16H62zM250 22h16v24h-16zM274 28h20v18h-20zM306 20h14v26h-14zM20 70h22v22H20zM52 64h14v28H52zM262 68h18v24h-18zM292 74h24v18h-24z"/></g><rect y="196" width="360" height="44" fill="#052c34"/>',
    home: '<rect width="360" height="196" fill="#10505a"/><path d="M236 18h92v96h-92z" fill="#0a3a42"/><circle cx="300" cy="46" r="14" fill="#ffe9ae"/><path d="M230 12h36q2 60-20 108h-16zM334 12h-22q0 60 14 108h8z" fill="#c94726"/><rect y="196" width="360" height="44" fill="#0a3038"/>',
    hall: '<rect width="360" height="196" fill="#093841"/><path d="M0 0h360v24q-45 20-90 0t-90 0-90 0-90 0Z" fill="#c94726"/><path d="M180 18L300 196H60Z" fill="#ffc531" opacity=".12"/><rect y="196" width="360" height="44" fill="#03191e"/>',
    lab: '<rect width="360" height="196" fill="#0a3f48"/><g stroke="#12535d" stroke-width="2"><path d="M0 40h360M0 80h360M0 120h360M0 160h360M60 0v196M120 0v196M180 0v196M240 0v196M300 0v196"/></g><rect y="196" width="360" height="44" fill="#03191e"/>',
    alarm: '<rect width="360" height="196" fill="#8f2a13"/>' + sky.replace('#0b4a55', '#6e1e0c').replace('#1f7d89', '#a5381d') + '<rect y="196" width="360" height="44" fill="#3c0f05"/>'
  };
  const SHADOW = { bubble: 0, num: 0, arrow: 0, no: 0, lens: 0, tag: 0 };
  /* "office; lamp 300 200; person 90 206 1.2 y phone" → svg */
  function scene(spec, label) {
    const parts = String(spec || '').split(';').map(s => s.trim()).filter(Boolean), bg = room[parts[0]] ? parts.shift() : 'office';
    const body = parts.map(t => { const [k, x, y, ...rest] = t.split(/\s+/); if (!P[k]) return ''; const s = /^[\d.]+$/.test(rest[0] || '') && !/^(coins|crowd|clock|watch|calendar|columns|bill|box|num|arrow|scale|gauge|tower|table|desk|counter|flame)$/.test(k) ? +rest.shift() : rest[0] && rest[0][0] === 'x' ? +rest.shift().slice(1) : 1;
      return (k in SHADOW || +y < 185 ? '' : `<ellipse cx="${x}" cy="${+y + 1}" rx="${34 * s}" ry="${5 * s}" fill="#021216" opacity=".5"/>`) + g(`translate(${x} ${y}) scale(${s})`, P[k](rest)); }).join('');
    return `<svg class="scene" viewBox="0 0 360 240" role="img" aria-label="${String(label || 'Illustration').replace(/[<&"]/g, '')}" preserveAspectRatio="xMidYMid slice">${room[bg]}${body}</svg>`;
  }
  window.Art = { scene, C, props: Object.keys(P) };
})();
