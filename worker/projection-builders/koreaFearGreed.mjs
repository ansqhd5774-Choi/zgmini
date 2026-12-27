import {buildMarketDisplayProjection,buildHistoricalSnapshotRecords} from '../korea-rev7-public-projection.mjs';
import {REV7_VERSION,REV7_INDEX_ID,REV7_FACTORS,REV7_DIRECTIONS} from '../korea-rev7-engine.mjs';
import {NATIONAL_VERSION,NATIONAL_PROFILE,NATIONAL_MARKETS} from '../korea-national-market.mjs';

export const PUBLIC_VERSION=`${REV7_VERSION}-public-3`;
export const PUBLIC_CACHE_KEY=`${REV7_VERSION}:${PUBLIC_VERSION}`;
export const CACHE_MS=15*60*1000;
export const DEGRADED_CACHE_MS=5*1000;
export const PUBLIC_HISTORY_LIMIT=270;

const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const round1=x=>finite(x)?Math.round((x+Number.EPSILON)*10)/10:null;
const epoch=d=>/^\d{8}$/.test(d??'')?Date.parse(`${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6,8)}T00:00:00Z`):NaN;

const FACTOR_META=Object.freeze({
  momentum:{name:'모멘텀',brief:'KOSPI의 125관측 이동평균 대비 위치를 504개 유효 관측으로 정규화한 점수'},
  strength:{name:'시장 강도',brief:'KOSPI 종목의 251관측 신고가·신저가 균형을 504개 유효 관측으로 정규화한 점수'},
  breadth:{name:'시장 폭',brief:'상승·하락 거래량 차이의 EMA19·EMA39 오실레이터 누적값을 정규화한 점수'},
  putCall:{name:'풋/콜',brief:'KOSPI200 옵션 Put/Call 5관측 평균을 공포 방향에서 역변환한 점수'},
  volatility:{name:'변동성',brief:'VKOSPI200의 50관측 이동평균 대비 상대수준을 공포 방향에서 역변환한 점수'},
  safeHaven:{name:'안전자산 선호',brief:'KOSPI와 국채 총수익지수의 20관측 수익률 차이를 정규화한 점수'},
  junkBond:{name:'신용 스프레드',brief:'BBB- 3년과 AA- 3년 금리차를 공포 방향에서 역변환한 점수'},
});

export const STAGE_POLICY='0≤x<25 EXTREME_FEAR; 25≤x<45 FEAR; 45≤x≤55 NEUTRAL; 55<x≤75 GREED; 75<x≤100 EXTREME_GREED';

export function stageForDisplayScore(displayScore){
  if(!valid(displayScore))return {stageCode:null,stageLabel:null};
  if(displayScore<25)return {stageCode:'EXTREME_FEAR',stageLabel:'극단적 공포'};
  if(displayScore<45)return {stageCode:'FEAR',stageLabel:'공포'};
  if(displayScore<=55)return {stageCode:'NEUTRAL',stageLabel:'중립'};
  if(displayScore<=75)return {stageCode:'GREED',stageLabel:'탐욕'};
  return {stageCode:'EXTREME_GREED',stageLabel:'극단적 탐욕'};
}

function parseJson(value,fallback=null){
  if(typeof value!=='string')return fallback;
  try{return JSON.parse(value);}catch{return fallback;}
}
function normalizeSnapshotRow(row){
  const factors=parseJson(row?.factors_json,{});
  const composite=parseJson(row?.composite_json,{});
  const score=valid(composite?.score)?composite.score:null;
  return {
    date:row?.date??null,
    methodologyVersion:row?.methodology_version??null,
    factors,
    score,
    displayScore:round1(score),
    status:composite?.status??(score===null?'WARMUP':'READY'),
    historyMode:row?.history_mode??'RECONSTRUCTED_CURRENT_VINTAGE',
    pointInTimeVerified:Boolean(row?.point_in_time_verified),
    calculatedAt:row?.calculated_at??null,
  };
}
function factorScore(row,id){
  const score=row?.factors?.[id]?.score;
  return valid(score)?score:null;
}

function unavailable(reason){
  return {
    id:REV7_INDEX_ID,name:'ZGmini 한국 공포·탐욕지수',beta:true,
    methodologyVersion:REV7_VERSION,activeMethodologyVersion:REV7_VERSION,
    status:'UNAVAILABLE',staleReason:reason,score:null,displayScore:null,
    stageCode:null,stageLabel:null,scoreScale:{min:0,max:100},
    observationDate:null,previousObservationDate:null,changePoints:null,
    history:[],weights:Object.fromEntries(REV7_FACTORS.map(id=>[id,1/7])),
    components:[],historyMode:'RECONSTRUCTED_CURRENT_VINTAGE',
    pointInTimeVerified:false,researchOnly:true,productionEligible:false,
    sourcePublishedAt:null,
    sourceAttribution:'한국거래소 통계정보 · 한국은행 ECOS · ZGmini 자체 가공',
    stagePolicy:STAGE_POLICY,fallbackApplied:false,fallbackReason:null,
    briefMethodology:'Revision 7은 7개 시장심리 지표를 각각 1/7 동일가중으로 종합합니다.',
  };
}

function buildProjectionRaw({progress,rawRows,nowIso,fscCalculated=false}){
  const clock=()=>new Date(nowIso);
  if(!fscCalculated&&(Number(progress?.successfulTradingDates)<1030||!progress)){
    return {
      profileId:'ZGMINI_KR_FG_REV7',methodologyVersion:REV7_VERSION,
      activeMethodologyVersion:REV7_VERSION,snapshotGeneratedAt:clock().toISOString(),
      indicators:[],composite:unavailable('REV7_BACKFILL_NOT_COMPLETE'),
      researchOnly:true,productionEligible:false,
    };
  }

  const rows=rawRows.map(normalizeSnapshotRow)
    .filter(row=>(row.methodologyVersion===REV7_VERSION||(fscCalculated&&row.methodologyVersion==='kr-fg-kofia-r7-1.0.0'))&&/^\d{8}$/.test(row.date??''));

  if(!rows.length){
    return {
      profileId:'ZGMINI_KR_FG_REV7',methodologyVersion:REV7_VERSION,
      activeMethodologyVersion:REV7_VERSION,snapshotGeneratedAt:clock().toISOString(),
      indicators:[],composite:unavailable('REV7_SNAPSHOT_HISTORY_MISSING'),
      researchOnly:true,productionEligible:false,
    };
  }

  const latest=rows.findLast(row=>valid(row.score))??null;
  if(!latest){
    return {
      profileId:'ZGMINI_KR_FG_REV7',methodologyVersion:REV7_VERSION,
      activeMethodologyVersion:REV7_VERSION,snapshotGeneratedAt:clock().toISOString(),
      indicators:[],composite:unavailable('REV7_READY_SNAPSHOT_MISSING'),
      researchOnly:true,productionEligible:false,
    };
  }

  const previous=rows.slice(0,rows.lastIndexOf(latest)).findLast(row=>valid(row.score))??null;
  const displayScore=round1(latest.score);
  const stage=stageForDisplayScore(displayScore);
  const stale=Number.isFinite(epoch(latest.date))&&clock().getTime()-epoch(latest.date)>7*86400000;

  const history=rows.map(row=>{
    const ds=round1(row.score);
    const s=stageForDisplayScore(ds);
    return {date:row.date,score:row.score,displayScore:ds,stageCode:s.stageCode,stageLabel:s.stageLabel};
  });

  const indicators=REV7_FACTORS.map(id=>{
    const factorHistory=rows.map(row=>({date:row.date,score:factorScore(row,id)}));
    const current=factorHistory.findLast(point=>valid(point.score))??null;
    const before=current?factorHistory.slice(0,factorHistory.lastIndexOf(current)).findLast(point=>valid(point.score))??null:null;
    return {
      id,name:FACTOR_META[id].name,status:current?(stale?'STALE':'READY'):'WARMUP',
      score:current?.score??null,scoreScale:{min:0,max:100},
      observationDate:current?.date??null,previousObservationDate:before?.date??null,
      changePoints:current&&before?current.score-before.score:null,
      history:factorHistory,historyMode:'RECONSTRUCTED_CURRENT_VINTAGE',
      pointInTimeVerified:false,briefExplanation:FACTOR_META[id].brief,
      direction:REV7_DIRECTIONS[id],weight:1/7,
    };
  });

  const components=REV7_FACTORS.map(id=>({
    id,label:FACTOR_META[id].name,score:factorScore(latest,id),
    direction:REV7_DIRECTIONS[id],weight:1/7,
    weightedContribution:valid(factorScore(latest,id))?factorScore(latest,id)/7:null,
  }));

  return {
    profileId:'ZGMINI_KR_FG_REV7',
    methodologyVersion:REV7_VERSION,
    activeMethodologyVersion:REV7_VERSION,
    snapshotGeneratedAt:clock().toISOString(),
    indicators,
    composite:{
      id:REV7_INDEX_ID,name:'ZGmini 한국 공포·탐욕지수',beta:true,
      methodologyVersion:REV7_VERSION,activeMethodologyVersion:REV7_VERSION,
      status:stale?'STALE':'READY',staleReason:stale?'OBSERVATION_DELAY':null,
      score:latest.score,displayScore,stageCode:stage.stageCode,stageLabel:stage.stageLabel,
      scoreScale:{min:0,max:100},observationDate:latest.date,
      previousObservationDate:previous?.date??null,
      changePoints:previous?latest.score-previous.score:null,
      history,weights:Object.fromEntries(REV7_FACTORS.map(id=>[id,1/7])),
      components,historyMode:'RECONSTRUCTED_CURRENT_VINTAGE',pointInTimeVerified:false,
      researchOnly:true,productionEligible:false,sourcePublishedAt:null,
      sourceAttribution:'한국거래소 통계정보 · 한국은행 ECOS · ZGmini 자체 가공',
      stagePolicy:STAGE_POLICY,fallbackApplied:false,fallbackReason:null,
      briefMethodology:'Revision 7은 모멘텀·시장강도·시장폭·풋/콜·변동성·안전자산 선호·신용스프레드 7개 지표를 각각 1/7 동일가중으로 종합합니다. 각 지표는 최근 504개 유효 관측의 Z-score를 Normal CDF로 0~100에 변환하며 공포 방향 지표는 역변환합니다.',
    },
    sourceAttribution:{label:'한국거래소 통계정보 · 한국은행 ECOS · ZGmini 자체 가공',url:'https://openapi.krx.co.kr/'},
    researchOnly:true,productionEligible:false,
  };
}


export function buildProjection(input){const privateKeys=new Set(['weights','weight','weightedContribution','direction','briefMethodology','briefExplanation']);return JSON.parse(JSON.stringify(buildProjectionRaw(input),(key,value)=>privateKeys.has(key)?undefined:value));}

/** Staged FSC payload for the existing stored-projection API; no publication side effects. */
export function buildFscProjection(result,nowIso){
 if(result.methodologyVersion===NATIONAL_VERSION)return buildNationalProjection(result,nowIso);
 const rawRows=buildHistoricalSnapshotRecords(result,nowIso).slice(-270).map(r=>({date:r.date,methodology_version:r.methodologyVersion,factors_json:r.factorsJson,composite_json:r.compositeJson,history_mode:r.historyMode,point_in_time_verified:r.pointInTimeVerified,calculated_at:r.calculatedAt}));
 // Actual calculated history, not the legacy backfill counter, controls this path.
 const payload=buildProjection({fscCalculated:true,rawRows,nowIso});
 const attribution='금융위원회(공공데이터포털 · 금융투자협회종합통계정보)';
 const processingNotice='본 지표는 공공데이터를 자체 산식으로 가공한 파생 점수(0~100)입니다.';
 const markets=buildMarketDisplayProjection(result);
 const eligible=result.methodologyVersion==='kr-fg-kofia-r7-1.0.0'&&payload.composite.components?.length===7&&payload.composite.components.every(c=>valid(c.score))&&payload.composite.status==='READY'&&['KOSPI','KOSDAQ'].every(m=>markets[m].status==='READY'&&markets[m].observationDate===payload.composite.observationDate)&&markets.KOSPI.score===payload.composite.score;
 const flags={researchOnly:!eligible,productionEligible:eligible};
 const rename=(x)=>x.id==='junkBond'?{...x,...('name' in x?{name:'신용·레버리지 심리'}:{label:'신용·레버리지 심리'})}:x;
 const version={methodologyVersion:result.methodologyVersion,activeMethodologyVersion:result.methodologyVersion};
 return {...payload,...version,...flags,indicators:payload.indicators.map(rename),composite:{...payload.composite,...version,...flags,components:payload.composite.components.map(rename),sourceAttribution:attribution,processingNotice},sourceAttribution:{label:attribution,url:'https://www.data.go.kr/'},processingNotice,markets:Object.fromEntries(Object.entries(markets).map(([m,v])=>[m,m==='KONEX'?v:{...v,...flags}]))};
}

function buildNationalProjection(result,nowIso){
 const markets=buildMarketDisplayProjection(result),rows=result.history.slice(-270),last=rows.at(-1);
 const childReady=m=>markets[m]?.status==='READY'&&(m==='KONEX'?markets[m].productionEligible===true:markets[m].methodologyVersion==='kr-fg-kofia-r7-1.0.0');
 const components=result.components??[];
 const eligible=result.nationalProfile===NATIONAL_PROFILE&&result.status==='READY'&&valid(result.score)&&NATIONAL_MARKETS.every(m=>childReady(m)&&markets[m].observationDate===result.observationDate)&&last?.date===result.observationDate&&last.composite===result.score&&rows.filter(r=>r.status==='READY'&&valid(r.composite)).length>=250&&components.length===3&&NATIONAL_MARKETS.every(m=>components.some(c=>c.id===m&&c.score===markets[m].score&&finite(c.weight)&&c.weight>0&&c.weight<=1&&c.weightedContribution===c.score*c.weight))&&Math.abs(components.reduce((s,c)=>s+c.weight,0)-1)<1e-12&&Math.abs(components.reduce((s,c)=>s+c.weightedContribution,0)-result.score)<1e-10;
 const flags={researchOnly:!eligible,productionEligible:eligible};
 const history=rows.map(r=>{const score=r.status==='READY'&&valid(r.composite)?r.composite:null,displayScore=round1(score);return {date:r.date,score,displayScore,...stageForDisplayScore(displayScore)};});
 const score=eligible?result.score:null,displayScore=round1(score),stage=stageForDisplayScore(displayScore);
 const stale=eligible&&Date.parse(nowIso)-epoch(result.observationDate)>7*86400000;
 const names={KOSPI:'코스피',KOSDAQ:'코스닥',KONEX:'코넥스'};
 const indicators=NATIONAL_MARKETS.map(m=>({id:m,name:names[m],status:markets[m].status,score:markets[m].score,observationDate:markets[m].observationDate,previousObservationDate:null,changePoints:markets[m].changePoints,history:markets[m].history,historyMode:'RECONSTRUCTED_CURRENT_VINTAGE',pointInTimeVerified:false}));
 const processingNotice='코스피·코스닥·코넥스 심리 점수를 전일 상장시가총액 비중으로 종합한 자체 지표입니다. 코넥스는 비교 가능 종목집합의 대체 7팩터 모델입니다. 과거 차트는 현재 방법론으로 재구성했습니다.';
 return {profileId:'ZGMINI_KR_FG_NATIONAL_CAP_R1',methodologyVersion:NATIONAL_VERSION,activeMethodologyVersion:NATIONAL_VERSION,snapshotGeneratedAt:nowIso,...flags,indicators,
  composite:{id:result.id,name:'ZGmini 한국 전체시장 공포·탐욕지수',beta:true,methodologyVersion:NATIONAL_VERSION,activeMethodologyVersion:NATIONAL_VERSION,status:eligible?(stale?'STALE':'READY'):'WARMUP',staleReason:stale?'OBSERVATION_DELAY':null,score,displayScore,...stage,scoreScale:{min:0,max:100},observationDate:eligible?result.observationDate:null,previousObservationDate:eligible?result.previousObservationDate:null,changePoints:eligible?result.changePoints:null,history:eligible?history:[],components:eligible?components.map(c=>({id:c.id,label:names[c.id],score:c.score})):[],historyMode:'RECONSTRUCTED_CURRENT_VINTAGE',pointInTimeVerified:false,...flags,sourcePublishedAt:null,sourceAttribution:'금융위원회 공공데이터 · 금융투자협회종합통계정보 · ZGmini 자체 가공',stagePolicy:STAGE_POLICY,fallbackApplied:false,fallbackReason:null,processingNotice},
  sourceAttribution:{label:'금융위원회 공공데이터 · 금융투자협회종합통계정보',url:'https://www.data.go.kr/'},processingNotice,
  markets:Object.fromEntries(Object.entries(markets).map(([m,v])=>[m,{...v,researchOnly:!childReady(m),productionEligible:childReady(m)}]))};
}
