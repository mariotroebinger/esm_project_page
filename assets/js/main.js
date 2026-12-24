/* Interactive figures of the Embodied Self-Model project page.
   All values come from window.ESM_DATA (Supplementary Data 1 + dataset scripts). */
(function(){
'use strict';
const D=window.ESM_DATA; if(!D||!window.LineChart){return;}
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const {el,lowerBound,niceStep}=window.chartUtil;
const fmt=(v,d)=>Number(v).toFixed(d);
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const std=a=>{const m=mean(a);return Math.sqrt(a.reduce((s,v)=>s+(v-m)*(v-m),0)/(a.length-1));};

/* ---------------------------------------------------------------- nav */
(function(){const links=$$('.topnav nav a'); const map=new Map(links.map(a=>[a.getAttribute('href').slice(1),a]));
  const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){links.forEach(a=>a.classList.remove('on'));
    const a=map.get(e.target.id); if(a)a.classList.add('on');}});},{rootMargin:'-45% 0px -50% 0px'});
  map.forEach((a,id)=>{const s=document.getElementById(id); if(s)io.observe(s);});})();

/* ------------------------------------------------- shared legend widget */
function legend(host,items,onToggle){
  host.innerHTML='';
  items.forEach(it=>{const b=document.createElement('button'); b.type='button'; b.className='lgd'+(it.on===false?' off':'');
    b.setAttribute('aria-pressed',it.on===false?'false':'true');
    b.innerHTML=`<span class="key${it.dot?' dot':''}" style="background:${it.color}"></span>${it.name}`;
    b.addEventListener('click',()=>{const on=b.classList.toggle('off'); b.setAttribute('aria-pressed',on?'false':'true'); onToggle(it.key,!on);});
    host.appendChild(b);});
}

/* =========================================================== IDENTIFIABILITY */
(function(){
  const I=D.ident, obs=I.observability.structure1, obsN=I.observability.structureN;
  const svg=$('#schem'), rhoIn=$('#rho'), rhoOut=$('#rhoOut'), alphaIn=$('#alpha');
  const obsAt=r=>{const xs=obs.map(p=>p[0]); let i=lowerBound(xs,r); if(i<=0)return obs[0][1]; if(i>=obs.length)return obs[obs.length-1][1];
    const [x0,y0]=obs[i-1],[x1,y1]=obs[i]; return y0+(y1-y0)*(r-x0)/(x1-x0);};
  // --- charts
  const chObs=new LineChart($('#chObs'),{height:230,brush:'none',xDomain:[0,180],yDomain:[0,1.05],xLabel:'Mounting inclination ρ [°]',yLabel:'Normalized observability',
    xTicks:7,yDec:3,xUnit:'°',tipTitle:x=>`ρ = ${x.toFixed(1)}°`,
    series:[{key:'s1',name:'Structure 1 (planar)',color:'#10151C',width:3,x:obs.map(p=>p[0]),y:obs.map(p=>p[1])},
            {key:'sN',name:'Structure N (orthogonal)',color:'#E23B2E',width:1.8,dash:'6 4',x:obsN.map(p=>p[0]),y:obsN.map(p=>p[1])}],
    bands:[{x0:36,x1:146,color:'#2E9A4A',opacity:.08}]});
  const cond=I.condition.map(c=>({a:c.alpha_deg,color:`rgb(${c.color.map(v=>Math.round(v*255)).join(',')})`,
    x:c.pts.map(p=>p[0]),y:c.pts.map(p=>p[1]==null?30:p[1])}));
  const condSeries=cond.map(c=>({key:'a'+c.a,name:`α₁ = ${c.a}°`,color:c.color,width:1.1,opacity:.55,x:c.x,y:c.y,noTip:true}));
  const chCond=new LineChart($('#chCond'),{height:250,brush:'none',xDomain:[0,180],yDomain:[0,25],xLabel:'Mounting inclination ρ [°]',yLabel:'Condition number',
    xTicks:7,xUnit:'°',tipTitle:x=>`ρ = ${x.toFixed(1)}°`,yFmt:(v,tip)=>tip?(v>25?'> 25 (off scale)':v.toFixed(2)):v.toFixed(0),
    series:condSeries,bands:[{x0:36,x1:146,color:'#2E9A4A',opacity:.14,label:'stable region 36°–146°',labelColor:'#1E6B33',labelTop:true}]});
  function setAlpha(a){ $('#alphaOut').textContent=a+'°';
    chCond.o.series.forEach(s=>{const hi=s.key==='a'+a; s.width=hi?3:1.1; s.opacity=hi?1:.45; s.noTip=!hi;});
    // draw highlighted curve last
    chCond.o.series.sort((p,q)=>(p.key==='a'+a)-(q.key==='a'+a)); chCond.render(); }
  alphaIn.addEventListener('input',()=>setAlpha(+alphaIn.value));
  // --- schematic
  function drawSchem(rho){
    svg.innerHTML='';
    const E=(t,a,p)=>el(t,a,p||svg);
    const defs=E('defs'); const mk=(id,c)=>{const m=E('marker',{id,viewBox:'0 0 10 10',refX:8,refY:5,markerWidth:7,markerHeight:7,orient:'auto-start-reverse'},defs);E('path',{d:'M0 0L10 5L0 10z',fill:c},m);};
    mk('ag','#10151C');mk('ab','#0065BD');mk('ap','#9AA3AB');mk('ax','#0065BD');
    // robot frame: u = direction of joint axis 1 (away from the mounting plate), n = perpendicular in the drawing plane
    const phi=(180-rho)*Math.PI/180, u=[Math.sin(phi),-Math.cos(phi)], n=[-u[1],u[0]];
    const C=[166-u[0]*86,170-u[1]*86];                       // centre of the mounting plate
    const P=(a,b)=>[C[0]+u[0]*a+n[0]*b,C[1]+u[1]*a+n[1]*b];
    const pts=arr=>arr.map(q=>P(q[0],q[1]).map(v=>v.toFixed(1)).join(',')).join(' ');
    const rect=(a0,a1,b0,b1,attr)=>E('polygon',Object.assign({points:pts([[a0,b0],[a1,b0],[a1,b1],[a0,b1]]),'stroke-linejoin':'round'},attr));
    const seg=(q0,q1,attr)=>{const A=P(...q0),B=P(...q1);return E('line',Object.assign({x1:A[0],y1:A[1],x2:B[0],y2:B[1]},attr));};
    const ink='#33404E', body='#F4F6F8';
    // mounting plate (wall/floor/ceiling), hatched on the far side
    for(let k=-62;k<=62;k+=11) seg([0,k],[-10,k+8],{stroke:'#9AA3AB','stroke-width':1.2});
    seg([0,-66],[0,66],{stroke:ink,'stroke-width':4,'stroke-linecap':'round'});
    // joint axis 1 (dashed), drawn first so the robot sits on top of it
    seg([-8,0],[172,0],{stroke:'#0065BD','stroke-width':1.5,'stroke-dasharray':'6 4'});
    // link 0 (base) and link 1 (rotates about axis 1)
    rect(0,36,-21,21,{fill:'#E4E9EE',stroke:ink,'stroke-width':1.5});
    rect(37,80,-17,17,{fill:body,stroke:ink,'stroke-width':1.5});
    // eccentric mass module on link 1 (red), offset from the axis
    rect(46,70,21,37,{fill:'#E8423A',stroke:'#8E1F19','stroke-width':1.3});
    // joint 2 and the rest of the arm
    const J2=[90,0], EL=[136,44], WR=[118,96];
    seg([80,0],J2,{stroke:ink,'stroke-width':12,'stroke-linecap':'round'});
    seg(J2,EL,{stroke:ink,'stroke-width':15,'stroke-linecap':'round'}); seg(J2,EL,{stroke:body,'stroke-width':11,'stroke-linecap':'round'});
    seg(EL,WR,{stroke:ink,'stroke-width':13,'stroke-linecap':'round'}); seg(EL,WR,{stroke:body,'stroke-width':9,'stroke-linecap':'round'});
    [[J2,12],[EL,10]].forEach(([q,r])=>{const c=P(...q);E('circle',{cx:c[0],cy:c[1],r,fill:'#2A2F36'});E('circle',{cx:c[0],cy:c[1],r:r*.45,fill:'#9AA3AB'});});
    // end effector (two fingers)
    const d=[WR[0]-EL[0],WR[1]-EL[1]], dl=Math.hypot(...d), e=[d[0]/dl,d[1]/dl], f=[-e[1],e[0]];
    const T=[WR[0]+e[0]*8,WR[1]+e[1]*8];
    seg(WR,T,{stroke:ink,'stroke-width':6});
    [-1,1].forEach(sg=>seg([T[0]+f[0]*6*sg,T[1]+f[1]*6*sg],[T[0]+f[0]*6*sg+e[0]*12,T[1]+f[1]*6*sg+e[1]*12],{stroke:ink,'stroke-width':3,'stroke-linecap':'round'}));
    seg([T[0]-f[0]*7,T[1]-f[1]*7],[T[0]+f[0]*7,T[1]+f[1]*7],{stroke:ink,'stroke-width':3,'stroke-linecap':'round'});
    // rotation arrow around joint axis 1 (beyond the arm)
    const RA=162, rx=13, ry=4.5, arc=[];
    for(let k=0;k<=24;k++){const th=(-150+k*13)*Math.PI/180; arc.push(P(RA+ry*Math.sin(th),rx*Math.cos(th)));}
    E('path',{d:'M'+arc.map(q=>q.map(v=>v.toFixed(1)).join(' ')).join(' L'),fill:'none',stroke:'#0065BD','stroke-width':1.6,'marker-end':'url(#ax)'});
    const tq=P(RA+10,0); const out=u[0]>0.35?'start':u[0]<-0.35?'end':'middle';
    const ta=E('text',{x:tq[0]+(out==='middle'?0:u[0]*4),y:tq[1]+(u[1]>0.35?14:u[1]<-0.35?-4:4),'text-anchor':out,style:'font-size:11px;font-weight:600;fill:#0065BD'}); ta.textContent='joint axis 1';
    // labels
    const lab=(q,txt,col,dx)=>{const c=P(...q); const t=E('text',{x:c[0]+(dx||0),y:c[1]+4,'text-anchor':'middle',style:`font-size:10.5px;fill:${col}`}); t.textContent=txt; return t;};
    lab([18,0],'base','#5B6B7C'); 
    const MC=P(58,29);
    // gravity decomposition at the eccentric mass
    const G=56, g=[0,G], par=(g[0]*u[0]+g[1]*u[1]), gp=[u[0]*par,u[1]*par], gperp=[g[0]-gp[0],g[1]-gp[1]];
    const O=MC;
    E('circle',{cx:O[0],cy:O[1],r:3,fill:'#10151C'});
    E('line',{x1:O[0],y1:O[1],x2:O[0]+g[0],y2:O[1]+g[1],stroke:'#10151C','stroke-width':2.4,'marker-end':'url(#ag)'});
    const gl=Math.hypot(gperp[0],gperp[1])>2?((gperp[0]<0)?1:-1):(n[0]>=0?1:-1); const tg=E('text',{x:O[0]+gl*7,y:O[1]+g[1]-2,'text-anchor':gl>0?'start':'end',style:'font-size:12px;font-weight:600;fill:#10151C'});tg.textContent='g';
    if(Math.abs(par)>2) E('line',{x1:O[0],y1:O[1],x2:O[0]+gp[0],y2:O[1]+gp[1],stroke:'#9AA3AB','stroke-width':1.6,'stroke-dasharray':'4 3','marker-end':'url(#ap)'});
    const pm=Math.hypot(gperp[0],gperp[1]);
    if(pm>2){ E('line',{x1:O[0]+gp[0],y1:O[1]+gp[1],x2:O[0]+g[0],y2:O[1]+g[1],stroke:'#0065BD','stroke-width':3,'marker-end':'url(#ab)'});
    }
    // rho label
    const tr=E('text',{x:12,y:22,style:'font-size:13px;font-weight:600;fill:#10151C'}); tr.textContent=`ρ = ${rho}°`;
    const ml=rho===180?'upright (V-BAM)':rho===90?'horizontal (H-BAM)':rho===0?'ceiling':'tilted';
    const tl=E('text',{x:12,y:40,style:'font-size:11px;fill:#5B6B7C'}); tl.textContent=ml+' mount';
    // legend
    const LY=346; const lg=(x,draw,txt)=>{draw(x); const t=E('text',{x:x+22,y:LY+4,style:'font-size:10.5px;fill:#33404E'}); t.textContent=txt;};
    lg(12,x=>E('rect',{x,y:LY-6,width:14,height:12,fill:'#E8423A',stroke:'#8E1F19'}),'mass on first link');
    lg(128,x=>{E('line',{x1:x,y1:LY,x2:x+10,y2:LY,stroke:'#0065BD','stroke-width':3});E('path',{d:`M${x+9} ${LY-5}L${x+17} ${LY}L${x+9} ${LY+5}z`,fill:'#0065BD'});},'g ⟂ axis 1 (g sin ρ)');
    const LY2=LY+18; E('line',{x1:12,y1:LY2,x2:24,y2:LY2,stroke:'#9AA3AB','stroke-width':1.6,'stroke-dasharray':'4 3'});E('path',{d:`M23 ${LY2-4}L30 ${LY2}L23 ${LY2+4}z`,fill:'#9AA3AB'});
    const t2=E('text',{x:34,y:LY2+4,style:'font-size:10.5px;fill:#33404E'}); t2.textContent='g along axis 1 (g cos ρ): no torque about axis 1';
    // gravity reference
    E('line',{x1:318,y1:26,x2:318,y2:78,stroke:'#10151C','stroke-width':2,'marker-end':'url(#ag)'});
    const tg2=E('text',{x:330,y:18,'text-anchor':'end',style:'font-size:10.5px;fill:#5B6B7C'});tg2.textContent='gravity';
  }
  function setRho(r){
    r=Math.max(0,Math.min(180,Math.round(r))); rhoIn.value=r; rhoOut.textContent=r+'°';
    drawSchem(r);
    const s=Math.abs(Math.sin(r*Math.PI/180)), o=obsAt(r);
    $('#roPerp').textContent=s.toFixed(2)+' g'; $('#roObs').textContent=o.toFixed(2);
    const st=$('#roStatus');
    if(s<0.005){ st.className='status bad';
      st.innerHTML=`<b>Gravity is parallel to joint axis 1.</b> The gravitational term vanishes and l<sub>x,1</sub>, l<sub>y,1</sub> are structurally unidentifiable${r===180?' — in the upright mount 11 standard inertial parameters cannot be identified.':', as in the upright mount.'}`;}
    else if(r>=36&&r<=146){ st.className='status good';
      st.innerHTML=r===90?'<b>H-BAM: maximal first-link observability.</b> The unidentifiable set shrinks from 11 to 8, and to 7 with Design-to-Real calibrated kinematics.'
        :`<b>Inside the stable region (36°–146°).</b> Gravity has a component perpendicular to axis 1, the condition number is near-optimal, and the first moments of the first link become identifiable.`;}
    else { st.className='status mid'; st.innerHTML='<b>Identifiable in principle, but poorly conditioned.</b> Only a small part of gravity acts perpendicular to axis 1, and the condition number rises steeply towards 0° and 180°.';}
    const mark=[{x:r,color:'#0065BD',dash:'0',width:1.6}];
    chObs.o.vlines=mark; chObs.o.points=[{x:r,y:o,color:'#0065BD',stroke:'#0065BD',r:5}]; chObs.render();
    chCond.o.vlines=mark; chCond.render();
    $$('#rhoPresets button').forEach(b=>b.classList.toggle('on',+b.dataset.rho===r));
  }
  rhoIn.addEventListener('input',()=>setRho(+rhoIn.value));
  $$('#rhoPresets button').forEach(b=>b.addEventListener('click',()=>setRho(+b.dataset.rho)));
  setAlpha(90); setRho(180);

  // --- Supplementary Table 1
  const rows=[['I<sub>xx,1</sub>',0,0,0],['I<sub>xy,1</sub>',0,0,0],['I<sub>xz,1</sub>',0,0,0],['I<sub>yy,1</sub>',0,0,0],['I<sub>yz,1</sub>',0,0,0],
    ['l<sub>x,1</sub>',0,1,1],['l<sub>y,1</sub>',0,1,1],['l<sub>z,1</sub>',0,0,0],['m<sub>1</sub>',0,0,0],['l<sub>x,2</sub>',0,1,1],['m<sub>2</sub>',0,0,1]];
  // static table: a cell is marked when the parameter becomes identifiable compared with the column to its left
  const tb=$('#ptable tbody');
  rows.forEach(r=>{const tr=document.createElement('tr');
    tr.innerHTML=`<td>${r[0]}</td>`+[1,2,3].map(k=>`<td class="${r[k]?'y':'n'}${k>1&&r[k]&&!r[k-1]?' gain':''}">${r[k]?'✓':'×'}</td>`).join(''); tb.appendChild(tr);});
  const tot=document.createElement('tr'); tot.innerHTML='<td>Total unidentifiable</td>'+[11,8,7].map(v=>`<td>${v}</td>`).join(''); tb.appendChild(tot);
})();

/* ================================================================ EXP 1 */
(function(){
  const E1=D.exp1;
  const M=[{key:'nd_HBAM',name:'nd H-BAM',color:'#0072BD'},{key:'nknd_HBAM',name:'nknd H-BAM',color:'#D95319'},
           {key:'nd_VBAM',name:'nd V-BAM',color:'#EDB120'},{key:'nknd_VBAM',name:'nknd V-BAM',color:'#7E2F8E'}];
  const NK=['nknd_HBAM','nknd_VBAM'], ALL=M.map(m=>m.key);
  // panels as in Fig. 3 of the article
  const PANELS=[{id:'B',cond:'90_0',models:ALL,lab:'B · ρ = 90°, 0 g'},{id:'C',cond:'90_1000',models:ALL,lab:'C · ρ = 90°, 1000 g'},
                {id:'W',cond:'90_0',models:NK,lab:'B · ρ = 90°, 0 g',dup:true},{id:'E',cond:'120_1000',models:NK,lab:'E · ρ = 120°'},{id:'F',cond:'150_1000',models:NK,lab:'F · ρ = 150°'},{id:'G',cond:'180_1000',models:NK,lab:'G · ρ = 180°'}];
  const RMAX=1.4, RINGS=[0.35,0.7,1.05,1.4];          // one radial scale for every panel
  let mx=0; PANELS.forEach(p=>p.models.forEach(k=>E1[p.cond][k].cfg.forEach(v=>mx=Math.max(mx,v))));
  if(mx>RMAX) console.warn('radar scale too small',mx);
  const vis={nd_HBAM:true,nknd_HBAM:true,nd_VBAM:true,nknd_VBAM:true};
  let sel=null,hover=null,focus=null;
  const cfgHost=$('#cfgs');
  for(let k=1;k<=9;k++){const b=document.createElement('button');b.type='button';b.className='cfg';b.dataset.k=k-1;
    b.innerHTML=`<img src="assets/img/C${k}.jpg" alt="Robot configuration C${k}" loading="lazy">`;
    b.setAttribute('aria-label','Configuration C'+k);
    b.addEventListener('mouseenter',()=>{hover=k-1;update();}); b.addEventListener('mouseleave',()=>{hover=null;update();});
    b.addEventListener('focus',()=>{hover=k-1;update();}); b.addEventListener('blur',()=>{hover=null;update();});
    b.addEventListener('click',()=>{sel=sel===k-1?null:k-1;update();}); cfgHost.appendChild(b);}
  legend($('#e1legend'),M.map(m=>({key:m.key,name:m.name,color:m.color,dot:true})),(k,v)=>{vis[k]=v; update();});
  function drawRadar(p){
    const host=$('#radar'+p.id), S=300, c=S/2, R=106; host.innerHTML='';
    const svg=el('svg',{viewBox:`0 0 ${S} ${S}`,width:'100%',role:'img','aria-label':`Radar chart ${p.lab}: joint-torque estimation error for the nine configurations`},host);
    const ang=k=>(-90+k*40)*Math.PI/180, P=(k,v)=>[c+Math.cos(ang(k))*R*v/RMAX,c+Math.sin(ang(k))*R*v/RMAX];
    RINGS.forEach((v,i)=>{ const pts=[...Array(9).keys()].map(k=>P(k,v).map(q=>q.toFixed(1)).join(',')).join(' ');
      el('polygon',{points:pts,fill:'none',stroke:'#D3D9DF','stroke-width':1},svg);
      const t=el('text',{x:c+3,y:c-R*v/RMAX+10,style:'font-size:9px;fill:#8A97A4'},svg); t.textContent=v.toFixed(2)+(i===RINGS.length-1?' Nm':''); });
    const act=hover!=null?hover:sel;
    for(let k=0;k<9;k++){ const e=P(k,RMAX); el('line',{x1:c,y1:c,x2:e[0],y2:e[1],stroke:k===act?'#0065BD':'#C9D1D9','stroke-width':k===act?2:1},svg);
      const lp=P(k,RMAX*1.15); const g=el('g',{class:'cl',tabindex:0,role:'button','aria-label':'Configuration C'+(k+1)},svg);
      el('rect',{x:lp[0]-14,y:lp[1]-10,width:28,height:20,rx:5,fill:k===act?'#0065BD':'#fff',stroke:k===act?'#0065BD':'#33404E','stroke-width':1.1},g);
      const t=el('text',{x:lp[0],y:lp[1]+4,'text-anchor':'middle',style:`font-size:11px;fill:${k===act?'#fff':'#10151C'}`},g); t.textContent='C'+(k+1);
      g.addEventListener('mouseenter',()=>{hover=k;update();}); g.addEventListener('mouseleave',()=>{hover=null;update();});
      g.addEventListener('click',()=>{sel=sel===k?null:k;update();});
      g.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();sel=sel===k?null:k;focus=[p.id,k];update();}});
      if(focus&&focus[0]===p.id&&focus[1]===k){ g.focus(); focus=null; } }
    M.forEach(m=>{ if(!vis[m.key]||!p.models.includes(m.key))return; const v=E1[p.cond][m.key].cfg; const pts=v.map((q,k)=>P(k,q));
      el('polygon',{points:pts.map(q=>q.map(z=>z.toFixed(1)).join(',')).join(' '),fill:m.color,'fill-opacity':.08,stroke:m.color,'stroke-width':2,'stroke-linejoin':'round'},svg);
      pts.forEach((q,k)=>{const cc=el('circle',{cx:q[0],cy:q[1],r:k===act?5:3.2,fill:m.color,stroke:'#fff','stroke-width':1.2},svg);
        const ti=el('title',null,cc); ti.textContent=`${p.lab}, ${m.name}, C${k+1}: ${v[k].toFixed(3)} Nm`;}); });
  }
  const row=(m,cells)=>`<tr class="${vis[m.key]?'':'off'}"><td><i style="background:${m.color}"></i>${m.name}</td>${cells}</tr>`;
  function update(){
    PANELS.forEach(drawRadar);
    const act=hover!=null?hover:sel;
    $$('#cfgs .cfg').forEach((b,i)=>b.classList.toggle('on',i===act));
    const det=$('#cfgDetail');
    if(act==null) det.innerHTML='<span class="muted">Hover or tap a configuration (photo or radar label) to see its errors in every panel.</span>';
    else det.innerHTML=`<div class="tt">Configuration C${act+1}: joint-torque error [Nm]</div><table><tr><th></th>${PANELS.filter(p=>!p.dup).map(p=>`<th>${p.lab}</th>`).join('')}</tr>`+
      M.map(m=>`<tr style="opacity:${vis[m.key]?1:.35}"><td><i style="background:${m.color}"></i>${m.name}</td>${PANELS.filter(p=>!p.dup).map(p=>`<td>${p.models.includes(m.key)?E1[p.cond][m.key].cfg[act].toFixed(3):'—'}</td>`).join('')}</tr>`).join('')+'</table>';
    // Table D (as in the article)
    const PL=[0,700,1000,2000];
    $('#e1table').innerHTML='<tr><th>Model</th>'+PL.map(p=>`<th>${p} g</th>`).join('')+'</tr>'+M.map(m=>row(m,PL.map(p=>`<td>${E1['90_'+p][m.key].mean.toFixed(4)}</td>`).join(''))).join('');
    // small tables E–G
    [['W','90_0'],['E','120_1000'],['F','150_1000'],['G','180_1000']].forEach(([id,c])=>{
      $('#e1t'+id).innerHTML=`<tr><th>Model</th><th>${c.split('_')[1]} g</th></tr>`+M.filter(m=>NK.includes(m.key)).map(m=>row(m,`<td>${E1[c][m.key].mean.toFixed(4)}</td>`)).join('');});
    const H=E1['90_0'].nknd_HBAM.mean, V=E1['90_0'].nknd_VBAM.mean;
    $('#e1call').innerHTML=`Without payload, the model identified in the upright mount (nknd V-BAM, ${V.toFixed(3)} Nm) has a <b>${((V-H)/H*100).toFixed(0)} % higher</b> error than the H-BAM model with the same calibrated kinematics (nknd H-BAM, ${H.toFixed(3)} Nm). Only in its own upright mount (G) is the V-BAM model on par (${E1['180_1000'].nknd_VBAM.mean.toFixed(3)} vs ${E1['180_1000'].nknd_HBAM.mean.toFixed(3)} Nm); the H-BAM model stays accurate in every orientation.`;
  }
  update();
})();

/* ================================================================ EXP 2 */
(function(){
  const E=D.exp2, n=lowerBound(E.t,E.displayWindow[1]+1e-9);      // same 0–9 s as Fig. 4C
  const t=E.t.slice(0,n);
  const S=[{key:'plate',name:'force plate (sensor)',color:'#10151C',width:1.8},{key:'nknd_HBAM',name:'nknd H-BAM',color:'#D95319',width:1.8},
           {key:'sota',name:'sota (Gaz et al. 2019)',color:'#77AC30',width:1.6},{key:'manuf',name:'manuf',color:'#E040C8',width:1.6}];
  const ch=new LineChart($('#chForce'),{height:330,brush:'zoom',x:t,xDomain:[0,E.displayWindow[1]],yDomain:[-5,30],xLabel:'t [s]',yLabel:'ˢf_{ext,z} [N]',unit:'N',yDec:2,xTicks:9,
    series:S.map(s=>Object.assign({y:E[s.key].slice(0,n)},s)),
    bands:[{x0:0,x1:E.rmseWindow[0],color:'#10151C',opacity:.08,label:'start-up',labelColor:'#33404E',labelTop:true}],
    vlines:[2,4,6,8].map(v=>({x:v,color:'#5B6B7C',dash:'4 4',label:`t = ${v} s`}))});
  legend($('#e2legend'),S.map(s=>({key:s.key,name:s.name,color:s.color})),(k,v)=>ch.setSeriesVisible(k,v));
  const r=E.rmse, mx=Math.max(r.nknd_HBAM,r.sota_gaz2019,r.manuf), key={nknd_HBAM:'nknd_HBAM',sota:'sota_gaz2019',manuf:'manuf'};
  $('#e2rmse').innerHTML='<tr><th>Model</th><th>RMSE [N]</th><th>ratio</th><th></th></tr>'+S.slice(1).map(s=>{const v=r[key[s.key]];
    return `<tr><td><i style="background:${s.color}"></i>${s.name}</td><td>${v.toFixed(4)}</td><td>${(v/r.nknd_HBAM).toFixed(1)}×</td>
     <td style="width:28%"><div class="bar"><span style="width:${(v/mx*100).toFixed(1)}%;background:${s.color}"></span></div></td></tr>`;}).join('');
  $('#e2call').innerHTML=`The state-of-the-art parameters give a <b>${(r.sota_gaz2019/r.nknd_HBAM).toFixed(1)}-fold</b> and the manufacturer model a <b>${(r.manuf/r.nknd_HBAM).toFixed(1)}-fold</b> higher error than the identified nknd H-BAM model.`;
})();

/* ================================================================ EXP 3 */
(function(){
  const E=D.exp3, t=E.t;
  // dashed lines at the photo instants of Fig. 5A, as in Figs. 5B and 5C
  const crossings=[4,7,10,14].map(v=>({x:v,label:`t = ${v} s`,color:'#5B6B7C',dash:'4 4'}));
  const rhoAt=i=>`<div class="row"><i style="background:#7E2F8E"></i>ρ<b>${E.rho[i].toFixed(1)}°</b></div>`;
  const charts=[];
  const sync={onHover:x=>charts.forEach(c=>x==null?c.hideHover(false):c.hoverAt(x)),
    onZoom:(a,b)=>charts.forEach(c=>{if(c.xd[0]!==a||c.xd[1]!==b){c.xd=[a,b];c.render();}})};
  const mk=(host,o)=>{const c=new LineChart(host,Object.assign({x:t,xDomain:[0,14],xLabel:'t [s]',xTicks:8,vlines:crossings,
    onHover:x=>{charts.forEach(q=>{if(q!==c){x==null?q.hideHover(false):q.hoverAt(x);}});},
    onZoom:(a,b)=>{charts.forEach(q=>{if(q!==c){q.xd=[a,b];q.render();}});}},o)); charts.push(c); return c;};
  const SF=[{key:'Fd',name:'desired',color:'#1F3FFF',width:1.8,y:E.Fd},{key:'plate',name:'force plate (sensor)',color:'#10151C',width:1.6,y:E.plate},
            {key:'model',name:'nknd H-BAM estimate',color:'#D95319',width:1.8,y:E.model}];
  const cF=mk($('#chBalloonF'),{height:250,yDomain:[0,3],yLabel:'ˢf_{ext,z} [N]',unit:'N',yDec:3,series:SF,tipExtra:i=>rhoAt(i)});
  const cX=mk($('#chBalloonX'),{height:190,yDomain:[-5,5],yLabel:'lateral error [mm]',unit:'mm',yDec:3,zeroLine:true,vlines:crossings.map(v=>Object.assign({},v,{label:''})),
    series:[{key:'pos',name:'lateral error change',color:'#D95319',width:1.8,y:E.pos}]});
  const cR=mk($('#chBalloonRho'),{height:170,yLabel:'ρ [°]',yFmt:(v,tip)=>tip?v.toFixed(1)+'°':v.toFixed(0),vlines:crossings.map(v=>Object.assign({},v,{label:''})),
    series:[{key:'rho',name:'base inclination ρ',color:'#7E2F8E',width:2,y:E.rho}]});
  legend($('#e3legend'),SF.map(s=>({key:s.key,name:s.name,color:s.color})),(k,v)=>cF.setSeriesVisible(k,v));
  const posMin=Math.min(...E.pos), posMax=Math.max(...E.pos);
  $('#e3kpis').innerHTML=[
    [`${mean(E.model).toFixed(2)} ± ${std(E.model).toFixed(2)} N`,'model-estimated contact force (mean ± s.d.)'],
    [`${posMin.toFixed(2).replace('-','−')} to +${posMax.toFixed(2)} mm`,'change of lateral position error'],
    [`${E.rho[0].toFixed(1)}°→${E.rho[E.rho.length-1].toFixed(1)}°`,'base inclination during the run'],
    [`${(E.rho[0]-E.rho[E.rho.length-1]).toFixed(1)}°`,'base rotation while in contact']].map(k=>`<div class="kpi"><div class="v">${k[0]}</div><div class="k">${k[1]}</div></div>`).join('');
})();

/* ================================================================ EXP 4 */
(function(){
  const E=D.exp4, t=E.t;
  const bands=[]; let s=0;
  for(let i=1;i<=E.mode.length;i++){ if(i===E.mode.length||E.mode[i]!==E.mode[s]){ const guide=E.mode[s]===1;
      bands.push({x0:t[s],x1:t[i-1],color:guide?'#D2413A':'#2E9A4A',opacity:guide?.13:.10}); s=i; } }
  const win=(a,b)=>{const out=[];for(let i=0;i<t.length;i++)if(t[i]>=a&&t[i]<=b)out.push(E.mass[i]);return out;};
  const noLoad=win(8,11), empty=win(12.5,15), filled=win(18.5,21), ref=320.2;
  const maxErr=Math.max(...filled.map(v=>Math.abs(v-ref)));
  const charts=[];
  const mk=(host,o)=>{const c=new LineChart(host,Object.assign({x:t,xLabel:'t [s]',xTicks:8,bands:bands,
    vlines:[{x:16,label:'t = 16 s',color:'#5B6B7C'},{x:25,label:'t = 25 s',color:'#5B6B7C'}],
    tipExtra:i=>`<div class="row" style="color:${E.mode[i]===1?'#D2413A':'#2E9A4A'}">${E.mode[i]===1?'hand-guiding mode':'mass-estimation mode'}</div>`,
    onHover:x=>{charts.forEach(q=>{if(q!==c){x==null?q.hideHover(false):q.hoverAt(x);}});},
    onZoom:(a,b)=>{charts.forEach(q=>{if(q!==c){q.xd=[a,b];q.render();}});}},o)); charts.push(c); return c;};
  mk($('#chMass'),{height:260,yLabel:'estimated payload [g]',unit:'g',yDec:1,yInclude:[0,360],
    series:[{key:'mass',name:'<math class="m"><msub><mover accent="true"><mi>m</mi><mo stretchy="false">ˆ</mo></mover><mi>L</mi></msub></math>',color:'#D95319',width:2,y:E.mass,tipValue:(i,v)=>E.mode[i]===1?'— (hand guiding)':v.toFixed(1)+' g'}],
    points:[{x:13.75,y:mean(empty),label:`empty glass ${mean(empty).toFixed(0)} g`,color:'#fff',stroke:'#10151C',dy:16,dx:-6,anchor:'end'},
            {x:19.75,y:mean(filled),label:`filled glass ${mean(filled).toFixed(0)} g`,color:'#fff',stroke:'#10151C',dy:20,dx:-8,anchor:'end'}]});
  mk($('#chFxy'),{height:200,yLabel:'ᵇF_{xy} [N]',unit:'N',yDec:2,yInclude:[0],
    series:[{key:'fxy',name:'hand-guiding force',color:'#D95319',width:1.8,y:E.fxy,tipValue:(i,v)=>E.mode[i]===1?v.toFixed(2)+' N':'— (mass estimation)'}]});
  $('#e4kpis').innerHTML=[
    [`${mean(noLoad).toFixed(1)} g`,'no load (8–11 s)'],
    [`${mean(empty).toFixed(1)} g`,'empty glass (12.5–15 s)'],
    [`${mean(filled).toFixed(1)} g`,'filled glass (18.5–21 s)'],
    [`${(mean(filled)-mean(empty)).toFixed(1)} g`,'water added'],
    [`${ref.toFixed(1)} g`,'filled glass on a scale'],
    [`${maxErr.toFixed(2)} g`,'max. deviation from the scale']].map(k=>`<div class="kpi"><div class="v">${k[0]}</div><div class="k">${k[1]}</div></div>`).join('');
})();

/* ================= videos: start after the title card (media fragment #t=…) */
$$('video').forEach(v=>{const m=(v.getAttribute('src')||'').match(/#t=([\d.]+)/); if(!m)return; const t=+m[1];
  const go=()=>{ if(v.currentTime<t-0.2){ try{v.currentTime=t;}catch(e){} } };
  if(v.readyState>=1)go(); else v.addEventListener('loadedmetadata',go,{once:true});});

/* ============================================ teaser: loop the experiment part only */
document.querySelectorAll('.tz').forEach(fig=>{const v=fig.querySelector('video.tvid'), btn=fig.querySelector('.tbtn'); if(!v)return; const a=+v.dataset.start,b=+v.dataset.end;
  v.addEventListener('timeupdate',()=>{ if(v.currentTime>b||v.currentTime<a-0.5){ v.currentTime=a; } });
  v.addEventListener('ended',()=>{ v.currentTime=a; v.play(); });
  // frame-accurate end of the cut (timeupdate only fires every ~250 ms)
  if(v.requestVideoFrameCallback){ const tick=(now,md)=>{ if(md.mediaTime>=b){ v.currentTime=a; } v.requestVideoFrameCallback(tick); }; v.requestVideoFrameCallback(tick); }
  const label=()=>{ if(btn)btn.textContent=v.paused?'Play':'Pause'; };
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches){ v.removeAttribute('autoplay'); v.pause(); }
  v.addEventListener('play',label); v.addEventListener('pause',label); label();
  if(btn)btn.addEventListener('click',()=>{ if(v.paused)v.play(); else v.pause(); });});

/* ============================================================ BibTeX copy */
$('#copyBib').addEventListener('click',async()=>{const txt=$('#bib').textContent; const b=$('#copyBib');
  try{await navigator.clipboard.writeText(txt); b.textContent='Copied';}
  catch(e){const r=document.createRange();r.selectNodeContents($('#bib'));const s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent='Selected — press Ctrl+C';}
  setTimeout(()=>b.textContent='Copy BibTeX',2200);});
})();
