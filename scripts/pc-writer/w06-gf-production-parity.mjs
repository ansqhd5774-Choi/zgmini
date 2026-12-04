// Validate the production calculation adapter against the immutable #5757 result.
// Only G-F is calculated; A/D/F research scores are not recalculated.
import {calculateStoredEtfMarketHistory,planPaidEtfMarketHistory} from './etf-market-fear-greed-stored-r2.mjs';
import {paidDates,readPaidEtfSeries} from './marketparquet-paid-store.mjs';
import {calculateEtfGFHistory,aggregateGF,GF_REVISIONS} from '../../lib/etf-market-fear-greed-gf-r1.mjs';
const markets=['nasdaq','dow','russell'];
function fixtures(){
 const cases=[[Array(7).fill(0),0,0],[Array(7).fill(50),100,55],[Array(7).fill(100),100,100],[[100,100,0,0,0,0,100],0,31.5],[[0,0,100,0,100,0,0],50,41]];
 for(const [f,c,expected] of cases)if(aggregateGF(f,c).score!==expected)throw Error('GF_WEIGHT_FIXTURE');
 let rejected=false;try{aggregateGF(Array(7).fill(50),101);}catch{rejected=true;}if(!rejected)throw Error('GF_INVALID_CREDIT_FIXTURE');
 return 6;
}
export async function verifyStoredGfProductionParity(base,retained,{throughDate='2026-12-02'}={}){
 const fixtureCount=fixtures();
 if(retained?.status!=='CANDIDATE'||retained.creditType!=='HYG_RELATIVE_SHY_IEI_PRICE_PROXY_NOT_OAS'||retained.fixedCreditWeight!==.1||retained.publicationAllowed!==false||retained.providerCalls!==0||retained.d1Writes!==0)throw Error('GF_RETAINED_INVALID');
 const plans=markets.map(market=>planPaidEtfMarketHistory(base,{market,formula:'GF',throughDate,store:{paidDates}})),first=plans[0];
 if(plans.some(p=>p.missingDates.length))return {status:'INPUTS_MISSING',publicationAllowed:false,providerCalls:0,d1Writes:0};
 const symbols=[...new Set(plans.flatMap(p=>p.symbols))];
 const saved=await readPaidEtfSeries(base,{symbols,dates:first.sessions});
 const store={paidDates,readPaidEtfSeries:async()=>saved},reports={};
 for(const plan of plans){
  const market=plan.market,expected=retained.reports?.[market]?.points;
  if(!Array.isArray(expected)||expected.length!==250)throw Error('GF_EXPECTED_MISSING');
  const actual=await calculateStoredEtfMarketHistory(base,{market,formula:'GF',throughDate,store});
  if(actual.status!=='CANDIDATE'||actual.revision!==GF_REVISIONS[market]||actual.ready!==250)throw Error('GF_ADAPTER_NOT_READY');
  const points=actual.points.map((p,i)=>{if(p.date!==expected[i].date||!Number.isFinite(expected[i].G_F))throw Error('GF_DATE_ALIGNMENT');return {date:p.date,score:p.score,expected:expected[i].G_F,delta:p.score-expected[i].G_F};});
  const mismatch=points.filter(p=>p.delta!==0).length;
  // Independent boundary tests on the same observed inputs, without repeating other formulas.
  const observations=new Map(plan.sessions.map(d=>[d,{}]));
  for(const symbol of plan.symbols)for(const row of saved.series[symbol]??[])if(observations.has(row.date))observations.get(row.date)[symbol]={close:row.close,volume:row.volume};
  const last=plan.sessions.at(-1),lastRow=observations.get(last),missing=new Map(observations);
  missing.set(last,{...lastRow,HYG:undefined});
  const unavailable=calculateEtfGFHistory({sessions:plan.sessions,observations:missing,market,outputDays:1});
  if(unavailable.ready!==0||unavailable.points[0].score!==null)throw Error('GF_MISSING_CREDIT_NOT_REJECTED');
  const short=calculateEtfGFHistory({sessions:plan.sessions.slice(-503),observations,market,outputDays:1});
  if(short.status!=='UNAVAILABLE'||short.ready!==0)throw Error('GF_SHORT_HISTORY_NOT_REJECTED');
  const one=calculateEtfGFHistory({sessions:plan.sessions,observations,market,outputDays:1});
  if(one.ready!==1||one.points[0].score!==actual.points.at(-1).score)throw Error('GF_ROLLING_WINDOW_PARITY');
  reports[market]={points,mismatch,ready:actual.ready,revision:actual.revision,boundaryChecks:3};
 }
 return {status:Object.values(reports).every(x=>x.mismatch===0)?'CANDIDATE':'PARITY_MISMATCH',fixtureCount,reports,compared:750,publicationAllowed:false,providerCalls:0,d1Writes:0,existingResearchRecalculated:false};
}
