/* Product Odyssey engine: validation, scoring, ranking and CSV.
   Shared by the website (window.Odyssey) and the Node tools (require).
   It holds no case or team content: everything comes from the JSON pack. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Odyssey = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SCHEMA = 'prodx-teardown/v2';
  const POINTS = { mcq: 6, slider: 5, blank: 3 };
  const TYPES = ['mcq', 'slider', 'blank'];
  const EPS = 1e-9;
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const isText = v => typeof v === 'string' && v.trim() !== '';
  const round3 = v => Math.round((v + Number.EPSILON) * 1000) / 1000;
  const round1 = v => Math.round((v + 1e-7) * 10) / 10;

  function settings(pack) {
    const s = (pack && pack.scoring) || {};
    return {
      decision: s.decisionWeight ?? 70,
      health: s.healthWeight ?? 30,
      base: s.healthAtBaseline ?? 40,
      rounds: s.rounds ?? 5
    };
  }

  /* ---------- KPIs and health ---------- */
  const lowerIsBetter = k => k.target < k.baseline;
  const isBetter = (k, d) => (lowerIsBetter(k) ? d < 0 : d > 0);
  const meets = (k, v) => (lowerIsBetter(k) ? v <= k.target + EPS : v >= k.target - EPS);
  /* 0-100 for one KPI: `base` at the starting value, 100 at target, never outside 0-100. */
  function kpiHealth(k, v, base) {
    const p = (v - k.baseline) / (k.target - k.baseline);
    return Math.max(0, Math.min(100, base + (100 - base) * p));
  }
  function health(pack, vals) {
    const base = settings(pack).base;
    let sum = 0, w = 0;
    pack.kpis.forEach(k => { sum += k.weight * kpiHealth(k, vals[k.id], base); w += k.weight; });
    return sum / w;
  }
  const startValues = pack => Object.fromEntries(pack.kpis.map(k => [k.id, k.baseline]));
  function applyDelta(vals, delta) {
    const out = { ...vals };
    Object.entries(delta || {}).forEach(([id, d]) => { if (id in out) out[id] = round3(out[id] + d); });
    return out;
  }

  /* ---------- one round ---------- */
  const input = (round, type) => round.inputs.find(i => i.type === type);
  const bandIndex = (slider, v) => slider.bands.findIndex(b => v <= b.upTo + EPS);
  function parseBlank(raw) {
    if (raw === null || raw === undefined) return null;
    const t = String(raw).replace(/[,\s]/g, '').replace(/−/g, '-');
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
    return Number(t);
  }
  /* answers: { mcq: "A"|null, slider: number|null, blank: string|number|null } */
  function scoreRound(round, answers) {
    const a = answers || {}, delta = {}, add = d => Object.entries(d || {}).forEach(([k, v]) => { delta[k] = round3((delta[k] || 0) + v); });
    const m = input(round, 'mcq'), s = input(round, 'slider'), b = input(round, 'blank');
    const opt = m.options.find(o => o.id === a.mcq) || null;
    const bi = isNum(a.slider) ? bandIndex(s, a.slider) : -1, band = bi >= 0 ? s.bands[bi] : null;
    const val = parseBlank(a.blank), right = val !== null && Math.abs(val - b.answer) <= b.tolerance + EPS;
    if (opt) add(opt.kpi);
    if (band) add(band.kpi);
    const pts = { mcq: opt ? opt.points : 0, slider: band ? band.points : 0, blank: right ? b.points : 0 };
    return { points: pts, total: pts.mcq + pts.slider + pts.blank, delta, option: opt, band, bandIndex: bi, blankValue: val, blankRight: right };
  }
  function nextRound(round, total) {
    if (!round.next) return null;
    const strong = total >= round.next.passMark;
    return { id: strong ? round.next.strong : round.next.recovery, version: strong ? 'strong' : 'recovery' };
  }
  function finalScore(pack, decisionPoints, vals) {
    const s = settings(pack), h = health(pack, vals), max = s.rounds * 14;
    const dec = decisionPoints / max * s.decision, hp = h / 100 * s.health;
    return { decision: round1(dec), healthPoints: round1(hp), health: round1(h), total: round1(round1(dec) + round1(hp)) };
  }

  /* ---------- ranking: total, then health, then time ---------- */
  const compare = (a, b) => b.total - a.total || b.health - a.health || a.timeMs - b.timeMs;
  function rank(rows) {
    const s = [...rows].sort(compare);
    let r = 0;
    return s.map((x, i) => { if (!i || compare(s[i - 1], x) !== 0) r = i + 1; return { ...x, rank: r }; });
  }
  function toCSV(rows) {
    const cell = v => {
      let t = v === null || v === undefined ? '' : String(v);
      if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(t)) t = "'" + t;
      return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    };
    return '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
  }

  /* ---------- reading and checking a pack ---------- */
  function parse(text) {
    const t = String(text).replace(/^\ufeff/, '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    if (!t) return { error: 'There is nothing to load yet. Choose a file or paste the JSON.' };
    try { return { pack: JSON.parse(t) }; } catch (e) {
      const at = /position (\d+)/.exec(e.message), lc = /line (\d+) column (\d+)/.exec(e.message);
      let where = lc ? ` (line ${lc[1]}, column ${lc[2]})` : '';
      if (!where && at) { const pre = t.slice(0, +at[1]).split('\n'); where = ` (line ${pre.length}, column ${pre[pre.length - 1].length + 1})`; }
      return { error: 'This is not valid JSON' + where + '. Look for a missing comma, quote or bracket there. Details: ' + e.message };
    }
  }

  function validate(p) {
    const errors = [], warnings = [];
    const err = (where, msg) => errors.push({ where, msg }), warn = (where, msg) => warnings.push({ where, msg });
    if (!isObj(p)) { err('Pack', 'The file must be one JSON object.'); return { errors, warnings }; }
    if (p.schema !== SCHEMA) {
      err('Pack', p.schema === 'prodx-teardown/v1'
        ? 'This is an old three-round pack (prodx-teardown/v1). This site needs "schema": "' + SCHEMA + '" with five rounds.'
        : '"schema" must be "' + SCHEMA + '".');
      if (p.schema === 'prodx-teardown/v1') return { errors, warnings };
    }
    if (!isText(p.id)) err('Pack', '"id" is missing. Scores are saved under this id.');
    if (!isText(p.title)) err('Pack', '"title" is missing.');
    if (!isObj(p.case) || !Array.isArray(p.case.sections) || !p.case.sections.length) err('Case', '"case" needs a "sections" list.');
    const sc = settings(p);
    if (![sc.decision, sc.health, sc.base, sc.rounds].every(isNum)) err('Scoring', 'All scoring values must be numbers.');
    else {
      if (Math.abs(sc.decision + sc.health - 100) > EPS) err('Scoring', `decisionWeight and healthWeight must add up to 100 (now ${sc.decision + sc.health}).`);
      if (sc.base < 0 || sc.base >= 100) err('Scoring', '"healthAtBaseline" must be from 0 to 99.');
    }

    /* KPIs */
    const ids = new Set(), ks = Array.isArray(p.kpis) ? p.kpis : [];
    if (ks.length < 6 || ks.length > 8) err('KPIs', `The pack needs 6 to 8 KPIs (found ${ks.length}).`);
    ks.forEach((k, i) => {
      if (!isObj(k)) return err(`KPI ${i + 1}`, 'Must be an object.');
      const w = `KPI "${k.label || k.id || i + 1}"`;
      if (!isText(k.id)) err(w, '"id" is missing.'); else if (ids.has(k.id)) err(w, `The id "${k.id}" is used twice.`); else ids.add(k.id);
      if (!isText(k.label)) err(w, '"label" is missing.');
      ['baseline', 'target', 'weight'].forEach(f => { if (!isNum(k[f])) err(w, `"${f}" must be a number.`); });
      if (isNum(k.baseline) && k.baseline === k.target) err(w, 'Baseline and target are the same, so progress cannot be measured.');
      if (isNum(k.weight) && k.weight <= 0) err(w, '"weight" must be above 0.');
    });
    const tw = ks.reduce((a, k) => a + (isNum(k && k.weight) ? k.weight : 0), 0);
    if (ks.length && Math.abs(tw - 100) > 1e-6) err('KPIs', `Weights must add up to 100 (now ${round3(tw)}).`);

    /* teams */
    const teams = Array.isArray(p.teams) ? p.teams : [];
    if (!teams.length) err('Teams', '"teams" must list at least one team.');
    const tids = new Set();
    teams.forEach((t, ti) => {
      if (!isObj(t)) return err(`Team ${ti + 1}`, 'Must be an object.');
      const T = `Team "${t.name || t.id || ti + 1}"`;
      if (!isText(t.id)) err(T, '"id" is missing.'); else if (tids.has(t.id)) err(T, `The id "${t.id}" is used by two teams.`); else tids.add(t.id);
      if (!isText(t.name)) err(T, '"name" is missing.');
      if (t.kpis) err(T, 'Teams cannot have their own KPIs. All teams share the list in "kpis".');
      if (!isObj(t.analysis)) warn(T, 'No "analysis", so the deck analysis page will be almost empty.');
      if (!Array.isArray(t.rounds) || !t.rounds.length) return err(T, '"rounds" must be a list of rounds.');
      const map = new Map();
      t.rounds.forEach((r, i) => {
        if (!isObj(r) || !isText(r.id)) return err(`${T}, round ${i + 1} in the list`, '"id" is missing.');
        if (map.has(r.id)) return err(`${T}, ${r.id}`, 'Two rounds use this id.');
        map.set(r.id, r);
      });
      map.forEach(r => checkRound(r, `${T}, ${r.id}`, err, warn, ids, map));
      if (!map.has(t.start)) return err(T, `"start" is "${t.start ?? ''}", which is not one of this team's rounds.`);
      /* every route must be exactly `rounds` long */
      const stage = new Map(), bad = new Set();
      (function walk(id, n) {
        const r = map.get(id); if (!r) return;
        if (n > sc.rounds) { if (!bad.has(id)) { bad.add(id); err(`${T}, ${id}`, `The route is longer than ${sc.rounds} rounds. Check for links that loop back.`); } return; }
        if (stage.has(id)) { if (stage.get(id) !== n && !bad.has(id)) { bad.add(id); err(`${T}, ${id}`, `Reached as round ${stage.get(id)} on one route and round ${n} on another.`); } return; }
        stage.set(id, n);
        if (!r.next) { if (n !== sc.rounds) err(`${T}, ${id}`, `The simulation ends at round ${n}, but it must have ${sc.rounds}. Add "next".`); return; }
        if (n === sc.rounds) return err(`${T}, ${id}`, `This is round ${sc.rounds}, so "next" must be null.`);
        walk(r.next.strong, n + 1); walk(r.next.recovery, n + 1);
      })(t.start, 1);
      map.forEach((r, id) => { if (!stage.has(id)) warn(`${T}, ${id}`, 'No route leads to this round, so nobody will see it.'); });
    });
    return { errors, warnings };
  }

  function checkRound(r, W, err, warn, kpiIds, map) {
    ['title', 'scenario'].forEach(f => { if (!isText(r[f])) err(W, `"${f}" is missing.`); });
    if (!isNum(r.timeLimitSec) || r.timeLimitSec <= 0) err(W, '"timeLimitSec" must be a number of seconds above 0.');
    const kpi = (d, w) => {
      if (d === undefined) return;
      if (!isObj(d)) return err(w, '"kpi" must be an object such as { "retention": 2 }.');
      Object.entries(d).forEach(([id, v]) => {
        if (!kpiIds.has(id)) err(w, `KPI "${id}" is not in the "kpis" list.`);
        if (!isNum(v)) err(w, `The change for KPI "${id}" must be a number.`);
      });
    };
    const list = Array.isArray(r.inputs) ? r.inputs : [];
    if (!list.length) err(W, '"inputs" is missing. Each round needs one mcq, one slider and one blank.');
    else TYPES.forEach(t => {
      const n = list.filter(i => i && i.type === t).length;
      if (n === 0) err(W, `The ${t} input is missing.`); else if (n > 1) err(W, `There are ${n} ${t} inputs. Only one is allowed.`);
    });
    list.forEach(i => { if (!isObj(i) || !TYPES.includes(i.type)) err(W, `Unknown input type "${i && i.type}". Use mcq, slider or blank.`); });
    const pts = (v, max, w) => { if (!isNum(v) || v < 0 || v > max) err(w, `"points" must be from 0 to ${max}.`); };

    const m = list.find(i => i && i.type === 'mcq');
    if (m) {
      const w = `${W}, mcq`, o = Array.isArray(m.options) ? m.options : [];
      if (!isText(m.prompt)) err(w, '"prompt" is missing.');
      if (o.length !== 4) err(w, `Needs exactly 4 options (found ${o.length}).`);
      const seen = new Set();
      o.forEach((x, i) => {
        const ow = `${w}, option ${(x && x.id) || i + 1}`;
        if (!isObj(x)) return err(ow, 'Must be an object.');
        if (!isText(x.id)) err(ow, '"id" is missing.'); else if (seen.has(x.id)) err(ow, 'Two options use this id.'); else seen.add(x.id);
        if (!isText(x.text)) err(ow, '"text" is missing.');
        if (!isText(x.why)) err(ow, '"why" is missing.');
        pts(x.points, POINTS.mcq, ow); kpi(x.kpi, ow);
      });
      if (o.length && Math.max(...o.map(x => (x && x.points) || 0)) !== POINTS.mcq) err(w, `One option must be worth the full ${POINTS.mcq} points.`);
    }
    const s = list.find(i => i && i.type === 'slider');
    if (s) {
      const w = `${W}, slider`;
      if (!isText(s.prompt)) err(w, '"prompt" is missing.');
      if (typeof s.unit !== 'string') err(w, '"unit" is missing.');
      const numeric = ['min', 'max', 'step'].every(f => isNum(s[f]) || (err(w, `"${f}" must be a number.`), false));
      if (numeric && s.max <= s.min) err(w, '"max" must be above "min".');
      else if (numeric && s.step <= 0) err(w, '"step" must be above 0.');
      else if (numeric) {
        const n = (s.max - s.min) / s.step;
        if (Math.abs(n - Math.round(n)) > 1e-6) err(w, `Steps of ${s.step} from ${s.min} never land on ${s.max}.`);
        const b = Array.isArray(s.bands) ? s.bands : [];
        if (b.length < 2) err(w, 'Needs at least 2 bands.');
        let low = s.min - s.step;
        b.forEach((x, i) => {
          const bw = `${w}, band ${i + 1}`;
          if (!isObj(x) || !isNum(x.upTo)) return err(bw, '"upTo" must be a number.');
          if (x.upTo > s.max + EPS) err(bw, `"upTo" is ${x.upTo}, which is past the slider's max of ${s.max}.`);
          if (x.upTo <= low + EPS) err(bw, `"upTo" is ${x.upTo}, but the band before it already covers up to ${low}. List bands from low to high.`);
          else {
            const first = Math.ceil((Math.max(low + 1e-7, s.min) - s.min) / s.step - 1e-6) * s.step + s.min;
            if (first > x.upTo + 1e-6) err(bw, 'No slider step lands in this band.');
          }
          low = Math.max(low, x.upTo);
          if (!isText(x.why)) err(bw, '"why" is missing.');
          pts(x.points, POINTS.slider, bw); kpi(x.kpi, bw);
        });
        if (b.length && low < s.max - EPS) err(w, `Gap in the range: bands stop at ${low}, but the slider goes to ${s.max}.`);
        if (b.length && Math.max(...b.map(x => (x && x.points) || 0)) !== POINTS.slider) err(w, `One band must be worth the full ${POINTS.slider} points.`);
      }
    }
    const b = list.find(i => i && i.type === 'blank');
    if (b) {
      const w = `${W}, blank`;
      if (!isText(b.prompt)) err(w, '"prompt" is missing.');
      if (typeof b.unit !== 'string') err(w, '"unit" is missing.');
      if (!isText(b.working)) err(w, '"working" is missing.');
      if (!isNum(b.answer)) err(w, '"answer" must be a number.');
      if (!isNum(b.tolerance) || b.tolerance < 0) err(w, '"tolerance" must be 0 or more.');
      if (b.points !== POINTS.blank) err(w, `"points" must be ${POINTS.blank}.`);
      if (b.kpi) err(w, 'The blank affects the score only, so it cannot have "kpi".');
    }
    if (r.next !== null && r.next !== undefined) {
      if (!isObj(r.next)) return err(W, '"next" must hold passMark, strong and recovery, or be null in the last round.');
      if (!isNum(r.next.passMark)) err(W, '"next.passMark" must be a number.');
      ['strong', 'recovery'].forEach(v => {
        if (!isText(r.next[v])) err(W, `"next.${v}" is missing.`);
        else if (!map.has(r.next[v])) err(W, `Broken link: "next.${v}" points to "${r.next[v]}", which does not exist.`);
      });
    }
  }

  return { SCHEMA, POINTS, settings, lowerIsBetter, isBetter, meets, kpiHealth, health, startValues, applyDelta, input, bandIndex, parseBlank, scoreRound, nextRound, finalScore, compare, rank, toCSV, parse, validate, round1, round3 };
});
