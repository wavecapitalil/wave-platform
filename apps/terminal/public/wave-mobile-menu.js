// The original drawer owns visibility, language, routes and desktop state.
(() => {
  'use strict';
  const panel=document.querySelector('#navPanel'), mq=matchMedia('(max-width:800px)');
  if(!panel || typeof window.setNavVisible!=='function')return;
  const glyph={
    overview:'M3 10L12 3 21 10V21H15V14H9V21H3Z',
    macro:'M2 12H6L10 3 14 21 18 12H22',
    equities:'M5 20V12M2 14H8V18H2V14M12 16V3M9 6H15V12H9Z M19 21V8M17 11H21V17H17Z',
    crypto:'M12 2A10 10 0 1 1 11.99 2M8 7H14Q19 9 14 12H10H14Q20 15 14 17H8M10 5V19M13 5V7M13 17V19',
    tools:'M3 6H21M3 12H21M3 18H21M7 4V8M17 10V14M10 16V20',
    'research-desk':'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
    search:'M10 3A7 7 0 1 1 9.99 3M15 15L21 21',
    lock:'M15 3L21 9 17 10 13 15 13 19 5 11 9 11 14 7Z M9 15L3 21',
    pin:'M5 3H19V21L12 16L5 21Z',history:'M3 5V10H8M3 10A9 9 0 1 1 4 17M12 7V12L16 14',
    fold:'M3 4H21V20H3ZM14 4V20', close:'M5 5L19 19M5 19L19 5',
    person:'M12 3A4 4 0 1 1 11.99 3M4 21Q4 14 12 14T20 21',
    info:'M12 2A10 10 0 1 1 11.99 2M12 11V17M12 7V8',
    down:'M6 9L12 15L18 9', book:'M5 3H19V21H5ZM9 8H15M9 12H15M9 16H13'
  };
  const svg=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+(glyph[k]||glyph.book)+'"/></svg>';
  const root=document.createElement('div');
  root.id='wmDrawer';
  let ready=false, opened=false, compact=false, mode='', current='', group='', last='overview', touch;
  let list,input,fold,search,rail,groups,items,he;
  const tr=(a,b)=>he?a:b;
  const get=k=>{try{const a=JSON.parse(localStorage.getItem('wave.menu.'+k));if(Array.isArray(a))return a.filter(x=>typeof x==='string')}catch{}return []};
  const save=(k,a)=>{try{localStorage.setItem('wave.menu.'+k,JSON.stringify(a))}catch{}};
  let pins=get('pins'), recent=get('recent');
  function node(parent,cls,text,tag='div'){
    const el=document.createElement(tag);el.className=cls;if(text)el.textContent=text;parent.append(el);return el;
  }
  function button(parent,cls,label,ico,action,caption=false){
    const el=node(parent,cls,'','button');el.type='button';el.setAttribute('aria-label',label);el.title=label;
    if(ico)el.innerHTML=svg(ico);
    if(caption)node(el,'wmLabel',label,'span');
    el.onclick=action;return el;
  }
  function build(){
    he=document.documentElement.lang!=='en';
    root.dir=he?'rtl':'ltr';
    groups=Array.from(panel.querySelectorAll('.nav-content .nav-section')).map(s=>({
      id:s.querySelector('.nav-items').id.slice(6),name:s.querySelector('.nav-section-title span').textContent.trim()
    }));
    items=Array.from(panel.querySelectorAll('.nav-content [data-page]')).map(el=>({
      el,id:el.dataset.page,group:el.closest('.nav-items')?.id.slice(6),
      name:(el.querySelector('span:not(.nav-item-icon):not(.nav-item-badge)')||el).textContent.trim()
    }));
    const log=panel.querySelector('.nav-data-log');
    if(log)items.push({el:log,id:'data-log',name:log.textContent.trim()});
    const sourceItem=items.find(a=>a.id==='sources');
    if(sourceItem){
      sourceItem.name=tr('מקורות ומתודולוגיה','Sources & Methodology');
      items.push(items.splice(items.indexOf(sourceItem),1)[0]);
      for(const label of [sourceItem.el.querySelector('span:last-child'),document.querySelector('#page-sources .page-header-title')]){
        if(label&&label.textContent!==sourceItem.name)label.textContent=sourceItem.name;
      }
    }
    if(!groups.length||!items.length)return;
    root.replaceChildren();
    rail=node(root,'wmRail');
    fold=button(rail,'wmFold',tr('קיפול','Collapse'),'fold',()=>choose(!peek));
    for(const [key,title,icon] of [['pins',tr('מועדפים','Favorites'),'pin'],['recent',tr('אחרונים','Recent'),'history']]){
      const btn=button(rail,'',title,icon,()=>{mode=mode===key?'':key;input.value='';render()});btn.dataset.view=key;
    }
    button(rail,'wmExit',tr('סגירה','Close'),'close',()=>setNavVisible(false));
    const body=node(root,'wmBody'),top=node(body,'wmTop');
    const brand=button(top,'wmBrand',tr('הרחבת תפריט','Expand menu'),null,()=>choose(!compact&&!peek));
    brand.innerHTML='<svg viewBox="0 0 36 28" aria-hidden="true"><path d="M1 14Q7 2 14 12T28 12Q32 6 35 10M1 21Q7 9 14 19T28 19Q32 13 35 17"/></svg><span>WAVE CAPITAL</span>';
    search=node(body,'wmSearch');
    button(search,'',tr('חיפוש','Search'),'search',()=>{choose(false);input.focus()});
    input=node(search,'','', 'input'); input.type='search';input.placeholder=tr('חיפוש בטרמינל','Search Terminal');input.setAttribute('aria-label',input.placeholder);
    input.oninput=()=>{mode='';render()};
    list=node(body,'wmList');
    if(window.wavePalette)body.append(window.wavePalette);
    const footer=node(body,'wmBottom');
    const account=node(footer,'wmAccount','','a');account.href='local-profile.html';account.setAttribute('aria-label',tr('התיקים שלי','My portfolios'));account.innerHTML=svg('person');
    const title=node(account,'',tr('התיקים שלי','My portfolios'),'span');node(title,'',tr('פרופיל מקומי','Local profile'),'small');
    button(footer,'wmTinyExit',tr('סגירה','Close'),'close',()=>setNavVisible(false));
    if(!root.isConnected)panel.append(root);
    ready=true;
  }
  function row(parent,a){
    const line=node(parent,'wmLine');
    const link=button(line,'wmLink',a.name,null,()=>a.el.click(),true);
    if(current===a.id)link.setAttribute('aria-current','page');
    function mark(){
      const yes=pins.includes(a.id);
      pin.setAttribute('aria-pressed',String(yes));
      pin.title=(yes?tr('הסרה מהמועדפים','Unpin'):tr('הוספה למועדפים','Pin'))+' · '+a.name;
      pin.setAttribute('aria-label',pin.title);
    }
    const pin=button(line,'wmPin','','pin',()=>{
      pins=pins.includes(a.id)?pins.filter(id=>id!==a.id):[...pins,a.id];save('pins',pins);mark();
      if(mode==='pins')render();
    });mark();
  }
  function small(on){
    if(on)window.wavePalette?.collapse();
    compact=on;root.classList.toggle('wmSmall',on);mode='';input.value='';render();
    if(on&&!desktop)root.querySelector('.wmBrand').focus({preventScroll:true});
  }
  function render(){
    const q=input.value.trim().toLowerCase();
    list.replaceChildren();list.scrollTop=0;
    rail.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.view)));
    if(mode||q){
      const title=mode==='pins'?tr('מועדפים','Favorites'):mode?tr('אחרונים','Recent'):tr('תוצאות','Results');
      const found=q?items.filter(a=>(a.name+' '+a.id).toLowerCase().includes(q)):
        (mode==='pins'?pins:recent).map(id=>items.find(a=>a.id===id)).filter(Boolean);
      const head=node(list,'wmHead',title);
      button(head,'',tr('חזרה','Back'),'close',()=>{mode='';input.value='';render()});
      found.forEach(a=>row(list,a));
      if(!found.length)node(list,'wmEmpty',mode==='pins'?tr('לחיצה על סימנייה ליד עמוד תשמור אותו כאן','Tap a bookmark beside a page to save it here'):tr('אין תוצאות','No results'));
      return;
    }
    for(const g of groups){
      const section=node(list,'wmSection');
      const b=button(section,'wmGroup',g.name,g.id,()=>{
        if(compact){group=g.id;choose(false)}
        else{group=group===g.id?'':g.id;expand(true)}
      },true);
      b.insertAdjacentHTML('beforeend',svg('down'));b.dataset.key=g.id;
      const wrap=node(section,'wmWrap'), box=node(wrap,'wmBox');
      wrap.id='wm-'+g.id;b.setAttribute('aria-controls',wrap.id);
      items.filter(a=>a.group===g.id).forEach(a=>row(box,a));
    }
    for(const a of items.filter(a=>!a.group))button(list,'wmUtility',a.name,a.id==='sources'?'info':'book',()=>a.el.click(),true);
    expand(false);
  }
  function expand(animate){
    const old=list.querySelector('.wmGroup[aria-expanded=true]')?.getBoundingClientRect().top;
    let active;
    for(const b of list.querySelectorAll('.wmGroup')){
      const yes=b.dataset.key===group;
      b.setAttribute('aria-expanded',String(yes&&!compact));b.classList.toggle('wmOn',yes);
      b.nextElementSibling.inert=!yes||compact;
      if(yes)active=b;
    }
    if(!active)return;
    if(animate&&old!=null&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&active.animate){
      const dy=Math.max(-64,Math.min(64,old-active.getBoundingClientRect().top));
      const ink=node(active,'wmInk');
      ink.animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:230,easing:'ease-out'}).onfinish=()=>ink.remove();
    }
    const reveal=()=>{
      if(!active.isConnected||!active.classList.contains('wmOn'))return;
      const target=animate?active:active.parentNode.querySelector('[aria-current]')||active;
      const r=target.getBoundingClientRect(),s=list.getBoundingClientRect();
      if(r.top<s.top||r.bottom>s.bottom-(animate?50:0))list.scrollTop+=r.top-s.top-6;
    };
    requestAnimationFrame(reveal);setTimeout(reveal,265);
  }
  // Persist the desktop layout only. A hover preview never changes the content width.
  let slim=true,peek=false,enterTimer,leaveTimer,desktop;
  const pref='wave.desktop.menu.collapsed';
  try{slim=localStorage.getItem(pref)!=='false'}catch{}
  function layout(){
    panel.classList.toggle('wmSlim',desktop&&slim);
    small(desktop&&slim&&!peek);
    const title=peek?tr('נעילה במצב פתוח','Pin open'):tr('קיפול','Collapse');
    fold.title=title;fold.setAttribute('aria-label',title);
    if(desktop)fold.innerHTML=svg(peek?'lock':'fold');
  }
  function cancelTimers(){clearTimeout(enterTimer);clearTimeout(leaveTimer)}
  function choose(on){
    if(!desktop){small(on);return}
    cancelTimers();peek=false;slim=on;
    try{localStorage.setItem(pref,String(on))}catch{}
    layout();
  }
  function hidePeek(){
    cancelTimers();
    if(peek&&desktop){peek=false;layout()}
  }
  root.addEventListener('pointerenter',e=>{
    cancelTimers();
    if(desktop&&slim&&!peek&&e.pointerType==='mouse'){
      enterTimer=setTimeout(()=>{peek=true;layout()},250);
    }
  });
  root.addEventListener('pointerleave',()=>{
    cancelTimers();
    if(peek)leaveTimer=setTimeout(()=>{if(document.activeElement!==input)hidePeek()},240);
  });
  document.addEventListener('pointerdown',e=>{if(peek&&!panel.contains(e.target))hidePeek()});
  document.addEventListener('click',e=>{
    if(desktop&&ready&&e.target.closest('#terminalMenuButton,#navReopen')){
      e.preventDefault();e.stopPropagation();choose(!slim);
    }
  },true);
  function sync(){
    if(desktop!==!mq.matches){
      desktop=!mq.matches;cancelTimers();peek=false;opened=false;
      panel.classList.remove('wmSlim');
      panel.style.removeProperty('--wm-keyboard');
      if(!desktop){panel.classList.remove('wmReady');root.remove();ready=false;return}
    }
    if(panel.classList.contains('collapsed')){window.wavePalette?.collapse();opened=false;panel.style.removeProperty('--wm-keyboard');return}
    if(opened)return;
    if(!ready||he!==(document.documentElement.lang!=='en'))build();
    if(!ready)return;
    current=document.querySelector('.page.active')?.id.slice(5)||'welcome';
    group=items.find(a=>a.id===current)?.group||'';
    layout();panel.classList.add('wmReady');opened=true;
    if(!desktop&&document.activeElement?.matches(':focus-visible'))fold.focus({preventScroll:true});
  }
  if(window.visualViewport){
    const fit=()=>{
      if(!opened||!mq.matches)return;
      const vv=window.visualViewport;
      const covered=Math.max(0,innerHeight-vv.height-vv.offsetTop);
      panel.style.setProperty('--wm-keyboard',Math.min(covered,Math.max(0,innerHeight-335))+'px');
    };
    visualViewport.addEventListener('resize',fit);
    root.addEventListener('focusin',fit);
  }
  root.addEventListener('keydown',e=>{
    if(desktop){
      if(e.key==='Escape'){if(peek)hidePeek();else choose(true)}
      return;
    }
    if(e.key!=='Tab')return;
    const targets=Array.from(root.querySelectorAll('a,button,input')).filter(el=>el.getClientRects().length&&!el.closest('[inert]'));
    const first=targets[0],end=targets.at(-1);
    if((e.shiftKey&&e.target===first)||(!e.shiftKey&&e.target===end)){e.preventDefault();(e.shiftKey?end:first).focus()}
  });
  new MutationObserver(sync).observe(panel,{attributes:true,attributeFilter:['class']});
  mq.addEventListener('change',sync);
  // The original section labels are translated on DOMContentLoaded.
  if(document.readyState==='complete') sync();
  else document.addEventListener('DOMContentLoaded',sync,{once:true});
  const pageChanges=new MutationObserver(()=>{
    const id=document.querySelector('.page.active')?.id.slice(5);
    if(!id||id===last)return;
    last=id;
    if(desktop&&ready){
      current=id;group=items.find(a=>a.id===id)?.group||'';
      peek=false;cancelTimers();layout();
    }
    if(panel.querySelector('[data-page="'+CSS.escape(id)+'"]')||id==='data-log'){
      recent=[id,...recent.filter(x=>x!==id)].slice(0,8);save('recent',recent);
    }
  });
  document.querySelectorAll('#mainContent .page').forEach(el=>pageChanges.observe(el,{attributeFilter:['class']}));
  document.addEventListener('touchstart',e=>{
    touch=null;if(!mq.matches||e.touches.length!==1)return;
    const t=e.touches[0],rtl=document.documentElement.dir==='rtl';
    if(opened? !root.contains(e.target)||e.target.closest('input'): (rtl?innerWidth-t.clientX:t.clientX)>26||e.target.closest('input,textarea,canvas,dialog,svg,[role="dialog"]'))return;
    touch={x:t.clientX,y:t.clientY,sign:rtl?1:-1,was:opened};
  },{passive:true});
  document.addEventListener('touchend',e=>{
    const a=touch;touch=null;if(!a||e.touches.length||a.was!==opened||!mq.matches)return;
    const t=e.changedTouches[0],d=(t.clientX-a.x)*a.sign*(a.was?1:-1);
    if(d>65&&d>Math.abs(t.clientY-a.y)*2)setNavVisible(!a.was);
  },{passive:true});
})();
