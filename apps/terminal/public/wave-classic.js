(()=> {
const html=document.documentElement,report=location.pathname.endsWith('valuation-report.html'),local=report||location.pathname.endsWith('local-profile.html'),embed=local&&location.search.includes('card'),themes=['midnight','mint','ice'];
function read(k){try{return localStorage.getItem(k)}catch{}}
const pref='wave.classic.terminal.',get=k=>read(pref+k);
let mode=get('theme')||'midnight',glass=get('glass')!=='0',last=get('light')||'mint';
let bar;
function apply(t,g,save=true){
 mode=themes.includes(t)?t:'midnight';glass=g;
 if(mode!=='midnight')last=mode;
 html.dataset.wc=mode;html.dataset.glass=glass?'on':'off';
 if(save)try{for(const [k,v] of Object.entries({theme:mode,glass:+g,light:last}))localStorage.setItem(pref+k,v)}catch{}
 bar?.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.t?mode===el.dataset.t:glass));
 window.dispatchEvent(new CustomEvent('wave-appearance',{detail:mode}));
}
window.wcToggle=()=>apply(mode==='midnight'?last:'midnight',glass);
apply(mode,glass,false);
window.addEventListener('storage',e=>{if(e.key?.startsWith(pref))apply(get('theme'),get('glass')!=='0',false)});
function init(){
 if(!embed){
  bar=document.createElement('div');bar.id='wcSurface';bar.dir='ltr';
  bar.innerHTML='<div role="group" aria-label="Theme">'+themes.map(t=>'<button type="button" data-t="'+t+'"><i></i>'+t[0].toUpperCase()+t.slice(1)+'</button>').join('')+'</div><button type="button" class="wcGlass"><b></b>Glass</button>';
  bar.onclick=e=>{const el=e.target.closest('button');if(el)el.dataset.t?apply(el.dataset.t,glass):apply(mode,!glass)};
  if(report){document.body.classList.add('wcReport');window.wcRefreshReport=()=>document.body.prepend(bar)}
  if(local)document.body.prepend(bar);else document.querySelector('.app-body').before(bar);
  apply(mode,glass,false)
 }
 const scope=local?document.body:document.getElementById('mainContent');
 // Older terminal modules specify literal dark colors. Resolve these in the page only.
 const rgb=s=>s.match(/[\d.]+/g)?.map(Number)||[];
 const lum=([r,g,b])=>.2126*r+.7152*g+.0722*b;
 function map(el){
  if(!(el instanceof HTMLElement)||el.closest('#waveOverview,#wcSurface,video,canvas,svg,iframe,script,style,[hidden]'))return;
  const cs=getComputedStyle(el),bg=rgb(cs.backgroundColor),c=rgb(cs.color);
  if(bg.length>=3&&(bg[3]??1)>.45&&lum(bg)<85&&Math.max(...bg.slice(0,3))-Math.min(...bg.slice(0,3))<98){
    el.dataset.wcBg=lum(bg)>43?'two':'one';
  }
  if(cs.backgroundImage.startsWith('linear-gradient')&&!cs.backgroundImage.includes('url(')&&!el.matches('[class*="bar"],[class*="fill"],[class*="meter"]')&&el.innerText?.trim()&&cs.backgroundImage.match(/rgb[a]?\(\d+, \d+, \d+/g)?.every(s=>lum(rgb(s))<105))el.dataset.wcBg='grad';
  if(c.length<3||lum(c)<118||el.closest('button.primary,.primary,button[style*="background:#2"],[class*="heat-cell"]'))return;
  const [r,g,b]=c;
  el.dataset.wcInk=(g-r>45&&g>b+8)?'up':r-g>50?'dn':b-r>49?'accent':Math.min(r,g,b)>195?'main':'soft';
 }
 function sweep(root){
  if(html.dataset.wc==='midnight'||!root)return;
  if(!local&&!root.closest('.page.active')&&!root.matches('.page.active'))return;
  map(root);for(const c of root.querySelectorAll('*'))map(c)
 }
 let timer;
 const queue=new Set();
 function schedule(el){
  if(!el||html.dataset.wc==='midnight')return;
  queue.add(el);if(timer)return;
  timer=requestAnimationFrame(()=>{timer=0;for(const el of queue)if(el.isConnected&&!queue.has(el.parentElement))sweep(el);queue.clear()})
 }
 function refresh(){schedule(local?scope:scope.querySelector('.page.active'))}
 refresh();window.addEventListener('wave-appearance',refresh);
 new MutationObserver(ms=>{for(const m of ms){
  if(m.type==='attributes'){if(m.target.matches('.page.active'))schedule(m.target);continue}
  for(const n of m.addedNodes)if(n.nodeType===1)schedule(n)
 }}).observe(scope,{subtree:true,childList:true,attributes:true,attributeFilter:['class']})
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init()
})();
