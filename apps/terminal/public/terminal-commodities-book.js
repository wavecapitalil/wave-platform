/* Renders the commodities positioning blocks under the central-bank survey. */
(function(root){
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var cache = {cot:null, finra:null, perps:null};
  var ready = false, loading = null, host = null;

  function C(){ return root.WaveCommoditiesCalc; }
  function lang(){ return typeof root.getLang === 'function' && root.getLang() === 'he' ? 'he' : 'en'; }
  function tr(key, fallback){ return typeof root.t === 'function' ? root.t(key, fallback) : fallback; }
  function fill(key, fallback, map){
    var text = tr(key, fallback);
    Object.keys(map || {}).forEach(function(name){
      text = text.split('{' + name + '}').join(map[name] == null ? '' : String(map[name]));
    });
    return text;
  }
  function el(tag, cls){
    var node = document.createElement(tag);
    if(cls) node.className = cls;
    return node;
  }
  function bdi(text, cls){
    var node = el('bdi', cls || 'cmdty-num');
    node.textContent = text == null ? '' : String(text);
    return node;
  }
  function svg(tag, attrs, text){
    var node = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function(key){ node.setAttribute(key, attrs[key]); });
    if(text != null) node.textContent = String(text);
    return node;
  }
  function tip(labelNode, text){
    if(!text) return labelNode;
    var button = el('button', labelNode ? 'cmdty-tip' : 'cmdty-tip');
    button.type = 'button';
    button.setAttribute('aria-label', tr('cmdty.tip', 'Details'));
    if(labelNode) button.appendChild(labelNode);
    else button.appendChild(el('span', 'cmdty-tip-mark')).textContent = 'i';
    var bubble = el('span', 'cmdty-tip-bubble');
    bubble.setAttribute('role', 'tooltip');
    bubble.textContent = text;
    button.appendChild(bubble);
    button.addEventListener('click', function(event){
      event.stopPropagation();
      var open = button.getAttribute('aria-expanded') === 'true';
      if(host) host.querySelectorAll('[aria-expanded="true"]').forEach(function(node){ node.removeAttribute('aria-expanded'); });
      if(!open) button.setAttribute('aria-expanded', 'true');
    });
    return button;
  }
  function info(text){
    var mark = el('span', 'cmdty-tip-mark');
    mark.textContent = 'i';
    return tip(mark, text);
  }
  function stat(label, value, sub, help){
    var box = el('div', 'cmdty-stat');
    var row = el('div', 'cmdty-label');
    row.appendChild(document.createTextNode(label));
    if(help) row.appendChild(info(help));
    box.appendChild(row);
    if(value == null){
      var missing = el('div', 'cmdty-value cmdty-na');
      missing.textContent = tr('cmdty.unavailable', 'Unavailable');
      box.appendChild(missing);
    } else {
      var strong = el('div', 'cmdty-value');
      strong.appendChild(bdi(value));
      box.appendChild(strong);
    }
    if(sub){
      var note = el('div', 'cmdty-sub');
      note.appendChild(bdi(sub));
      box.appendChild(note);
    }
    return box;
  }
  function sourceLine(name, url, date){
    var line = el('p', 'cmdty-source');
    if(url){
      var link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.appendChild(bdi(name, ''));
      line.appendChild(link);
    } else line.appendChild(bdi(name, ''));
    if(date){
      line.appendChild(document.createTextNode(' · '));
      line.appendChild(bdi(date, ''));
    }
    return line;
  }
  function block(title){
    var section = el('section', 'cmdty-block');
    var head = el('div', 'cmdty-head');
    var heading = document.createElement('h2');
    heading.textContent = title;
    head.appendChild(heading);
    section.appendChild(head);
    section._head = head;
    return section;
  }
  function chart(rows, nov){
    var width = 720, height = 268, left = 54, right = 58, top = 16, bottom = 28;
    var plotW = width - left - right, plotH = height - top - bottom;
    var oi = rows.map(function(r){ return r.openInterest; });
    var mm = rows.map(function(r){ return r.mmNet; });
    function extent(values){
      var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
      var span = max - min || 1;
      return [min - span * 0.04, max + span * 0.04];
    }
    var oiRange = extent(oi), mmRange = extent(mm);
    function x(i){ return left + (rows.length === 1 ? plotW / 2 : plotW * i / (rows.length - 1)); }
    function y(value, range){ return top + (range[1] - value) / (range[1] - range[0]) * plotH; }
    var picture = svg('svg', {viewBox:'0 0 ' + width + ' ' + height, role:'img', direction:'ltr'});
    picture.setAttribute('aria-label', tr('cmdty.cot.title', 'Gold COMEX positioning'));
    [0, 1, 2, 3].forEach(function(step){
      var value = oiRange[0] + (oiRange[1] - oiRange[0]) * step / 3;
      var py = y(value, oiRange);
      picture.appendChild(svg('line', {x1:left, y1:py, x2:width - right, y2:py, stroke:'#8ea3bb', 'stroke-opacity':'0.18'}));
      picture.appendChild(svg('text', {x:left - 8, y:py + 4, 'text-anchor':'end', fill:'#8ea3bb', 'font-size':'11'}, Math.round(value / 1000) + 'k'));
    });
    [0, 1, 2, 3].forEach(function(step){
      var value = mmRange[0] + (mmRange[1] - mmRange[0]) * step / 3;
      var py = y(value, mmRange);
      var label = (value > 0 ? '+' : '') + Math.round(value / 1000) + 'k';
      picture.appendChild(svg('text', {x:width - right + 8, y:py + 4, 'text-anchor':'start', fill:'#e0b15a', 'font-size':'11'}, label));
    });
    if(nov){
      var i0 = rows.findIndex(function(r){ return r.date === nov.fromDate; });
      var i1 = rows.findIndex(function(r){ return r.date === nov.toDate; });
      if(i0 >= 0 && i1 >= 0){
        var band = svg('rect', {x:Math.min(x(i0), x(i1)), y:top, width:Math.max(2, Math.abs(x(i1) - x(i0))), height:plotH, fill:'#e0b15a', 'fill-opacity':'0.16'});
        picture.appendChild(band);
      }
    }
    function points(values, range){
      return values.map(function(value, i){ return x(i).toFixed(1) + ',' + y(value, range).toFixed(1); }).join(' ');
    }
    picture.appendChild(svg('polyline', {points:points(oi, oiRange), fill:'none', stroke:'#7eb6ff', 'stroke-width':'1.6'}));
    picture.appendChild(svg('polyline', {points:points(mm, mmRange), fill:'none', stroke:'#e0b15a', 'stroke-width':'1.6'}));
    [rows[0], rows[Math.floor(rows.length / 2)], rows[rows.length - 1]].forEach(function(row, index){
      if(!row) return;
      var i = index === 0 ? 0 : index === 1 ? Math.floor(rows.length / 2) : rows.length - 1;
      picture.appendChild(svg('text', {x:x(i), y:height - 8, 'text-anchor':index === 0 ? 'start' : index === 2 ? 'end' : 'middle', fill:'#8ea3bb', 'font-size':'11'}, row.date.slice(0, 4)));
    });
    return picture;
  }
  function bars(shares){
    var wrap = el('div', 'cmdty-bars');
    var sum = shares.reduce(function(total, row){ return total + Number(row.sharePct || 0); }, 0);
    shares.forEach(function(row){
      var line = el('div', 'cmdty-bar-row');
      line.appendChild(bdi(row.leverage + 'x'));
      var track = el('div', 'cmdty-bar-track');
      var fillBar = el('span', 'cmdty-bar-fill');
      fillBar.style.width = Math.max(0, Math.min(100, Number(row.sharePct) || 0)) + '%';
      track.appendChild(fillBar);
      line.appendChild(track);
      line.appendChild(bdi(row.sharePct + '%'));
      wrap.appendChild(line);
    });
    wrap.dataset.sum = String(sum);
    return wrap;
  }
  function comparison(model){
    var calc = C();
    var scroll = el('div', 'cmdty-scroll');
    var table = document.createElement('table');
    var headers = [tr('cmdty.table.metric','Metric'), tr('cmdty.table.current','Current'), tr('cmdty.table.peak','Peak'), tr('cmdty.table.date','Peak date'), tr('cmdty.table.of','% of peak'), tr('cmdty.table.pct','Percentile')];
    var head = document.createElement('tr');
    headers.forEach(function(label, index){
      var cell = document.createElement('th');
      if(index) cell.className = 'num';
      cell.textContent = label;
      head.appendChild(cell);
    });
    table.appendChild(head);
    function row(label, cells, help){
      var trRow = document.createElement('tr');
      var name = document.createElement('td');
      name.textContent = label;
      if(help) name.appendChild(info(help));
      trRow.appendChild(name);
      cells.forEach(function(value, index){
        var cell = document.createElement('td');
        cell.className = 'num';
        cell.dataset.label = headers[index + 1];
        if(value == null){
          var missing = el('span', 'cmdty-na');
          missing.textContent = tr('cmdty.unavailable', 'Unavailable');
          cell.appendChild(missing);
        } else cell.appendChild(bdi(value));
        trRow.appendChild(cell);
      });
      table.appendChild(trRow);
    }
    var cot = model.cot, margin = model.margin, perps = model.perps;
    row(tr('cmdty.table.mm','COMEX managed money net'), [
      cot.latest ? calc.fmtInt(cot.latest.mmNet, true) : null,
      cot.peak20 ? calc.fmtInt(cot.peak20.value, true) : null,
      cot.peak20 ? calc.fmtDate(cot.peak20.date, lang()) : null,
      calc.fmtPlainPct(cot.pctOfPeak20),
      cot.percentile20
    ], cot.shorter20 ? fill('cmdty.tip.short','History in this window starts {from}, short of 20 years.', {from:calc.fmtDate(cot.from20, lang())}) : '');
    var perpsHelp = perps.history ? '' : tr('cmdty.tip.perpsHist','No historical series, so peak, share of peak and percentile are omitted.');
    row(tr('cmdty.table.perps','Gold perps'), perps.history ? [
      calc.fmtUsd(perps.history[perps.history.length - 1].oi),
      perps.peak ? calc.fmtUsd(perps.peak.value) : null,
      perps.peak ? calc.fmtDate(perps.peak.date, lang()) : null,
      calc.fmtPlainPct(perps.pctOfPeak),
      perps.percentile
    ] : [null,null,null,null,null], perpsHelp);
    row(tr('cmdty.table.margin','Margin debt'), [
      margin.latest ? calc.fmtTrillionMillions(margin.latest.debitMillions) : null,
      margin.peak20 ? calc.fmtTrillionMillions(margin.peak20.value) : null,
      margin.peak20 ? calc.fmtDate(margin.peak20.date, lang()) : null,
      calc.fmtPlainPct(margin.pctOfPeak20),
      margin.percentile20
    ], margin.shorter20 ? fill('cmdty.tip.short','History in this window starts {from}, short of 20 years.', {from:calc.fmtDate(margin.from20, lang())}) : '');
    scroll.appendChild(table);
    return scroll;
  }
  function gauge(model){
    var calc = C();
    var config = calc.config;
    var wrap = el('div', 'cmdty-gauge');
    var bar = el('div', 'cmdty-gauge-bar');
    [config.accumulateBelow, config.cautionAbove].forEach(function(mark){
      var tick = el('span', 'cmdty-gauge-mark');
      tick.style.left = mark + '%';
      bar.appendChild(tick);
    });
    if(model.sentiment.value != null){
      var dot = el('span', 'cmdty-gauge-dot');
      dot.style.left = Math.max(0, Math.min(100, model.sentiment.value)) + '%';
      bar.appendChild(dot);
    }
    wrap.appendChild(bar);
    var scale = el('div', 'cmdty-gauge-scale');
    var left = el('span'); left.appendChild(bdi('0'));
    var acc = el('span', 'cmdty-zone-accumulate'); acc.textContent = tr('cmdty.index.accumulate','Accumulate');
    var caution = el('span', 'cmdty-zone-caution'); caution.textContent = tr('cmdty.index.caution','Caution');
    var right = el('span'); right.appendChild(bdi('100'));
    scale.appendChild(left); scale.appendChild(acc); scale.appendChild(caution); scale.appendChild(right);
    wrap.appendChild(scale);
    return wrap;
  }
  function indexTip(model){
    var config = C().config;
    var names = {
      mmNet: tr('cmdty.name.mm','managed-money net'),
      perpsOi7d: tr('cmdty.name.perps','gold perps 7-day open interest'),
      marginDebt: tr('cmdty.name.margin','margin debt')
    };
    var extra = tr('cmdty.tip.fullweights','All three inputs are in this reading.');
    if(model.sentiment.renormalized){
      extra = fill('cmdty.tip.reweight','Missing: {names}. Remaining weights were scaled to {shares}.', {
        names: model.sentiment.dropped.map(function(key){ return names[key]; }).join(', '),
        shares: model.sentiment.used.map(function(part){ return names[part.key] + ' ' + C().fmtPlainPct(part.weight * 100, 1); }).join(', ')
      });
    }
    return fill('cmdty.tip.index','Working hypothesis, not a published index. Weights: managed-money net {w1}%, gold-perps 7-day open interest {w2}%, margin debt {w3}%. Accumulate below {lo}. Caution above {hi}. Each input is its percentile over the last 20 years. {reweight}', {
      w1: config.weights.mmNet, w2: config.weights.perpsOi7d, w3: config.weights.marginDebt,
      lo: config.accumulateBelow, hi: config.cautionAbove, reweight: extra
    });
  }
  function render(){
    host = document.getElementById('cmdtyBook');
    if(!host || !C()) return;
    var calc = C();
    var model = calc.buildBook(cache.cot, cache.finra, cache.perps);
    var he = lang() === 'he';
    host.dir = he ? 'rtl' : 'ltr';
    host.lang = he ? 'he' : 'en';
    host.replaceChildren();

    var cot = block(tr('cmdty.cot.title','Gold COMEX positioning'));
    var cotStats = el('div', 'cmdty-stats');
    cotStats.appendChild(stat(tr('cmdty.oi','Open interest'), model.cot.latest ? calc.fmtInt(model.cot.latest.openInterest) : null));
    cotStats.appendChild(stat(tr('cmdty.mm','Managed money net'), model.cot.latest ? calc.fmtInt(model.cot.latest.mmNet, true) : null));
    cotStats.appendChild(stat(tr('cmdty.p5','5Y percentile'), model.cot.percentile5, null, model.cot.ok ? fill('cmdty.tip.p5','Latest {n5} weekly reports: {p5}. Latest {n3} reports: {p3}.', {n5:model.cot.reports5, p5:model.cot.percentile5, n3:model.cot.reports3, p3:model.cot.percentile3}) : ''));
    cotStats.appendChild(stat(tr('cmdty.peak','All-time peak'), model.cot.peakAll ? calc.fmtInt(model.cot.peakAll.value, true) : null, model.cot.peakAll ? calc.fmtDate(model.cot.peakAll.date, lang()) : null, model.cot.peakAll ? fill('cmdty.tip.peak','Highest managed-money net in the full series, {date}.', {date:calc.fmtDate(model.cot.peakAll.date, lang())}) : ''));
    cot.appendChild(cotStats);
    if(model.cot.rows.length){
      var frame = el('div', 'cmdty-chart');
      frame.appendChild(chart(model.cot.rows, model.cot.nov));
      cot.appendChild(frame);
      var legend = el('div', 'cmdty-legend');
      legend.appendChild(el('span')).appendChild(el('i', 'cmdty-swatch cmdty-oi'));
      legend.lastChild.appendChild(document.createTextNode(tr('cmdty.legendOi','Open interest')));
      var mmKey = el('span');
      mmKey.appendChild(el('i', 'cmdty-swatch cmdty-mm'));
      mmKey.appendChild(document.createTextNode(tr('cmdty.legendMm','Managed money net')));
      legend.appendChild(mmKey);
      cot.appendChild(legend);
    }
    if(model.cot.nov){
      var note = el('button', 'cmdty-note');
      note.type = 'button';
      note.appendChild(bdi(calc.fmtDate(model.cot.nov.fromDate, lang()) + ' → ' + calc.fmtDate(model.cot.nov.toDate, lang()) + '  ' + calc.fmtPct(model.cot.nov.changePct)));
      var bubble = el('span', 'cmdty-tip-bubble');
      bubble.setAttribute('role', 'tooltip');
      bubble.textContent = fill('cmdty.tip.nov','Open interest {fromOi} on {from} to {toOi} on {to}.', {
        fromOi: calc.fmtInt(model.cot.nov.fromOi), toOi: calc.fmtInt(model.cot.nov.toOi),
        from: calc.fmtDate(model.cot.nov.fromDate, lang()), to: calc.fmtDate(model.cot.nov.toDate, lang())
      });
      note.appendChild(bubble);
      note.addEventListener('click', function(event){
        event.stopPropagation();
        var open = note.getAttribute('aria-expanded') === 'true';
        host.querySelectorAll('[aria-expanded="true"]').forEach(function(node){ node.removeAttribute('aria-expanded'); });
        if(!open) note.setAttribute('aria-expanded', 'true');
      });
      cot.appendChild(note);
    }
    var slots = el('div', 'cmdty-stats');
    var liqHelp = tr('cmdty.tip.liq','Estimated liquidation contracts and price clusters were not supplied. No public feed is wired.');
    var above = model.liquidation.contractsAbove;
    var below = model.liquidation.contractsBelow;
    var clusters = model.liquidation.clusters;
    slots.appendChild(stat(tr('cmdty.above','Contracts above price'), above == null ? null : calc.fmtInt(above), null, above == null ? liqHelp : ''));
    slots.appendChild(stat(tr('cmdty.below','Contracts below price'), below == null ? null : calc.fmtInt(below), null, below == null ? liqHelp : ''));
    slots.appendChild(stat(tr('cmdty.clusters','Price clusters'), clusters ? clusters.map(function(item){ return item && item.price != null ? String(item.price) : String(item); }).join(' · ') : null, null, clusters ? '' : liqHelp));
    cot.appendChild(slots);
    cot.appendChild(sourceLine(tr('cmdty.src.cot','CFTC COT'), cache.cot && (cache.cot.reportUrl || cache.cot.sourceUrl), model.cot.asOf ? calc.fmtDate(model.cot.asOf, lang()) : null));
    host.appendChild(cot);

    var perps = block(tr('cmdty.perps.title','Gold perps'));
    var perpsStats = el('div', 'cmdty-stats');
    perpsStats.appendChild(stat(tr('cmdty.perpsOi','Aggregate open interest'), calc.fmtUsd(model.perps.totalOiUsd)));
    perpsStats.appendChild(stat(tr('cmdty.d1','24h open interest'), calc.fmtPct(model.perps.oiChange24hPct)));
    perpsStats.appendChild(stat(tr('cmdty.d7','7-day open interest'), calc.fmtPct(model.perps.oiChange7dPct), null, model.perps.oiChange7dPct == null ? tr('cmdty.tip.d7','7-day open interest change is not in the snapshot, and there is no history to calculate it.') : ''));
    perpsStats.appendChild(stat(tr('cmdty.levLong','Long leverage'), calc.fmtLev(model.perps.avgLeverageLong)));
    perpsStats.appendChild(stat(tr('cmdty.levShort','Short leverage'), calc.fmtLev(model.perps.avgLeverageShort)));
    perps.appendChild(perpsStats);
    if(model.perps.leverageShare.length){
      var shareLabel = el('div', 'cmdty-label');
      shareLabel.textContent = tr('cmdty.levShare','Liquidation share by leverage');
      var shareBars = bars(model.perps.leverageShare);
      var shareSum = Number(shareBars.dataset.sum);
      if(Math.round(shareSum) !== 100) shareLabel.appendChild(info(fill('cmdty.tip.share','Published shares sum to {sum}%. They are shown as supplied.', {sum:shareSum})));
      perps.appendChild(shareLabel);
      perps.appendChild(shareBars);
    }
    perps.appendChild(sourceLine(tr('cmdty.src.perps','CoinGlass / OptimistFi'), model.perps.sourceUrl, model.perps.sourceDate ? calc.fmtDate(model.perps.sourceDate, lang()) : null));
    host.appendChild(perps);

    var margin = block(tr('cmdty.margin.title','FINRA margin debt'));
    var marginStats = el('div', 'cmdty-stats');
    marginStats.appendChild(stat(tr('cmdty.margin.title','FINRA margin debt'), model.margin.latest ? calc.fmtTrillionMillions(model.margin.latest.debitMillions) : null, null, model.margin.latest ? fill('cmdty.tip.marginLatest','{raw} million dollars in the FINRA table.', {raw:calc.fmtMillions(model.margin.latest.debitMillions)}) : ''));
    marginStats.appendChild(stat(tr('cmdty.mom','Month'), calc.fmtPct(model.margin.momPct)));
    marginStats.appendChild(stat(tr('cmdty.yoy','Year'), calc.fmtPct(model.margin.yoyPct)));
    marginStats.appendChild(stat(tr('cmdty.marginPeak','Peak'), model.margin.peak20 ? calc.fmtTrillionMillions(model.margin.peak20.value) : null, model.margin.peak20 ? calc.fmtDate(model.margin.peak20.date, lang()) : null, model.margin.peak20 ? fill('cmdty.tip.marginPeak','{raw} million dollars, {date}.', {raw:calc.fmtMillions(model.margin.peak20.value), date:calc.fmtDate(model.margin.peak20.date, lang())}) : ''));
    margin.appendChild(marginStats);
    if(model.margin.rows.length){
      var marginChart = el('div', 'cmdty-chart');
      marginChart.appendChild(debtChart(model.margin.rows));
      margin.appendChild(marginChart);
    }
    margin.appendChild(comparison(model));
    margin.appendChild(sourceLine(tr('cmdty.src.finra','FINRA'), cache.finra && cache.finra.sourceUrl, model.margin.asOf ? calc.fmtDate(model.margin.asOf, lang()) : null));
    host.appendChild(margin);

    var index = block(tr('cmdty.index.title','Commodities Sentiment'));
    var chip = el('button', 'cmdty-chip');
    chip.type = 'button';
    chip.textContent = tr('cmdty.index.experimental','Experimental default');
    var indexBubble = el('span', 'cmdty-tip-bubble');
    indexBubble.setAttribute('role', 'tooltip');
    indexBubble.textContent = indexTip(model);
    chip.appendChild(indexBubble);
    chip.addEventListener('click', function(event){
      event.stopPropagation();
      var open = chip.getAttribute('aria-expanded') === 'true';
      host.querySelectorAll('[aria-expanded="true"]').forEach(function(node){ node.removeAttribute('aria-expanded'); });
      if(!open) chip.setAttribute('aria-expanded', 'true');
    });
    index._head.appendChild(chip);
    var row = el('div', 'cmdty-index-row');
    var reading = el('div');
    var number = el('div', 'cmdty-index-num');
    if(model.sentiment.value == null){
      number.classList.add('cmdty-na');
      number.textContent = tr('cmdty.unavailable','Unavailable');
    } else number.appendChild(bdi(calc.fmtIndex(model.sentiment.value)));
    reading.appendChild(number);
    if(model.sentiment.zone){
      var zoneLabel = el('div', 'cmdty-zone cmdty-zone-' + model.sentiment.zone);
      zoneLabel.textContent = tr(model.sentiment.zone === 'accumulate' ? 'cmdty.index.accumulate' : 'cmdty.index.caution', model.sentiment.zone === 'accumulate' ? 'Accumulate' : 'Caution');
      reading.appendChild(zoneLabel);
    }
    row.appendChild(reading);
    row.appendChild(gauge(model));
    index.appendChild(row);
    host.appendChild(index);
    log(model);
  }
  function debtChart(rows){
    var width = 720, height = 220, left = 58, right = 16, top = 16, bottom = 28;
    var plotW = width - left - right, plotH = height - top - bottom;
    var values = rows.map(function(r){ return r.debitMillions; });
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    var span = max - min || 1;
    min -= span * 0.04; max += span * 0.04;
    function x(i){ return left + (rows.length < 2 ? plotW / 2 : plotW * i / (rows.length - 1)); }
    function y(value){ return top + (max - value) / (max - min) * plotH; }
    var picture = svg('svg', {viewBox:'0 0 ' + width + ' ' + height, role:'img', direction:'ltr'});
    picture.setAttribute('aria-label', tr('cmdty.margin.title','FINRA margin debt'));
    [0,1,2,3].forEach(function(step){
      var value = min + (max - min) * step / 3;
      var py = y(value);
      picture.appendChild(svg('line', {x1:left, y1:py, x2:width - right, y2:py, stroke:'#8ea3bb', 'stroke-opacity':'0.18'}));
      picture.appendChild(svg('text', {x:left - 8, y:py + 4, 'text-anchor':'end', fill:'#8ea3bb', 'font-size':'11'}, '$' + (value / 1e6).toFixed(2) + 'T'));
    });
    picture.appendChild(svg('polyline', {points:values.map(function(value, i){ return x(i).toFixed(1) + ',' + y(value).toFixed(1); }).join(' '), fill:'none', stroke:'#7eb6ff', 'stroke-width':'1.6'}));
    [0, Math.floor(rows.length / 2), rows.length - 1].forEach(function(i, index){
      picture.appendChild(svg('text', {x:x(i), y:height - 8, 'text-anchor':index === 0 ? 'start' : index === 2 ? 'end' : 'middle', fill:'#8ea3bb', 'font-size':'11'}, rows[i].month.slice(0, 4)));
    });
    return picture;
  }
  function log(model){
    if(!root.WaveDataLog) return;
    var calc = C();
    var cotLinks = [];
    if(cache.cot && cache.cot.reportUrl) cotLinks.push({title:'CFTC COT', url:cache.cot.reportUrl});
    if(cache.cot && cache.cot.sourceUrl) cotLinks.push({title:'CFTC Socrata', url:cache.cot.sourceUrl});
    root.WaveDataLog.record('commodities:cot', {
      section:'Commodities',
      metric:tr('cmdty.cot.title','Gold COMEX positioning'),
      source:'CFTC COT · Disaggregated Futures Only · 088691',
      pulledAt:model.cot.asOf || '',
      coverage:model.cot.rows.length + ' · ' + (model.cot.rows[0] ? model.cot.rows[0].date : '') + ' – ' + (model.cot.asOf || ''),
      notes:tr('cmdty.log.cot','Disaggregated Futures Only, COMEX Gold, code 088691. Open interest is open_interest_all. Managed-money net is longs minus shorts. Percentile is the nearest integer of 100 times the count of reports in the window at or below the latest value, divided by the count of reports. The 5-year window is the latest 260 reports. The 20-year window starts 20 years before the latest report. The November marker compares 2026-11-17 with 2026-12-01. Liquidation contract counts and price clusters are not in this feed.') + (model.cot.latest ? '\n' + calc.fmtInt(model.cot.latest.openInterest) + ' · ' + calc.fmtInt(model.cot.latest.mmNet, true) + ' · 5Y ' + model.cot.percentile5 + ' · 3Y ' + model.cot.percentile3 + ' · 20Y ' + model.cot.percentile20 : ''),
      links:cotLinks
    });
    root.WaveDataLog.record('commodities:perps', {
      section:'Commodities',
      metric:tr('cmdty.perps.title','Gold perps'),
      source:model.perps.source,
      pulledAt:model.perps.sourceDate || '',
      coverage:tr('cmdty.log.perpsCoverage','Snapshot. No 7-day history.'),
      notes:tr('cmdty.log.perps','Static snapshot supplied for CoinGlass / OptimistFi. No keyless public endpoint returned this series. Snapshot date was not supplied. 7-day open interest history was not supplied. Leverage shares are shown as supplied.'),
      links:model.perps.sourceUrl ? [{title:model.perps.source, url:model.perps.sourceUrl}] : []
    });
    var finraLinks = [];
    if(cache.finra && cache.finra.sourceUrl) finraLinks.push({title:'FINRA margin statistics', url:cache.finra.sourceUrl});
    if(cache.finra && cache.finra.fileUrl) finraLinks.push({title:'FINRA workbook', url:cache.finra.fileUrl});
    root.WaveDataLog.record('commodities:margin', {
      section:'Commodities',
      metric:tr('cmdty.margin.title','FINRA margin debt'),
      source:'FINRA',
      pulledAt:model.margin.asOf || '',
      coverage:model.margin.rows.length + ' · ' + (model.margin.rows[0] ? model.margin.rows[0].month : '') + ' – ' + (model.margin.asOf || ''),
      notes:tr('cmdty.log.margin','Debit balances in customers securities margin accounts, from the FINRA margin statistics workbook. Figures are millions of dollars. Month and year changes use the prior month and the same month a year earlier. Peak, share of peak and percentile use the last 20 years.'),
      links:finraLinks
    });
    root.WaveDataLog.record('commodities:sentiment', {
      section:'Commodities',
      metric:tr('cmdty.index.title','Commodities Sentiment'),
      source:'CFTC COT · FINRA',
      pulledAt:model.cot.asOf || '',
      coverage:model.sentiment.value == null ? tr('cmdty.unavailable','Unavailable') : calc.fmtIndex(model.sentiment.value),
      notes:tr('cmdty.log.index','Experimental default. Inputs are 20-year percentiles. Weights and thresholds live in one config and are a working hypothesis. A missing input is dropped and the remaining weights are divided by their sum. This is not a forecast.') + '\n' + indexTip(model),
      links:cotLinks.concat(finraLinks)
    });
  }
  function load(){
    host = document.getElementById('cmdtyBook');
    if(!host) return Promise.resolve();
    if(ready){ render(); return Promise.resolve(); }
    if(loading) return loading;
    function read(url){
      return fetch(url, {cache:'no-cache'}).then(function(res){ if(!res.ok) throw new Error(url); return res.json(); }).catch(function(){ return null; });
    }
    loading = Promise.all([
      read('data/commodities/comex-gold-cot.json'),
      read('data/commodities/finra-margin.json'),
      read('data/commodities/gold-perps.json')
    ]).then(function(files){
      cache.cot = files[0]; cache.finra = files[1]; cache.perps = files[2]; ready = true; render();
    }).finally(function(){ loading = null; });
    return loading;
  }
  if(!root.__cmdtyTipBound){
    root.__cmdtyTipBound = true;
    document.addEventListener('click', function(){
      var book = document.getElementById('cmdtyBook');
      if(book) book.querySelectorAll('[aria-expanded="true"]').forEach(function(node){ node.removeAttribute('aria-expanded'); });
    });
  }
  var previous = root.onLangChange;
  root.onLangChange = function(next){
    if(typeof previous === 'function') previous(next);
    if(ready) render();
  };
  root.WaveCommoditiesBook = {load:load, render:render};
})(typeof window !== 'undefined' ? window : globalThis);
