/* US macro overview. Closed cards intentionally contain headline data only. */
(function(){
  'use strict';
  var state={series:[],histories:{},components:{},breakdownRegistry:null,breakdowns:{},generation:0}, opener=null, selected=null, registryPromise=null;
  function he(){return document.documentElement.lang==='he'||localStorage.getItem('wc_lang')==='he';}
  function t(en,heb){return he()?heb:en;}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function num(n){return typeof n==='number'&&Number.isFinite(n)?n.toLocaleString(he()?'he-IL':'en-US',{maximumFractionDigits:3}):'—';}
  function status(s){return ({publication_unavailable:t('Official period not published','הנתון לתקופה לא פורסם רשמית'),latest_available:t('Latest available observation','התצפית האחרונה הזמינה'),release_overdue:t('Expected release overdue','מועד הפרסום הצפוי חלף'),schedule_unavailable:t('Release schedule unavailable','לוח פרסומים לא זמין'),fetch_failed:t('Fetch failed · retained data if available','המשיכה נכשלה · נתונים קודמים אם זמינים'),loading:t('Loading','טוען'),unavailable:t('Unavailable','לא זמין'),license_unverified:t('License unverified','רישיון לא אומת'),stale:t('Stale','לא מעודכן'),partial:t('Incomplete components','רכיבים חסרים'),unreconciled:t('Components do not reconcile','הרכיבים אינם מתיישבים'),current_vintage:t('Revised history','היסטוריה מעודכנת')})[s]||s;}
  function latest(s){return s.releases.length?s.releases[s.releases.length-1]:null;}
  var chartId=0;
  function precise(n){return typeof n==='number'&&Number.isFinite(n)?String(n):'—';}
  function readable(n,unit){
    if(typeof n!=='number'||!Number.isFinite(n))return '—';
    if(n===0)return '0';
    // Small nonzero changes must never be displayed as zero. This formatter does not rescale units.
    var options=Math.abs(n)<.001?{maximumSignificantDigits:3}:{maximumFractionDigits:3};
    return n.toLocaleString('en-US',options).replace('-', '−');
  }
  function formatFixed(n,digits){
    if(typeof n!=='number'||!Number.isFinite(n))return '—';
    return n.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits,useGrouping:false}).replace('-','−');
  }
  // Display-only. Stored JOLTS observations stay in thousand openings.
  function millionUnit(){
    if(typeof window.t==='function'){
      var label=window.t('macro.unit.million');
      if(label&&label!=='macro.unit.million')return label;
    }
    return t('million','מיליון');
  }
  function joltsOpenings(s){return !!(s&&s.id==='jolts');}
  function chartView(s){return joltsOpenings(s)?{divisor:1000,digits:1,unit:millionUnit()}:null;}
  function shownUnit(s){var view=chartView(s);return view?view.unit:s.unit;}
  function shownNumber(n,s){
    var view=chartView(s);
    if(!view)return num(n);
    return typeof n==='number'&&Number.isFinite(n)?formatFixed(n/view.divisor,view.digits):'—';
  }
  // Readout figures always use a dot decimal and no grouping, including in Hebrew.
  function readoutNumber(n){
    if(typeof n!=='number'||!Number.isFinite(n))return '—';
    if(n===0)return '0';
    var options=Math.abs(n)<.001?{maximumSignificantDigits:3,useGrouping:false}:{maximumFractionDigits:3,useGrouping:false};
    return n.toLocaleString('en-US',options).replace('-','−');
  }
  function readoutWhen(iso,frequency){
    var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso||''));
    if(!m)return '—';
    return frequency==='weekly'?m[3]+'/'+m[2]+'/'+m[1]:m[1]+'/'+m[2];
  }
  function chartScale(values){
    var low=Math.min(0,...values),high=Math.max(0,...values),span=high-low||1;
    var rough=span/4,power=Math.pow(10,Math.floor(Math.log10(rough)));
    var step=[1,2,2.5,5,10].find(function(n){return n*power>=rough;})*power;
    var first=Math.floor(low/step),last=Math.ceil(high/step);
    if(first===last)last=first+1;
    var ticks=Array.from({length:last-first+1},function(_,i){return Number(((first+i)*step).toPrecision(12));});
    return {min:ticks[0],max:ticks[ticks.length-1],ticks:ticks};
  }
  function textWidth(text,font){
    var w=0;
    for(var i=0;i<text.length;i++){
      var ch=text.charAt(i);
      w+=(ch===','||ch==='.'||ch===' '||ch==='−'||ch==='-'||ch==='+')?font*0.4:font*0.62;
    }
    return Math.ceil(w);
  }
  var YEAR_MS=365.25*86400000;
  // Canonical when the catalogue sends higherIsBetter. The local map covers the deployed API until that field is published.
  var HIGHER_IS_BETTER={cpi:false,pce:false,core_cpi:false,industrial:true,gdp:true,retail:true,ism_manufacturing:true,ism_services:true,nfp:true,unemployment:false,claims:false,jolts:true,wages:'neutral'};
  function direction(s){
    var flag=s&&s.higherIsBetter;
    if(flag===true||flag===false||flag==='neutral')return flag;
    if(s&&Object.prototype.hasOwnProperty.call(HIGHER_IS_BETTER,s.id))return HIGHER_IS_BETTER[s.id];
    return 'neutral';
  }
  function averageTone(delta,higherIsBetter){
    if(higherIsBetter!==true&&higherIsBetter!==false)return 'neutral';
    if(typeof delta!=='number'||!Number.isFinite(delta)||delta===0)return 'neutral';
    return (higherIsBetter===true?delta>0:delta<0)?'favorable':'unfavorable';
  }
  function trailingAverage(points,years){
    years=years||3;
    var rows=(points||[]).filter(function(p){return p&&typeof p.value==='number'&&Number.isFinite(p.value)&&Number.isFinite(Date.parse(p.period));}).slice().sort(function(a,b){return a.period<b.period?-1:a.period>b.period?1:0;});
    if(rows.length<2)return null;
    var latestMs=Date.parse(rows[rows.length-1].period),start=new Date(latestMs);
    start.setUTCFullYear(start.getUTCFullYear()-years);
    var startMs=start.getTime(),reaches=rows.some(function(p){return Date.parse(p.period)<=startMs;});
    var windowRows=rows.filter(function(p){var ms=Date.parse(p.period);return ms>startMs&&ms<=latestMs;});
    if(windowRows.length<2){windowRows=rows;reaches=false;}
    var sum=0;windowRows.forEach(function(p){sum+=p.value;});
    var mean=sum/windowRows.length,sq=0;
    windowRows.forEach(function(p){var d=p.value-mean;sq+=d*d;});
    var earliestMs=Date.parse(windowRows[0].period),spanYears=(latestMs-earliestMs)/YEAR_MS,full=reaches||spanYears>=years-0.3,windowKey;
    if(full)windowKey=years+'Y';
    else if(spanYears<0.75)windowKey=Math.max(1,Math.round(spanYears*12))+'M';
    else windowKey=Math.max(1,Math.round(spanYears))+'Y';
    return {value:mean,stdev:Math.sqrt(sq/(windowRows.length-1)),latest:rows[rows.length-1].value,count:windowRows.length,from:windowRows[0].period,to:rows[rows.length-1].period,full:full,windowKey:windowKey,spanYears:spanYears};
  }
  function phrase(key,en,heb,vars){
    var template;
    if(typeof window.t==='function'){var got=window.t(key,en);template=(he()&&(got===en||got===key))?heb:got;}
    else template=he()?heb:en;
    if(vars)Object.keys(vars).forEach(function(k){template=template.split('{'+k+'}').join(String(vars[k]));});
    return template;
  }
  function windowPhrase(stat){
    var m=String(stat.windowKey||'').match(/^(\d+)([YM])$/);
    if(!m)return stat.windowKey||'';
    if(m[2]==='M')return phrase('macro.avgWindowM','{n}M avg','ממוצע {n} ח׳',{n:m[1]});
    return phrase('macro.avgWindowY','{n}Y avg','ממוצע {n} שנ׳',{n:m[1]});
  }
  function averageTooltip(stat){
    var vars={n:stat.count,from:stat.from,to:stat.to};
    return stat.full
      ? phrase('macro.avgTip','Arithmetic mean of {n} observations from {from} to {to}. The latest observation is included.','ממוצע חשבוני של {n} תצפיות מ-{from} עד {to}. הנתון האחרון כלול.',vars)
      : phrase('macro.avgTipShort','Fewer than 3 years of history are available. Arithmetic mean of {n} observations from {from} to {to}.','זמינות פחות מ-3 שנות היסטוריה. ממוצע חשבוני של {n} תצפיות מ-{from} עד {to}.',vars);
  }
  function averageBadge(stat,higherIsBetter,unit,view){
    if(!stat)return '';
    function fmt(n){return view?formatFixed(n/view.divisor,view.digits):readable(n,unit);}
    function fmtSigned(n){var text=fmt(n);return typeof n==='number'&&n>0&&text.charAt(0)!=='+'?'+'+text:text;}
    var delta=stat.latest-stat.value,tone=averageTone(delta,higherIsBetter);
    var text=phrase('macro.avgBadge','{delta} vs {window}','{delta} מול {window}',{delta:fmtSigned(delta),window:windowPhrase(stat)});
    return '<span class="macro-avg-badge macro-avg-'+tone+'" dir="ltr" title="'+esc(averageTooltip(stat))+'">'+esc(text)+'</span>';
  }
  function chart(points,expanded,unit,comparison,fifth,sixth,seventh){
    var view=null,stat=null,frequency='monthly';
    [fifth,sixth,seventh].forEach(function(arg){
      if(typeof arg==='string'&&arg)frequency=arg;
      else if(arg&&typeof arg.divisor==='number')view=arg;
      else if(arg&&arg.windowKey)stat=arg;
    });
    if(!view&&unit==='thousand openings')view={divisor:1000,digits:1,unit:millionUnit()};
    if(!points.length)return '<div class="macro-empty">—</div>';
    var mark=stat&&typeof stat.value==='number'&&Number.isFinite(stat.value)?stat:null;
    var tagFont=expanded?11:8,tagH=expanded?16:12,tagPadX=expanded?5:3;
    var markLabel=mark?(view?formatFixed(mark.value/view.divisor,view.digits):readable(mark.value,unit)):'';
    var tagW=mark?textWidth(markLabel,tagFont)+tagPadX*2:0;
    var w=expanded?Math.max(280,Math.min(760,window.innerWidth<600?window.innerWidth-24:window.innerWidth*.94-48)):210,h=expanded?280:58,left=expanded?Math.max(92,tagW+12):mark?Math.max(tagW+8,28):5,right=expanded?25:5,top=expanded?28:5,bottom=expanded?60:5;
    var values=points.flatMap(function(p){return [p.value,p.consensus].filter(function(v){return typeof v==='number'&&Number.isFinite(v);});});
    if(!values.length)return '<div class="macro-empty">—</div>';
    var scale=chartScale(values),min=scale.min,max=scale.max;
    var start=Date.parse(points[0].period),end=Date.parse(points[points.length-1].period);
    var step=points.length>1?Math.min.apply(null,points.slice(1).map(function(p,i){return Date.parse(p.period)-Date.parse(points[i].period);})):86400000;
    step=Math.max(86400000,step);
    var span=end-start+step,barWidth=Math.max(.7,Math.min(expanded?30:12,step/span*(w-left-right)*.72));
    function x(p){return left+(Date.parse(p.period)-start+step/2)/span*(w-left-right);}
    function y(v){return top+(max-v)/(max-min)*(h-top-bottom);}
    function axisValue(v){return view?formatFixed(v/view.divisor,view.digits):String(v).replace('-','−');}
    function tipNumber(v){return view?(typeof v==='number'&&Number.isFinite(v)?formatFixed(v/view.divisor,view.digits):'—'):readable(v,unit);}
    var unitLabel=view&&view.unit?view.unit:unit;
    function period(p){return p.replace(/-/g,'/');}
    var ay=mark?y(mark.value):0,tagCenter=mark?Math.max(tagH/2+1,Math.min(h-tagH/2-1,ay)):0,tagTop=tagCenter-tagH/2,tagBottom=tagCenter+tagH/2;
    function hideTick(v){if(!mark||!expanded)return false;var ty=y(v);return ty+6>tagTop-2&&ty-8<tagBottom+2;}
    var axes='';
    if(expanded){
      scale.ticks.forEach(function(v){var ty=y(v);axes+='<line data-tick="'+v+'" x1="'+left+'" x2="'+(w-right)+'" y1="'+ty+'" y2="'+ty+'" stroke="#334155"/>'+(hideTick(v)?'':'<text class="macro-axis-tick" x="'+(left-8)+'" y="'+(ty+4)+'" text-anchor="end">'+esc(axisValue(v))+'</text>');});
      var tickCount=Math.min(points.length,5,Math.max(2,Math.floor((w-left-right)*(end-start)/span/(comparison?120:100))+1));
      Array.from({length:tickCount},function(_,i){return tickCount===1?0:Math.round(i*(points.length-1)/(tickCount-1));}).forEach(function(i){axes+='<text class="macro-axis-period" x="'+x(points[i])+'" y="'+(h-36)+'" text-anchor="'+(i===0?'start':i===points.length-1?'end':'middle')+'">'+period(points[i].period.slice(0,comparison?10:7))+'</text>';});
      axes+='<text x="'+left+'" y="14" text-anchor="start">'+esc(unitLabel)+'</text><text x="'+(w/2)+'" y="'+(h-8)+'" text-anchor="middle">'+(comparison?t('Release date (YYYY/MM/DD)','תאריך פרסום (YYYY/MM/DD)'):t('Reference period (YYYY/MM)','תקופת ייחוס (YYYY/MM)'))+'</text>';
    }
    function label(p){
      if(p.tooltip)return p.tooltip;
      var when=readoutWhen(p.reference_period||p.period,frequency);
      var text=typeof p.value!=='number'||!Number.isFinite(p.value)?'—':(view?formatFixed(p.value/view.divisor,view.digits):readoutNumber(p.value));
      return when+' · '+text+(unitLabel?' '+unitLabel:'');
    }
    var baseline='<line class="macro-zero" x1="'+left+'" x2="'+(w-right)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#cbd5e1" stroke-width="1.5"/>';
    var bars=points.map(function(p,i){if(typeof p.value!=='number'||!Number.isFinite(p.value))return '';var height=Math.abs(y(p.value)-y(0));return '<rect class="macro-column '+(p.value<0?'negative':'positive')+'" data-index="'+i+'" data-value="'+p.value+'" x="'+(x(p)-barWidth/2)+'" y="'+(p.value<0?y(0):y(p.value))+'" width="'+barWidth+'" height="'+height+'" fill="'+(p.value<0?'#fbbf24':'#67e8f9')+'"><title>'+esc(label(p))+'</title></rect>';}).join('');
    var dots=points.filter(function(p){return typeof p.consensus==='number'&&Number.isFinite(p.consensus);}).map(function(p){return '<circle class="macro-consensus-dot" aria-label="'+esc(p.tooltip)+'" cx="'+x(p)+'" cy="'+y(p.consensus)+'" r="'+(expanded?5:3)+'" fill="#f472b6" stroke="#0b1526" stroke-width="1.5"><title>'+esc(p.tooltip)+'</title></circle>';}).join('');
    var avg='';
    if(mark){
      var tagRight=left-4,tagX=tagRight-tagW,tip=esc(windowPhrase(mark)+' '+markLabel+'. '+averageTooltip(mark));
      avg='<line class="macro-avg-line" data-avg="'+mark.value+'" data-window="'+esc(mark.windowKey)+'" x1="'+tagRight+'" x2="'+(w-right)+'" y1="'+ay+'" y2="'+ay+'" stroke="#ffffff" stroke-width="2" fill="none"><title>'+tip+'</title></line><g class="macro-avg-tag"><title>'+tip+'</title><rect x="'+tagX+'" y="'+tagTop+'" width="'+tagW+'" height="'+tagH+'" rx="2" fill="#ffffff"/><text x="'+(tagRight-tagPadX)+'" y="'+tagCenter+'" text-anchor="end" dominant-baseline="middle" fill="#0b1526" font-size="'+tagFont+'" font-weight="700">'+esc(markLabel)+'</text></g>';
    }
    var id='macro-chart-readout-'+(++chartId);
    var readings=points.map(function(p){return {x:x(p),w:barWidth,value:typeof p.value==='number'&&Number.isFinite(p.value)?p.value:null,label:label(p)};});
    var latestLabel=readings.reduce(function(carry,p){return p.value!==null?p.label:carry;},readings.length?readings[0].label:'');
    var hint=t('Click or tap a bar to pin its period and value. Click it again or empty chart space to clear.','הקישו על עמודה כדי להציג תקופה וערך. הקישו שוב או על שטח ריק כדי לנקות.');
    var avgNote=mark?' · '+windowPhrase(mark)+' '+markLabel:'';
    return '<div class="macro-chart'+(expanded?' expanded':'')+'"><svg dir="ltr" style="direction:ltr" viewBox="0 0 '+w+' '+h+'" role="group" '+(expanded?'tabindex="0" ':'')+'data-readings="'+esc(JSON.stringify(readings))+'" aria-describedby="'+id+'" aria-label="'+esc(t('Column chart','גרף עמודות')+' · '+unitLabel+avgNote+' · '+hint)+'">'+axes+baseline+bars+dots+avg+'</svg><div id="'+id+'" class="macro-chart-readout" dir="ltr" role="status" aria-live="polite" aria-atomic="true" data-hint="'+esc(hint)+'">'+esc(latestLabel)+'</div></div>';
  }
  function bindCharts(host){
    host.querySelectorAll('.macro-chart svg').forEach(function(svg){
      var readings=JSON.parse(svg.dataset.readings),selected=null,output=svg.nextElementSibling;
      function latest(){for(var i=readings.length-1;i>=0;i--)if(readings[i].value!==null)return i;return readings.length?readings.length-1:0;}
      function paint(){
        var i=selected==null?latest():selected;
        if(output)output.textContent=readings[i]?readings[i].label:'';
        svg.querySelectorAll('.macro-column').forEach(function(bar){bar.classList.toggle('is-selected',selected!==null&&Number(bar.dataset.index)===selected);});
        svg.parentElement.classList.toggle('inspecting',selected!==null);
      }
      function hit(e){
        var t=e.target&&e.target.closest?e.target:null;
        if(t){
          var column=t.closest('.macro-column');
          if(column)return Number(column.dataset.index);
          var dot=t.closest('.macro-consensus-dot');
          if(dot){
            var cx=Number(dot.getAttribute('cx')),nearest=0;
            readings.forEach(function(p,i){if(Math.abs(p.x-cx)<Math.abs(readings[nearest].x-cx))nearest=i;});
            return nearest;
          }
        }
        var box=svg.getBoundingClientRect();
        if(!box.width)return null;
        var x=(e.clientX-box.left)/box.width*svg.viewBox.baseVal.width,best=null,dist=Infinity;
        readings.forEach(function(p,i){
          if(p.value===null)return;
          var d=Math.abs(p.x-x);
          if(d<=(p.w||0)/2+3&&d<dist){best=i;dist=d;}
        });
        return best;
      }
      svg.addEventListener('click',function(e){
        var index=hit(e);
        if(index==null){selected=null;paint();return;}
        e.preventDefault();e.stopPropagation();
        selected=selected===index?null:index;
        paint();
      });
      svg.addEventListener('keydown',function(e){
        if(e.key==='Escape'&&selected!==null){e.preventDefault();e.stopPropagation();selected=null;paint();return;}
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();
        var i=selected==null?latest():selected;
        selected=e.key==='Home'?0:e.key==='End'?readings.length-1:Math.max(0,Math.min(readings.length-1,i+(e.key==='ArrowLeft'?-1:1)));
        paint();
      });
      paint();
    });
  }

  var TZ_KEYS=['wc-tz','wc_tz','wc-timezone','wc_timezone'];
  function validZone(zone){try{new Intl.DateTimeFormat('en',{timeZone:zone});return true;}catch(e){return false;}}
  function userZone(){
    if(window.WaveTime&&typeof window.WaveTime.zone==='function')return window.WaveTime.zone();
    try{for(var i=0;i<TZ_KEYS.length;i++){var zone=localStorage.getItem(TZ_KEYS[i]);if(zone&&validZone(zone))return zone;}}catch(e){}
    try{var browser=Intl.DateTimeFormat().resolvedOptions().timeZone;if(validZone(browser))return browser;}catch(e){}
    return 'UTC';
  }
  function releaseTime(stamp){
    if(!stamp||!Number.isFinite(Date.parse(stamp)))return t('Unavailable','לא זמין');
    if(window.WaveTime&&typeof window.WaveTime.format==='function')return window.WaveTime.format(stamp,{locale:he()?'he-IL':'en-GB'});
    return new Intl.DateTimeFormat(he()?'he-IL':'en-GB',{timeZone:userZone(),year:'numeric',month:'short',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(stamp));
  }
  function formatDay(iso,monthOnly){
    var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));
    if(!m)return String(iso||'');
    var opts={timeZone:'UTC',year:'numeric',month:'short'};
    if(!monthOnly)opts.day='2-digit';
    return new Intl.DateTimeFormat(he()?'he-IL':'en-GB',opts).format(new Date(Date.UTC(+m[1],+m[2]-1,+m[3],12)));
  }
  function formatPeriod(period,frequency){
    var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(period||''));
    if(!m)return String(period||'—');
    if(frequency==='quarterly'&&m[3]==='01'&&['01','04','07','10'].indexOf(m[2])>=0)return 'Q'+((Number(m[2])-1)/3+1)+' '+m[1];
    if(frequency!=='weekly'&&m[3]==='01')return formatDay(period,true);
    return formatDay(period,false);
  }
  function countdown(stamp){
    var ms=Date.parse(stamp)-Date.now();
    if(!Number.isFinite(ms)||ms<=0)return '';
    var mins=Math.round(ms/60000),days=Math.floor(mins/1440),hours=Math.floor((mins%1440)/60),minutes=mins%60;
    if(he()){
      if(days>=2)return 'בעוד '+days+' ימים'+(hours?' '+hours+' שע׳':'');
      if(hours>=1)return 'בעוד '+(days?days+' ימים ':'')+hours+' שע׳'+(days<1&&minutes?' '+minutes+' דק׳':'');
      return 'בעוד '+Math.max(1,minutes)+' דק׳';
    }
    if(days>=2)return 'in '+days+'d'+(hours?' '+hours+'h':'');
    if(hours>=1)return 'in '+(days?days+'d ':'')+hours+'h'+(days<1&&minutes?' '+minutes+'m':'');
    return 'in '+Math.max(1,minutes)+'m';
  }
  function consensusMarkup(c,prominent,s){
    if(c&&typeof c.value==='number'&&Number.isFinite(c.value)){
      var tag=prominent?'strong':'span';
      return '<'+tag+' class="macro-consensus-value" dir="ltr">'+esc(shownNumber(c.value,s))+'</'+tag+'>';
    }
    return '<span class="macro-consensus-missing">'+esc(t('Consensus unavailable','תחזית לא זמינה'))+'</span>';
  }
  function differenceMarkup(actual,c,s){
    if(actual!==null&&c&&typeof c.value==='number'&&Number.isFinite(c.value))return '<span class="macro-diff-value" dir="ltr">'+esc(shownNumber(actual-c.value,s))+'</span>';
    return '<span class="macro-diff-neutral" dir="ltr" aria-label="'+esc(t('Difference unavailable','הפרש לא זמין'))+'">—</span>';
  }
  function releaseMeta(r,s,h){
    var next=(h&&h.next_release)||(s&&s.next_release);
    if(next&&Date.parse(next.scheduled_at)<=Date.now())next=null;
    function item(label,html){return '<div><dt>'+esc(label)+'</dt><dd>'+html+'</dd></div>';}
    var html='<dl class="macro-release-meta">';
    html+=item(t('Reference period','תקופת ייחוס'),'<bdi dir="ltr">'+esc(formatPeriod(r.period,s&&s.frequency))+'</bdi>');
    html+=item(t('Released at','מועד פרסום'),'<bdi dir="ltr">'+esc(releaseTime(r.released_at))+'</bdi>');
    html+=item(t('Vintage','גרסת פרסום'),'<bdi dir="ltr">'+esc(formatDay(r.vintage,false))+'</bdi>');
    if(next){
      var left=countdown(next.scheduled_at);
      html+=item(t('Next release','הפרסום הבא'),'<bdi dir="ltr">'+esc(releaseTime(next.scheduled_at))+'</bdi>'+(left?'<span class="macro-countdown">'+esc(left)+'</span>':''));
    }
    return html+'</dl>';
  }
  function verifiedConsensus(r,s){
    var c=r.consensus,stamp=r.released_at||r.scheduled_at;
    return c&&c.access_verified===true&&typeof c.value==='number'&&Number.isFinite(c.value)&&c.unit===s.unit&&c.sa===s.sa&&c.period===r.period&&/^https:\/\//.test(c.source)&&Number.isFinite(Date.parse(c.captured_at))&&Date.parse(c.captured_at)<Date.parse(stamp)&&Date.parse(c.captured_at)<=Date.now()?c:null;
  }
  function events(s){
    var rows=s.releases.map(function(r){return Object.assign({},r,{scheduled_at:r.released_at});});
    (s.calendar||[]).forEach(function(r){if(!rows.some(function(x){return x.period===r.period&&x.scheduled_at===r.scheduled_at;}))rows.push(Object.assign({},r,{actual:null}));});
    return rows.sort(function(a,b){return a.scheduled_at.localeCompare(b.scheduled_at);});
  }
  function comparisonPoints(s){return events(s).map(function(r){
    var c=verifiedConsensus(r,s),actual=Date.parse(r.scheduled_at)<=Date.now()&&typeof r.actual==='number'?r.actual:null;
    var difference=actual!==null&&c?actual-c.value:null;
    var unit=shownUnit(s);
    var level=function(n){return joltsOpenings(s)?shownNumber(n,s):readable(n,s.unit);};
    var delta=function(n){return joltsOpenings(s)?shownNumber(n,s):num(n);};
    var consensusLabel=c?level(c.value)+' '+unit:t('Consensus unavailable','תחזית לא זמינה');
    var differenceLabel=difference===null?'—':delta(difference)+' '+unit;
    var tip=t('Actual','בפועל')+': '+level(actual)+' '+unit+' · '+t('Consensus','צפי')+': '+consensusLabel+' · '+t('Difference','הפרש')+': '+differenceLabel;
    return {period:r.scheduled_at.slice(0,10),value:actual,consensus:c?c.value:null,tooltip:tip,reference_period:r.period};
  });}
  function nextRelease(s,h){
    var next=(h&&h.next_release)||s.next_release;
    if(next&&Date.parse(next.scheduled_at)<=Date.now())next=null;
    return '';
  }
  function comparison(s,expanded){
    var points=comparisonPoints(s);
    var unit=shownUnit(s);
    return '<div class="macro-comparison"><div class="macro-legend"><span>▰ '+t('Actual','בפועל')+'</span>'+(points.some(function(p){return p.consensus!==null;})?'<span class="macro-consensus-key">● '+t('Consensus','צפי')+'</span>':'')+'</div>'+chart(points,expanded,unit,true,chartView(s),null,s.frequency)+'</div>';
  }
  function register(s,h){
    if(!window.WaveSources)return;
    registerNotes(s,h);
    var links=s.releases.map(function(r){return {title:r.table+' · '+r.vintage,url:r.source};});
    s.releases.forEach(function(r){if(r.component_source)links.push({title:r.table,url:r.component_source});});
    (s.calendar||[]).forEach(function(r){links.push({title:'Release calendar · '+r.scheduled_at,url:r.source});});
    events(s).forEach(function(r){var c=verifiedConsensus(r,s);if(c)links.push({title:'Pre-release consensus · '+c.captured_at,url:c.source});});
    if(s.fred)links.push({title:s.agency+' via FRED · '+s.fred,url:'https://fred.stlouisfed.org/series/'+s.fred});
    var displayNote=s.id==='jolts'?'\nDashboard display: millions of openings, one decimal (stored thousand openings divided by 1000). Stored observations, release snapshots and consensus stay in thousand openings.':'';
    WaveSources.record('macro:'+s.id,'US Macro · '+s.name,s.detail+'\nCalculation: '+({yoy:'100 × (level / level 12 months earlier − 1)',mom:'100 × (level / previous month level − 1)',difference:'level − previous month level',level:'official published value; no extra transformation'}[s.transform]||'Unavailable')+'. Missing comparison periods stay null. Freshness compares the latest observation period with verified official release dates. No inferred age cutoff. Missing schedules are unavailable; a missed scheduled period is overdue. Failed retrieval is independent and retains previous observations. The calendar and release archive have bounded verified coverage, not automatic ingestion.\n'+s.unit+' · '+s.sa+' · '+s.frequency+displayNote+'\nRelease extracts are manually verified, bounded coverage; automatic release analysis is not connected. Current FRED history is latest revised data, never first-release history. Pre-release consensus is a frozen biquote.io forecast only when the event name, unit, seasonal adjustment and reference period match this indicator. History backfill is labeled separately from a live capture. Licensing is unverified. ALFRED may lag releases and is not a realtime guarantee.\n'+s.releases.map(function(r){return r.id+' | reference '+r.period+' | released '+r.released_at+' | vintage '+r.vintage+' | verified '+r.verified_at;}).join('\n')+(h?'\nHistory retrieved '+(h.fetched_at||'unavailable')+' | '+h.status:''),links);
  }
  function registerNotes(s,h){
    if(!window.WaveSources)return;
    h=h||state.histories[s.id]||{status:s.status||'loading',points:[]};
    var next=h.next_release||s.next_release;if(next&&Date.parse(next.scheduled_at)<=Date.now())next=null;
    var notes=[s.releases.length+' verified release snapshots; '+h.points.length+' revised observations.',
      'History status: '+status(h.status),
      'Revised history is not first-release history. Missing values remain unavailable (—), never zero.',
      'Missing verified consensus is not plotted. A comparison and its legend require verified pre-release consensus.',
      'Chart controls: click or tap a bar to pin its reference period and actual value. Click the same bar or empty chart space to clear. Focus the expanded chart and use arrow keys, Home or End. Escape clears the selection.',
      'Next release: '+(next?releaseTime(next.scheduled_at):'Schedule unavailable')];
    var avgStat=trailingAverage(h.points);
    if(avgStat)notes.push('Trailing average '+avgStat.windowKey+': arithmetic mean of '+avgStat.count+' revised observations from '+avgStat.from+' to '+avgStat.to+' = '+avgStat.value+'. The window keeps observations strictly after the latest date minus 3 calendar years, or the whole available span when history is shorter. The latest observation is included. Sample standard deviation divides by n−1. Direction coloring uses higherIsBetter='+direction(s)+'.');
    if(h.error)notes.push('History retrieval error: '+(typeof h.error==='string'?h.error:h.error.message));
    (h.unavailable_periods||[]).forEach(function(r){notes.push('Official unavailable period '+r.period+': '+r.reason+' | '+r.source+' | verified '+r.verified_at);});
    if(h.fetched_at)notes.push('History retrieved: '+h.fetched_at);
    s.releases.forEach(function(r){notes.push('Release '+r.id+' | reference '+r.period+' | '+(verifiedConsensus(r,s)?'Verified pre-release consensus available':'Consensus unavailable: no verified pre-release capture.')+' | '+(r.components&&r.components.length?'Verified decomposition available':'Verified decomposition unavailable for this release.'));});
    if(!s.releases.length)notes.push('Release snapshots unavailable.');
    var data=state.components[s.id];
    if(data){
      notes.push('Components status: '+status(data.status));
      if(data.quality)notes.push('Components quality: '+status(data.quality));
      if(data.error)notes.push('Components error: '+(typeof data.error==='string'?data.error:data.error.message));
      if(data.fetched_at)notes.push('Components retrieved: '+data.fetched_at);
      (data.rows||[]).forEach(function(row){if(s.id==='gdp'&&(!row.complete||row.reconciled===false))notes.push(row.period+': Complete reconciled breakdown unavailable for this period.');});
    }
    WaveSources.record('macro-notes:'+s.id,'US Macro · '+(he()?s.he:s.name)+' · '+t('Availability and chart notes','זמינות נתונים והערות לגרפים'),notes.join('\n'),[]);
  }
  function card(s){
    var h=state.histories[s.id]||{status:s.status==='license_unverified'?s.status:'loading',points:[]},r=latest(s),p=h.points.length?h.points[h.points.length-1]:null;
    var useHistory=p&&(!r||p.period>r.period);
    var value=useHistory?p.value:r?r.actual:null,period=useHistory?p.period:r?r.period:null;
    var points=h.points,unit=shownUnit(s),view=chartView(s),stat=trailingAverage(points);
    return '<button type="button" class="macro-indicator" data-macro-id="'+s.id+'" aria-haspopup="dialog"><span class="macro-indicator-name">'+esc(he()?s.he:s.name)+'</span><strong dir="ltr">'+shownNumber(value,s)+'</strong><span class="macro-unit" dir="ltr">'+esc(unit)+'</span>'+averageBadge(stat,direction(s),unit,view)+chart(points,false,unit,false,view,stat,s.frequency)+(events(s).length?comparison(s,false):'')+nextRelease(s,h)+'<span class="macro-period" dir="ltr">'+esc(period?period.slice(0,s.frequency==='weekly'?10:7):'—')+'</span></button>';
  }
  function render(){
    var host=document.getElementById('macroDashboard');if(!host)return;
    host.dir=he()?'rtl':'ltr';
    host.innerHTML=[['inflation','Inflation','אינפלציה'],['growth','Economic growth','צמיחה כלכלית'],['labour','Labour market','שוק העבודה']].map(function(g){return '<section class="macro-group"><h2>'+t(g[1],g[2])+'</h2><div class="macro-indicator-grid '+g[0]+'">'+state.series.filter(function(s){return s.group===g[0];}).map(card).join('')+'</div></section>';}).join('');
    bindCharts(host);
    host.querySelectorAll('[data-macro-id]').forEach(function(button){button.onclick=function(){open(button.dataset.macroId,button);};});
  }
  function cell(x){return x&&typeof x==='object'&&Object.prototype.hasOwnProperty.call(x,'html')?'<td'+(x.cls?' class="'+esc(x.cls)+'"':'')+'>'+x.html+'</td>':'<td>'+esc(x)+'</td>';}
  function table(headers,rows){return '<div class="macro-table-wrap"><table><thead><tr>'+headers.map(function(x){return '<th scope="col">'+esc(x)+'</th>';}).join('')+'</tr></thead><tbody>'+rows.map(function(row){return '<tr>'+row.map(cell).join('')+'</tr>';}).join('')+'</tbody></table></div>';}
  function periodTable(s){
    if(!events(s).length)return '';
    return table([t('Reference period','תקופת ייחוס'),t('Release','פרסום'),t('Actual','בפועל'),t('Consensus','צפי'),t('Difference','הפרש')],events(s).map(function(x){
      var c=verifiedConsensus(x,s),a=Date.parse(x.scheduled_at)<=Date.now()&&typeof x.actual==='number'?x.actual:null;
      return [formatPeriod(x.period,s.frequency),releaseTime(x.scheduled_at),shownNumber(a,s),{html:consensusMarkup(c,false,s),cls:'macro-cell-note'},{html:differenceMarkup(a,c,s),cls:'macro-cell-note'}];
    }));
  }
  function details(){
    var s=state.series.find(function(x){return x.id===selected;});if(!s)return;
    var focusId=document.activeElement&&document.activeElement.id;
    var dialog=document.getElementById('macroDialog'),body=document.getElementById('macroDetail'),h=state.histories[s.id]||{points:[],status:'loading'};
    dialog.dir=he()?'rtl':'ltr';document.getElementById('macroDialogTitle').textContent=(he()?s.he:s.name)+' · US';
    var releaseId=document.getElementById('macroReleaseSelect')&&document.getElementById('macroReleaseSelect').value;
    var r=s.releases.find(function(x){return x.id===releaseId;})||latest(s);
    var unit=shownUnit(s);
    var html='<p class="macro-measure" dir="ltr">'+esc(unit+' · '+s.sa+' · '+s.frequency)+'</p>';
    registerNotes(s,h);
    var stat=trailingAverage(h.points),view=chartView(s);
    html+='<h3>'+t('Current revised history','היסטוריה לפי הנתונים המעודכנים')+'</h3>'+averageBadge(stat,direction(s),unit,view)+chart(h.points,true,unit,false,view,stat,s.frequency)+nextRelease(s,h);
    if(h.points.length)html+='<details><summary>'+t('Observation values','ערכי התצפיות')+'</summary>'+table([t('Reference period','תקופת ייחוס'),unit],h.points.map(function(p){return [p.period,joltsOpenings(s)?shownNumber(p.value,s):precise(p.value)];}))+'</details>';
    html+=breakdownSection(s);
    html+='<h3>'+t('Verified release snapshots','גרסאות פרסום מאומתות')+'</h3>';
    if(r){
      html+='<label for="macroReleaseSelect">'+t('Release / vintage','פרסום / גרסה')+'</label> <select id="macroReleaseSelect">'+s.releases.slice().reverse().map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===r.id?' selected':'')+'>'+esc(formatDay(x.vintage,false)+' · '+formatPeriod(x.period,s.frequency))+'</option>';}).join('')+'</select>';
      html+='<div class="macro-release-metrics">'+[[t('Actual','בפועל'),'<strong dir="ltr">'+shownNumber(r.actual,s)+'</strong>'],[t('Consensus','קונצנזוס'),consensusMarkup(verifiedConsensus(r,s),true,s)],[t('Prior reported','קודם שדווח'),'<strong dir="ltr">'+shownNumber(r.prior,s)+'</strong>'],[t('Prior revised','קודם מתוקן'),'<strong dir="ltr">'+shownNumber(r.revised_prior,s)+'</strong>']].map(function(x){return '<div><span>'+esc(x[0])+'</span>'+x[1]+'</div>';}).join('')+'</div>';
      html+=releaseMeta(r,s,h);
      if(comparisonPoints(s).some(function(p){return p.consensus!==null;}))html+='<h3>'+t('Release actual vs consensus','פרסום בפועל מול צפי')+'</h3>'+comparison(s,true)+nextRelease(s,h);
      html+=periodTable(s);
      if(r.revisions.length)html+='<h3>'+t('Revisions in this release','תיקונים בפרסום זה')+'</h3>'+table([t('Period','תקופה'),t('Previously reported','דווח קודם'),t('Revised','מתוקן')],r.revisions.map(function(x){return [x.period,shownNumber(x.before,s),shownNumber(x.after,s)];}));
      if(r.components.length){
        var units=s.id==='nfp'?t('Thousand jobs · net monthly change','אלפי משרות · שינוי חודשי נטו'):s.id==='gdp'?t('Percentage points · annual GDP growth','נקודות אחוז · צמיחת תוצר שנתית'):t('Percentage-point effects · annual CPI','השפעה בנקודות אחוז · CPI שנתי');
        html+='<h3>'+t('Release decomposition','פירוק הפרסום')+'</h3><p>'+units+'</p>';
        var max=Math.max.apply(null,r.components.map(function(x){return Math.abs(x[1]);}));
        html+='<div class="macro-contributions">'+r.components.map(function(x){return '<div class="macro-contribution"><span>'+esc(x[0])+'</span><div class="macro-bar-track" dir="ltr"><i class="'+(x[1]<0?'negative':'positive')+'" style="width:'+(Math.abs(x[1])/max*49)+'%;'+(x[1]<0?'right':'left')+':50%"></i></div><b dir="ltr">'+(x[1]>0?'+':'')+num(x[1])+'</b></div>';}).join('')+'</div>';
        if(s.id==='nfp')html+='<p>'+t('Positive industry changes','שינויים חיוביים בענפים')+': +'+num(r.components.reduce(function(a,x){return a+Math.max(0,x[1]);},0))+' · '+t('Negative industry changes','שינויים שליליים בענפים')+': '+num(r.components.reduce(function(a,x){return a+Math.min(0,x[1]);},0))+'</p>';
        html+='<p>'+t('Component sum','סכום רכיבים')+': '+num(r.components.reduce(function(a,x){return a+x[1];},0))+' · '+t('Rounding residual to headline','הפרש עיגול לכותרת')+': '+num(r.residual)+'</p>';
      }
    }else{
      if(comparisonPoints(s).some(function(p){return p.consensus!==null;}))html+=comparison(s,true)+nextRelease(s,h);
      html+=periodTable(s);
    }
    html+=componentDetails(s);
    // Methodology/source details stay in the central registry per AGENTS.md.
    body.innerHTML=html;bindCharts(body);var select=document.getElementById('macroReleaseSelect');if(select)select.onchange=details;var periodSelect=document.getElementById('macroComponentPeriod');if(periodSelect)periodSelect.onchange=details;if(focusId&&body.querySelector('#'+focusId))body.querySelector('#'+focusId).focus();
  }
  function componentDetails(s){
    if(!s.breakdown)return '';
    var data=state.components[s.id]||{status:'loading',rows:[]};
    var title=s.id==='gdp'?t('GDP expenditure contributions · revised history','תרומות הוצאה לתוצר · היסטוריה מעודכנת'):t('PCE component price growth · revised history','שינוי מחירי רכיבי PCE · היסטוריה מעודכנת');
    var html='<section class="macro-component-section macro-components-'+s.id+'"><h3>'+title+'</h3>'+nextRelease(s,data);
    if(!data.rows.length)return html+'</section>';
    var previous=document.getElementById('macroComponentPeriod');
    var row=data.rows.find(function(x){return previous&&x.period===previous.value;})||data.rows[data.rows.length-1];
    html+='<label for="macroComponentPeriod">'+t('Reference period','תקופת ייחוס')+'</label> <select id="macroComponentPeriod">'+data.rows.slice().reverse().map(function(x){return '<option value="'+x.period+'"'+(x.period===row.period?' selected':'')+'>'+x.period.slice(0,7)+'</option>';}).join('')+'</select>';
    if(s.id==='gdp'){
      html+='<p>'+t('Percentage points · annual rate · SA','נקודות אחוז · קצב שנתי · מנוכה עונתיות')+'</p>';
      html+=table([t('Component','רכיב'),t('Contribution (pp)','תרומה (נקודות אחוז)')],row.components.map(function(x){return [he()?x.he:x.name,num(x.value)];}));
      html+='<p>'+t('Real GDP growth','צמיחת תוצר ריאלי')+': '+num(row.headline)+'% · '+t('Component sum','סכום רכיבים')+': '+num(row.sum)+' pp · '+t('Difference to headline','הפרש לכותרת')+': '+num(row.residual)+' pp</p>';
    }else{
      html+='<p>'+t('Price index 2017=100 · SA; component changes (%)','מדד מחירים 2017=100 · מנוכה עונתיות; שינוי ברכיבים (%)')+'</p>';
      html+=table([t('Component','רכיב'),t('Price index','מדד מחירים'),'% MoM','% YoY'],[[t('All PCE','PCE כולל'),num(row.headline),num(row.mom),num(row.yoy)]].concat(row.components.map(function(x){return [he()?x.he:x.name,num(x.value),num(x.mom),num(x.yoy)];})));
    }
    return html+'</section>';
  }
  async function loadComponents(id){
    var s=state.series.find(function(x){return x.id===id;});if(!s||!s.breakdown||state.components[id])return;
    var generation=state.generation;state.components[id]={status:'loading',rows:[]};
    try{
      var response=await fetch(API+'/api/macro-series?series='+id+'&components=1');if(!response.ok)throw Error('Unavailable');
      var data=await response.json();if(data.id!==id||!Array.isArray(data.rows))throw Error('Invalid components');
    }catch(e){data={id:id,status:'unavailable',rows:[]};}
    if(generation!==state.generation)return;state.components[id]=data;
    if(window.WaveSources)WaveSources.record('macro-components:'+id,'US Macro · '+s.name+' components',(data.table||'')+'\n'+(data.detail||'Component retrieval unavailable.')+'\nHistory basis: latest revised; retrieval is not release time. One-hour in-memory cache; failed refresh retains the complete previous batch with an explicit fetch-failed status. No automatic vintage archive.\nRetrieved '+(data.fetched_at||'unavailable')+' | '+data.status,data.sources||[]);
    registerNotes(s,state.histories[id]);
    if(selected===id&&document.getElementById('macroDialog').open)details();
  }
  function monthLabel(period){return new Intl.DateTimeFormat(he()?'he-IL':'en-US',{timeZone:'UTC',month:'short',year:'numeric'}).format(new Date(period+'T00:00:00Z'));}
  function signed(n){
    if(typeof n!=='number'||!Number.isFinite(n))return '—';
    var body=Math.abs(n).toLocaleString(he()?'he-IL':'en-US',{maximumFractionDigits:0});
    return n>0?'+'+body:n<0?'−'+body:body;
  }
  function changeClass(n){return typeof n!=='number'||!Number.isFinite(n)||n===0?'macro-breakdown-flat':n>0?'macro-breakdown-up':'macro-breakdown-down';}
  function breakdownRows(period){
    return period.rows.slice().sort(function(a,b){
      var ac=typeof a.change==='number'?a.change:Number.NEGATIVE_INFINITY,bc=typeof b.change==='number'?b.change:Number.NEGATIVE_INFINITY;
      return bc-ac||String(a.name).localeCompare(String(b.name));
    });
  }
  function breakdownBars(rows){
    var max=Math.max.apply(null,[1].concat(rows.map(function(r){return Math.abs(typeof r.change==='number'?r.change:0);})));
    return '<div class="macro-breakdown-bars" aria-hidden="true">'+rows.map(function(r){
      var width=typeof r.change==='number'?Math.abs(r.change)/max*100:0,cls=changeClass(r.change);
      return '<div class="macro-breakdown-bar"><span>'+esc(he()?r.he:r.name)+'</span><div class="track"><i class="'+cls+'" style="width:'+width.toFixed(1)+'%"></i></div><b class="'+cls+'" dir="ltr">'+esc(signed(r.change))+'</b></div>';
    }).join('')+'</div>';
  }
  function breakdownTable(headers,rows){
    return '<div class="macro-table-wrap"><table><thead><tr>'+headers.map(function(x){return '<th scope="col">'+esc(x)+'</th>';}).join('')+'</tr></thead><tbody>'+rows.map(function(row){return '<tr>'+row.map(function(cell){return '<td'+(cell.cls?' class="'+esc(cell.cls)+'"':'')+(cell.ltr?' dir="ltr"':'')+'>'+esc(cell.text)+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>';
  }
  function breakdownSection(s){
    var spec=state.breakdownRegistry&&state.breakdownRegistry.indicators&&state.breakdownRegistry.indicators[s.id];
    if(!spec)return '';
    var data=state.breakdowns[s.id],title=data&&data.title?t(data.title.en,data.title.he):t('Industry breakdown','פירוק לפי ענף');
    var html='<section class="macro-breakdown" data-breakdown="'+esc(s.id)+'"><h3>'+esc(title)+'</h3>';
    if(!data||data.status==='loading')return html+'<p role="status">'+t('Loading','טוען')+'</p></section>';
    var period=data.periods&&data.periods[data.periods.length-1];
    if(!period||spec.kind!=='level_change'||data.kind!=='level_change')return html+'<p role="status">'+t('Unavailable','לא זמין')+'</p></section>';
    var rows=breakdownRows(period);
    html+='<p class="macro-breakdown-unit">'+esc(t(data.unit.en,data.unit.he))+'</p>';
    html+=breakdownBars(rows);
    html+=breakdownTable([t('Industry','ענף'),monthLabel(period.period)+(period.preliminary?' (p)':''),monthLabel(period.prior_period),t('Change','שינוי')],rows.map(function(r){return [{text:he()?r.he:r.name},{text:num(r.value),ltr:true},{text:num(r.prior),ltr:true},{text:signed(r.change),cls:changeClass(r.change),ltr:true}];}));
    return html+'</section>';
  }
  function registerBreakdown(s,data){
    var last=data.periods&&data.periods[data.periods.length-1];
    var links=(data.series||[]).filter(function(row){return row&&/^https:\/\//.test(row.url||'');}).map(function(row){return {title:(row.name||row.series)+' · '+row.series,url:row.url};});
    var notes=[data.table||'',data.unit&&data.unit.en||'','History basis: '+(data.history_basis||'latest_revised')+'.',last?'Latest '+last.period+' headline '+last.headline+' · industry sum '+last.sum+' · residual '+last.residual+' · bound '+data.rounding_bound+'.':'','Fetched '+(data.fetched_at||'unavailable')+'.','Series: '+(data.series||[]).map(function(row){return row.series;}).join(', ')].filter(Boolean).join('\n');
    if(window.WaveSources)WaveSources.record('macro-breakdown:'+s.id,'US Macro · '+((data.title&&data.title.en)||s.name),notes,links);
    if(window.WaveDataLog)WaveDataLog.record('macro-breakdown:'+s.id,{section:'US Macro',metric:((data.title&&data.title.en)||s.name)+' · industry breakdown',source:data.source||'BLS',pulledAt:data.fetched_at||'',coverage:last?last.period.slice(0,7)+(last.preliminary?' preliminary':''):'',notes:notes,links:links,skipSources:true});
  }
  function ensureRegistry(){
    if(state.breakdownRegistry)return Promise.resolve(state.breakdownRegistry);
    if(registryPromise)return registryPromise;
    var generation=state.generation;
    registryPromise=fetch('data/macro-breakdowns/registry.json').then(function(response){if(!response.ok)throw Error('Unavailable');return response.json();}).then(function(data){if(!data||typeof data.indicators!=='object'||!data.indicators)throw Error('Invalid registry');if(generation!==state.generation)return {indicators:{}};state.breakdownRegistry=data;return data;}).catch(function(){if(generation!==state.generation)return {indicators:{}};state.breakdownRegistry={indicators:{}};return state.breakdownRegistry;});
    return registryPromise;
  }
  async function loadBreakdown(id){
    var generation=state.generation,registry=await ensureRegistry();
    if(generation!==state.generation)return;
    var spec=registry.indicators&&registry.indicators[id];
    if(!spec||!/^[a-z0-9_-]+\.json$/.test(spec.file||''))return;
    var existing=state.breakdowns[id];
    if(existing&&(existing.status==='loading'||(existing.periods&&existing.periods.length)))return;
    state.breakdowns[id]={status:'loading'};
    if(selected===id&&document.getElementById('macroDialog').open)details();
    var data;
    try{var response=await fetch('data/macro-breakdowns/'+spec.file);if(!response.ok)throw Error('Unavailable');data=await response.json();if(data.id!==id||data.kind!==spec.kind||!Array.isArray(data.periods))throw Error('Invalid breakdown');}
    catch(e){data={id:id,status:'unavailable',periods:[]};}
    if(generation!==state.generation)return;
    state.breakdowns[id]=data;
    var s=state.series.find(function(x){return x.id===id;});
    if(s&&data.periods&&data.periods.length)registerBreakdown(s,data);
    if(selected===id&&document.getElementById('macroDialog').open)details();
  }
  function open(id,button){selected=id;opener=button;details();loadComponents(id);loadBreakdown(id);document.getElementById('macroDialog').showModal();document.getElementById('macroDialogClose').focus();}
  function frozenConsensus(record){return {value:record.value,unit:record.unit,sa:record.sa,period:record.period,source:record.source,captured_at:record.captured_at,access_verified:true,provenance:record.provenance,event_id:record.event_id};}
  function applyFrozen(series, records){
    function fit(row, stamp){
      var release=Date.parse(stamp);
      return records.find(function(record){
        var captured=Date.parse(record.captured_at), scheduled=Date.parse(record.release_time);
        return record.series===series.id&&record.period===row.period&&record.access_verified===true&&record.unit===series.unit&&record.sa===series.sa&&typeof record.value==='number'&&Number.isFinite(record.value)&&/^https:\/\//.test(record.source||'')&&Number.isFinite(release)&&Number.isFinite(captured)&&captured<release&&captured<=Date.now()&&Number.isFinite(scheduled)&&Math.abs(scheduled-release)<1000;
      });
    }
    (series.releases||[]).forEach(function(row){if(!row.consensus){var found=fit(row, row.released_at);if(found)row.consensus=frozenConsensus(found);}});
    (series.calendar||[]).forEach(function(row){if(!row.consensus){var found=fit(row, row.scheduled_at);if(found)row.consensus=frozenConsensus(found);}});
  }
  async function fillConsensus(data){
    var present=(data.series||[]).some(function(series){return (series.releases||[]).concat(series.calendar||[]).some(function(row){return row.consensus;});});
    if(present)return;
    try{
      var response=await fetch('data/macro-consensus.json');if(!response.ok)return;
      var snapshot=await response.json();
      (data.series||[]).forEach(function(series){applyFrozen(series, snapshot.records||[]);});
      if(!data.consensus_generated_at)data.consensus_generated_at=snapshot.generated_at||'';
    }catch(e){}
  }
  window.loadMacroDashboard=async function(){
    var generation=++state.generation,host=document.getElementById('macroDashboard');
    state.breakdownRegistry=null;state.breakdowns={};registryPromise=null;ensureRegistry();
    if(document.getElementById('macroDialog').open)document.getElementById('macroDialog').close();
    host.innerHTML='<p role="status">'+t('Loading US indicators…','טוען מדדי ארה״ב…')+'</p>';
    try{
      var response=await fetch(API+'/api/macro-series');if(!response.ok)throw Error('Unavailable');
      var data=await response.json();if(!Array.isArray(data.series)||data.country!=='US')throw Error('Invalid data');
      await fillConsensus(data);
      if(generation!==state.generation)return;state.series=data.series;state.histories={};state.components={};render();
      if(window.WaveDataLog)WaveDataLog.record('macro:biquote',{section:'US Macro',metric:t('Pre-release consensus','צפי לפני פרסום'),source:'biquote.io',pulledAt:data.consensus_generated_at||'',coverage:t('US high-importance events mapped onto macro indicators','אירועי ארה״ב בחשיבות גבוהה שמופו למדדי מקרו'),notes:t('Provider biquote.io, an unofficial aggregator. Endpoint https://biquote.io/api/calendar?countries=US&importance=high. History https://biquote.io/api/calendar/{eventId}/history covers only the recent prints the provider returns. The scheduled job runs every 30 minutes on weekdays from 11:00 to 21:00 UTC, plus one daily full refresh. GitHub often drops those runs, so the data service refetches when the snapshot is older than 35 minutes. Freeze rule: the last numeric forecast stored before the release time is kept and is never replaced after release. A print seen only after release is marked biquote history backfill. Licensing is unverified. No forecast is invented when the name, unit, multiplier or period does not match. Core CPI, headline PCE, industrial production and hourly earnings year-over-year have no accepted high-importance row.','ספק biquote.io, מאגד לא רשמי. נקודת הקצה https://biquote.io/api/calendar?countries=US&importance=high. היסטוריה בכתובת https://biquote.io/api/calendar/{eventId}/history מכסה רק את הפרסומים האחרונים שהספק מחזיר. המשימה המתוזמנת רצה כל 30 דקות בימי חול בין 11:00 ל-21:00 UTC, ופעם ביום במשיכה מלאה. GitHub לעיתים מדלג על הריצות, ולכן שירות הנתונים מושך מחדש כשהצילום ישן מ-35 דקות. כלל הקפאה: התחזית המספרית האחרונה שנשמרה לפני מועד הפרסום נשמרת ואינה מוחלפת אחרי הפרסום. פרסום שנראה רק אחרי המועד מסומן כהשלמת היסטוריה. הרישיון לא אומת. לא מומצאת תחזית כשהשם, היחידה, המכפיל או התקופה אינם תואמים. לליבת המדד, למדד PCE, לייצור התעשייתי ולשכר השעתי השנתי אין שורה מאושרת בחשיבות גבוהה.'),links:[{title:'biquote.io calendar',url:'https://biquote.io/api/calendar'}]});
      state.series.forEach(function(s){register(s);});
      // Small concurrency limit avoids a burst of provider requests.
      var queue=state.series.filter(function(s){return s.fred;}).slice();
      async function worker(){while(queue.length){var s=queue.shift();try{var r=await fetch(API+'/api/macro-series?series='+s.id);if(!r.ok)throw Error('Unavailable');var h=await r.json();if(h.id!==s.id||!Array.isArray(h.points))throw Error('Invalid history');}catch(e){h={id:s.id,status:'unavailable',points:[]};}if(generation!==state.generation)return;state.histories[s.id]=h;register(s,h);render();if(selected===s.id&&document.getElementById('macroDialog').open)details();}}
      await Promise.all([worker(),worker(),worker()]);
    }catch(e){if(generation===state.generation)host.innerHTML='<p role="alert">'+t('Macro data unavailable. Try Refresh.','נתוני מקרו אינם זמינים. נסו לרענן.')+'</p>';}
  };
  var previousLanguageChange=window.onLangChange;window.onLangChange=function(lang){if(previousLanguageChange)previousLanguageChange(lang);if(state.series.length)render();if(selected)details();};
  if(window.addEventListener)window.addEventListener('wc-tz',function(){if(state.series.length)render();var dialog=document.getElementById('macroDialog');if(selected&&dialog&&dialog.open)details();});
  document.getElementById('macroDialog').addEventListener('keydown',function(e){
    if(e.key!=='Tab')return;
    var controls=Array.from(this.querySelectorAll('button,select,summary,a[href],[tabindex="0"]')).filter(function(x){return x.getClientRects().length;});
    var first=controls[0],last=controls[controls.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });
  document.getElementById('macroDialogClose').onclick=function(){document.getElementById('macroDialog').close();};
  document.getElementById('macroDialog').addEventListener('close',function(){var button=document.querySelector('[data-macro-id="'+selected+'"]');selected=null;(button||opener)?.focus();});
})();
