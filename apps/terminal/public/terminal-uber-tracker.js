/* UBER TRACKER. Plots the checked-in public bundle. Empty series stay empty. */
(function(root){
  'use strict';
  var SVG = 'http://www.w3.org/2000/svg';
  var bundle = null;
  var host = null;
  var feedLayer = 'all';
  var feedWindow = '30d';
  var HE_MONTHS = ['', 'ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
  var HE_DAYS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

  function he(){return true;}
  function L(h, e){return he() ? h : e;}
  function bdi(value){
    var node = document.createElement('bdi');
    node.dir = 'ltr';
    node.textContent = value == null || value === '' ? '—' : String(value);
    return node;
  }
  function el(tag, cls, text){
    var node = document.createElement(tag);
    if(cls) node.className = cls;
    if(text != null){
      if(/[\u0590-\u05FF]/.test(text)){
        node.dir = 'rtl';
        fillHebrew(node, text);
      }else{
        node.textContent = text;
        if(/[A-Za-z]/.test(text)) node.dir = 'ltr';
      }
    }
    return node;
  }
  function fillHebrew(node, text){
    var re = /(https?:\/\/\S+|\$[\d,.]+(?:[–-][\d,.]+)?%?|(?<![A-Za-z@])\d{1,2}:\d{2}(?!\d)|(?<![A-Za-z])\d{4}-\d{2}(?:-\d{2})?(?!\d)|@[A-Za-z0-9_]+|(?<![A-Za-z])[+-]?\d[\d,]*(?:\.\d+)?%?(?![A-Za-z]))/g;
    var last = 0, match;
    while((match = re.exec(text))){
      if(match.index > last) node.appendChild(document.createTextNode(text.slice(last, match.index)));
      node.appendChild(bdi(match[1]));
      last = match.index + match[1].length;
    }
    if(last < text.length) node.appendChild(document.createTextNode(text.slice(last)));
  }
  function fmt(value, digits){
    if(value == null || value === '') return '—';
    var n = Number(value);
    if(!isFinite(n)) return '—';
    return n.toLocaleString('en-US', {maximumFractionDigits: digits == null ? 1 : digits, minimumFractionDigits: digits == null ? 0 : digits});
  }
  function signed(value, digits){
    if(value == null || value === '') return '—';
    var n = Number(value);
    return (n > 0 ? '+' : '') + fmt(n, digits);
  }
  function monthLabel(iso){
    var parts = String(iso).split('-');
    return HE_MONTHS[Number(parts[1])] + ' ' + parts[0];
  }
  function dateHe(iso){
    var parts = String(iso).split('-');
    return Number(parts[2]) + ' ב' + HE_MONTHS[Number(parts[1])] + ' ' + parts[0];
  }
  function asset(file){
    return (location.pathname.indexOf('/research/') >= 0 ? '../' : '') + 'data/uber-tracker/' + file;
  }
  function dataUrl(){return asset('bundle.json');}
  function svg(name, attrs){
    var node = document.createElementNS(SVG, name);
    Object.keys(attrs || {}).forEach(function(key){node.setAttribute(key, attrs[key]);});
    if(name === 'svg'){
      node.setAttribute('direction', 'ltr');
      node.style.direction = 'ltr';
      node.style.unicodeBidi = 'isolate';
    }
    return node;
  }
  function svgText(attrs, text){
    var node = svg('text', attrs);
    node.textContent = text;
    return node;
  }
  function card(parent, wide){
    var node = el('article', 'ut-card' + (wide ? ' ut-wide' : ''));
    parent.appendChild(node);
    return node;
  }
  function heading(parent, title, gloss){
    parent.appendChild(el('h3', null, title));
    if(gloss == null || gloss === '') return;
    parent.appendChild(gloss.nodeType ? gloss : el('p', 'ut-gloss', gloss));
  }
  function badge(parent, cls, text){
    parent.appendChild(el('span', 'ut-badge ' + cls, text));
  }
  function yoyClass(value){
    if(value == null) return '';
    if(value > 0) return ' ut-up';
    if(value < 0) return ' ut-down';
    return '';
  }
  function table(headers, rows){
    var wrap = el('div', 'ut-scroll');
    var tableNode = document.createElement('table');
    var head = document.createElement('thead');
    var hr = document.createElement('tr');
    headers.forEach(function(item){
      var cell = document.createElement('th');
      cell.textContent = item[0];
      if(/[A-Za-z]/.test(item[0]) && !/[\u0590-\u05FF]/.test(item[0])) cell.dir = 'ltr';
      if(item[1]) cell.className = 'num';
      hr.appendChild(cell);
    });
    head.appendChild(hr);
    var body = document.createElement('tbody');
    rows.forEach(function(row){
      var tr = document.createElement('tr');
      row.forEach(function(cell, index){
        var td = document.createElement('td');
        if(headers[index][1]) td.className = 'num';
        if(cell && cell.nodeType) td.appendChild(cell);
        else td.appendChild(bdi(cell));
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    tableNode.appendChild(head);
    tableNode.appendChild(body);
    wrap.appendChild(tableNode);
    return wrap;
  }

  function chartHost(){
    var wrap = el('div', 'ut-chart');
    wrap.dir = 'ltr';
    return wrap;
  }
  function attachHover(wrap, plot, labels, readout){
    var tip = el('div', 'ut-tip');
    tip.hidden = true;
    wrap.appendChild(plot);
    wrap.appendChild(tip);
    plot.addEventListener('mousemove', function(event){
      var box = plot.getBoundingClientRect();
      var ratio = (event.clientX - box.left) / box.width;
      var index = Math.max(0, Math.min(labels.length - 1, Math.round(ratio * (labels.length - 1))));
      tip.hidden = false;
      tip.replaceChildren();
      tip.appendChild(bdi(readout(index)));
      tip.style.left = Math.max(8, Math.min(box.width - 160, event.clientX - box.left)) + 'px';
    });
    plot.addEventListener('mouseleave', function(){tip.hidden = true;});
  }

  function nycPlot(rows){
    var wrap = chartHost();
    var plot = svg('svg', {viewBox:'0 0 720 280', role:'img'});
    var title = svg('title');
    title.textContent = 'NYC Uber vs Lyft monthly trips and Uber share';
    plot.appendChild(title);
    var left = 58, right = 48, top = 18, bottom = 42, width = 720 - left - right, height = 280 - top - bottom;
    var tripMax = Math.max.apply(null, rows.map(function(row){return Math.max(row.uber_month_est, row.lyft_month_est);})) * 1.08;
    var shareMin = 68, shareMax = 76;
    function x(index){return left + (rows.length === 1 ? width / 2 : index * width / (rows.length - 1));}
    function yTrip(value){return top + (tripMax - value) / tripMax * height;}
    function yShare(value){return top + (shareMax - value) / (shareMax - shareMin) * height;}
    for(var tick = 0; tick < 4; tick++){
      var value = tripMax * tick / 3;
      var yy = yTrip(value);
      plot.appendChild(svg('line', {x1:left, y1:yy, x2:720 - right, y2:yy, stroke:'#243044'}));
      plot.appendChild(svgText({x:left - 8, y:yy + 4, 'text-anchor':'end', fill:'#94a3b8', 'font-size':11}, fmt(value / 1000000, 1)));
      var shareVal = shareMin + (shareMax - shareMin) * tick / 3;
      plot.appendChild(svgText({x:720 - right + 8, y:yShare(shareVal) + 4, fill:'#94a3b8', 'font-size':11}, fmt(shareVal, 0) + '%'));
    }
    function pathFor(key, yFn){
      var d = '';
      rows.forEach(function(row, index){
        d += (index ? 'L' : 'M') + x(index) + ' ' + yFn(row[key]) + ' ';
      });
      return d;
    }
    plot.appendChild(svg('path', {d:pathFor('uber_month_est', yTrip), fill:'none', stroke:'#4a9eff', 'stroke-width':2.4}));
    plot.appendChild(svg('path', {d:pathFor('lyft_month_est', yTrip), fill:'none', stroke:'#fb923c', 'stroke-width':2.4}));
    plot.appendChild(svg('path', {d:pathFor('uber_share_pct', yShare), fill:'none', stroke:'#86efac', 'stroke-width':2, 'stroke-dasharray':'4 3'}));
    rows.forEach(function(row, index){
      plot.appendChild(svg('circle', {cx:x(index), cy:yTrip(row.uber_month_est), r:3, fill:'#4a9eff'}));
      plot.appendChild(svg('circle', {cx:x(index), cy:yTrip(row.lyft_month_est), r:3, fill:'#fb923c'}));
      if(index % 2 === 0 || index === rows.length - 1){
        plot.appendChild(svgText({x:x(index), y:268, 'text-anchor':'middle', fill:'#94a3b8', 'font-size':10}, row.month.slice(2)));
      }
    });
    attachHover(wrap, plot, rows, function(index){
      var row = rows[index];
      return monthLabel(row.month) + ' · Uber ' + fmt(row.uber_month_est, 0) + ' · Lyft ' + fmt(row.lyft_month_est, 0) + ' · share ' + fmt(row.uber_share_pct, 2) + '%';
    });
    return wrap;
  }

  function comboPlot(rows, valueKey, yoyKey, color){
    var wrap = chartHost();
    var plot = svg('svg', {viewBox:'0 0 720 270', role:'img'});
    var left = 58, right = 46, top = 16, bottom = 40, width = 720 - left - right, height = 270 - top - bottom;
    var max = Math.max.apply(null, rows.map(function(row){return row[valueKey];})) * 1.12;
    var yoys = rows.map(function(row){return row[yoyKey];}).filter(function(value){return value != null;});
    var yoyMin = yoys.length ? Math.min.apply(null, yoys.concat([0])) - 2 : -10;
    var yoyMax = yoys.length ? Math.max.apply(null, yoys.concat([0])) + 2 : 10;
    function x(index){return left + (index + 0.5) * width / rows.length;}
    function yVal(value){return top + (max - value) / max * height;}
    function yYoy(value){return top + (yoyMax - value) / (yoyMax - yoyMin) * height;}
    var barW = Math.max(6, width / rows.length * 0.62);
    for(var tick = 0; tick < 4; tick++){
      var value = max * tick / 3;
      var yy = yVal(value);
      plot.appendChild(svg('line', {x1:left, y1:yy, x2:720 - right, y2:yy, stroke:'#243044'}));
      plot.appendChild(svgText({x:left - 8, y:yy + 4, 'text-anchor':'end', fill:'#94a3b8', 'font-size':11}, fmt(value / 1000000, 1)));
      var yoyTick = yoyMin + (yoyMax - yoyMin) * tick / 3;
      plot.appendChild(svgText({x:720 - right + 8, y:yYoy(yoyTick) + 4, fill:'#fbbf24', 'font-size':11}, signed(yoyTick, 0) + '%'));
    }
    if(yoyMin < 0 && yoyMax > 0){
      plot.appendChild(svg('line', {x1:left, y1:yYoy(0), x2:720 - right, y2:yYoy(0), stroke:'#475569', 'stroke-dasharray':'3 3'}));
    }
    rows.forEach(function(row, index){
      var h = row[valueKey] / max * height;
      plot.appendChild(svg('rect', {x:x(index) - barW / 2, y:yVal(row[valueKey]), width:barW, height:h, rx:3, fill:color}));
      if(index % 2 === 0 || index === rows.length - 1){
        plot.appendChild(svgText({x:x(index), y:258, 'text-anchor':'middle', fill:'#94a3b8', 'font-size':10}, row.month.slice(2)));
      }
    });
    var d = '', started = false;
    rows.forEach(function(row, index){
      if(row[yoyKey] == null){started = false; return;}
      d += (started ? 'L' : 'M') + x(index) + ' ' + yYoy(row[yoyKey]) + ' ';
      started = true;
      plot.appendChild(svg('circle', {cx:x(index), cy:yYoy(row[yoyKey]), r:2.6, fill:'#fbbf24'}));
    });
    if(d) plot.appendChild(svg('path', {d:d, fill:'none', stroke:'#fbbf24', 'stroke-width':2}));
    attachHover(wrap, plot, rows, function(index){
      var row = rows[index];
      return monthLabel(row.month) + ' · ' + fmt(row[valueKey], 0) + (row[yoyKey] == null ? '' : ' · YoY ' + signed(row[yoyKey], 1) + '%');
    });
    return wrap;
  }

  function sfoPlot(rows){
    var wrap = chartHost();
    var plot = svg('svg', {viewBox:'0 0 720 270', role:'img'});
    var left = 58, right = 46, top = 16, bottom = 40, width = 720 - left - right, height = 270 - top - bottom;
    var max = Math.max.apply(null, rows.map(function(row){return row.trips_total;})) * 1.12;
    var yoys = rows.map(function(row){return row.yoy_pct;}).filter(function(value){return value != null;});
    var yoyMin = Math.min.apply(null, yoys.concat([0])) - 2;
    var yoyMax = Math.max.apply(null, yoys.concat([0])) + 2;
    function x(index){return left + (index + 0.5) * width / rows.length;}
    function yVal(value){return top + (max - value) / max * height;}
    function yYoy(value){return top + (yoyMax - value) / (yoyMax - yoyMin) * height;}
    var barW = Math.max(6, width / rows.length * 0.62);
    for(var tick = 0; tick < 4; tick++){
      var value = max * tick / 3;
      var yy = yVal(value);
      plot.appendChild(svg('line', {x1:left, y1:yy, x2:720 - right, y2:yy, stroke:'#243044'}));
      plot.appendChild(svgText({x:left - 8, y:yy + 4, 'text-anchor':'end', fill:'#94a3b8', 'font-size':11}, fmt(value / 1000, 0)));
      var yoyTick = yoyMin + (yoyMax - yoyMin) * tick / 3;
      plot.appendChild(svgText({x:720 - right + 8, y:yYoy(yoyTick) + 4, fill:'#fbbf24', 'font-size':11}, signed(yoyTick, 0) + '%'));
    }
    rows.forEach(function(row, index){
      var pickH = row.pickups / max * height;
      var dropH = row.dropoffs / max * height;
      plot.appendChild(svg('rect', {x:x(index) - barW / 2, y:yVal(row.pickups), width:barW, height:pickH, fill:'#4a9eff'}));
      plot.appendChild(svg('rect', {x:x(index) - barW / 2, y:yVal(row.trips_total), width:barW, height:dropH, fill:'#38bdf8'}));
      if(index % 3 === 0 || index === rows.length - 1){
        plot.appendChild(svgText({x:x(index), y:258, 'text-anchor':'middle', fill:'#94a3b8', 'font-size':10}, row.month.slice(2)));
      }
    });
    var d = '', started = false;
    rows.forEach(function(row, index){
      if(row.yoy_pct == null){started = false; return;}
      d += (started ? 'L' : 'M') + x(index) + ' ' + yYoy(row.yoy_pct) + ' ';
      started = true;
      plot.appendChild(svg('circle', {cx:x(index), cy:yYoy(row.yoy_pct), r:2.6, fill:'#fbbf24'}));
    });
    if(d) plot.appendChild(svg('path', {d:d, fill:'none', stroke:'#fbbf24', 'stroke-width':2}));
    attachHover(wrap, plot, rows, function(index){
      var row = rows[index];
      return monthLabel(row.month) + ' · ' + fmt(row.trips_total, 0) + ' · PU ' + fmt(row.pickups, 0) + ' · DO ' + fmt(row.dropoffs, 0) + (row.yoy_pct == null ? '' : ' · YoY ' + signed(row.yoy_pct, 1) + '%');
    });
    return wrap;
  }

  function laxPlot(rows){
    var wrap = chartHost();
    var plot = svg('svg', {viewBox:'0 0 720 250', role:'img'});
    var left = 58, right = 20, top = 18, bottom = 42, width = 720 - left - right, height = 250 - top - bottom;
    var max = Math.max.apply(null, rows.map(function(row){return row.tnc_monthly;})) * 1.15;
    function x(index){return left + (index + 0.5) * width / rows.length;}
    var barW = Math.min(72, width / rows.length * 0.45);
    rows.forEach(function(row, index){
      var h = row.tnc_monthly / max * height;
      plot.appendChild(svg('rect', {x:x(index) - barW / 2, y:top + height - h, width:barW, height:h, rx:6, fill:'#4a9eff'}));
      plot.appendChild(svgText({x:x(index), y:top + height - h - 8, 'text-anchor':'middle', fill:'#e2e8f0', 'font-size':11}, fmt(row.tnc_monthly, 0)));
      plot.appendChild(svgText({x:x(index), y:236, 'text-anchor':'middle', fill:'#94a3b8', 'font-size':11}, row.month));
    });
    attachHover(wrap, plot, rows, function(index){
      var row = rows[index];
      return monthLabel(row.month) + ' · ' + fmt(row.tnc_monthly, 0) + (row.yoy_pct == null ? '' : ' · YoY ' + signed(row.yoy_pct, 1) + '%');
    });
    return wrap;
  }

  function bonusPlot(rows){
    var plot = svg('svg', {viewBox:'0 0 680 280', role:'img'});
    var max = Math.max.apply(null, rows.map(function(row){return row.guarantee_usd;}));
    rows.forEach(function(row, index){
      var y = 16 + index * 26;
      var width = row.guarantee_usd / max * 430;
      plot.appendChild(svgText({x:168, y:y + 12, 'text-anchor':'end', fill:'#cbd5e1', 'font-size':12}, row.city));
      plot.appendChild(svg('rect', {x:178, y:y, width:width, height:16, rx:4, fill:'#4a9eff'}));
      plot.appendChild(svgText({x:186 + width, y:y + 12, fill:'#e2e8f0', 'font-size':12}, '$' + fmt(row.guarantee_usd, 0)));
    });
    return plot;
  }

  function registerSources(data){
    if(!root.WaveSources && !root.WaveDataLog) return;
    var text = (data.methodology || []).map(function(item){
      var parts = (he() ? item.calc_he : item.calc_en).concat(he() ? item.freq_he : item.freq_en);
      return L(item.title_he, item.title_en) + '\n' + parts.map(function(part){return part.text || '';}).join('');
    }).join('\n\n');
    var links = [];
    (data.methodology || []).forEach(function(item){
      (item.links || []).forEach(function(part){
        if(part.url && /^https?:/i.test(part.url)) links.push({title: part.text || part.url, url: part.url});
      });
    });
    (data.signal_feed && data.signal_feed.items || []).forEach(function(item){
      if(item.url && /^https?:/i.test(item.url)) links.push({title: item.actor + ' · ' + item.date, url: item.url});
    });
    if(root.WaveSources) root.WaveSources.record('uber-tracker', L('UBER TRACKER · מקורות ומתודולוגיה', 'UBER TRACKER · sources and methodology'), text, links);
    if(root.WaveDataLog){
      (data.methodology || []).forEach(function(item){
        var parts = he() ? item.calc_he : item.calc_en;
        var freq = he() ? item.freq_he : item.freq_en;
        var note = (parts || []).concat(freq || []).map(function(part){return part.text || '';}).join('');
        var itemLinks = (item.links || []).filter(function(part){return part.url && /^https?:/i.test(part.url);}).map(function(part){return {title: part.text || part.url, url: part.url};});
        root.WaveDataLog.record('uber-tracker:' + item.id, {section:'UBER TRACKER', metric:L(item.title_he, item.title_en), source:itemLinks.length ? itemLinks[0].title : '', pulledAt:'', notes:note, links:itemLinks, skipSources:true});
      });
    }
  }

  function kpi(parent, label, value, delta, note){
    var node = el('div', 'ut-kpi');
    node.appendChild(el('div', 'ut-gloss', label));
    var strong = el('b');
    strong.appendChild(bdi(value));
    node.appendChild(strong);
    if(delta != null){
      var change = el('div', 'ut-delta' + yoyClass(typeof delta === 'number' ? delta : null));
      var digits = typeof delta === 'number' && Math.abs(delta) < 10 && Math.abs(delta * 10 - Math.round(delta * 10)) > 1e-9 ? 2 : 1;
      change.appendChild(bdi(typeof delta === 'number' ? signed(delta, digits) + '%' : delta));
      node.appendChild(change);
    }
    if(note) node.appendChild(el('div', 'ut-gloss', note));
    parent.appendChild(node);
  }

  function sourceLink(){
    var link = el('a', null, L('מקורות ומתודולוגיה', 'Sources and methodology'));
    if(document.getElementById('navPanel') && typeof root.navigate === 'function'){
      link.href = '#page=sources';
      link.addEventListener('click', function(event){event.preventDefault(); root.navigate('sources');});
    }else{
      link.href = '?view=sources';
    }
    return link;
  }

  function renderFeed(parent, data){
    var section = el('section', 'ut-feed');
    heading(section, L('פיד אותות · 4 שכבות', 'Four-layer signal feed'), L('בכירים, אנליסטים, X ורגולציה. הסינון לפי שכבה וחלון זמן.', 'Executives, analysts, X and regulation. Filter by layer and time window.'));
    var layers = el('div', 'ut-pills');
    [['all', 'הכל'], ['executives', 'בכירים'], ['analysts', 'אנליסטים'], ['x', 'X'], ['regulatory', 'רגולציה']].forEach(function(pair){
      var btn = el('button', 'ut-pill' + (feedLayer === pair[0] ? ' is-on' : ''), pair[1]);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', feedLayer === pair[0] ? 'true' : 'false');
      btn.addEventListener('click', function(){feedLayer = pair[0]; render(bundle);});
      layers.appendChild(btn);
    });
    var windows = el('div', 'ut-pills');
    [['7d', '7 ימים'], ['30d', '30 ימים']].forEach(function(pair){
      var btn = el('button', 'ut-pill' + (feedWindow === pair[0] ? ' is-on' : ''), pair[1]);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', feedWindow === pair[0] ? 'true' : 'false');
      btn.addEventListener('click', function(){feedWindow = pair[0]; render(bundle);});
      windows.appendChild(btn);
    });
    section.appendChild(layers);
    section.appendChild(windows);
    var items = ((data.signal_feed && data.signal_feed.items) || []).filter(function(item){
      if(feedLayer !== 'all' && item.layer !== feedLayer) return false;
      if(feedWindow === '7d') return item.window === '7d';
      return item.window === '7d' || item.window === '30d';
    });
    if(!items.length){
      section.appendChild(el('p', 'ut-gloss', L('אין אותות בחלון הזה.', 'No signals in this window.')));
    }
    items.forEach(function(item){
      var row = el('article', 'ut-signal');
      var meta = el('div', 'ut-signal-meta');
      meta.appendChild(bdi(dateHe(item.date)));
      meta.appendChild(document.createTextNode(' · '));
      var actor = el('strong');
      actor.appendChild(bdi(item.actor));
      meta.appendChild(actor);
      if(item.action){
        meta.appendChild(document.createTextNode(' · '));
        meta.appendChild(bdi(item.action));
      }
      row.appendChild(meta);
      var summary = el('p');
      fillHebrew(summary, item.summary_he);
      row.appendChild(summary);
      var tags = el('div', 'ut-tags');
      (item.tags_he || []).forEach(function(tag){
        tags.appendChild(el('span', 'ut-tag', tag));
      });
      var link = document.createElement('a');
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.dir = 'ltr';
      link.appendChild(bdi(item.outlet || item.url));
      tags.appendChild(link);
      row.appendChild(tags);
      section.appendChild(row);
    });
    parent.appendChild(section);
  }

  function render(data){
    host.replaceChildren();
    host.className = 'ut';
    host.dir = he() ? 'rtl' : 'ltr';
    host.lang = he() ? 'he' : 'en';
    registerSources(data);

    var nyc = data.series.nyc_hvfhv.observations;
    var chicago = data.series.chicago_tnp.observations;
    var sfo = data.series.sfo_tnc.observations;
    var lax = data.series.lax_tnc.observations;
    var illinois = data.series.illinois_tnc.observation;
    var nycLast = nyc[nyc.length - 1];
    var chicagoLast = chicago[chicago.length - 1];
    var sfoLast = sfo[sfo.length - 1];
    var laxLast = lax[lax.length - 1];

    var head = el('header', 'ut-head');
    head.appendChild(el('div', 'ut-kicker', L('מחקר חברות', 'Company research')));
    var h1 = el('h1');
    h1.appendChild(bdi('UBER TRACKER'));
    head.appendChild(h1);
    head.appendChild(el('p', 'ut-gloss', L('נפח TNC מאומת בערים אמריקאיות, הדפסת החברה, ופיד אותות ממקור ראשון.', 'Verified US city TNC volume, the company print, and a first-hand signal feed.')));
    host.appendChild(head);

    var kpis = el('section', 'ut-kpis');
    kpi(kpis, L('NYC Uber · אוק׳ 2026', 'NYC Uber · Oct 2026'), fmt(nycLast.uber_month_est, 0), nycLast.uber_yoy_pct, L('נתח ' + fmt(nycLast.uber_share_pct, 2) + '%', 'Share ' + fmt(nycLast.uber_share_pct, 2) + '%'));
    kpi(kpis, L('שיקגו TNP · אוק׳ 2026', 'Chicago TNP · Oct 2026'), fmt(chicagoLast.trips_total, 0), Number(chicagoLast.yoy_pct.toFixed(2)), L('כל הספקים', 'All providers'));
    kpi(kpis, L('SFO TNC · אוק׳ 2026', 'SFO TNC · Oct 2026'), fmt(sfoLast.trips_total, 0), Number(sfoLast.yoy_pct.toFixed(2)), L('איסוף + הורדה', 'Pickups + drop-offs'));
    kpi(kpis, L('LAX TNC · נוב׳ 2026', 'LAX TNC · Nov 2026'), fmt(laxLast.tnc_monthly, 0), laxLast.yoy_pct, L('מצטבר ' + signed(laxLast.ytd_yoy_pct, 1) + '%', 'YTD ' + signed(laxLast.ytd_yoy_pct, 1) + '%'));
    kpi(kpis, L('אילינוי · נתח Uber', 'Illinois · Uber share'), fmt(illinois.uber_share_pct, 2) + '%', null, L('דיווח עיתונאי · 5–30 בנוב׳', 'Press-reported · 5–30 Nov'));
    host.appendChild(kpis);

    var read = el('section', 'ut-read');
    badge(read, 'ut-inf', L('הסקה מהפרוקסי', 'Inference from proxies'));
    var strong = el('strong');
    strong.appendChild(document.createTextNode(L(data.inference.label_he, data.inference.label_en)));
    read.appendChild(strong);
    var line = el('p');
    fillHebrew(line, L(data.inference.line_he, data.inference.line_en));
    read.appendChild(line);
    host.appendChild(read);

    var facts = card(host, true);
    badge(facts, 'ut-fact', L('עובדה', 'Fact'));
    heading(facts, L('הדפסת Q3 2026', 'Q3 2026 print'), 'Exhibit 99.1 · UBER');
    var grid = el('div', 'ut-facts');
    data.sec_print.forEach(function(row){
      var metric = el('div', 'ut-metric');
      metric.appendChild(el('div', 'ut-gloss', L(row.label_he, row.label_en)));
      var value = el('b');
      value.appendChild(bdi(fmt(row.q3_2026, row.unit === 'USD' ? 2 : 0)));
      metric.appendChild(value);
      var change = el('div', 'ut-gloss');
      change.appendChild(document.createTextNode(L('מול ', 'vs ') ));
      change.appendChild(bdi(fmt(row.q3_2025, row.unit === 'USD' ? 2 : 0)));
      change.appendChild(document.createTextNode(' · '));
      change.appendChild(bdi(signed(row.yoy_pct, 0) + '%'));
      if(row.cc_yoy_pct != null){
        change.appendChild(document.createTextNode(L(' · מטבע קבוע ', ' · constant currency ')));
        change.appendChild(bdi(signed(row.cc_yoy_pct, 0) + '%'));
      }
      metric.appendChild(change);
      grid.appendChild(metric);
    });
    facts.appendChild(grid);
    var guide = el('p');
    guide.dir = he() ? 'rtl' : 'ltr';
    guide.appendChild(document.createTextNode(L('תחזית החברה ל-Q4, לא קונצנזוס: הזמנות ברוטו ', 'Company Q4 outlook, not consensus: Gross Bookings ')));
    guide.appendChild(bdi('$' + data.q4_guide.low_usd_b + '–' + data.q4_guide.high_usd_b + 'B'));
    guide.appendChild(document.createTextNode(L(', צמיחה במטבע קבוע ', ', constant-currency growth ')));
    guide.appendChild(bdi(data.q4_guide.cc_yoy_low_pct + '–' + data.q4_guide.cc_yoy_high_pct + '%'));
    guide.appendChild(document.createTextNode('.'));
    facts.appendChild(guide);

    host.appendChild(el('h2', null, L('נפח עירוני מאומת', 'Verified city volume')));
    var charts = el('div', 'ut-grid');

    var nycCard = card(charts, true);
    badge(nycCard, 'ut-fact', L('עובדה', 'Fact'));
    heading(nycCard, L('ניו יורק · Uber מול Lyft ונתח Uber', 'New York · Uber vs Lyft and Uber share'), L('נסיעות חודשיות HVFHV עד אוק׳ 2026. ציר שמאל במיליוני נסיעות. כחול Uber, כתום Lyft, ירוק מקווקו נתח.', 'Monthly HVFHV trips through Oct 2026. Left axis is millions of trips. Blue Uber, orange Lyft, dashed green share.'));
    nycCard.appendChild(nycPlot(nyc));
    nycCard.appendChild(table(
      [[L('חודש', 'Month'), true], ['Uber', true], ['Lyft', true], [L('נתח Uber', 'Uber share'), true], [L('מול שנה', 'YoY'), true]],
      nyc.map(function(row){return [monthLabel(row.month), fmt(row.uber_month_est, 0), fmt(row.lyft_month_est, 0), fmt(row.uber_share_pct, 2) + '%', row.uber_yoy_pct == null ? '—' : signed(row.uber_yoy_pct, 1) + '%'];})
    ));

    var chicagoCard = card(charts, true);
    badge(chicagoCard, 'ut-fact', L('עובדה', 'Fact'));
    heading(chicagoCard, L('שיקגו · נסיעות TNP עירוניות', 'Chicago · citywide TNP trips'), L('22 חודשים עד אוק׳ 2026. עמודות: מיליוני נסיעות. קו צהוב וציר ימין: שינוי שנתי. אין פיצול חברות.', '22 months through Oct 2026. Bars: millions of trips. Yellow line and right axis: year-over-year. No company split.'));
    chicagoCard.appendChild(comboPlot(chicago, 'trips_total', 'yoy_pct', '#4a9eff'));
    chicagoCard.appendChild(table(
      [[L('חודש', 'Month'), true], [L('נסיעות', 'Trips'), true], [L('מול שנה', 'YoY'), true]],
      chicago.map(function(row){return [monthLabel(row.month), fmt(row.trips_total, 0), row.yoy_pct == null ? '—' : signed(row.yoy_pct, 1) + '%'];})
    ));

    var sfoCard = card(charts, true);
    badge(sfoCard, 'ut-fact', L('עובדה', 'Fact'));
    heading(sfoCard, L('SFO · נסיעות TNC בשדה', 'SFO · airport TNC trips'), L('25 חודשים עד אוק׳ 2026. ציר שמאל באלפי נסיעות. כחול איסוף, תכלת הורדה, קו צהוב וציר ימין: שינוי שנתי.', '25 months through Oct 2026. Left axis is thousands of trips. Blue pickups, cyan drop-offs, yellow line and right axis: year-over-year.'));
    sfoCard.appendChild(sfoPlot(sfo));
    sfoCard.appendChild(table(
      [[L('חודש', 'Month'), true], [L('איסוף', 'Pickups'), true], [L('הורדה', 'Drop-offs'), true], [L('סה״כ', 'Total'), true], [L('מול שנה', 'YoY'), true]],
      sfo.map(function(row){return [monthLabel(row.month), fmt(row.pickups, 0), fmt(row.dropoffs, 0), fmt(row.trips_total, 0), row.yoy_pct == null ? '—' : signed(row.yoy_pct, 1) + '%'];})
    ));

    var laxCard = card(charts);
    badge(laxCard, 'ut-fact', L('עובדה', 'Fact'));
    heading(laxCard, L('LAX · נסיעות TNC', 'LAX · TNC trips'), L('רק החודשים שפורסמו בדוח LAWA. חודשים חסרים אינם ממולאים.', 'Only months published in the LAWA report. Missing months are not filled in.'));
    laxCard.appendChild(laxPlot(lax));
    laxCard.appendChild(table(
      [[L('חודש', 'Month'), true], [L('נסיעות', 'Trips'), true], [L('מול שנה', 'YoY'), true], [L('מצטבר מול שנה', 'YTD YoY'), true]],
      lax.map(function(row){return [monthLabel(row.month), fmt(row.tnc_monthly, 0), row.yoy_pct == null ? '—' : signed(row.yoy_pct, 1) + '%', row.ytd_yoy_pct == null ? '—' : signed(row.ytd_yoy_pct, 1) + '%'];})
    ));

    var ilCard = card(charts);
    badge(ilCard, 'ut-press', L('דיווח עיתונאי', 'Press-reported'));
    heading(ilCard, L('אילינוי · Uber מול Lyft', 'Illinois · Uber vs Lyft'), illinois.period_he);
    var ilGrid = el('div', 'ut-il');
    [['Uber', illinois.uber_total], ['Lyft', illinois.lyft_total], [L('נתח Uber', 'Uber share'), fmt(illinois.uber_share_pct, 2) + '%']].forEach(function(pair){
      var metric = el('div', 'ut-metric');
      metric.appendChild(el('div', 'ut-gloss', pair[0]));
      var value = el('b');
      value.appendChild(bdi(typeof pair[1] === 'number' ? fmt(pair[1], 0) : pair[1]));
      metric.appendChild(value);
      ilGrid.appendChild(metric);
    });
    ilCard.appendChild(ilGrid);
    var ilNote = el('p', 'ut-gloss');
    fillHebrew(ilNote, L('המספרים מדווחים ב-The Times Weekly ומצטטים את מזכיר המדינה. חודש חלקי, בלי השוואה לשנה קודמת, ולא אומתו מול הורדה רשמית.', 'Figures are reported by The Times Weekly citing the Secretary of State. Partial month, no year-ago pair, and not verified against an official download.'));
    ilCard.appendChild(ilNote);
    var ilLink = document.createElement('a');
    ilLink.href = illinois.source_url;
    ilLink.target = '_blank';
    ilLink.rel = 'noopener noreferrer';
    ilLink.appendChild(bdi('The Times Weekly'));
    ilCard.appendChild(ilLink);
    host.appendChild(charts);

    renderFeed(host, data);

    var bonusCard = card(host, true);
    badge(bonusCard, 'ut-fact', L('עובדה', 'Fact'));
    heading(bonusCard, L('מודעות בונוס לנהגים', 'Driver guarantee ads'), L('5 בנובמבר 2026', '5 November 2026'));
    var bonuses = data.series.driver_bonuses.observations;
    bonusCard.appendChild(bonusPlot(bonuses));
    bonusCard.appendChild(table(
      [[L('עיר', 'City'), false], [L('ערובה $', 'Guarantee $'), true], [L('נסיעות נדרשות', 'Trips required'), true], [L('חלון, ימים', 'Window, days'), true]],
      bonuses.map(function(row){return [row.city, fmt(row.guarantee_usd, 0), fmt(row.trips_required, 0), fmt(row.window_days, 0)];})
    ));

    var note = el('p', 'ut-note');
    fillHebrew(note, L('מחיר נסיעה, זמן המתנה, סא\'רג\' ונתוני Eats עדיין לא נצפו. תא ריק אינו אפס.', 'Fare, wait, surge and Eats figures are still unobserved. An empty cell is not zero.'));
    host.appendChild(note);

    var foot = el('p', 'ut-sources');
    foot.appendChild(sourceLink());
    foot.appendChild(document.createTextNode(L(' · קלט מחקר, לא המלצת מסחר.', ' · Research input, not a trade recommendation.')));
    host.appendChild(foot);
  }

  function mount(node){
    host = node;
    if(!host) return Promise.resolve();
    if(bundle){render(bundle); return Promise.resolve();}
    host.className = 'ut';
    host.dir = he() ? 'rtl' : 'ltr';
    host.textContent = L('טוען את תמונת המצב הציבורית…', 'Loading the public snapshot…');
    return fetch(dataUrl(), {cache:'no-cache'}).then(function(response){
      if(!response.ok) throw new Error('bundle');
      return response.json();
    }).then(function(data){
      bundle = data;
      render(bundle);
    }).catch(function(){
      host.replaceChildren();
      host.appendChild(el('p', null, L('תמונת המצב לא נטענה.', 'The snapshot did not load.')));
      var retry = el('button', null, L('ניסיון נוסף', 'Retry'));
      retry.type = 'button';
      retry.addEventListener('click', function(){bundle = null; mount(host);});
      host.appendChild(retry);
    });
  }

  var previous = root.onLangChange;
  root.onLangChange = function(lang){
    if(typeof previous === 'function') previous(lang);
    if(bundle && host) render(bundle);
  };
  root.WaveUberTracker = {open:function(){return mount(document.getElementById('uberTracker'));}, mount:mount};
})(typeof window !== 'undefined' ? window : globalThis);
