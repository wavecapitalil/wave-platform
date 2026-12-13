/* Commodities book calculations.
   Edit sentimentConfig to change the experimental weights and thresholds. */
(function(root){
  'use strict';
  var sentimentConfig = {
    weights: { mmNet: 40, perpsOi7d: 30, marginDebt: 30 },
    accumulateBelow: 30,
    cautionAbove: 70,
    windows: { fiveYearReports: 260, threeYearReports: 156, years: 20 },
    november:{ from: '2026-11-17', to: '2026-12-01' }
  };
  var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  function finite(n){ return typeof n === 'number' && isFinite(n); }
  function shiftIsoYears(iso, years){
    var p = String(iso).split('-');
    p[0] = String(Number(p[0]) + years);
    return p.join('-');
  }
  function addDays(iso, days){
    var p = String(iso).split('-').map(Number);
    var dt = new Date(Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1));
    dt.setUTCDate(dt.getUTCDate() + days);
    var m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    var d = String(dt.getUTCDate()).padStart(2, '0');
    return p[2] ? (dt.getUTCFullYear() + '-' + m + '-' + d) : (dt.getUTCFullYear() + '-' + m);
  }
  function lastN(rows, n){
    if(!rows || !rows.length) return [];
    return n >= rows.length ? rows.slice() : rows.slice(rows.length - n);
  }
  function windowByYears(rows, dateKey, years){
    if(!rows || !rows.length) return {rows:[], cutoff:null, shorter:false};
    var last = rows[rows.length - 1][dateKey];
    var cutoff = shiftIsoYears(last, -years);
    var out = rows.filter(function(r){ return r[dateKey] >= cutoff; });
    var slack = String(last).length === 10 ? 10 : 31;
    var shorter = rows[0][dateKey] > addDays(cutoff, slack);
    return {rows:out, cutoff:cutoff, shorter:shorter, from:out.length ? out[0][dateKey] : null, to:out.length ? out[out.length - 1][dateKey] : null};
  }
  function percentileInclusive(values){
    if(!values || !values.length) return null;
    var current = values[values.length - 1];
    if(!finite(current)) return null;
    var le = 0;
    for(var i = 0; i < values.length; i++) if(values[i] <= current) le++;
    return Math.round(100 * le / values.length);
  }
  function peak(rows, field, dateKey){
    var best = null;
    (rows || []).forEach(function(r){
      if(!finite(r[field])) return;
      if(!best || r[field] > best.value) best = {value:r[field], date:r[dateKey]};
    });
    return best;
  }
  function findDate(rows, date){
    for(var i = 0; i < rows.length; i++) if(rows[i].date === date) return rows[i];
    return null;
  }
  function pctChange(from, to){
    if(!finite(from) || !from || !finite(to)) return null;
    return (to - from) / from * 100;
  }
  function pctOfPeak(current, peakValue){
    if(!finite(current) || !finite(peakValue) || !peakValue) return null;
    return 100 * current / peakValue;
  }
  function sentimentIndex(inputs, config){
    config = config || sentimentConfig;
    var order = ['mmNet','perpsOi7d','marginDebt'];
    var used = [], dropped = [];
    order.forEach(function(key){
      var value = inputs ? inputs[key] : null;
      if(!finite(value)) dropped.push(key);
      else used.push({key:key, value:value, baseWeight:config.weights[key]});
    });
    var sum = used.reduce(function(total, part){ return total + part.baseWeight; }, 0);
    if(!sum) return {value:null, zone:null, used:[], dropped:dropped, renormalized:dropped.length > 0};
    var value = used.reduce(function(total, part){ return total + part.value * (part.baseWeight / sum); }, 0);
    return {
      value:value,
      zone:zone(value, config),
      used:used.map(function(part){ return {key:part.key, value:part.value, baseWeight:part.baseWeight, weight:part.baseWeight / sum}; }),
      dropped:dropped,
      renormalized:dropped.length > 0
    };
  }
  function zone(value, config){
    config = config || sentimentConfig;
    if(!finite(value)) return null;
    if(value < config.accumulateBelow) return 'accumulate';
    if(value > config.cautionAbove) return 'caution';
    return null;
  }
  function liquidationOf(file){
    var src = file && file.liquidation || {};
    return {
      contractsAbove: finite(src.contractsAbove) ? src.contractsAbove : null,
      contractsBelow: finite(src.contractsBelow) ? src.contractsBelow : null,
      clusters: Array.isArray(src.clusters) && src.clusters.length ? src.clusters : null
    };
  }
  function perpsPercentile(perps){
    var hist = perps && Array.isArray(perps.oiChange7dHistory) ? perps.oiChange7dHistory.filter(finite) : [];
    return hist.length ? percentileInclusive(hist) : null;
  }
  function buildBook(cot, finra, perps, config){
    config = config || sentimentConfig;
    var cotRows = cot && Array.isArray(cot.rows) ? cot.rows : [];
    var finRows = finra && Array.isArray(finra.rows) ? finra.rows : [];
    var years = config.windows.years;
    var five = lastN(cotRows, config.windows.fiveYearReports);
    var three = lastN(cotRows, config.windows.threeYearReports);
    var cot20 = windowByYears(cotRows, 'date', years);
    var fin20 = windowByYears(finRows, 'month', years);
    var latest = cotRows.length ? cotRows[cotRows.length - 1] : null;
    var peakAll = peak(cotRows, 'mmNet', 'date');
    var peak20 = peak(cot20.rows, 'mmNet', 'date');
    var from = findDate(cotRows, config.november.from);
    var to = findDate(cotRows, config.november.to);
    var nov = from && to ? {
      fromDate:from.date, toDate:to.date, fromOi:from.openInterest, toOi:to.openInterest,
      changePct:pctChange(from.openInterest, to.openInterest)
    } : null;
    var marginLatest = finRows.length ? finRows[finRows.length - 1] : null;
    var marginPeak = peak(fin20.rows, 'debitMillions', 'month');
    var priorMonth = null, priorYear = null;
    if(marginLatest){
      var prev = previousMonth(marginLatest.month);
      var yoy = shiftIsoYears(marginLatest.month, -1);
      finRows.forEach(function(r){
        if(r.month === prev) priorMonth = r;
        if(r.month === yoy) priorYear = r;
      });
    }
    var liqCot = liquidationOf(cot);
    var liqPerps = liquidationOf(perps);
    var liquidation = {
      contractsAbove: liqCot.contractsAbove != null ? liqCot.contractsAbove : liqPerps.contractsAbove,
      contractsBelow: liqCot.contractsBelow != null ? liqCot.contractsBelow : liqPerps.contractsBelow,
      clusters: liqCot.clusters || liqPerps.clusters
    };
    var mmPct20 = percentileInclusive(cot20.rows.map(function(r){ return r.mmNet; }));
    var marginPct20 = percentileInclusive(fin20.rows.map(function(r){ return r.debitMillions; }));
    var perpsPct = perpsPercentile(perps);
    var perpsHistory = perps && Array.isArray(perps.oiHistory) ? perps.oiHistory.filter(function(r){ return r && finite(r.oi); }) : [];
    var perpsPeak = peak(perpsHistory, 'oi', 'date');
    var sentiment = sentimentIndex({mmNet:mmPct20, perpsOi7d:perpsPct, marginDebt:marginPct20}, config);
    return {
      cot:{
        ok:!!latest,
        source:cot && cot.source || 'CFTC Commitments of Traders',
        sourceUrl:(cot && (cot.reportUrl || cot.sourceUrl)) || null,
        asOf:latest ? latest.date : null,
        latest:latest,
        rows:cotRows,
        percentile5:percentileInclusive(five.map(function(r){ return r.mmNet; })),
        reports5:five.length,
        percentile3:percentileInclusive(three.map(function(r){ return r.mmNet; })),
        reports3:three.length,
        percentile20:mmPct20,
        reports20:cot20.rows.length,
        from20:cot20.from,
        to20:cot20.to,
        shorter20:cot20.shorter,
        peakAll:peakAll,
        peak20:peak20,
        pctOfPeak20:latest && peak20 ? pctOfPeak(latest.mmNet, peak20.value) : null,
        nov:nov
      },
      liquidation:liquidation,
      perps:{
        ok:!!(perps && finite(perps.totalOiUsd)),
        source:perps && perps.source || 'CoinGlass / OptimistFi',
        sourceUrl:perps && perps.sourceUrl || null,
        sourceDate:perps && perps.sourceDate || null,
        totalOiUsd:perps && finite(perps.totalOiUsd) ? perps.totalOiUsd : null,
        oiChange24hPct:perps && finite(perps.oiChange24hPct) ? perps.oiChange24hPct : null,
        oiChange7dPct:perps && finite(perps.oiChange7dPct) ? perps.oiChange7dPct : (perpsPercentile(perps) != null && perps.oiChange7dHistory ? perps.oiChange7dHistory[perps.oiChange7dHistory.length - 1] : null),
        avgLeverageLong:perps && finite(perps.avgLeverageLong) ? perps.avgLeverageLong : null,
        avgLeverageShort:perps && finite(perps.avgLeverageShort) ? perps.avgLeverageShort : null,
        leverageShare:perps && Array.isArray(perps.leverageShare) ? perps.leverageShare : [],
        history:perpsHistory.length ? perpsHistory : null,
        peak:perpsPeak,
        percentile:perpsHistory.length ? percentileInclusive(perpsHistory.map(function(r){ return r.oi; })) : null,
        pctOfPeak:perpsHistory.length && perpsPeak ? pctOfPeak(perpsHistory[perpsHistory.length - 1].oi, perpsPeak.value) : null
      },
      margin:{
        ok:!!marginLatest,
        source:finra && finra.source || 'FINRA margin statistics',
        sourceUrl:finra && finra.sourceUrl || null,
        fileUrl:finra && finra.fileUrl || null,
        asOf:marginLatest ? marginLatest.month : null,
        latest:marginLatest,
        rows:finRows,
        momPct:marginLatest && priorMonth ? pctChange(priorMonth.debitMillions, marginLatest.debitMillions) : null,
        yoyPct:marginLatest && priorYear ? pctChange(priorYear.debitMillions, marginLatest.debitMillions) : null,
        peak20:marginPeak,
        percentile20:marginPct20,
        reports20:fin20.rows.length,
        from20:fin20.from,
        to20:fin20.to,
        shorter20:fin20.shorter,
        pctOfPeak20:marginLatest && marginPeak ? pctOfPeak(marginLatest.debitMillions, marginPeak.value) : null
      },
      sentiment:sentiment
    };
  }
  function previousMonth(ym){
    var p = ym.split('-').map(Number);
    var m = p[1] - 1;
    var y = p[0];
    if(m < 1){ m = 12; y -= 1; }
    return y + '-' + String(m).padStart(2, '0');
  }
  function fmtInt(n, signed){
    if(!finite(n)) return null;
    var body = Math.round(n).toLocaleString('en-US');
    return signed && n > 0 ? '+' + body : body;
  }
  function fmtPct(n, digits){
    if(!finite(n)) return null;
    var text = n.toFixed(digits == null ? 1 : digits);
    return (n > 0 ? '+' : '') + text + '%';
  }
  function fmtPlainPct(n, digits){
    if(!finite(n)) return null;
    return n.toFixed(digits == null ? 1 : digits) + '%';
  }
  function fmtUsd(n){
    if(!finite(n)) return null;
    var sign = n < 0 ? '-' : '';
    var abs = Math.abs(n);
    if(abs >= 1e12) return sign + '$' + (abs / 1e12).toFixed(2) + 'T';
    if(abs >= 1e9) return sign + '$' + (abs / 1e9).toFixed(abs >= 1e10 ? 1 : 1) + 'B';
    return sign + '$' + Math.round(abs).toLocaleString('en-US');
  }
  function fmtTrillionMillions(millions){
    if(!finite(millions)) return null;
    return '$' + (millions / 1e6).toFixed(3) + 'T';
  }
  function fmtLev(n){
    if(!finite(n)) return null;
    return n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '') + 'x';
  }
  function fmtIndex(n){ return finite(n) ? n.toFixed(1) : null; }
  function fmtDate(iso, lang){
    if(!iso) return '';
    var p = String(iso).split('-');
    if(lang === 'he') return p.length === 2 ? (p[1] + '.' + p[0]) : (p[2] + '.' + p[1] + '.' + p[0]);
    if(p.length === 2) return MONTHS[Number(p[1]) - 1] + ' ' + p[0];
    return String(Number(p[2])) + ' ' + MONTHS[Number(p[1]) - 1] + ' ' + p[0];
  }
  function fmtMillions(n){
    if(!finite(n)) return null;
    return Math.round(n).toLocaleString('en-US');
  }

  root.WaveCommoditiesCalc = {
    config:sentimentConfig,
    percentileInclusive:percentileInclusive,
    sentimentIndex:sentimentIndex,
    zone:zone,
    buildBook:buildBook,
    windowByYears:windowByYears,
    fmtInt:fmtInt,
    fmtPct:fmtPct,
    fmtPlainPct:fmtPlainPct,
    fmtUsd:fmtUsd,
    fmtTrillionMillions:fmtTrillionMillions,
    fmtLev:fmtLev,
    fmtIndex:fmtIndex,
    fmtDate:fmtDate,
    fmtMillions:fmtMillions
  };
})(typeof window !== 'undefined' ? window : globalThis);
