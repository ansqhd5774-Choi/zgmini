// W06 R4 #54. Read-only display guard for the ACTIVE 5-area CONSUMPTION_R5.
// It cannot replace the approved saved monthly calculator or infer releases
// not projected into the public composite response.
import {CONSUMPTION_R5,R5_WEIGHTS} from './market-score/consumption-r5.mjs';
import {CONSUMPTION_R65} from './market-score/consumption-r65.mjs';
const validScore=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&
 !Number.isNaN(Date.parse(d+'T00:00:00Z'))&&
 new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const parts=[
 ['pce3','D',.40],['pce12','D',.35],['perCapita','D',.25],
 ['income3','Y',.60],['income12','Y',.40],
 ['employment','L',.50],['payroll','L',.50],
 ['saving','H',.25],['debt','H',.35],['delinquency','H',.40],
 ['diffusion','B',.50],['goods','B',.25],['services','B',.25]
];
// Display-only extension of the exact official-gap contract. No numeric total.
const GAP_REASONS=['R5_COLLECTION_STALE','R5_OFFICIAL_2025_10_YOY_GAP'];
const GAP_MONTH='2026-10-01';
const gapNames=['실질 소비 최근 3개월','실질 소비 전년 대비','1인당 실질 소비 전년 대비','실질 가처분소득 최근 3개월','실질 가처분소득 전년 대비','고용인구비율 전년 대비 변화','실질 총급여 전년 대비','개인 저축률','소비자 부채 상환부담률','소비자대출 연체율','세부 소비 증가 비중','실질 상품 소비 전년 대비','실질 서비스 소비 전년 대비'];
const exactKeys=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const monthDate=d=>validDate(d)&&d.endsWith('-01');
export function verifiedConsumptionGapDisplay(domain,asOfDate){
 if(domain?.id!=='consumption'||domain.methodologyVersion!==CONSUMPTION_R5||domain.status!=='PARTIAL'||domain.score!==null||
  domain.asOfDate!==asOfDate||!validDate(asOfDate)||domain.updatedAt!==null||domain.freshness!==null||
  !Array.isArray(domain.indicators)||domain.indicators.length!==0||!Array.isArray(domain.trend)||domain.trend.length!==0||
  !Array.isArray(domain.missingFactors)||domain.missingFactors.length!==2||!GAP_REASONS.every((v,i)=>domain.missingFactors[i]===v))return null;
 const x=domain.consumptionDisplay,cutoff=Date.parse(asOfDate+'T23:59:59Z');
 const keys=['version','asOfDate','observationDate','sourceStoredAt','historyMode','lookAheadSafe','factors','trend'];
 if(x&&Object.hasOwn(x,'lastAccepted'))keys.push('lastAccepted');
 if(x&&Object.hasOwn(x,'boundary'))keys.push('boundary');
 if(!exactKeys(x,keys)||
  x.version!=='CONSUMPTION_R5_GAP_DISPLAY_V1'||x.asOfDate!==asOfDate||x.observationDate!==GAP_MONTH||
  x.historyMode!=='CURRENT_VINTAGE_ONLY'||x.lookAheadSafe!==false||!Number.isSafeInteger(x.sourceStoredAt)||
  x.sourceStoredAt>cutoff||cutoff-x.sourceStoredAt>7*86400000||!Array.isArray(x.factors)||x.factors.length!==parts.length||
  !Array.isArray(x.trend)||x.trend.length<1||x.trend.length>13)return null;
 for(let i=0;i<parts.length;i++){
  const f=x.factors[i],id=parts[i][0],missing=id==='employment'||id==='payroll',quarter=id==='debt'||id==='delinquency';
  if(!exactKeys(f,['id','score','status','observationDate','availableAt'])||f.id!==id||
   !monthDate(f.observationDate)||f.observationDate>GAP_MONTH||
   (!quarter&&f.observationDate!==GAP_MONTH)||(quarter&&f.observationDate<'2026-04-01'))return null;
  if(missing?(f.status!=='PARTIAL'||f.score!==null||f.availableAt!==null):
   (f.status!=='READY'||!validScore(f.score)||!validDate(f.availableAt)||f.availableAt<f.observationDate||f.availableAt>asOfDate))return null;
 }
 let prev='';
 for(const p of x.trend){
  if(!exactKeys(p,['date','value','status'])||!monthDate(p.date)||p.date<'2025-10-01'||p.date>GAP_MONTH||p.date<=prev||
   !(p.status==='READY'?validScore(p.value):p.status==='PARTIAL'&&p.value===null)||
   (p.date==='2025-10-01'&&p.value!==null))return null;
  prev=p.date;
 }
 if(Object.hasOwn(x,'lastAccepted')){
  const p=x.lastAccepted;
  if(!exactKeys(p,['date','score','sourceStoredAt','evaluatedAsOf'])||
   p.date!=='2026-09-01'||!validScore(p.score)||!validDate(p.evaluatedAsOf)||p.evaluatedAsOf<p.date||p.evaluatedAsOf>asOfDate||
   !Number.isSafeInteger(p.sourceStoredAt)||p.sourceStoredAt<Date.parse(p.date)||p.sourceStoredAt>x.sourceStoredAt||
   new Date(p.sourceStoredAt).toISOString().slice(0,10)!==p.evaluatedAsOf||cutoff-Date.parse(p.date)>120*86400000)return null;
 }
 if(Object.hasOwn(x,'boundary')){
  const p=x.boundary;
  if(!exactKeys(p,['date','value','status'])||p.date!=='2025-09-01'||p.status!=='READY'||!validScore(p.value)||
   x.trend[0]?.date!=='2025-10-01'||x.trend[0]?.value!==null||
   x.trend[1]?.date!=='2025-11-01'||x.trend[1]?.status!=='READY')return null;
 }
 const last=x.trend.at(-1);
 return last.date===GAP_MONTH&&last.status==='PARTIAL'&&last.value===null?x:null;
}
export function consumptionGapDisplayIndicators(domain,asOfDate){
 const x=verifiedConsumptionGapDisplay(domain,asOfDate);
 return x?x.factors.map((f,i)=>({...f,name:gapNames[i],releaseCadence:['debt','delinquency'].includes(f.id)?'분기':'월간'})):null;
}
export function verifiedEconomicConsumptionScore(domain,asOfDate){
 if(domain?.id!=='consumption'||domain.status!=='READY'
  ||!((domain.methodologyVersion===CONSUMPTION_R5&&domain.freshness==='STORED_MONTHLY_R5')||(domain.methodologyVersion===CONSUMPTION_R65&&domain.freshness==='STORED_MONTHLY_R65'))
  ||!validScore(domain.score)||!validDate(asOfDate)
  ||!validDate(domain.updatedAt)||(!domain.updatedAt.endsWith('-01')&&domain.historyMode!=='STORED_DAILY_R65')
  ||domain.updatedAt>asOfDate
  ||typeof domain.interpretation!=='string'
  ||!domain.interpretation.startsWith('소비·소득·고용·가계 금융 여력·소비 확산의 종합 참고 지수.')
  ||!Array.isArray(domain.missingFactors)||domain.missingFactors.length!==0
  ||!Array.isArray(domain.indicators)||domain.indicators.length!==15)return null;
 const r65=domain.methodologyVersion===CONSUMPTION_R65;
 if(r65&&domain.coverageWeight!==100)return null;
 let weighted=0,alternativeWeight=0;
 for(let i=0;i<parts.length;i++){
  const [id,area,partWeight]=parts[i],row=domain.indicators[i];
  if(row?.id!==id||row.area!==area||row.status!=='READY'
    ||!validScore(row.score)
    ||!validDate(row.observationDate)||!row.observationDate.endsWith('-01')
    ||row.observationDate>(r65?asOfDate:domain.updatedAt)
    ||Math.abs(row.weight-R5_WEIGHTS[area]*partWeight)>1e-8
    ||Math.abs(row.areaWeight-100*partWeight)>1e-8)return null;
  if(r65){
   if(!validDate(row.availableAt)||row.availableAt<row.observationDate||row.availableAt>asOfDate)return null;
   if(row.comparisonMode==='OFFICIAL_GAP_ALTERNATIVE'){
    const k=row.comparisonBaseLag,lags=row.comparisonLags;
    if(!['employment','payroll'].includes(id)||k!==12||!Array.isArray(lags)||!lags.length||
      new Set(lags).size!==lags.length||lags.some(x=>!Number.isInteger(x)||x<10||x>14||x===12)||
      row.officialGapCode!==(id==='employment'?'BLS_CPS_2025_10_NOT_PUBLISHED':'BLS_CPI_2025_10_NOT_PUBLISHED')||
      row.observationDate!=='2026-10-01')return null;
    alternativeWeight+=row.weight;
   }else if(row.comparisonMode!==undefined&&row.comparisonMode!=='EXACT')return null;
  }
  weighted+=row.score*row.weight/100;
 }
 // The two separate explanatory signals are never a sixth/seventh scored area.
 for(let i=0;i<2;i++){
  const row=domain.indicators[i+parts.length];
  if(row?.id!==['gap','acceleration'][i]||row.score!==null||row.weight!==0
    ||row.area!==undefined)return null;
 }
 return (!r65||domain.alternativeWeight===alternativeWeight)&&Math.abs(weighted-domain.score)<=1e-6?domain.score:null;
}
export function verifiedEconomicConsumptionChart(domain,asOfDate,headline){
 const gap=headline===null?verifiedConsumptionGapDisplay(domain,asOfDate):null;
 if(gap)return completeConsumptionMonths([...(gap.boundary?[gap.boundary]:[]),...gap.trend].map(p=>({date:p.date,score:p.value})));
 if(!validScore(headline)||verifiedEconomicConsumptionScore(domain,asOfDate)!==headline)return [];
 const daily=domain.methodologyVersion===CONSUMPTION_R65&&domain.historyMode==='STORED_DAILY_R65';
 const oneYear=new Date(domain.updatedAt+'T00:00:00Z');oneYear.setUTCFullYear(oneYear.getUTCFullYear()-1);
 const start=oneYear.toISOString().slice(0,10),seen=new Map(),conflicts=new Set();
 for(const r of Array.isArray(domain.trend)?domain.trend:[]){
  const date=r?.date??r?.label;
  if(!validDate(date)||(!daily&&!date.endsWith('-01'))||date<start||date>domain.updatedAt||date>asOfDate)continue;
  if(r?.status!=='READY'&&r?.status!=='PARTIAL')continue;
  const value=r.status==='READY'&&validScore(r.value)?r.value:null;
  if(r.status==='READY'&&!validScore(value))continue;
  if(seen.has(date)&&seen.get(date)!==value)conflicts.add(date);
  seen.set(date,value);
 }
 if(conflicts.size)return [];
 const out=[...seen].sort(([a],[b])=>a.localeCompare(b)).map(([date,score])=>({date,score}));
 const last=out.at(-1);
 if(last?.date===domain.updatedAt&&(last.score===null||Math.abs(last.score-headline)>1e-6))return [];
 return daily?out:completeConsumptionMonths(out);
}
// Internal omitted months are display-only null slots, never numeric observations.
function completeConsumptionMonths(out){
 const complete=[];
 for(const point of out){
  const previous=complete.at(-1);
  if(previous){
   const cursor=new Date(previous.date+'T00:00:00Z');
   cursor.setUTCMonth(cursor.getUTCMonth()+1);
   while(cursor.toISOString().slice(0,10)<point.date){
    complete.push({date:cursor.toISOString().slice(0,10),score:null});
    cursor.setUTCMonth(cursor.getUTCMonth()+1);
   }
  }
  complete.push(point);
 }
 return complete;
}

/** @param {{date:string,score:number|null}[]} points */
export function consumptionGapGuides(points){
 /** @type {{from:{date:string,score:number},to:{date:string,score:number}}[]} */
 const guides=[];
 /** @type {{date:string,score:number}|null} */
 let previous=null;
 let missing=false;
 for(const point of points){
  if(point.score===null){if(previous)missing=true;continue;}
  if(!validScore(point.score))continue;
  const current={date:point.date,score:point.score};
  if(previous&&missing)guides.push({from:previous,to:current});
  previous=current;missing=false;
 }
 return guides;
}
export function isEconomicConsumptionChartCurrent(points,domain,asOfDate,headline){
 const last=Array.isArray(points)?points.at(-1):null;
 return validDate(asOfDate)&&validDate(domain?.updatedAt)&&domain.updatedAt<=asOfDate
   &&validScore(headline)&&last?.date===domain.updatedAt
   &&validScore(last.score)&&Math.abs(last.score-headline)<=1e-6;
}

// Optional reconstruction is a separate display projection, never saved PIT history.
export function verifiedConsumptionBackcast(domain,asOf){
 const b=domain?.consumptionBackcast;
 if(domain?.methodologyVersion!==CONSUMPTION_R65||verifiedEconomicConsumptionScore(domain,asOf)===null||
  b?.historyMode!=='CURRENT_VINTAGE_RELEASE_DATE_NOT_PIT'||b.policy!=='CONSUMPTION_R65_DAILY_BACKCAST_V1'||b.lookAheadSafe!==false||
  b.methodologyVersion!==CONSUMPTION_R65||b.asOfDate!==asOf||domain.asOfDate!==asOf||
  !Number.isSafeInteger(b.sourceStoredAt)||b.sourceStoredAt<0||b.sourceStoredAt>Date.parse(asOf+'T23:59:59.999Z')||
  !Array.isArray(b.points)||b.points.length>366)return null;
 const d=new Date(asOf+'T00:00:00Z'),y=d.getUTCFullYear()-1,m=d.getUTCMonth();
 const start=Date.UTC(y,m,Math.min(d.getUTCDate(),new Date(Date.UTC(y,m+1,0)).getUTCDate()));
 if(b.points.length!==(Date.parse(asOf)-start)/86400000)return null;
 for(const [i,p] of b.points.entries())if(!exactKeys(p,['date','value','status'])||p.date!==new Date(start+i*86400000).toISOString().slice(0,10)||!(p.status==='READY'?validScore(p.value):p.status==='PARTIAL'&&p.value===null))return null;
 return {historyMode:b.historyMode,policy:b.policy,lookAheadSafe:false,methodologyVersion:b.methodologyVersion,asOfDate:b.asOfDate,sourceStoredAt:b.sourceStoredAt,points:b.points.map(({date,value,status})=>({date,value,status}))};
}
