/* Deck charts, drawn from the "charts" list in each team's analysis. */
(() => {
'use strict';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => Number(v) || 0;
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
window.OdysseyChart = chartHTML;
})();
