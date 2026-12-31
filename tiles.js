'use strict';
/* The wall of tiles: biggest story, biggest tile. It flips to the next wall like a card stunt.
   Used twice: at the top of the List view, and full screen as the Front page view. */
const Tiles=(()=>{
const lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const still=()=>set.move==='off', full=()=>set.move==='full';
const lit=it=>!it.some(s=>opened[s.id]||glimpsed[s.id]);
const nameOf=k=>SITES.find(x=>x[0]===k)?.[1]||FULL[k]||'';
const label=it=>it.length>1?it.map(s=>nameOf(s.s)).join(' + '):it[0].s==='gn'&&it[0].b?it[0].b:FULL[it[0].s];
const paint=it=>'c-'+it[0].s;
const small=(u,w,h)=>`https://images.weserv.nl/?url=${encodeURIComponent(u)}&w=${Math.round(w)}${h?`&h=${Math.round(h)}&fit=cover`:''}&output=webp&q=${w<300?68:75}`;
/* A span, because a button cannot sit inside a button. The reading panel has the real one for the keyboard. */
const tileTag=it=>{const on=isSaved(it); return `<span class="keep" data-ids="${it.map(s=>s.id).join(' ')}" aria-pressed="${on}" data-tip="${SAVETIP(on)}">${BM}<span>${on?'Saved':'Save'}</span></span>`};
const picOf=it=>it.find(s=>s.i)?.i||'';
const px=()=>Math.min(2,devicePixelRatio||1);
const shut=it=>' shut v'+parseInt(it[0].id.slice(-2),36)%3;
const photo=(it,w)=>{const p=picOf(it); return p?`<div class="ph"><img src="${esc(small(p,w))}" data-o="${safe(p)}" alt="" decoding="async" referrerpolicy="no-referrer" draggable="false"></div>`:`<div class="ph${shut(it)}"></div>`};
// A photo that will not shrink is tried at full size, then the window is closed.
for(const h of [$('#scene'),$('#list')]) h.addEventListener('error',e=>{const i=e.target; if(i.tagName!=='IMG'||!i.closest('.ft3')) return; if(i.dataset.o){i.src=i.dataset.o; delete i.dataset.o} else{i.parentNode.classList.add('shut'); i.remove()}},true);
const meta=(it,thin)=>`<span class="mt${thin?' thin':''}">${it.some(isNew)&&!first?'<b class="new">New</b>':''}<span${it.length>1?` data-tip="On ${it.length} of your sites: ${esc(it.map(s=>nameOf(s.s)).join(', '))}"`:''}>${esc(thin&&it.length>1?nameOf(it[0].s)+' +'+(it.length-1):thin&&it[0].s!=='gn'?nameOf(it[0].s):label(it))}</span>${thin&&(it.some(isNew)&&!first||it.length>1&&nameOf(it[0].s).length>8)?'':`<time data-t="${when(it)}"${thin&&phone.matches?' data-brief':''}>${(thin&&phone.matches?brief:ago)(when(it))}</time>`}</span>`;
const fs=n=>n*16*set.size;

/* Works out the biggest letters that fit a space, without asking the page to lay anything out. */
const ctx=document.createElement('canvas').getContext('2d'); let k100=1, wcache=new Map();
function learnFont(){
  const p=document.createElement('span'), t='Singapore commuters 2027 warned over nuisance behaviour'; p.textContent=t;
  p.style.cssText='position:absolute;visibility:hidden;white-space:nowrap;font-size:100px;font-weight:var(--h)'; body.append(p);
  ctx.font=`${set.h||600} 100px ${set.face||'Figtree'}`; k100=p.getBoundingClientRect().width/ctx.measureText(t).width*1.015; p.remove(); wcache=new Map();
}
const wide=w=>{let v=wcache.get(w); if(v===undefined) wcache.set(w,v=ctx.measureText(w).width*k100/100); return v};
function letters(text,w,room,hi,lo,lh=1.26){
  const ws=text.split(/\s+/).map(wide), sp=wide(' ');
  for(let z=hi;;z=Math.max(lo,z-.5)){
    let n=1,x=0; for(const a of ws){const b=a*z; if(b>w) n+=Math.floor(b/w); if(x&&x+sp*z+b>w){n++; x=b} else x+=(x?sp*z:0)+b}
    if(n*z*lh<=room+.5) return {z,h:Math.ceil(n*z*lh)};
    if(z<=lo){const l=Math.max(1,Math.floor(room/(lo*lh))); return {z,h:l*lo*lh,cut:l}}
  }
}
/* Long headlines get more of the tile before they get smaller letters. */
const roomy=(text,w,rooms,hi,lo,lh)=>{let f; for(const [m,l] of [...rooms.map(m=>[m,lo]),[rooms.at(-1),set.size<.9?12.5:14.5]]){f=letters(text,w,m,hi,l,lh); if(!f.cut) break} return f};
const head=(it,f)=>`<span class="hl${f.cut?' cut':''}" style="font-size:${f.z}px;${f.cut?'-webkit-line-clamp:'+f.cut:''}">${esc(it[0].h)}</span>`;

const rectOf=e=>e.getBoundingClientRect();
const score=it=>it.length*4-(Date.now()/1000-when(it))/3600*.35+(it.some(s=>s.i)?.5:0);

/* Where the tiles sit: column, row, width, height. Computer walls are 12 by 8, phone walls 4 by 12. */
const DESK=[[[1,1,6,5],[7,1,3,4],[10,1,3,3],[10,4,3,5],[7,5,3,4],[1,6,3,3],[4,6,3,3]],[[7,4,6,5],[4,1,3,5],[1,4,3,5],[1,1,3,3],[7,1,3,3],[10,1,3,3],[4,6,3,3]],[[4,1,6,6],[1,1,3,4],[1,5,3,4],[10,1,3,4],[10,5,3,4],[4,7,6,2]]];
const MID=[[[1,1,7,5],[8,1,5,4],[8,5,5,4],[1,6,7,3]],[[6,1,7,5],[1,1,5,4],[1,5,5,4],[6,6,7,3]]]; // narrow windows
const DSMALL={1:[[1,1,12,8]],2:[[1,1,7,8],[8,1,5,8]],3:[[1,1,6,8],[7,1,6,4],[7,5,6,4]],4:[[1,1,6,8],[7,5,6,4],[7,1,3,4],[10,1,3,4]],5:[[1,1,6,8],[7,1,3,4],[10,1,3,4],[7,5,3,4],[10,5,3,4]],6:DESK[2]};
// Very wide windows: 18 across, so there are more tiles instead of stretched ones.
const BROAD=[[[1,1,6,5],[7,1,3,4],[10,1,3,3],[10,4,3,5],[7,5,3,4],[1,6,3,3],[4,6,3,3],[13,1,6,4],[13,5,3,4],[16,5,3,4]],[[7,4,6,5],[1,1,3,5],[4,1,3,3],[4,4,3,5],[1,6,3,3],[7,1,3,3],[10,1,3,3],[13,1,6,3],[13,4,3,5],[16,4,3,5]],[[7,1,6,6],[7,7,6,2],[1,1,3,4],[1,5,3,4],[4,1,3,3],[4,4,3,5],[13,1,3,5],[16,1,3,4],[13,6,3,3],[16,5,3,4]]];
const spread=t=>t.map(([c,r,w,h])=>[(c-1)*1.5+1,r,w*1.5,h]), isBroad=w=>w>=1850;
const BSMALL={...Object.fromEntries(Object.entries(DSMALL).map(([k,t])=>[k,spread(t)])),7:spread(DESK[0]),8:[[1,1,6,8],[7,1,6,4],[7,5,3,4],[10,5,3,4],[13,1,3,4],[16,1,3,4],[13,5,3,4],[16,5,3,4]],9:[[7,1,6,8],...BROAD[2].slice(2)]};
const big=()=>Math.max(1,set.size*.9)*(phone.matches&&root.dataset.font==='broad'?1.12:1); // large letters need fewer tiles

function Wall(host,whole){
  let sig='', all=[], boards=[], n=0, press, boardEl, now=null, bx={w:0,h:0}, P=false, cols=12, rows=8, fl=null, drag=null, mx=0,my=0,tx=0,ty=0,last=0, wl=0, wt=0, on=null, raf=0;
  const kick=()=>{if(!raf) raf=requestAnimationFrame(t=>{raf=0; if(boardEl?.isConnected&&tick(t)) kick()})};
  const paged=()=>!whole&&body.classList.contains('paged');
  function deal(){
    boards=[]; let i=0, b=0; const H=bx.h/big(), T=bx.w<820?MID:isBroad(bx.w)?BROAD:DESK, S=isBroad(bx.w)?BSMALL:DSMALL;
    if(P){const {top,rows:k}=shapes(), m=k+(top?1:0); for(;i<all.length;i+=m) boards.push({top,k,up:b++%2===1,x:all.slice(i,i+m)}); return}
    while(i<all.length){const left=all.length-i; let t=T[b%T.length]; if(left<t.length) t=S[left]||S[Math.max(...Object.keys(S))]; boards.push({t,x:all.slice(i,i+t.length)}); i+=t.length; b++}
  }
  /* Phone walls. News photos are between 1.4 and 1.9 times as wide as they are tall, so the boxes are too: one photo across
     the whole screen with its words under it, then rows with the photo beside the words. Short screens get rows only,
     the narrowest get one story at a time. */
  const gap=()=>({roomy:6,snug:5,tight:3})[set.gap]||5, words=()=>Math.max(13,fs(.875))*1.2+21, rowMin=()=>words()+5*1.24*Math.max(15,fs(.8));
  function shapes(){
    const g=gap(), lead=bx.w/1.65+words()+2.2*1.24*fs(1.4375), k=bx.w<340&&root.dataset.font==='broad'?0:Math.min(3,Math.floor((bx.h-lead+rowMin()*.12)/(rowMin()+g)));
    return k>0?{top:true,rows:k}:bx.w<340?{top:true,rows:0}:{top:false,rows:Math.max(2,Math.round(bx.h/(Math.max(rowMin(),bx.w*.34)+g)))};
  }
  function phoneWall(b,lead){ // where each tile sits, in dots
    const g=gap(), H=bx.h+g, n=b.x.length-(b.top?1:0), rh=(bx.h+g)/12, box=(y,h)=>[1,y/rh+1,4,(h+g)/rh]; let h0=0;
    if(b.top) h0=Math.min(bx.w/1.6+words()+letters(lead[0].h,bx.w-22,2.3*1.24*fs(1.4375),fs(1.4375),Math.max(18,fs(1.1))).h, bx.h-b.k*(rowMin()*.92+g));
    if(!b.k) return [box(0,bx.h)];
    const each=Math.min((H-(b.top?h0+g:0))/b.k-g,b.top?Math.max(rowMin()*1.05,bx.w*.44):bx.w*.6), used=(b.top?h0+g:0)+n*(each+g)-g; if(b.top&&n===b.k) h0+=Math.max(0,bx.h-used); // what is left over goes to the big photo
    const rows=[...Array(n)].map((_,i)=>i*(each+g)); if(!b.top) return rows.map(y=>box(y,each));
    return b.up?[box(n*(each+g),h0),...rows.map(y=>box(y,each))]:[box(0,h0),...rows.map(y=>box(h0+g+y,each))];
  }
  function tile(it,[c,r,w,h],big){
    let pic=picOf(it); const g={roomy:P?6:10,snug:P?5:7,tight:P?3:4}[set.gap]||7, cwid=(bx.w+g)/cols, rh=(bx.h+g)/rows, X=(c-1)*cwid, Y=(r-1)*rh, tw=w*cwid-g, th=h*rh-g, side=tw/th>(P?1.6:2.15)&&!!picOf(it), pad=P?22:32, mh=P?Math.max(13,fs(.875))*1.2+3:Math.max(12,fs(.94))*1.36+6;
    const hi=fs(big?(P?(th>tw*1.1?1.75:1.4375):clamp(tw/21/16,1.7,2.6)):P?1:clamp(tw/15/16,1.2,1.625)), low=set.size<.9?Math.max(13,hi*.88):P?Math.max(big?18:15,hi*.78):16.5, edge=()=>mh+(pic?P?18:28:P?26:36);
    const fit=(w,share)=>roomy(it[0].h,w,share.map(m=>th*m-edge()),hi*(pic?1:1.25),low,1.24);
    let part=P?1-clamp(th*1.55/tw,.44,.56):.58, f=side?fit(tw*part-pad,[1]):fit(tw-(pic?pad:P?32:42),!pic?[1]:P?[.36,.42,.48,.56,.64,.72].filter(m=>m>.7||th*(1-m)<tw/1.2):[th<230?.72:.62,.8,1]); // on a phone the words get the smallest share they fit in
    if(side&&P) for(const m of [.56,.62,.68]) if(f.cut&&m>part){part=m; f=fit(tw*part-pad,[1])}
    if(side&&!P&&f.z<fs(1.1)&&f.z<18){part=.7; f=fit(tw*part-pad,[1])}
    if(pic&&!P&&!side&&th-f.h-edge()<54){pic=''; f=fit(tw-(P?32:42),[1])} // no room for a proper photo: the words get it all
    return `<button class="ft3 ${paint(it)}${side?' wide':''}${pic?'':' bare'}${big?' big':''}${lit(it)?'':' seen'}" data-id="${it[0].id}" data-x="${(X+tw/2)/bx.w}" data-y="${(Y+th/2)/bx.h}" data-z="${big?14:((c*7+r*5)%3)*4}" style="left:${X}px;top:${Y}px;width:${tw}px;height:${th}px${side?`;--ph:${(1-part)*100}%`:''}">${pic?photo(it,Math.min(1300,Math.max(side?tw*(1-part):tw,(side?th:th-f.h-edge())*1.6)*px())):''}<div class="pl"${side?` style="width:${part*100}%"`:''}>${meta(it,(side?tw*part:tw)<fs(it.length>2?22:18))}${head(it,f)}</div>${tileTag(it)}</button>`;
  }
  function layer(i){
    const e=document.createElement('div'); e.className='sheet3'; e.innerHTML=inside3(i); boardEl.append(e); return e;
  }
  function inside3(i){
    const b=boards[i];
    // the top story takes the biggest tile, longer headlines take the roomier ones
    const rest=b.x.slice(1).sort((p,q)=>q[0].h.length-p[0].h.length); let lead=b.x[0]; if(!picOf(lead)){const k=rest.findIndex(picOf); if(k>=0&&b.x.length>1){const x=rest[k]; rest[k]=lead; lead=x}}
    const area=P?phoneWall(b,lead):[...b.t].sort((p,q)=>q[2]*q[3]-p[2]*p[3]);
    return [lead,...rest].map((it,k)=>tile(it,area[k],k===0&&(!P||b.top))).join('');
  }
  /* One number, 0 to 1, drives the whole wave: a finger can hold it halfway. */
  function wave(e,v,dir,coming){
    for(const t of e.children){
      const late=.5*((dir>0?1-t.dataset.x:+t.dataset.x)*.8+t.dataset.y*.2), k=clamp((v-late)/.5,0,1), a=coming?clamp((k-.5)*2,0,1):clamp(k*2,0,1);
      const ang=coming?(1-(1-(1-a)**2))*90*dir:-(a*a)*90*dir, pop=Math.sin(k*Math.PI)*70;
      t.style.transform=`translateZ(${+t.dataset.z*(coming?k:1-k)+pop}px) rotateY(${ang}deg)`; t.style.visibility=coming?(k<.5?'hidden':''):(k>=.5?'hidden':'');
    }
  }
  const rest=e=>{e.classList.add('rest'); for(const t of e.children){t.style.visibility=''; t.style.transform=full()?`translateZ(${t.dataset.z}px)`:''}};
  const ahead=(d,loop)=>{const to=n+d; return to>=0&&to<boards.length?to:loop&&boards.length>1?(to+boards.length)%boards.length:-1};
  function begin(d,loop){ // put the next wall behind this one
    const to=ahead(d,loop); if(to<0||!now) return false; now.classList.remove('rest'); fl={d,to,v:0,goal:0,el:layer(to)}; [...fl.el.children].forEach(t=>t.style.visibility='hidden'); return true;
  }
  function finish(ok){
    const f=fl; fl=null; if(ok){now.remove(); now=f.el; n=f.to; ready(n+1)} else f.el.remove(); rest(now); count();
  }
  const ready=i=>{if(boards[i]) document.createElement('div').innerHTML=inside3(i)}; // photos start loading before the wall is shown
  function show(to,d){ // turn to a wall, by the shortest way
    if(!now||to===n) return; if(fl){fl.v=1; wave(now,1,fl.d,false); finish(true); if(to===n) return}
    now.classList.remove('rest'); fl={d,to,v:0,goal:1,el:layer(to)}; [...fl.el.children].forEach(t=>t.style.visibility='hidden');
    if(!full()){fl.v=1; const e=fl.el; finish(true); if(!still()) e.animate([{opacity:.1},{opacity:1}],{duration:260}); return} kick();
  }
  function flip(d,loop=!paged()&&!whole){hold=Date.now(); const to=ahead(fl?fl.to-n+d:d,loop); if(to>=0) show(to,d)}
  function count(){
    if(whole&&P||paged()) return mark();
    host.querySelectorAll('[data-pane]').forEach((b,k)=>b.setAttribute('aria-current',k===n)); const o=host.querySelector('.ctl output'); if(o) o.textContent=`${n+1} of ${boards.length}`;
    if(whole) for(const d of [-1,1]) host.querySelector(`[data-flip="${d}"]`).disabled=ahead(d)<0;
  }
  function tick(t){
    const dt=Math.min(50,t-last||16); last=t; let go=false;
    if(fl&&!drag){const s=dt/(1000*(fl.fast?.55:.95)); fl.v+=clamp(fl.goal-fl.v,-s*1.4,s); if(Math.abs(fl.goal-fl.v)<.002){wave(now,fl.goal,fl.d,false); wave(fl.el,fl.goal,fl.d,true); finish(fl.goal===1)} else go=true}
    if(fl){wave(now,fl.v,fl.d,false); wave(fl.el,fl.v,fl.d,true)}
    const k=Math.min(1,dt/150); tx+=(mx-tx)*k; ty+=(my-ty)*k; if(Math.abs(mx-tx)>.02||Math.abs(my-ty)>.02) go=true;
    boardEl.style.transform=`rotateX(${ty}deg) rotateY(${tx}deg)`; return go;
  }
  /* The tile you point at comes forward and its neighbours make room. */
  function part(h){
    if(!now||fl||!full()) return; for(const t of now.children){let dx=0,dy=0; if(h&&t!==h){const a=t.dataset.x-h.dataset.x, b=t.dataset.y-h.dataset.y, m=Math.hypot(a,b)||1, w=5*Math.max(0,1-m*.9); dx=a/m*w; dy=b/m*w} t.style.transform=t===h?`translateZ(${+t.dataset.z+34}px)`:`translate3d(${dx}px,${dy}px,${t.dataset.z}px)`}
  }
  function controls(){
    if(P&&(whole||paged())) return ''; const many=boards.length>8;
    return `<div class="ctl"><button class="icon" data-flip="-1" aria-label="Previous wall" data-tip="Previous tiles. Key: ←">${ARW[0]}</button>${many?'<output></output>':`<div class="dots">${boards.map((_,k)=>`<button data-pane="${k}" aria-label="Wall ${k+1} of ${boards.length}"></button>`).join('')}</div>`}<button class="icon" data-flip="1" aria-label="Next wall" data-tip="More tiles. Key: →">${ARW[1]}</button>${!whole&&!still()?`<button class="icon" data-auto aria-label="${set.auto?'Stop':'Start'} the tiles turning by themselves" data-tip="${AUTOTIP()}">${set.auto?PAUSE:PLAY}</button>`:''}</div>`;
  }
  host.addEventListener('pointerdown',e=>{if(e.button||!e.target.closest('.press')) return; drag={x:e.clientX,y:e.clientY,on:false,t:performance.now(),l:0,v:0}; hold=Date.now()});
  addEventListener('pointermove',e=>{
    if(!now||!host.isConnected||host.hidden||cu.open||dlg.open||rd.open) return;
    if(!drag){if(e.pointerType==='mouse'&&full()){const inside=host.contains(e.target), h=inside?e.target.closest('.ft3'):null; if(h!==on){on=h; part(h)} if(inside||whole){const b=press.getBoundingClientRect(); mx=((e.clientX-b.left)/b.width-.5)*(whole?5:4); my=-((e.clientY-b.top)/b.height-.5)*(whole?4:3)} else mx=my=0; kick()} return}
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y; if(!drag.on){if(Math.hypot(dx,dy)<9) return; if(!whole&&Math.abs(dy)>Math.abs(dx)){drag=null; return} if(fl) finish(fl.goal===1); drag.on=true; dragged=true; host.classList.add('grab')}
    const m=!whole||P||Math.abs(dx)>=Math.abs(dy)?-dx:-dy, d=m>0?1:-1, t=performance.now(); drag.v=lerp(drag.v,(m-drag.l)/Math.max(1,t-drag.t),.5); drag.l=m; drag.t=t;
    if(!full()) return; if(fl&&fl.d!==d){fl.el.remove(); fl=null; rest(now)} if(!fl&&Math.abs(m)>9&&!begin(d,!whole&&!paged())){tx=-clamp(m/8,-7,7); boardEl.style.transform=`rotateY(${tx}deg)`; return}
    if(fl){fl.v=clamp((Math.abs(m)-9)/(bx.w*(P?.95:.6)),0,.999); wave(now,fl.v,fl.d,false); wave(fl.el,fl.v,fl.d,true)}
  },{passive:true});
  for(const type of ['pointerup','pointercancel']) addEventListener(type,()=>{
    const d=drag; drag=null; host.classList.remove('grab'); if(!d?.on) return; setTimeout(()=>dragged=false,40); hold=Date.now(); const v=performance.now()-d.t>90?0:d.v, dir=d.l>0?1:-1;
    if(!fl&&ahead(dir,!whole&&!paged())<0){kick(); if(paged()&&dir>0&&Math.abs(d.l)>40) turn(1); return} // past the last wall: on to the list
    if(!full()){if(Math.abs(d.l)>44) flip(dir); return} if(fl){fl.goal=fl.v>.3||v*fl.d>.35?1:0; fl.fast=true} kick()});
  host.addEventListener('wheel',e=>{const side=Math.abs(e.deltaX)>Math.abs(e.deltaY); if(!whole&&!side) return; e.preventDefault(); const m=side?e.deltaX:e.deltaY, t=performance.now(); clearTimeout(wt); wt=setTimeout(()=>wl=0,220); if(fl||t<wl) return; if(Math.abs(m)>6){wl=t+850; flip(m>0?1:-1)}},{passive:false});
  host.addEventListener('click',e=>{
    let x; if(x=e.target.closest('[data-flip]')) flip(+x.dataset.flip); else if(x=e.target.closest('[data-pane]')){hold=Date.now(); show(+x.dataset.pane,+x.dataset.pane>n?1:-1)}
    else if(x=e.target.closest('.keep')) keep(x);
    else if(x=e.target.closest('.ft3')){const i=all.findIndex(it=>it[0].id===x.dataset.id); part(null); on=null; mx=my=0; readStory(all,i,rectOf(x))} else return; e.stopPropagation()});
  host.addEventListener('dragstart',e=>e.preventDefault());
  return {
    get n(){return n}, get size(){return boards.length}, get live(){return !!now&&host.isConnected&&!host.hidden}, get busy(){return !!fl||!!drag}, el:host, flip, ahead,
    draw(list,swap){
      P=phone.matches; cols=P?4:12; rows=P?12:8; const ids=list.map(it=>it[0].id).sort().join(), look=[set.size,set.font,set.thick,set.move,set.gap,P,paged(),ids].join('|');
      if(whole){const T=Math.round($('#topics').getBoundingClientRect().bottom); host.style.setProperty('--t',T+(P?4:2)+'px'); host.style.setProperty('--b',(P?$('.tools').offsetHeight+8:66)+'px')}
      if(!host.querySelector('.press')){host.innerHTML='<div class="press"><div class="board"></div></div>'; press=host.firstElementChild; boardEl=press.firstElementChild; sig=''; now=null}
      const w=press.clientWidth, h=press.clientHeight, s=look+'#'+w+'x'+h; if(!w||!h) return;
      if(s===sig&&now){all=list; boards.forEach(b=>b.x=b.x.map(o=>list.find(it=>it[0].id===o[0].id)||o)); for(const t of now.children){const it=list.find(x=>x[0].id===t.dataset.id); if(it) t.classList.toggle('seen',!lit(it))} controlsIn(); count(); return}
      const same=sig&&sig.split('#')[0].split('|').pop()===ids, at=same&&!swap?boards[n]?.x[0][0].id:null, hello=!sig||swap; sig=s; bx={w,h}; if(!P) cols=isBroad(w)?18:12; learnFont(); all=list; deal(); n=at?Math.max(0,boards.findIndex(b=>b.x.some(it=>it[0].id===at))):0; fl=null; on=null; boardEl.innerHTML='';
      now=layer(n); host.querySelector('.ctl')?.remove(); controlsIn(); count(); ready(n+1);
      if(hello&&full()) for(const t of now.children) t.animate([{transform:`translateZ(-360px) rotateY(${(t.dataset.x-.5)*50}deg) rotateX(${(.5-t.dataset.y)*40}deg)`,opacity:0},{opacity:1,offset:.4},{transform:`translateZ(${t.dataset.z}px)`,opacity:1}],{duration:800,delay:t.dataset.x*140+t.dataset.y*100,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});
      rest(now); kick();
    },
    back(it){const b=boards.findIndex(x=>x.x.some(y=>y[0].id===it[0].id)); if(b>=0&&b!==n&&now){fl=null; boardEl.innerHTML=''; n=b; now=layer(n); rest(now); count()}},
    first(){if(n) show(0,-1)}, forget(){sig=''; now=null; fl=null; if(boardEl) boardEl.innerHTML=''; host.querySelector('.ctl')?.remove()}
  };
  function controlsIn(){if(!host.querySelector('.ctl')) host.insertAdjacentHTML('beforeend',controls())}
}
const scene=$('#scene'), box=document.createElement('section'); box.className='tiles'; box.setAttribute('aria-label','Top stories');
const page=Wall(scene,true), top=Wall(box,false);

/* Which stories make the wall in the List view. The choice stays put while you read, so nothing jumps when you come back. */
let kept='', keptIds=[];
function pick(all){
  const few=!phone.matches&&$('#list').clientWidth<820, broad=isBroad($('#list').clientWidth), hrs=it=>(Date.now()/1000-when(it))/3600, key=[view,topic,set.sites,set.hide,data.updated,phone.matches,few,broad].join('|');
  if(key===kept){const x=keptIds.map(id=>all.find(it=>it.some(s=>s.id===id))).filter((x,i,a)=>x&&a.indexOf(x)===i); if(x.length>1) return x}
  let best=all.filter(it=>picOf(it)&&hrs(it)<30&&!it.some(s=>opened[s.id])).sort((a,b)=>score(b)-score(a)); const most=(phone.matches?[12,6,4,3,2]:few?[12,8,4,3]:[...(broad?[30]:[]),20,14,7,6,5,4,3]).find(k=>k<=best.length); if(!most) return null;
  best=best.slice(0,most); kept=key; keptIds=best.map(it=>it[0].id); return best;
}
setInterval(()=>{ // turns by itself, but never while you are using it
  if(!top.live||top.busy||!set.auto||still()||document.hidden||over||dlg.open||cu.open||rd.open||Date.now()-hold<(phone.matches?10000:12000)) return;
  if(body.classList.contains('paged')?pageAt()!==0:scrollY>260) return;
  if(box.contains(document.activeElement)&&document.activeElement.matches(':focus-visible')) return;
  top.flip(1,true);
},1000);
return {
  pick, slot:'<div class="tileslot"></div>',
  put(list,swap){const s=$('.tileslot'); if(!s) return; s.replaceWith(box); top.draw(list,swap)},
  draw(swap){
    const l=items(view); if(!l.length){page.forget(); scene.innerHTML=`<div style="padding:${$('#topics').getBoundingClientRect().bottom+20}px 24px">${blank()}</div>`; $('#where').textContent=''; $('#prev').disabled=$('#next').disabled=true; return}
    if(!scene.querySelector('.press')) scene.innerHTML=''; page.draw(l.sort((a,b)=>(score(b)-(lit(b)?0:8))-(score(a)-(lit(a)?0:8))),swap)},
  stop(){page.forget()}, stale(){page.forget(); top.forget()},
  get top(){return top}, get page(){return page}, home:()=>page.first(), turn:d=>page.flip(d),
  back:it=>(inScene()?page:top).back(it),
  small,
  key(e){const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1,PageDown:1,PageUp:-1}[e.key]; if(d){page.flip(d); e.preventDefault()} return !!d}
};
})();
