// ── TOPIC → VERIFIED UNSPLASH PHOTO ──────────────────────
var PHOTOS = {
  housing:    ['1560518883-ce09059eeffa','1568605114967-8130f3a36994','1512917774080-9991f1c4c750'],
  fed:        ['1554768804-50c1e2b50a6e','1590283603385-17ffb3a7f29f'],
  trade:      ['1558618666-fcd25c85cd64','1494412519320-cd0b0f10c05a'],
  oil:        ['1504711434969-e33886168f5c','1578662996442-48f60103fc96'],
  gold:       ['1610375461246-83df859d849d'],
  crypto:     ['1518546305927-5a555bb7020d'],
  tech:       ['1526374965328-7f61d4dc18c5'],
  jobs:       ['1521737604893-d14cc237f11d','1497366216548-37526070297c'],
  geo:        ['1451187580459-43490279c0fa','1559027615-cd4628902d4a'],
  stocks:     ['1611974789855-9c2a0a7236a3','1590283603385-17ffb3a7f29f'],
};

function headlineToPhoto(headline){
  var h = headline.toLowerCase();
  var key =
    /hous|real estate|mortgage|home price|propert/.test(h) ? 'housing' :
    /fed|federal reserve|fomc|interest rate|powell/.test(h) ? 'fed' :
    /tariff|trade war|import|export|customs|shipping/.test(h) ? 'trade' :
    /oil|energy|opec|crude|wti|brent/.test(h)  ? 'oil' :
    /gold|silver|precious/.test(h)              ? 'gold' :
    /bitcoin|crypto|ethereum|blockchain/.test(h)? 'crypto' :
    /tech|chip|semiconductor|ai|software/.test(h)? 'tech' :
    /job|employ|payroll|labor/.test(h)          ? 'jobs' :
    /geopolit|war|conflict|sanction/.test(h)    ? 'geo' : 'stocks';
  var arr = PHOTOS[key];
  var id  = arr[Math.floor(Math.random() * arr.length)];
  return 'https://images.unsplash.com/photo-' + id + '?w=880&h=380&fit=crop&crop=entropy&q=85';
}

function storyImageUrl(story){
  var url = story && story.image_url;
  if(url && /^https:\/\//i.test(url)) return url;
  return '';
}

// ── CATALYST IMAGE ────────────────────────────────────────
function loadCatalystImage(topic){
  var imgEl    = document.getElementById('catalystImg');
  var genBadge = document.getElementById('catalystGenerating');

  imgEl.onload = null;
  imgEl.onerror = null;
  imgEl.classList.remove('loaded');

  var url = headlineToPhoto(topic);

  imgEl.onload  = function(){ imgEl.classList.add('loaded'); genBadge.classList.add('hidden'); };
  imgEl.onerror = function(){ genBadge.classList.add('hidden'); };
  genBadge.classList.remove('hidden');
  imgEl.src = url;
}

// ── LOAD NEWS ─────────────────────────────────────────────
// ── SIDEBAR: Economic Calendar ────────────────────────────────────────────────
async function loadCalendar(){
  try{
    var r = await fetch(API + '/api/econ-calendar');
    var events = await r.json();
    window.WaveHome?.receive("calendar", events);
    var ilNow = new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Jerusalem'}));
    var today = ilNow.toISOString().slice(0,10);
    document.getElementById('calDate').textContent = ilNow.toLocaleDateString('en-GB',{day:'numeric',month:'short'});

    var todayEvents = events.filter(function(e){
      return e.date && e.date.slice(0,10) === today && (e.impact==='High'||e.impact==='Medium');
    });
    if(!todayEvents.length){
      todayEvents = events.filter(function(e){ return e.date && e.date.slice(0,10) === today; }).slice(0,6);
    }
    if(!todayEvents.length){
      document.getElementById('calList').innerHTML = '<div style="color:#334155;font-size:11px;padding:4px 0">No major events today</div>';
      return;
    }
    todayEvents.sort(function(a,b){ return (a.date||'').localeCompare(b.date||''); });
    document.getElementById('calList').innerHTML = todayEvents.slice(0,7).map(function(e){
      var imp = (e.impact||'').toLowerCase();
      var t = e.date ? new Date(e.date).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Jerusalem'}) : '—';
      var actual = e.actual ? '<span style="color:#22c55e;font-size:10px;font-weight:700">'+e.actual+'</span>' : '';
      return '<div class="cal-row">'
        +'<div class="cal-impact '+imp+'"></div>'
        +'<div class="cal-time">'+t+'</div>'
        +'<div class="cal-title">'+e.title+'</div>'
        +(actual?'<div class="cal-actual">'+e.actual+'</div>':'')
        +'</div>';
    }).join('');
  }catch(e){}
}

// ── SIDEBAR: Sector Pulse ─────────────────────────────────────────────────────
async function loadSectorPulse(){
  var el = document.getElementById('sectorPulse');
  if(!el) return;
  try{
    var r = await fetch(API+'/api/sectors?t='+Date.now(), {cache:'no-store'});
    if(!r.ok) throw new Error('sectors '+r.status);
    var d = await r.json();
    window.WaveHome?.receive("sectors", d);
    var secs = (d.sectors||[]).filter(function(s){
      return s && typeof s.pct === 'number' && isFinite(s.pct);
    }).slice(0,8);
    if(!secs.length) throw new Error(d.error || 'empty sectors');
    var maxAbs = Math.max.apply(null, secs.map(function(s){ return Math.abs(s.pct); }).concat([0.1]));
    var SECTOR_NAMES = {XLK:'Technology',XLV:'Healthcare',XLF:'Financials',XLY:'Cons. Discr.',XLP:'Cons. Staples',XLE:'Energy',XLI:'Industrials',XLB:'Materials',XLRE:'Real Estate',XLU:'Utilities',XLC:'Comm. Services'};
    el.innerHTML = secs.map(function(s){
      var pct = s.pct;
      var w   = Math.round(Math.abs(pct)/maxAbs*100);
      var col = pct>=0?'#22c55e':'#ef4444';
      var sym = SECTOR_NAMES[s.symbol] || s.symbol;
      return '<div class="sector-bar-row">'
        +'<div class="sector-bar-label">'+sym+'</div>'
        +'<div class="sector-bar-track"><div class="sector-bar-fill" style="width:'+w+'%;background:'+col+'"></div></div>'
        +'<div class="sector-bar-pct" style="color:'+col+'">'+(pct>=0?'+':'')+pct.toFixed(1)+'%</div>'
        +'</div>';
    }).join('');
    if(window.WaveDataLog){
      var meta = d.meta || {};
      WaveDataLog.record('home:sector-pulse', {
        section: 'Home',
        metric: 'Sector pulse',
        source: meta.source || 'Yahoo Finance chart API regular session',
        pulledAt: meta.source_timestamp || meta.calculated_at || '',
        coverage: [d.session || '', (d.sectors||[]).map(function(s){ return s.symbol; }).join(' ')].filter(Boolean).join(' · '),
        notes: 'SPDR sector ETF regular-session price versus the prior completed session close. The home tile shows the eight largest moves. The latest session is kept when the market is closed. No sample values are substituted.',
        links: [{title: 'Yahoo Finance chart XLK', url: 'https://query1.finance.yahoo.com/v8/finance/chart/XLK?range=10d&interval=1d&includePrePost=false'}],
        skipSources: true
      });
    }
  }catch(e){
    if(window.WaveDataLog){
      WaveDataLog.record('home:sector-pulse', {
        section: 'Home',
        metric: 'Sector pulse',
        source: 'Yahoo Finance chart API regular session',
        notes: 'Sector request failed. Bars already on screen stay. No sample values are substituted. ' + (e && e.message ? e.message : ''),
        skipSources: true
      });
    }
    if(!el.querySelector('.sector-bar-row')){
      var label = (typeof t==='function') ? t('home.sectorUnavailable','Unavailable') : 'Unavailable';
      el.innerHTML = '<div style="color:#334155;font-size:11px" data-i18n="home.sectorUnavailable">'+label+'</div>';
    }
  }
}

// ── News Carousel ──────────────────────────────────────────
var _carouselStories=[];
var _homeNewsPayload=null;

function _esc(s){
  return String(s==null?'':s).replace(/[&<>"']/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
  });
}
function _cat(story){
  var cat = (story && story.category) || 'MARKETS';
  return /^[A-Z]+$/.test(cat) ? cat : 'MARKETS';
}
function _catalystKey(story){
  var key = story && story.catalyst_key;
  return /^[a-z]+$/.test(key||'') ? key : 'markets';
}
function _catalystLabel(story){
  var key = _catalystKey(story);
  var fallback = (story && story.catalyst) || 'Markets';
  return (typeof t==='function') ? t('home.catalyst.'+key, fallback) : fallback;
}
function _catalystMark(story){
  return {ai:'AI',index:'TAPE',gold:'GOLD',fed:'FED',macro:'DATA',oil:'OIL',geo:'GEO',earnings:'EPS',markets:'MKT'}[_catalystKey(story)] || 'MKT';
}
function _icon(key){
  var paths = {
    ai:'M4 16l4-5 3 3 5-7 4 4',
    index:'M4 14h4l2-5 3 8 2-3h5',
    gold:'M12 3l2.2 5.2H20l-4.4 3.4 1.7 5.4L12 14.8 6.7 17l1.7-5.4L4 8.2h5.8z',
    fed:'M4 10h16M7 10V7.5L12 5l5 2.5V10M7 18h2M11 18h2M15 18h2M7 10v8M17 10v8',
    macro:'M5 19V9M10 19V5M15 19v-7M20 19V8',
    oil:'M12 3s5 5 5 9a5 5 0 01-10 0c0-4 5-9 5-9z',
    geo:'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.8 3.8 5.8 3.8 9s-1.3 6.2-3.8 9c-2.5-2.8-3.8-5.8-3.8-9s1.3-6.2 3.8-9z',
    earnings:'M4 19V9M9 19V5M14 19v-6M19 19V8',
    markets:'M4 16l4.5-4.5 3 3L19 6'
  };
  var d = paths[key] || paths.markets;
  return '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="'+d+'"/></svg>';
}
function _kicker(story){
  return '<div class="home-catalyst-kicker"><span class="home-catalyst-icon">'+_icon(_catalystKey(story))+'</span><span class="wsj-cat wsj-cat-'+_cat(story)+'">'+_esc(_catalystLabel(story))+'</span></div>';
}

function _carouselGrad(cat){
  var G={
    'MACRO':'linear-gradient(140deg,rgba(37,99,235,.28) 0%,rgba(10,18,50,.75) 100%)',
    'MARKETS':'linear-gradient(140deg,rgba(22,163,74,.24) 0%,rgba(5,28,16,.8) 100%)',
    'EARNINGS':'linear-gradient(140deg,rgba(124,58,237,.26) 0%,rgba(28,8,60,.8) 100%)',
    'CRYPTO':'linear-gradient(140deg,rgba(234,88,12,.26) 0%,rgba(60,18,4,.8) 100%)',
    'GEO':'linear-gradient(140deg,rgba(220,38,38,.26) 0%,rgba(55,8,8,.8) 100%)',
    'TECH':'linear-gradient(140deg,rgba(14,165,233,.26) 0%,rgba(4,22,45,.8) 100%)',
    'ENERGY':'linear-gradient(140deg,rgba(245,158,11,.26) 0%,rgba(55,28,4,.8) 100%)'
  };
  return G[cat]||G['MARKETS'];
}

function _storyHero(story){
  var url = storyImageUrl(story);
  var img = url ? '<img id="arHeroImg" class="car-bg-img" alt="" src="'+_esc(url)+'" onload="this.classList.add(\'loaded\');if(this.parentNode)this.parentNode.classList.add(\'has-photo\')" onerror="this.remove()">' : '';
  return '<div class="home-catalyst-card ar-catalyst-hero" style="background:'+_carouselGrad(_cat(story))+'">'
    + img
    + '<div class="home-catalyst-watermark">'+_esc(_catalystMark(story))+'</div>'
    + '<div class="car-overlay"></div>'
    + '<div class="car-content">'+_kicker(story)+'</div>'
    + '</div>';
}

function _leadCard(story){
  var url = storyImageUrl(story);
  var img = url ? '<img class="car-bg-img" alt="" src="'+_esc(url)+'" onload="this.classList.add(\'loaded\');if(this.parentNode)this.parentNode.classList.add(\'has-photo\')" onerror="this.remove()">' : '';
  return '<article id="newsCarousel" class="car-card home-catalyst-card" style="background:'+_carouselGrad(_cat(story))+'" onclick="openArticleReader(0)">'
    + img
    + '<div class="home-catalyst-watermark">'+_esc(_catalystMark(story))+'</div>'
    + '<div class="car-overlay"></div>'
    + '<div class="car-content">'
    + _kicker(story)
    + '<div class="car-headline">'+_esc(story.title)+'</div>'
    + (story.desc ? '<div class="car-excerpt">'+_esc(story.desc)+'</div>' : '')
    + '<div class="car-foot"><span class="wsj-src">'+_esc(story.source||'')+'</span></div>'
    + '</div></article>';
}

function _secCard(story, idx){
  return '<div class="news-sec-card" onclick="openArticleReader('+idx+')">'
    + '<div class="news-sec-meta"><span class="wsj-cat wsj-cat-'+_cat(story)+'">'+_esc(_cat(story))+'</span><span class="wsj-src">'+_esc(story.source||'')+'</span></div>'
    + '<div class="news-sec-headline">'+_esc(story.title)+'</div>'
    + '</div>';
}

function _renderHomeNews(d){
  var stories = ((d && d.stories) || []).slice(0,5);
  var el = document.getElementById('newsList');
  if(!el) return;
  if(!stories.length){
    if(_carouselStories.length) return;
    el.innerHTML = '<div style="color:#334155;font-size:12px;padding:20px 0">'+_esc((typeof t==='function')?t('home.newsEmpty','No fresh headlines'):'No fresh headlines')+'</div>';
    return;
  }
  _carouselStories = stories;
  var rest = stories.slice(1);
  el.innerHTML = _leadCard(stories[0]) + (rest.length ? '<div class="news-secondary-grid">'+rest.map(function(s,i){return _secCard(s, i+1);}).join('')+'</div>' : '');
  if(window.WaveDataLog){
    var lead = stories[0];
    var links = (d.sources||[]).filter(function(l){return l && l.url;});
    if(lead && /^https?:\/\//.test(lead.link||'')) links = [{title:(lead.source?lead.source+': ':'')+lead.title, url:lead.link}].concat(links);
    var meta = d.meta || {};
    WaveDataLog.record('home:news', {
      section:'Home',
      metric:'Markets Intelligence',
      source:d.source || meta.source || 'Public financial RSS',
      pulledAt:meta.calculated_at || d.updated_at || '',
      coverage:(d.session_date||'')+' · '+stories.length+' stories',
      notes:d.ranking || '',
      links:links
    });
  }
}

async function loadNews(){
  try{
    var r = await fetch(API+'/api/top-stories?t='+Date.now(), {cache:'no-store'});
    var d = await r.json();
    if(!d.stories || !d.stories.length){
      var wire = await fetch(API+'/api/news?t='+Date.now(), {cache:'no-store'});
      var raw = await wire.json();
      if(raw.stories && raw.stories.length){
        d = raw;
        d.ranking = d.ranking || 'Catalyst snapshot was empty. Showing the public wire in feed order.';
        d.source = d.source || 'Public RSS wire';
      }
    }
    if((!d.stories || !d.stories.length) && _homeNewsPayload && (_homeNewsPayload.stories||[]).length) return;
    _homeNewsPayload = d;
    window.WaveHome?.receive("news", d);
    _renderHomeNews(d);
  }catch(e){console.error('loadNews:', e);}
}

var _newsLangHook = window.onLangChange;
window.onLangChange = function(lang){
  if(_homeNewsPayload) _renderHomeNews(_homeNewsPayload);
  if(typeof _newsLangHook==='function'){
    try { _newsLangHook(lang); } catch(e){}
  }
};
if(window.MutationObserver){
  new MutationObserver(function(){
    if(_homeNewsPayload) _renderHomeNews(_homeNewsPayload);
  }).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
}

// ── ARTICLE READER ───────────────────────────────────────
var _arStoryIndex = null;

function _openStoryArticle(idx){
  openArticleReader(idx);
}

function openArticleFromStory(story){
  // Open article reader from any story object — not tied to _carouselStories
  document.getElementById('articleOverlay').style.display = 'block';
  document.body.style.overflow = 'hidden';
  var arContent = document.getElementById('arContent');
  var cat = story.category || 'MARKETS';
  var catColor = {MACRO:'#f59e0b',MARKETS:'#4a9eff',EARNINGS:'#22c55e',CRYPTO:'#a78bfa',GEO:'#fb923c',TECH:'#38bdf8',ENERGY:'#f59e0b'}[cat]||'#4a9eff';
  arContent.innerHTML =
    _storyHero(story)
    +'<div class="ar-body">'
    +'<span class="ar-cat-pill wsj-cat wsj-cat-'+cat+'" style="margin-bottom:14px">'+cat+'</span>'
    +'<div class="ar-headline">'+story.title+'</div>'
    +'<div class="ar-meta">'
    +'<span class="ar-byline">Wave Capital Intelligence</span>'
    +'<span class="ar-meta-sep">·</span>'
    +'<span>'+(story.source||'News')+'</span>'
    +'</div>'
    +'<div id="arArticleBody">'
    +'<div class="ar-loading"><div class="ar-loading-spinner"></div><div style="font-size:13px">Generating article…</div><div style="font-size:10px;margin-top:6px;color:#1e293b">Gathering sources across Bloomberg, CNBC, Reuters</div></div>'
    +'</div>'
    +'</div>';
  _fetchArticle(story);
}

function openArticleReader(idx){
  _arStoryIndex = idx;
  var s = _carouselStories[idx];
  if(!s) return;
  document.getElementById('articleOverlay').style.display = 'block';
  document.body.style.overflow = 'hidden';
  var arContent = document.getElementById('arContent');
  var cat = s.category || 'MARKETS';
  var catColor = {MACRO:'#f59e0b',MARKETS:'#4a9eff',EARNINGS:'#22c55e',CRYPTO:'#a78bfa',GEO:'#fb923c',TECH:'#38bdf8',ENERGY:'#f59e0b'}[cat]||'#4a9eff';
  arContent.innerHTML =
    _storyHero(s)
    +'<div class="ar-body">'
    +'<span class="ar-cat-pill wsj-cat wsj-cat-'+cat+'" style="margin-bottom:14px">'+cat+'</span>'
    +'<div class="ar-headline">'+s.title+'</div>'
    +'<div class="ar-meta">'
    +'<span class="ar-byline">Wave Capital Intelligence</span>'
    +'<span class="ar-meta-sep">·</span>'
    +'<span>'+_newsTimeAgo(s.pub)+'</span>'
    +'<span class="ar-meta-sep">·</span>'
    +'<span>'+s.source+'</span>'
    +'</div>'
    +'<div id="arArticleBody">'
    +'<div class="ar-loading"><div class="ar-loading-spinner"></div><div style="font-size:13px">Generating article…</div><div style="font-size:10px;margin-top:6px;color:#1e293b">Gathering sources across Bloomberg, CNBC, Reuters</div></div>'
    +'</div>'
    +'</div>';
  // Fetch generated article
  _fetchArticle(s);
}

function closeArticleReader(){
  document.getElementById('articleOverlay').style.display = 'none';
  document.body.style.overflow = '';
}

async function _fetchArticle(s){
  var body = document.getElementById('arArticleBody');
  if(!body) return;
  try{
    var d;
    if(s.id){
      // Pre-generated top story — read the already-written article + image
      // from the archive instead of paying for a second LLM call.
      var r = await fetch(API+'/api/blog/article/'+s.id);
      d = await r.json();
    } else {
      var params = new URLSearchParams({url: s.link||'', title: s.title||'', source: s.source||'', desc: s.desc||''});
      var r2 = await fetch(API+'/api/article?'+params.toString());
      d = await r2.json();
    }
    if(d.error || !d.body){ _articleFallback(s); return; }
    _renderArticle(d, !!(s.id || s.image_url));
  }catch(e){
    _articleFallback(s);
  }
}

// Hero image failed to load: drop the frame (no empty box with a broken-image icon) and keep the text clear of Close.
function _arHeroFail(img){
  var wrap = img.parentNode, next = wrap && wrap.nextElementSibling;
  if(wrap) wrap.style.display = 'none';
  if(next) next.style.marginTop = '72px';
}

// The full article isn't available (e.g. the edge API has no article route): show the wire summary and a
// clean link to the original story instead of a raw error code.
function _articleFallback(s){
  var body = document.getElementById('arArticleBody');
  if(!body) return;
  var he = (typeof getLang === 'function' ? getLang() : 'en') === 'he';
  var src = s.source || (he ? 'המקור' : 'the source');
  var link = /^https?:\/\//i.test(s.link || '') ? s.link : '';
  body.innerHTML = '';
  var desc = String(s.desc || '').replace(/<[^>]*>/g, '').trim();
  if(desc){
    var lead = document.createElement('div');
    lead.className = 'ar-lead'; lead.textContent = desc;
    body.appendChild(lead);
  }
  if(link){
    var a = document.createElement('a');
    a.className = 'ar-source-link'; a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.textContent = (he ? 'לכתבה המלאה ב-' : 'Read the full story on ') + src + ' ↗';
    body.appendChild(a);
  } else if(!desc){
    var p = document.createElement('div');
    p.style.cssText = 'padding:24px 0;color:#94a3b8;font-size:14px';
    p.textContent = he ? 'הכתבה המלאה אינה זמינה כרגע.' : 'The full story is not available right now.';
    body.appendChild(p);
  }
}

function _renderArticle(d, keepImage){
  var body = document.getElementById('arArticleBody');
  if(!body) return;
  var refsHtml = '';
  WaveSources.record('article:'+(d.title||'latest'), 'Article — '+(d.title||'Sources'), '',
    (d.sources||[]).map(function(ref){return {title:(ref.title||'')+' · '+(ref.source||''),url:ref.url};}));
  // Convert simple markdown to HTML
  var content = (d.body||'').replace(/^### (.+)$/gm,'<h3>$1</h3>').replace(/^## (.+)$/gm,'<h3>$1</h3>').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\n\n/g,'</p><p>').replace(/^> (.+)$/gm,'<blockquote>$1</blockquote>');
  body.innerHTML =
    (d.lead ? '<div class="ar-lead">'+d.lead+'</div>' : '')
    +'<div class="ar-content"><p>'+content+'</p></div>'
    +refsHtml;
}

