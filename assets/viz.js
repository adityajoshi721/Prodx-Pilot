/* Charts and the Business Health tower. Draws only what the server sent. */
(function () {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const one = x => (Math.round(Math.abs(x) * 10) / 10).toFixed(1).replace('.0', ''), sign = x => (x < 0 ? '−' : '');
  const rs = x => `${sign(x)}₹${one(x)}`, lakh = x => `${rs(x)} lakh`, plus = x => (x < 0 ? '−' : '+') + one(x);
  function kpi(k, v) { const t = Math.abs(v).toFixed(k.decimals), m = v < 0 ? '−' : ''; return k.unit === '%' ? m + t + '%' : k.unit === '₹ cr' ? `${m}₹${t} cr` : k.unit === '₹' ? `${m}₹${t}` : k.unit === 'min' ? `${m}${t} min` : m + t; }
  const tip = t => ` data-tip="${esc(t)}" tabindex="0"`;
  const axisMax = m => { const s = [5, 10, 20, 25, 50, 100, 200]; return s.find(x => m / x <= 4) || 200; };

  /* the tower: eight floors, one per KPI, ten windows a floor */
  function tower({ kpis, vals, lights, health, prev, crisis, name, small }) {
    const floors = kpis.map(k => { const b = Math.round(lights[k.id] / 10), a = prev ? Math.round(prev[k.id] / 10) : b; return `<div class="fl"><div><span>${esc(k.short)}</span><b>${kpi(k, vals[k.id])}</b></div><div class="wn" role="img" aria-label="${esc(k.label)}: ${b} of 10 windows lit">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.min(a, b) ? 'on' : i < b ? 'new' : i < a ? 'lost' : ''}"></i>`).join('')}</div></div>`; }).join('');
    return `<div class="tower${crisis ? ' dim' : ''}${small ? ' small' : ''}"><div class="sign"><b data-count="${Math.round(health)}">${Math.round(health)}</b><span>${esc(name || 'Business Health')}</span></div><div class="legs"></div><div class="tw">${floors}</div></div>`;
  }
  const people = trust => `<div class="ppl" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<svg class="${i < Math.round(trust / 10) ? 'y' : ''}" width="11" height="26" viewBox="0 0 11 26"><path fill="currentColor" d="M5.500 0a3.400 3.400 0 1 1 0 6.800 3.400 3.400 0 0 1 0-6.800ZM1 8.500h9V18H8.300v8H2.700v-8H1Z"/></svg>`).join('')}</div>`;
  const skyline = `<svg class="sky" aria-hidden="true" viewBox="0 0 400 500" preserveAspectRatio="xMidYMax slice"><path d="M0 210h46v-50h40v84h34V120h52v150h40V190h46v60h38V96h58v154h46v250H0Z" fill="#0b4a55"/><path d="M0 330h60v-40h44v70h50v-96h40v120h60v-60h56v44h40v-70h50v202H0Z" fill="#083f49"/><g fill="#1b7480"><path d="M58 176h8v10h-8zM74 176h8v10h-8zM130 140h9v11h-9zM150 140h9v11h-9zM130 168h9v11h-9zM312 118h10v12h-10zM334 118h10v12h-10zM334 146h10v12h-10z"/></g></svg>`;

  /* cash left if nothing else is bought */
  function runway(cash, out, n) {
    const v = []; let c = cash; for (let i = 0; i < Math.max(1, Math.min(4, 7 - n)); i++) { v.push(c); c -= out(i); } const top = Math.max(60, cash);
    return `<div class="run" role="img" aria-label="Cash left if you buy nothing else: ${v.map((x, i) => `${i ? 'after round ' + (n + i - 1) : 'now'} ${Math.round(x)} lakh rupees`).join(', ')}">${v.map((x, i) => `<div class="${x < 12 ? 'lo' : ''}"><b>${x < 0 ? '0' : Math.round(x)}</b><i style="height:${Math.max(3, Math.min(44, x / top * 44))}px"></i><span>${i ? 'R' + (n + i - 1) : 'Now'}</span></div>`).join('')}</div>`;
  }

  /* what the round did to cash, step by step */
  function waterfall(c) {
    const steps = [['Start', c.start, 'total']]; const add = (l, v) => v && steps.push([l, v, v > 0 ? 'in' : 'out']);
    add(c.kind === 'loan' ? 'Loan' : 'Investor', c.funding); add('Research', -c.research); add('Bet', -c.bet); add('Salaries', -c.salary); add('AI bill', -c.ai); add('Revenue', c.income); add('Loan paid', -c.repay); steps.push(['Left', c.end, 'total']);
    if (innerWidth < 700) { const top = Math.max(c.start, c.start + c.funding, 20); let at = 0; return `<ul class="wfl" aria-label="Cash in ₹ lakh">${steps.map(([l, v, k], i) => { const a = k === 'total' ? 0 : at, b = k === 'total' ? v : at + v; at = b; return `<li style="--i:${i}"><span>${esc(l)}</span><div><i class="${k}" style="margin-left:${Math.max(0, Math.min(a, b)) / top * 100}%;width:${Math.max(.8, Math.abs(b - a) / top * 100)}%"></i></div><b>${k === 'total' ? one(v) : (v > 0 ? '+' : '−') + one(v)}</b></li>`; }).join('')}</ul>`; }
    const W = 620, H = 210, top = Math.max(c.start, c.start + c.funding, 20), y = v => 168 - Math.max(0, v) / top * 128, w = W / steps.length, bw = Math.min(46, w * .62); let at = 0;
    const bars = steps.map(([l, v, k], i) => { const from = k === 'total' ? 0 : at, to = k === 'total' ? v : at + v; at = to; const a = Math.max(from, to), b = Math.min(from, to), x = i * w + (w - bw) / 2, h = Math.max(2, y(b) - y(a));
      return `<g class="wf" style="--i:${i}"${tip(`${l}: ${k === 'total' ? lakh(v) : (v > 0 ? '+' : '−') + '₹' + one(v) + ' lakh'}`)}><rect class="hit" x="${i * w}" y="20" width="${w}" height="170"/><rect class="b ${k}" x="${x}" y="${y(a)}" width="${bw}" height="${h}"/>${i < steps.length - 1 ? `<path class="cn" d="M${x + bw} ${y(to)}H${x + w}"/>` : ''}<text class="v" x="${x + bw / 2}" y="${y(a) - 7}">${k === 'total' ? Math.round(v * 10) / 10 : (v > 0 ? '+' : '−') + one(v)}</text><text class="l" x="${x + bw / 2}" y="190">${esc(l)}</text></g>`; }).join('');
    return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cash in ₹ lakh: started with ${one(c.start)}, ended with ${one(c.end)}"><path class="ax" d="M0 168H${W}"/>${bars}</svg>`;
  }

  /* one small line per KPI: start, each round, target */
  function trends(kpis, series, labels) {
    return `<div class="trends">${kpis.map(k => { const v = series.map(s => s[k.id]), all = [...v, k.target, k.baseline], lo = Math.min(...all), hi = Math.max(...all), W = 230, H = 104, n = Math.max(5, v.length - 1), x = i => 8 + i * (W - 16) / n, y = a => 82 - (a - lo) / (hi - lo || 1) * 58, last = v.length - 1, up = k.target > k.baseline ? v[last] >= k.baseline : v[last] <= k.baseline;
      return `<figure><figcaption><b>${esc(k.label)}</b><span>${kpi(k, v[last])}</span></figcaption><svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(k.label)}: ${v.map((a, i) => labels[i] + ' ' + kpi(k, a)).join(', ')}. Target ${kpi(k, k.target)}"><path class="tg" d="M0 ${y(k.target)}H${W}"/><text class="tl" x="${W}" y="${y(k.target) + (k.target < k.baseline ? 17 : -7)}">Target ${kpi(k, k.target)}</text><path class="ln ${up ? '' : 'dn'}" d="M${v.map((a, i) => x(i) + ' ' + y(a)).join('L')}"/>${v.map((a, i) => `<g${tip(`${labels[i]}: ${kpi(k, a)}`)}><circle class="hit" cx="${x(i)}" cy="${y(a)}" r="13"/><circle class="pt ${up ? '' : 'dn'}${i === last ? ' end' : ''}" cx="${x(i)}" cy="${y(a)}" r="${i === last ? 5 : 3}"/></g>`).join('')}</svg></figure>`; }).join('')}</div>`;
  }

  /* per 100 installs; the steps that depend on speaking, paying and renewing move with the KPIs */
  function funnel(kpis, vals) {
    const b = id => kpis.find(k => k.id === id).baseline, f = v => [['Install the app', 100], ['Finish a first lesson', 55], ['Still active on day 30', v.d30], ['Try speaking', 9 * v.speakers / b('speakers')], ['Pay for a first month', 4 * v.revenue / b('revenue')], ['Renew', 4 * v.revenue / b('revenue') * v.renewal / 100]], now = f(vals), then = f(Object.fromEntries(kpis.map(k => [k.id, k.baseline]))), fmt = x => (x >= 20 ? Math.round(x) : x.toFixed(1).replace('.0', ''));
    return `<div class="funnel" role="table" aria-label="Learner funnel per 100 installs">${now.map(([l, v], i) => { const d = v - then[i][1]; return `<div role="row"${tip(`${l}: ${fmt(v)} of 100 installs, ${fmt(then[i][1])} at the start`)}><span role="cell">${l}</span><div class="fb" role="presentation"><i style="width:${Math.max(1, v)}%"></i>${i > 1 ? `<u style="left:${then[i][1]}%"></u>` : ''}</div><b role="cell">${fmt(v)}</b><em role="cell" class="${d > .049 ? 'up' : d < -.049 ? 'dn' : ''}">${Math.abs(d) < .05 ? '' : (d > 0 ? '▲ ' : '▼ ') + Math.abs(d).toFixed(1)}</em></div>`; }).join('')}</div><p class="m">Per 100 installs. The thin line marks the start. Speaking, paying and renewing are estimated from your KPIs.</p>`;
  }

  /* Business Health through the game */
  function journey(hist) {
    const pts = [[0, hist.length ? hist[0].h0 : 40, 'Start']]; hist.forEach(h => pts.push([h.n, h.h1, 'Round ' + h.n])); const nw = innerWidth < 700, W = nw ? 380 : 760, H = 300, L = nw ? 30 : 76, x = i => L + i * (W - L - (nw ? 22 : 54)) / 5, y = v => 256 - v / 100 * 226;
    const marks = hist.map(h => (h.shock ? `<g${tip(`${h.shock.title}: Business Health fell from ${Math.round(h.shock.before.health)} to ${Math.round(h.shock.after.health)}`)}><path class="sk" d="M${x(h.n - .5)} 34V256"/><text class="sl" x="${x(h.n - .5) + 7}" y="44">${esc(h.shock.title)}</text></g>` : '')).join('');
    return `<svg class="ch journey" viewBox="0 0 ${W} ${H}" role="img" aria-label="Business Health: ${pts.map(p => p[2] + ' ' + Math.round(p[1])).join(', ')}">${[0, 25, 50, 75, 100].map(t => `<path class="gr" d="M${nw ? 0 : 40} ${y(t)}H${W - (nw ? 0 : 20)}"/>${nw ? '' : `<text class="t" x="32" y="${y(t) + 4}">${t}</text>`}`).join('')}${marks}<path class="ar" d="M${x(0)} ${y(0)}L${pts.map(p => x(p[0]) + ' ' + y(p[1])).join('L')}L${x(pts[pts.length - 1][0])} ${y(0)}Z"/><path class="ln big" pathLength="1" d="M${pts.map(p => x(p[0]) + ' ' + y(p[1])).join('L')}"/>${pts.map((p, i) => `<g${tip(`${p[2]}: ${p[1]}`)}><circle class="hit" cx="${x(p[0])}" cy="${y(p[1])}" r="20"/><circle class="pt end" cx="${x(p[0])}" cy="${y(p[1])}" r="6"/><text class="v" x="${x(p[0])}" y="${y(p[1]) - 14}">${Math.round(p[1])}</text><text class="l" x="${x(p[0])}" y="280">${nw && i ? 'R' + i : p[2]}</text></g>`).join('')}</svg>`;
  }

  /* cash, weeks and Trust: three charts, because they have three units */
  function resources(hist, rules) {
    const one3 = (title, unit, v, max, fmt) => { const W = 240, H = 150, w = (W - 10) / v.length, y = a => 118 - a / max * 88; return `<figure><figcaption><b>${title}</b><span>${unit}</span></figcaption><svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}, ${unit}: ${v.map((a, i) => (i ? 'after round ' + i : 'start') + ' ' + fmt(a)).join(', ')}"><path class="ax" d="M0 118H${W}"/>${v.map((a, i) => `<g${tip(`${i ? 'After round ' + i : 'Start'}: ${fmt(a)}`)}><rect class="hit" x="${5 + i * w}" y="10" width="${w}" height="110"/><rect class="b ${a < max * .13 ? 'out' : 'in'}" x="${5 + i * w + w * .18}" y="${y(Math.max(a, max * .015))}" width="${w * .64}" height="${118 - y(Math.max(a, max * .015))}"/><text class="v" x="${5 + i * w + w / 2}" y="${y(a) - 6}">${Math.round(a)}</text><text class="l" x="${5 + i * w + w / 2}" y="137">${i ? 'R' + i : 'Start'}</text></g>`).join('')}</svg></figure>`; };
    return `<div class="three">${one3('Cash', '₹ lakh', [rules.cash, ...hist.map(h => h.cash.end)], Math.max(rules.cash, ...hist.map(h => h.cash.end)), lakh)}${one3('Weeks kept', 'engineer-weeks', [rules.weeks, ...hist.map(h => h.weeks.end)], rules.weeksMax, a => a + ' weeks')}${one3('Trust', 'out of 100', [rules.trust, ...hist.map(h => h.trust.end)], 100, a => String(a))}</div>`;
  }

  /* the decisions so far */
  function path(hist, total = 5) {
    return `<ol class="dpath">${Array.from({ length: total }, (_, i) => { const h = hist[i]; if (!h) return `<li class="next"><i></i><div><b>Round ${i + 1}</b></div></li>`; const d = Math.round(h.h1) - Math.round(h.h0); return `<li class="${d >= 0 ? 'good' : 'bad'}"><i></i><div><b>Round ${h.n}: ${esc(h.title)}</b><p>${h.bet ? esc(h.bet.text) : 'No bet placed'}</p><span>Health ${Math.round(h.h0)} → ${Math.round(h.h1)}, cash ${lakh(h.cash.end)}</span></div></li>`; }).join('')}</ol>`;
  }
  window.Viz = { esc, rs, lakh, one, plus, kpi, tower, people, skyline, runway, waterfall, trends, funnel, journey, resources, path, tip };
})();
