/* Minimal, dependency-free SVG line chart for the project page.
   - min/max decimation per pixel column (exact visual envelope of 1 kHz data)
   - crosshair tooltip, legend toggles, drag to zoom or to select a window
   - optional hover synchronisation between charts                           */
(function(){
  'use strict';
  const NS='http://www.w3.org/2000/svg';
  function el(tag,attrs,parent){const e=document.createElementNS(NS,tag);
    if(attrs)for(const k in attrs)e.setAttribute(k,attrs[k]); if(parent)parent.appendChild(e); return e;}
  function niceStep(span,n){const raw=span/Math.max(1,n);const p=Math.pow(10,Math.floor(Math.log10(raw)));
    const f=raw/p;return (f<1.5?1:f<3?2:f<7?5:10)*p;}
  function ticks(a,b,n){if(!(b>a))return [a];const s=niceStep(b-a,n);const out=[];
    for(let v=Math.ceil(a/s-1e-9)*s;v<=b+1e-9*s;v+=s)out.push(Math.abs(v)<1e-12?0:+v.toFixed(10));return out;}
  function decimals(step){return Math.max(0,-Math.floor(Math.log10(step)+1e-9));}
  function lowerBound(arr,v){let lo=0,hi=arr.length;while(lo<hi){const m=(lo+hi)>>1;if(arr[m]<v)lo=m+1;else hi=m;}return lo;}
  let uid=0;
  // axis labels: '_{...}' becomes a subscript
  function setLabel(t,str){ t.textContent=''; const parts=String(str||'').split(/(_\{[^}]*\})/);
    for(const p of parts){ if(!p)continue; const sub=p.startsWith('_{'); const ts=document.createElementNS(NS,'tspan');
      if(sub){ ts.setAttribute('baseline-shift','sub'); ts.setAttribute('font-size','0.78em'); ts.textContent=p.slice(2,-1);} else ts.textContent=p;
      t.appendChild(ts);} }

  class LineChart{
    constructor(host,opt){
      this.host=host; this.o=Object.assign({height:300,margin:{l:56,r:16,t:12,b:42},xTicks:8,yTicks:5,
        brush:'zoom',yPad:0.07,xFmt:null,yFmt:null,unit:'',xUnit:'s'},opt);
      this.id='lc'+(++uid);
      this.full=this.o.xDomain? this.o.xDomain.slice(): this._xExtent();
      this.xd=this.full.slice();
      host.classList.add('chart');
      this.tip=document.createElement('div'); this.tip.className='tip'; host.appendChild(this.tip);
      this.svg=el('svg',{role:'img','aria-label':this.o.ariaLabel||'chart'},host);
      this._build();
      this.ro=new ResizeObserver(()=>this.render()); this.ro.observe(host);
    }
    _xExtent(){let a=Infinity,b=-Infinity;for(const s of this.o.series){const x=s.x||this.o.x;
      if(x.length){a=Math.min(a,x[0]);b=Math.max(b,x[x.length-1]);}}return [a,b];}
    _build(){
      const s=this.svg; s.innerHTML='';
      const defs=el('defs',null,s); const cp=el('clipPath',{id:this.id+'c'},defs); this.clipRect=el('rect',null,cp);
      this.gGrid=el('g',null,s); this.gBands=el('g',{'clip-path':`url(#${this.id}c)`},s);
      this.gAxes=el('g',null,s); this.gLines=el('g',{'clip-path':`url(#${this.id}c)`},s);
      this.gMarks=el('g',{'clip-path':`url(#${this.id}c)`},s);
      this.xh=el('line',{class:'xhair',visibility:'hidden'},s);
      this.dots=el('g',{visibility:'hidden'},s);
      this.brushRect=el('rect',{class:'brush',visibility:'hidden',rx:2},s);
      this.overlay=el('rect',{fill:'transparent',style:'cursor:crosshair'},s);
      this._wire();
    }
    setSeriesVisible(key,v){const s=this.o.series.find(q=>q.key===key); if(s){s.hidden=!v; this.render();}}
    setXDomain(a,b){this.xd=[a,b]; this.render(); if(this.o.onZoom)this.o.onZoom(a,b);}
    resetZoom(){this.setXDomain(this.full[0],this.full[1]);}
    setBands(b){this.o.bands=b;this.render();}
    setMarkers(m){this.o.vlines=m;this.render();}
    _yDomain(){
      if(this.o.yDomain)return this.o.yDomain;
      let lo=Infinity,hi=-Infinity;
      for(const s of this.o.series){ if(s.hidden||s.noScale)continue; const x=s.x||this.o.x,y=s.y;
        const i0=Math.max(0,lowerBound(x,this.xd[0])-1),i1=Math.min(x.length-1,lowerBound(x,this.xd[1]));
        for(let i=i0;i<=i1;i++){const v=y[i]; if(v==null)continue; if(v<lo)lo=v; if(v>hi)hi=v;}}
      if(!isFinite(lo)){lo=0;hi=1;}
      if(this.o.yInclude){for(const v of this.o.yInclude){lo=Math.min(lo,v);hi=Math.max(hi,v);}}
      const pad=(hi-lo||1)*this.o.yPad; return [lo-pad,hi+pad];
    }
    render(){
      const W=this.host.clientWidth; if(!W)return;
      const small=W<520, m=Object.assign({},this.o.margin); if(small){m.l=Math.min(m.l,46);m.r=Math.min(m.r,8);}
      const H=small?Math.round(this.o.height*0.82):this.o.height;
      this.W=W;this.H=H;this.m=m; const pw=W-m.l-m.r, ph=H-m.t-m.b; this.pw=pw;this.ph=ph;
      this.svg.setAttribute('viewBox',`0 0 ${W} ${H}`); this.svg.setAttribute('height',H);
      const [x0,x1]=this.xd, yd=this._yDomain(); this.yd=yd;
      const X=v=>m.l+(v-x0)/(x1-x0)*pw, Y=v=>m.t+(1-(v-yd[0])/(yd[1]-yd[0]))*ph; this.X=X;this.Y=Y;
      this.clipRect.setAttribute('x',m.l);this.clipRect.setAttribute('y',m.t);
      this.clipRect.setAttribute('width',pw);this.clipRect.setAttribute('height',ph);
      // grid + axes
      this.gGrid.innerHTML='';this.gAxes.innerHTML='';
      const xt=ticks(x0,x1,small?Math.min(5,this.o.xTicks):this.o.xTicks), yt=ticks(yd[0],yd[1],this.o.yTicks);
      const xdp=xt.length>1?decimals(xt[1]-xt[0]):0, ydp=yt.length>1?decimals(yt[1]-yt[0]):0;
      for(const v of yt){const y=Y(v); el('line',{class:'gridl',x1:m.l,x2:m.l+pw,y1:y,y2:y},this.gGrid);
        const t=el('text',{x:m.l-7,y:y+3.5,'text-anchor':'end'},this.gAxes); t.textContent=(this.o.yFmt?this.o.yFmt(v):v.toFixed(ydp));}
      for(const v of xt){const x=X(v); el('line',{class:'gridl',x1:x,x2:x,y1:m.t,y2:m.t+ph},this.gGrid);
        el('line',{class:'axis',x1:x,x2:x,y1:m.t+ph,y2:m.t+ph+4},this.gAxes);
        const t=el('text',{x:x,y:m.t+ph+17,'text-anchor':'middle'},this.gAxes); t.textContent=(this.o.xFmt?this.o.xFmt(v):v.toFixed(xdp));}
      el('line',{class:'axis',x1:m.l,x2:m.l+pw,y1:m.t+ph,y2:m.t+ph},this.gAxes);
      el('line',{class:'axis',x1:m.l,x2:m.l,y1:m.t,y2:m.t+ph},this.gAxes);
      if(this.o.zeroLine&&yd[0]<0&&yd[1]>0) el('line',{x1:m.l,x2:m.l+pw,y1:Y(0),y2:Y(0),stroke:'#9AA3AB','stroke-width':1},this.gGrid);
      const xl=el('text',{class:'alab',x:m.l+pw/2,y:H-6,'text-anchor':'middle'},this.gAxes); setLabel(xl,this.o.xLabel);
      const yl=el('text',{class:'alab',x:0,y:0,'text-anchor':'middle',transform:`translate(13 ${m.t+ph/2}) rotate(-90)`},this.gAxes); setLabel(yl,this.o.yLabel);
      // bands
      this.gBands.innerHTML='';
      for(const b of (this.o.bands||[])){const a=X(Math.max(b.x0,x0)),c=X(Math.min(b.x1,x1)); if(c<=a)continue;
        el('rect',{x:a,y:m.t,width:c-a,height:ph,fill:b.color,'fill-opacity':b.opacity==null?0.15:b.opacity},this.gBands);
      }
      // lines with min/max decimation
      this.gLines.innerHTML='';
      for(const s of this.o.series){ if(s.hidden)continue; const x=s.x||this.o.x,y=s.y;
        const i0=Math.max(0,lowerBound(x,x0)-1),i1=Math.min(x.length-1,lowerBound(x,x1)+1);
        let d='',pen=false,bucket=null,bx=null; const pts=[];
        const flush=()=>{ if(!bucket)return; const arr=[bucket.f,bucket.mn,bucket.mx,bucket.l].sort((p,q)=>p[0]-q[0]);
          let last=-1; for(const p of arr){ if(p[2]===last)continue; last=p[2]; pts.push(p);} bucket=null;};
        for(let i=i0;i<=i1;i++){ const v=y[i];
          if(v==null){flush(); pts.push(null); continue;}
          const px=X(x[i]), col=Math.floor(px*1.5);
          const p=[px,Y(v),i];
          if(bucket&&col===bx){ if(p[1]<bucket.mn[1])bucket.mn=p; if(p[1]>bucket.mx[1])bucket.mx=p; bucket.l=p; }
          else{ flush(); bucket={f:p,mn:p,mx:p,l:p}; bx=col; } }
        flush();
        for(const p of pts){ if(!p){pen=false;continue;} d+=(pen?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1); pen=true; }
        const attrs={d:d,fill:'none',stroke:s.color,'stroke-width':s.width||1.6,'stroke-linejoin':'round','stroke-linecap':'round'};
        if(s.dash)attrs['stroke-dasharray']=s.dash; if(s.opacity)attrs['stroke-opacity']=s.opacity;
        el('path',attrs,this.gLines);
        if(s.markers){ for(let i=i0;i<=i1;i++){ if(y[i]==null)continue;
          el('circle',{cx:X(x[i]),cy:Y(y[i]),r:s.markerSize||4,fill:s.color,stroke:'#fff','stroke-width':1.5},this.gLines);} }
      }
      // vertical markers and band labels (drawn above the curves)
      this.gMarks.innerHTML='';
      for(const b of (this.o.bands||[])){const a=X(Math.max(b.x0,x0)),c=X(Math.min(b.x1,x1));
        if(b.label&&c-a>40){const t=el('text',{x:(a+c)/2,y:b.labelTop?m.t+14:m.t+ph-7,'text-anchor':'middle',
          style:'font-size:10px;paint-order:stroke;stroke:#fff;stroke-width:3px;fill:'+(b.labelColor||'#5B6B7C')},this.gMarks);t.textContent=b.label;}}
      for(const v of (this.o.vlines||[])){ if(v.x<x0||v.x>x1)continue; const x=X(v.x);
        el('line',{x1:x,x2:x,y1:m.t,y2:m.t+ph,stroke:v.color||'#10151C','stroke-width':v.width||1.2,'stroke-dasharray':v.dash||'5 4'},this.gMarks);
        if(v.label&&this.pw>=430){const t=el('text',{x:x+4,y:m.t+12+(v.dy||0),style:'font-size:10.5px;fill:'+(v.color||'#10151C')},this.gMarks);t.textContent=v.label;}}
      for(const p of (this.o.points||[])){ if(p.x<x0||p.x>x1)continue;
        el('circle',{cx:X(p.x),cy:Y(p.y),r:p.r||4.5,fill:p.color||'#fff',stroke:p.stroke||'#10151C','stroke-width':1.8},this.gMarks);
        if(p.label){const t=el('text',{x:X(p.x)+(p.dx==null?8:p.dx),y:Y(p.y)+(p.dy==null?-8:p.dy),style:'font-size:11px;fill:'+(p.stroke||'#10151C'),'text-anchor':p.anchor||'start'},this.gMarks);t.textContent=p.label;}}
      for(const a of ['x','y','width','height'])this.overlay.setAttribute(a,{x:m.l,y:m.t,width:pw,height:ph}[a]);
      if(this.lastHover!=null)this._showAt(this.lastHover,false);
    }
    _wire(){
      const ov=this.overlay; let drag=null;
      const loc=e=>{const r=this.svg.getBoundingClientRect();return {px:(e.clientX-r.left)*(this.W/r.width),py:(e.clientY-r.top)*(this.H/r.height)};};
      const toX=px=>this.xd[0]+(px-this.m.l)/this.pw*(this.xd[1]-this.xd[0]);
      ov.addEventListener('pointerdown',e=>{ if(this.o.brush==='none')return; const p=loc(e); drag={a:p.px,b:p.px,id:e.pointerId,type:e.pointerType};
        if(e.pointerType==='mouse'){try{ov.setPointerCapture(e.pointerId);}catch(err){}} });
      ov.addEventListener('pointermove',e=>{ const p=loc(e);
        if(drag&&drag.type==='mouse'){ drag.b=Math.max(this.m.l,Math.min(this.m.l+this.pw,p.px));
          const a=Math.min(drag.a,drag.b),w=Math.abs(drag.b-drag.a);
          if(w>3){this.brushRect.setAttribute('x',a);this.brushRect.setAttribute('y',this.m.t);this.brushRect.setAttribute('width',w);
            this.brushRect.setAttribute('height',this.ph);this.brushRect.setAttribute('visibility','visible');}}
        const xv=toX(p.px); this._showAt(xv,true); });
      const end=e=>{ if(!drag)return; const w=Math.abs(drag.b-drag.a); this.brushRect.setAttribute('visibility','hidden');
        if(drag.type==='mouse'&&w>6){ let a=toX(Math.min(drag.a,drag.b)),b=toX(Math.max(drag.a,drag.b));
          if(this.o.brush==='zoom'){ this.setXDomain(a,b);} else if(this.o.onSelect){ this.o.onSelect(a,b);} }
        drag=null; };
      ov.addEventListener('pointerup',end); ov.addEventListener('pointercancel',()=>{drag=null;this.brushRect.setAttribute('visibility','hidden');});
      ov.addEventListener('pointerleave',e=>{ if(drag&&drag.type==='mouse')return; this.hideHover(true); });
      ov.addEventListener('dblclick',()=>{ if(this.o.brush==='zoom')this.resetZoom(); else if(this.o.onReset)this.o.onReset(); });
    }
    hoverAt(x){this._showAt(x,false);}
    hideHover(broadcast){ this.lastHover=null; this.xh.setAttribute('visibility','hidden'); this.dots.setAttribute('visibility','hidden');
      this.tip.classList.remove('show'); if(broadcast&&this.o.onHover)this.o.onHover(null); }
    _showAt(xv,broadcast){
      if(xv==null||!this.X)return; if(xv<this.xd[0]||xv>this.xd[1]){this.hideHover(broadcast);return;}
      this.lastHover=xv; const X=this.X,Y=this.Y,m=this.m;
      const xr=this.o.x; let idx=null;
      if(xr){ idx=lowerBound(xr,xv); if(idx>0&&(idx>=xr.length||Math.abs(xr[idx-1]-xv)<Math.abs(xr[idx]-xv)))idx--; }
      const xs=xr?xr[idx]:xv; const px=X(xs);
      this.xh.setAttribute('x1',px);this.xh.setAttribute('x2',px);this.xh.setAttribute('y1',m.t);this.xh.setAttribute('y2',m.t+this.ph);
      this.xh.setAttribute('visibility','visible');
      this.dots.innerHTML=''; this.dots.setAttribute('visibility','visible');
      const rows=[];
      for(const s of this.o.series){ if(s.hidden||s.noTip)continue; let v,cx;
        if(s.x){ const x=s.x; let i=lowerBound(x,xv); if(i<=0)i=1; if(i>=x.length)i=x.length-1;
          const a0=s.y[i-1],a1=s.y[i]; if(a0==null||a1==null)continue;
          const f=x[i]===x[i-1]?0:(xv-x[i-1])/(x[i]-x[i-1]); v=a0+(a1-a0)*Math.max(0,Math.min(1,f)); cx=X(xv); }
        else { v=s.y[idx]; cx=X(xr[idx]); }
        if(v==null)continue; const vy=Y(v);
        if(vy>=m.t-1&&vy<=m.t+this.ph+1) el('circle',{cx:cx,cy:vy,r:3.4,fill:s.color,stroke:'#fff','stroke-width':1.4},this.dots);
        const txt=s.tipValue?s.tipValue(idx,v):((this.o.yFmt?this.o.yFmt(v,true):v.toFixed(this.o.yDec==null?3:this.o.yDec))+(this.o.unit?' '+this.o.unit:''));
        rows.push(`<div class="row"><i style="background:${s.color}"></i>${s.name}<b>${txt}</b></div>`); }
      const extra=this.o.tipExtra?this.o.tipExtra(idx,xs):'';
      const head=this.o.tipTitle?this.o.tipTitle(xs,idx):`t = ${xs.toFixed(3)} ${this.o.xUnit}`;
      this.tip.innerHTML=`<div class="tt">${head}</div>${rows.join('')}${extra}`;
      this.tip.classList.add('show');
      const r=this.svg.getBoundingClientRect(), sc=r.width/this.W, tw=this.tip.offsetWidth, th=this.tip.offsetHeight;
      let left=px*sc+14; if(left+tw>r.width-4)left=px*sc-tw-14; if(left<0)left=4;
      this.tip.style.left=left+'px'; this.tip.style.top=Math.max(0,(m.t+8)*sc)+'px';
      if(broadcast&&this.o.onHover)this.o.onHover(xs);
    }
  }
  window.LineChart=LineChart;
  window.chartUtil={ticks,niceStep,decimals,el,lowerBound};
})();
