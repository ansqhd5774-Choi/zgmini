import {verifiedRateSourceDates} from '../economic-rate-publication-calendar-r1.mjs';
const finite = value => typeof value === 'number' && Number.isFinite(value);
const clamp100 = value => Math.max(0, Math.min(100, value));
const MIN_VALID = 756;

function normalizeRows(rows = []) {
  const map = new Map();
  for (const row of rows ?? []) {
    const observationDate = row?.observationDate ?? row?.date;
    const raw = row?.value;
    if (raw === null || raw === undefined || (typeof raw !== 'number' && typeof raw !== 'string') || (typeof raw === 'string' && !raw.trim())) continue;
    const value = Number(raw);
    if (typeof observationDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(observationDate) || !finite(value)) continue;
    map.set(observationDate, {observationDate, value});
  }
  return [...map.values()].sort((a, b) => a.observationDate.localeCompare(b.observationDate));
}

function percentile(values, current) {
  if (!values.length || !finite(current)) return null;
  let below = 0;
  let equal = 0;
  for (const value of values) {
    if (value < current) below += 1;
    else if (value === current) equal += 1;
  }
  return 100 * (below + 0.5 * equal) / values.length;
}

function expandingScore(rows, {inverse = false, minValid = MIN_VALID} = {}) {
  const seen = [];
  const out = [];
  for (const row of normalizeRows(rows)) {
    seen.push(row.value);
    const raw = seen.length >= minValid ? percentile(seen, row.value) : null;
    out.push({
      observationDate: row.observationDate,
      rawValue: row.value,
      score: finite(raw) ? clamp100(inverse ? 100 - raw : raw) : null,
    });
  }
  return out;
}

const byDate = rows => new Map((rows ?? []).map(row => [row.observationDate, row]));

function curveRows(tenYearRows = [], threeMonthRows = []) {
  const ten = normalizeRows(tenYearRows);
  const three = byDate(normalizeRows(threeMonthRows));
  return ten
    .filter(row => three.has(row.observationDate))
    .map(row => ({
      observationDate: row.observationDate,
      value: row.value - three.get(row.observationDate).value,
    }));
}

function latestFiniteScore(rows, asOfDate) {
  let latest = null;
  for (const row of rows ?? []) {
    if (row.observationDate > asOfDate) break;
    if (finite(row.score)) latest = row;
  }
  return latest;
}

function latestValue(rows, asOfDate) {
  let latest = null;
  for (const row of normalizeRows(rows)) {
    if (row.observationDate > asOfDate) break;
    latest = row;
  }
  return latest;
}

function weekdayGap(fromDate, toDate) {
  if (!fromDate || !toDate || fromDate > toDate) return 0;
  const start = new Date(`${fromDate}T12:00:00Z`);
  const end = new Date(`${toDate}T12:00:00Z`);
  let count = 0;
  while (start < end) {
    start.setUTCDate(start.getUTCDate() + 1);
    const day = start.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
  }
  return count;
}

function freshnessFor(latestDate, asOfDate) {
  if (!latestDate || !asOfDate) return {freshness:'UNAVAILABLE', stale:true, hard:true, businessDayGap:null};
  const gap = weekdayGap(latestDate, asOfDate);
  if (gap > 5) return {freshness:'HARD_STALE', stale:true, hard:true, businessDayGap:gap};
  if (gap > 2) return {freshness:'SOFT_STALE', stale:true, hard:false, businessDayGap:gap};
  return {freshness:'CURRENT', stale:false, hard:false, businessDayGap:gap};
}

const RATE_SOURCE_URLS = Object.freeze({
  policy: 'https://www.newyorkfed.org/markets/reference-rates',
  nominal: 'https://www.federalreserve.gov/releases/h15/',
  real: 'https://www.federalreserve.gov/releases/h15/',
});

function rawIndicator(name, rows, asOfDate, {
  source,
  sourceKey,
  sourceUrl,
  transport,
  unit='%',
  historyLimit=260,
} = {}) {
  const normalized = normalizeRows(rows).filter(row => !asOfDate || row.observationDate <= asOfDate);
  const latest = normalized.at(-1) ?? null;
  const fresh = freshnessFor(latest?.observationDate ?? null, asOfDate);
  if (!latest || fresh.hard) {
    return {
      name,
      status:'UNAVAILABLE',
      score:null,
      value:null,
      currentValue:null,
      displayValue:null,
      formattedValue:null,
      currentRange:null,
      unit,
      asOfDate:latest?.observationDate ?? null,
      history:normalized.slice(-historyLimit).map(row=>({label:row.observationDate,value:row.value})),
      source:source ?? null,
      sourceKey:sourceKey ?? null,
      sourceUrl:sourceUrl ?? null,
      transport:transport ?? null,
      freshness:fresh.freshness,
      stale:true,
      unavailableReason:latest ? 'HARD_STALE' : 'NO_VALID_OBSERVATION',
    };
  }
  const formattedValue = `${Number(latest.value.toFixed(2))}${unit}`;
  return {
    name,
    status:'READY',
    score:null,
    value:latest.value,
    currentValue:latest.value,
    displayValue:formattedValue,
    formattedValue,
    currentRange:null,
    unit,
    asOfDate:latest.observationDate,
    history:normalized.slice(-historyLimit).map(row=>({label:row.observationDate,value:row.value})),
    source:source ?? null,
    sourceKey:sourceKey ?? null,
    sourceUrl:sourceUrl ?? null,
    transport:transport ?? null,
    freshness:fresh.freshness,
    stale:fresh.stale,
    unavailableReason:null,
  };
}

function rangeIndicator(name, lowerRows, upperRows, asOfDate, {
  source,
  sourceKey,
  sourceUrl,
  transport,
  unit='%',
  historyLimit=260,
} = {}) {
  const lower = normalizeRows(lowerRows).filter(row => !asOfDate || row.observationDate <= asOfDate);
  const upper = normalizeRows(upperRows).filter(row => !asOfDate || row.observationDate <= asOfDate);
  const lowerMap = byDate(lower);
  const pairs = upper
    .filter(row => lowerMap.has(row.observationDate))
    .map(row => ({
      label:row.observationDate,
      lower:lowerMap.get(row.observationDate).value,
      upper:row.value,
    }));
  const latest = pairs.at(-1) ?? null;
  const fresh = freshnessFor(latest?.label ?? null, asOfDate);
  if (!latest || fresh.hard) {
    return {
      name,
      status:'UNAVAILABLE',
      score:null,
      value:null,
      currentValue:null,
      displayValue:null,
      formattedValue:null,
      currentRange:null,
      unit,
      asOfDate:latest?.label ?? null,
      history:pairs.slice(-historyLimit),
      source:source ?? null,
      sourceKey:sourceKey ?? null,
      sourceUrl:sourceUrl ?? null,
      transport:transport ?? null,
      freshness:fresh.freshness,
      stale:true,
      unavailableReason:latest ? 'HARD_STALE' : 'MISSING_RANGE_ENDPOINT',
    };
  }
  const clean = value => Number(value.toFixed(2));
  const displayValue = `${clean(latest.lower)}–${clean(latest.upper)}${unit}`;
  return {
    name,
    status:'READY',
    score:null,
    value:null,
    currentValue:null,
    displayValue,
    formattedValue:displayValue,
    currentRange:{lower:latest.lower,upper:latest.upper},
    unit,
    asOfDate:latest.label,
    history:pairs.slice(-historyLimit),
    source:source ?? null,
    sourceKey:sourceKey ?? null,
    sourceUrl:sourceUrl ?? null,
    transport:transport ?? null,
    freshness:fresh.freshness,
    stale:fresh.stale,
    unavailableReason:null,
  };
}

function buildDisplayIndicators({
  sourceKinds={},
  policyLowerRows=[],
  policyUpperRows=[],
  twoYearRows=[],
  realTenYearRows=[],
  threeMonthRows=[],
  tenYearRows=[],
  asOfDate,
}={}) {
  return [
    rangeIndicator('Fed 정책금리', policyLowerRows, policyUpperRows, asOfDate, {
      source:'Federal Reserve Bank of New York',
      sourceKey:'EFFR.targetRateFrom/targetRateTo',
      sourceUrl:RATE_SOURCE_URLS.policy,
      transport:'NYFED_MARKETS_API',
    }),
    rawIndicator('미국 2년물', twoYearRows, asOfDate, {
      source:'U.S. Department of the Treasury / Federal Reserve Board H.15',
      sourceKey:'RIFLGFCY02_N.B',
      sourceUrl:sourceKinds.DGS2==='TREASURY_XML'?'https://home.treasury.gov/treasury-daily-interest-rate-xml-feed':RATE_SOURCE_URLS.nominal,
      transport:sourceKinds.DGS2==='TREASURY_XML'?'TREASURY_XML_WITH_FED_H15_HISTORY':'FED_BOARD_H15_DDP_CSV',
    }),
    rawIndicator('미국 10년 실질금리', realTenYearRows, asOfDate, {
      source:'U.S. Department of the Treasury / Federal Reserve Board H.15',
      sourceKey:'RIFLGFCY10_XII_N.B',
      sourceUrl:sourceKinds.DFII10==='TREASURY_XML'?'https://home.treasury.gov/treasury-daily-interest-rate-xml-feed':RATE_SOURCE_URLS.real,
      transport:sourceKinds.DFII10==='TREASURY_XML'?'TREASURY_XML_WITH_FED_H15_HISTORY':'FED_BOARD_H15_DDP_CSV',
    }),
    rawIndicator('장단기 금리차', curveRows(tenYearRows,threeMonthRows), asOfDate, {
      source:'U.S. Department of the Treasury / Federal Reserve Board H.15',
      sourceKey:'RIFLGFCY10_N.B-RIFLGFCM03_N.B',
      sourceUrl:sourceKinds.DGS10==='TREASURY_XML'||sourceKinds.DGS3MO==='TREASURY_XML'?'https://home.treasury.gov/treasury-daily-interest-rate-xml-feed':RATE_SOURCE_URLS.nominal,
      transport:sourceKinds.DGS10==='TREASURY_XML'||sourceKinds.DGS3MO==='TREASURY_XML'?'TREASURY_XML_WITH_FED_H15_HISTORY':'FED_BOARD_H15_DDP_CSV',
    }),
  ].map((item,index)=>({
    ...item,
    componentId:['policy','nominal','real','curve'][index],
    label:item.name,
    valueType:index===0?'range':'number',
  }));
}

const RATE_R3_WEIGHTS=Object.freeze({policy:0.20,nominal:0.25,real:0.30,curve:0.25});

function buildTrend(axisRows, limit=520) {
  const maps = Object.fromEntries(
    Object.entries(axisRows).map(([id,rows]) => [id, byDate(rows.filter(row => finite(row.score)))]),
  );
  // Replay the SAME latest-available-component rule as the headline on actual
  // input observation dates. Exact intersections dropped asynchronous releases.
  // No calendar-only observation is created and existing freshness limits hold.
  const dates=[...new Set(Object.values(maps).flatMap(m=>[...m.keys()]))].sort();
  const latest={},trend=[];
  for(const date of dates){
    for(const [id,map] of Object.entries(maps))if(map.has(date))latest[id]=map.get(date);
    if(Object.keys(RATE_R3_WEIGHTS).some(id=>!latest[id]||freshnessFor(latest[id].observationDate,date).hard))continue;
    trend.push({label:date,value:Object.entries(RATE_R3_WEIGHTS).reduce((sum,[id,w])=>sum+w*latest[id].score,0)});
  }
  return trend.slice(-limit);
}

export function buildRateR3({
  sourceKinds={},
  effrRows=[],
  twoYearRows=[],
  realTenYearRows=[],
  threeMonthRows=[],
  tenYearRows=[],
  policyLowerRows=[],
  policyUpperRows=[],
  asOfDate,
  minValid=MIN_VALID,
  evaluatedAt=Date.now(),
}={}) {
  const indicators = buildDisplayIndicators({
    policyLowerRows,policyUpperRows,twoYearRows,realTenYearRows,threeMonthRows,tenYearRows,asOfDate,sourceKinds,
  });

  if (typeof asOfDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(asOfDate)) {
    return {status:'UNAVAILABLE',score:null,reason:'INVALID_AS_OF',modelVersion:'RATE_R3',indicators};
  }

  const normalized = {
    effr:normalizeRows(effrRows).filter(row=>row.observationDate<=asOfDate),
    twoYear:normalizeRows(twoYearRows).filter(row=>row.observationDate<=asOfDate),
    realTenYear:normalizeRows(realTenYearRows).filter(row=>row.observationDate<=asOfDate),
    threeMonth:normalizeRows(threeMonthRows).filter(row=>row.observationDate<=asOfDate),
    tenYear:normalizeRows(tenYearRows).filter(row=>row.observationDate<=asOfDate),
  };
  const missing = Object.entries(normalized).filter(([,rows])=>!rows.length).map(([id])=>id);
  if (missing.length) {
    return {
      status:'UNAVAILABLE',score:null,reason:'MISSING_RATE_R3_INPUTS',
      missingFactors:missing,modelVersion:'RATE_R3',indicators,
      freshness:'UNAVAILABLE',updatedAt:null,trend:[],
      historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false,
    };
  }

  const axisRows = {
    policy:expandingScore(normalized.effr,{inverse:true,minValid}),
    nominal:expandingScore(normalized.twoYear,{inverse:true,minValid}),
    real:expandingScore(normalized.realTenYear,{inverse:true,minValid}),
    curve:expandingScore(curveRows(normalized.tenYear,normalized.threeMonth),{inverse:false,minValid}),
  };
  const latest = Object.fromEntries(
    Object.entries(axisRows).map(([id,rows])=>[id,latestFiniteScore(rows,asOfDate)]),
  );
  const warmupMissing = Object.entries(latest).filter(([,row])=>!row).map(([id])=>id);
  if (warmupMissing.length) {
    return {
      status:'UNAVAILABLE',score:null,reason:'RATE_R3_WARMUP',
      missingFactors:warmupMissing,modelVersion:'RATE_R3',indicators,
      freshness:'UNAVAILABLE',updatedAt:null,trend:[],
      historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false,
    };
  }

  const latestRawDates = {
    policy:latestValue(normalized.effr,asOfDate)?.observationDate ?? null,
    nominal:latestValue(normalized.twoYear,asOfDate)?.observationDate ?? null,
    real:latestValue(normalized.realTenYear,asOfDate)?.observationDate ?? null,
    curveTen:latestValue(normalized.tenYear,asOfDate)?.observationDate ?? null,
    curveThree:latestValue(normalized.threeMonth,asOfDate)?.observationDate ?? null,
    curve:latest.curve.observationDate,
  };
  const sourcePublicationKinds={
      policy:'NYFED_EFFR',
      nominal:sourceKinds.DGS2==='TREASURY_XML'?'TREASURY_XML':'FED_BOARD_H15',
      real:sourceKinds.DFII10==='TREASURY_XML'?'TREASURY_XML':'FED_BOARD_H15',
      curveTen:sourceKinds.DGS10==='TREASURY_XML'?'TREASURY_XML':'FED_BOARD_H15',
      curveThree:sourceKinds.DGS3MO==='TREASURY_XML'?'TREASURY_XML':'FED_BOARD_H15',
      curve:'DERIVED_INTERSECTION',
    };
  const freshnessRows = Object.values(latestRawDates).map(date=>freshnessFor(date,asOfDate));
  if (freshnessRows.some(item=>item.hard)) {
    return {
      status:'UNAVAILABLE',score:null,reason:'RATE_R3_HARD_STALE',
      missingFactors:Object.entries(latestRawDates)
        .filter(([,date])=>freshnessFor(date,asOfDate).hard)
        .map(([id])=>id),
      modelVersion:'RATE_R3',indicators,
      freshness:'HARD_STALE',updatedAt:null,trend:[],
      historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false,
    };
  }

  const componentScores = {
    policy:latest.policy.score,
    nominal:latest.nominal.score,
    real:latest.real.score,
    curve:latest.curve.score,
  };
  const scoredIndicators=indicators.map(item=>{
    const componentScore=componentScores[item?.componentId];
    return {...item,score:item?.status==='READY'&&finite(componentScore)?componentScore:null};
  });
  const currentPressure = (
    RATE_R3_WEIGHTS.policy*componentScores.policy
    + RATE_R3_WEIGHTS.nominal*componentScores.nominal
    + RATE_R3_WEIGHTS.real*componentScores.real
  ) / (RATE_R3_WEIGHTS.policy+RATE_R3_WEIGHTS.nominal+RATE_R3_WEIGHTS.real);
  const forwardPersistence = componentScores.curve;
  const score = (
    RATE_R3_WEIGHTS.policy*componentScores.policy
    + RATE_R3_WEIGHTS.nominal*componentScores.nominal
    + RATE_R3_WEIGHTS.real*componentScores.real
    + RATE_R3_WEIGHTS.curve*componentScores.curve
  );
  const identityScore = 0.75 * currentPressure + 0.25 * forwardPersistence;
  const updatedAt = Object.values(latestRawDates).filter(Boolean).sort().at(-1) ?? null;
  // Preserve historical scoring and hard-stale gates; only clear a soft flag
  // when every actual source date matches the verified publication schedule.
  const softStale = freshnessRows.some(item=>item.stale) && !verifiedRateSourceDates({sourceObservationDates:latestRawDates,sourcePublicationKinds},asOfDate,evaluatedAt);

  return {
    status:'READY',
    score:clamp100(score),
    baseRateScore:clamp100(score),
    modelVersion:'RATE_R3',
    weights:{...RATE_R3_WEIGHTS},
    normalization:'EXPANDING_PERCENTILE',
    minValid,
    componentScores,
    currentPressure,
    forwardPersistence,
    lensIdentityScore:identityScore,
    externalContextCapApplied:false,
    recessionCreditCapApplied:false,
    observationDate:updatedAt,
    sourceObservationDates:{...latestRawDates},
    sourcePublicationKinds,
    updatedAt,
    freshness:softStale?'SOFT_STALE':'CURRENT',
    stale:softStale,
    indicators:scoredIndicators,
    trend:buildTrend(axisRows),
    interpretation:'금리 R3: 정책금리 20% + 2년물 25% + 10년 실질금리 30% + 10Y-3M 장단기 금리차 25%. 0=극단적 금리 스트레스, 100=매우 완화적.',
    historyMode:'CURRENT_VINTAGE_ONLY',
    lookAheadSafe:false,
  };
}

export const RATE_R3_CONTRACT = Object.freeze({
  modelVersion:'RATE_R3',
  direction:'0_EXTREME_RATE_STRESS_100_HIGHLY_ACCOMMODATIVE',
  normalization:'EXPANDING_PERCENTILE',
  minValid:MIN_VALID,
  weights:RATE_R3_WEIGHTS,
  currentPressure:Object.freeze(['policy','nominal','real']),
  forwardPersistence:Object.freeze(['curve']),
  lensIdentity:'RATE_R3 = 0.20*POLICY + 0.25*2Y + 0.30*REAL10Y + 0.25*CURVE10Y3M',
  externalContextCapApplied:false,
  missingReweight:false,
});
