/* Reading a story without leaving the page.
   How a story can open (measured by collect.py, once a day per site):
     t  the site hands out its article text itself: shown clean, in the reader's own letters and size
     f  the site lets its real page open inside another page: shown as it is
     -  neither: the site's own page opens in a new tab
   The words are fetched when a story is opened and are never stored. */
const rd=$('#rd');
const small=Tiles.small;
const hostOf=u=>{try{return new URL(u).host}catch{return ''}};
const waysOf=s=>set.mine.some(m=>m.k===s.s)?(set.mine.find(m=>m.k===s.s).via==='wp'?'t':''):data?.open?.[hostOf(s.u)]?.[0]||'';
const bestOf=it=>it.find(s=>waysOf(s).includes('t'))||it.find(s=>waysOf(s).includes('f'))||it[0];
const here=s=>away()?waysOf(s).replace('f',''):waysOf(s); // with a browser chosen, a site's own page opens there, never in a frame
const inside=it=>set.read!=='site'&&!!here(bestOf(it));

let rg=null;                       // {list, i, s: the version shown}
const texts=new Map();             // this visit only

function readStory(list,i,from,s){
  const was=rd.open; rg={list,i,s:s||bestOf(list[i])};
  if(!was) rd.showModal();
  showStory(0);
  if(was||set.move==='off') return;
  const b=rd.getBoundingClientRect(), full=set.move==='full', opt={duration:full?460:220,easing:'cubic-bezier(.16,1,.3,1)'};
  if(phone.matches) rd.animate([{transform:'translateY(60px)',opacity:0},{transform:'none',opacity:1}],opt);
  else rd.animate([{transform:full?`perspective(1600px) translateX(${b.width*.25}px) rotateY(-16deg)`:'translateX(40px)',opacity:0},{opacity:1,offset:.4},{transform:'none',opacity:1}],opt);
}
function showStory(d){
  const it=rg.list[rg.i], s=rg.s, ways=here(s), name=s.s==='gn'&&s.b?s.b:FULL[s.s];
  markOpened(it.map(x=>x.id));
  rd.firstElementChild.innerHTML=`<div class="rdh">
<div class="rdv" role="group" aria-label="${it.length>1?'Whose version to read':'Site'}">${it.map(x=>it.length>1?`<button class="c-${x.s}" data-rdv="${x.id}" data-tip="Read how ${esc(FULL[x.s])} tells it" aria-pressed="${x===s}">${esc(SHORT[x.s])}</button>`:`<span class="c-${x.s}">${esc(name)}</span>`).join('')}</div>
<div class="rdn"><button class="icon" data-rd="back" aria-label="Story before" data-tip="Story before. Key: ←" ${rg.i?'':'disabled'}>${ARW[0]}</button><button class="icon" data-rd="next" aria-label="Next story" data-tip="Next story. Key: →" ${rg.i<rg.list.length-1?'':'disabled'}>${ARW[1]}</button>${saveTag(it,'data-rd="save"')}<button class="icon" data-rd="hide" aria-label="Hide this story" data-tip="Hide this story. You can undo it">${EYE}</button><a class="pill" data-tip="Open this story on its own site, in a new tab" href="${safe(s.u)}" target="_blank" rel="noopener noreferrer">Open site ${OUT}</a></div>
<button class="icon" data-rd="shut" aria-label="Close" data-tip="Close. Key: Esc">${XX}</button></div><div class="rdb" tabindex="-1"></div><button class="icon rdup" data-rd="top" aria-label="Back to the top" hidden><svg viewBox="0 0 24 24"><path d="M12 20V5m-6.5 6L12 5l6.5 6"/></svg></button>`;
  const box=rd.querySelector('.rdb'), now=rg; box.onscroll=()=>{const u=rd.querySelector('.rdup'); u.hidden=!phone.matches||box.scrollTop<box.clientHeight*.7};
  box.innerHTML=headHTML(it,s,name);
  if(ways.includes('t')) words(s).then(w=>{if(rg!==now||rg.s!==s) return; const a=box.querySelector('.rt'); a.classList.remove('wait'); const p=a.querySelector('.rtb'), first=w.querySelector('img'), top=a.querySelector('.rth img');
      if(first&&top&&!textBefore(w,first)&&sameShot(first.dataset.o,top.dataset.o)) (first.closest('figure')||first).remove();
      p.replaceChildren(w); a.insertAdjacentHTML('beforeend',`<p class="rtf">From <a href="${safe(s.u)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>, read live from its site.</p>`)})
    .catch(()=>{if(rg===now&&rg.s===s) ways.includes('f')?frame(box,s,name):sorry(box,s,name,'The words could not be fetched just now.')});
  else if(ways.includes('f')) frame(box,s,name);
  else sorry(box,s,name,away()?`Opens in ${appName()}.`:`${name} does not let its pages open inside others.`);
  if(d&&set.move!=='off') box.animate([{transform:`translateX(${d*44}px)`,opacity:0},{transform:'none',opacity:1}],{duration:set.move==='full'?380:180,easing:'cubic-bezier(.16,1,.3,1)'});
  box.focus({preventScroll:true});
}
function headHTML(it,s,name){
  const pic=s.i||it.find(x=>x.i)?.i, d=s.d||(it.find(x=>x.d)||{}).d;
  return `<article class="rt wait"><div class="rth">${pic?`<img src="${esc(small(pic,1400))}" data-o="${safe(pic)}" alt="" referrerpolicy="no-referrer">`:''}</div><p class="rtm">${esc(name)}<time>${ago(s.t)}</time></p><h1>${esc(s.h)}</h1><div class="rtb">${d?`<p>${esc(d)}</p>`:''}<div class="bone"></div><div class="bone"></div><div class="bone"></div></div></article>`;
}
function sorry(box,s,name,why){
  const a=box.querySelector('.rt'); a.classList.remove('wait'); a.querySelectorAll('.bone').forEach(b=>b.remove());
  a.insertAdjacentHTML('beforeend',`<a class="pill nx" href="${safe(s.u)}" target="_blank" rel="noopener noreferrer">Read it on ${esc(name)} ${OUT}</a><p class="rtf">${esc(why)}</p>`);
}
/* The site's own page. It may not take over this one, and it grows with the text size. */
function frame(box,s,name){
  const f=document.createElement('iframe'); f.title=`${name}: ${s.h}`; f.referrerPolicy='no-referrer'; f.allow='fullscreen';
  f.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
  f.style.setProperty('--z',Math.max(1,set.size)); f.src=s.u;
  const show=()=>f.classList.add('in'); f.onload=show; setTimeout(show,3500);
  box.classList.add('framed'); box.append(f);
}
async function words(s){
  if(texts.has(s.id)) return tidy(texts.get(s.id),s.u);
  const u=new URL(s.u), slug=u.pathname.replace(/\/+$/,'').split('/').pop();
  const got=await getJSON(`${u.origin}/wp-json/wp/v2/posts?slug=${encodeURIComponent(decodeURIComponent(slug))}&_fields=content`);
  const h=got[0]?.content?.rendered||'', w=tidy(h,s.u);
  if(w.textContent.trim().length<700) throw 'short';
  texts.set(s.id,h); return w;
}
const textBefore=(w,el)=>{let n=0; const t=document.createTreeWalker(w,4); while(t.nextNode()){if(el.compareDocumentPosition(t.currentNode)&4) break; n+=t.currentNode.data.trim().length} return n>200};
const sameShot=(a,b)=>{const k=x=>(x||'').split('?')[0].split('/').pop().replace(/(-\d+x\d+|-scaled)?\.\w+$/,''); return k(a)===k(b)};
/* Only plain parts of an article are rebuilt, one by one. Nothing from the site is run or pasted in. */
const KEEP=new Set('P H2 H3 H4 UL OL LI BLOCKQUOTE FIGURE FIGCAPTION STRONG EM B I BR TABLE TBODY THEAD TR TD TH HR'.split(' '));
const DROP='script,style,noscript,form,input,button,select,textarea,ins,svg,nav,aside,template,object,embed,[class*="related" i],[class*="share" i],[class*="sharing" i],[class*="newsletter" i],[class*="advert" i],[id*="advert" i],[class*="toc_" i],[id*="toc_" i],[class*="author-box" i],[class*="social" i]';
function tidy(html,base){
  const doc=new DOMParser().parseFromString(html,'text/html'), out=document.createDocumentFragment();
  const abs=x=>{try{const u=new URL(x,base); return /^https?:$/.test(u.protocol)?u.href.replace(/^http:/,'https:'):''}catch{return ''}};
  const link=(to,href,label)=>{if(!href) return; const a=document.createElement('a'); a.href=href; a.target='_blank'; a.rel='noopener noreferrer'; a.className='vid'; a.textContent=label; to.append(a)};
  doc.querySelectorAll(DROP).forEach(x=>x.remove());
  const walk=(from,to)=>{for(const n of from.childNodes){
    if(n.nodeType===3){if(n.data.trim()||to!==out) to.append(n.data); continue}
    if(n.nodeType!==1) continue;
    const t=n.tagName, c=n.className||'';
    if(t==='IMG'){
      const src=[n.dataset.origFile,n.dataset.src,n.dataset.lazySrc,n.getAttribute('src')].find(x=>x&&!/^data:/.test(x)), u=src&&abs(src), w=+n.getAttribute('width')||999;
      if(u&&w>90&&!/emoji|pixel|gravatar|feedburner/i.test(u)){const i=new Image(); i.referrerPolicy='no-referrer'; i.loading='lazy'; i.decoding='async'; i.alt=n.alt||''; i.dataset.o=u; i.src=small(u,1200); to.append(i)}
      continue}
    if(/instagram-media|twitter-tweet|tiktok-embed/.test(c)){link(to,abs(n.dataset.instgrmPermalink||n.getAttribute('cite')||[...n.querySelectorAll('a')].pop()?.getAttribute('href')||''),'See the post on '+(/insta/.test(c)?'Instagram':/tik/.test(c)?'TikTok':'X')); continue}
    if(t==='IFRAME'){const u=abs(n.dataset.src||n.getAttribute('src')||''), y=u.match(/youtu(?:be\.com\/embed\/|\.be\/|be-nocookie\.com\/embed\/)([\w-]+)/); if(y) link(to,'https://www.youtube.com/watch?v='+y[1],'Watch the video on YouTube'); continue}
    if(t==='A'){const h=abs(n.getAttribute('href')||''); if(!h||n.querySelector('img')){walk(n,to); continue} const a=document.createElement('a'); a.href=h; a.target='_blank'; a.rel='noopener noreferrer'; walk(n,a); if(a.textContent.trim()) to.append(a); continue}
    const own=[...n.childNodes].some(x=>x.nodeType===3&&x.data.trim()), as=KEEP.has(t)?t:t==='H1'?'H2':t==='H5'||t==='H6'?'H4':t==='DIV'&&own?'P':'';
    if(!as){walk(n,to); continue}
    const e=document.createElement(as); if(as==='BR'||as==='HR'){to.append(e); continue}
    walk(n,e); if(e.textContent.replace(/\u00a0/g,' ').trim()||e.querySelector('img,a')) to.append(e);
  }};
  walk(doc.body,out); return out;
}
function rdStep(d){const to=rg.i+d; if(to<0||to>=rg.list.length) return; rg={...rg,i:to,s:bestOf(rg.list[to])}; showStory(d)}
rd.addEventListener('click',e=>{
  if(e.target===rd) return rd.close();
  const v=e.target.closest('[data-rdv]'), b=e.target.closest('[data-rd]'), it=rg.list[rg.i];
  if(v){rg={...rg,s:it.find(x=>x.id===v.dataset.rdv)}; showStory(0); return rd.querySelector(`[data-rdv="${v.dataset.rdv}"]`).focus({preventScroll:true})}
  if(!b) return; const k=b.dataset.rd;
  if(k==='shut') return rd.close();
  if(k==='top') return rd.querySelector('.rdb').scrollTo({top:0,behavior:set.move==='off'?'instant':'smooth'});
  if(k==='next'||k==='back') return rdStep(k==='next'?1:-1);
  if(k==='save') return toggleSave(it);
  if(k==='hide'){
    const i=rg.i, ids=it.map(s=>s.id), list=rg.list; ids.forEach(x=>gone[x]=Math.floor(Date.now()/1000)); put('vd_gone',gone);
    rg={list:list.filter(x=>x!==it),i:Math.min(i,list.length-2),dirty:true}; if(!rg.list.length) rd.close(); else{rg.s=bestOf(rg.list[rg.i]); showStory(1)}
    toast('Story hidden','Undo',()=>{ids.forEach(x=>delete gone[x]); put('vd_gone',gone); if(rd.open) readStory(list,i); else render()})}
});
/* A photo that will not load small is tried at full size, then left out. */
rd.addEventListener('error',e=>{const i=e.target; if(i.tagName!=='IMG') return; if(i.dataset.o&&i.src!==i.dataset.o&&!i.dataset.t){i.dataset.t=1; i.src=i.dataset.o} else (i.closest('figure')||i).remove()},true);
rd.addEventListener('close',()=>{
  const last=rg?.list[rg.i], dirty=rg?.dirty; rg=null; rd.firstElementChild.innerHTML=''; if(toastEl.innerHTML&&!cu.open) body.append(toastEl); hold=Date.now();
  if(cu.open) return; if(dirty||view==='saved') render(); drawWall(); if(last) Tiles.back(last)});
