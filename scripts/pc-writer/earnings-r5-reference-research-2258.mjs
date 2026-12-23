import fs from 'node:fs';
import path from 'node:path';
import {buildEarningsE1R5RawActual} from '../../lib/market-score/earnings-e1-r5-raw.mjs';
import {scoreEarningsE1R5Raw} from '../../lib/market-score/earnings-e1-r5.mjs';
import {buildFiscalSecIssuerInputs} from '../../lib/market-score/earnings-e1-r5-fiscal-inputs.mjs';
import {prepareFiscalIssuer2258,buildPreparedFiscalIssuer2258} from '../../lib/market-score/earnings-e1-r5-fiscal-reuse-2258.mjs';
import {prepareGuidanceReuse2258} from './earnings-r5-guidance-reuse-2258.mjs';
import {readLatestEarningsUniverse,parseBeaA051rcQuarterlyWorkbook,parseBlsSatelliteInputWorkbook,parseBlsNetOutputSeries,parseBlsPpiOutputData,collectBlsSatelliteInputCandidates,selectBlsSatelliteInputCandidates,selectBlsPpiOutputObservations,validateBlsUnitLaborCostSource,validateApprovedSicNaics3Mapping,buildS10CostPressureCoverage} from './earnings-r5-production-source-helpers.mjs';
import {E1_R5_CFO_PRODUCTION_HISTORY_VERSION,periodOrdinal,readCfoProductionHistory,currentCfoRevision,buildGuidanceTimeline,guidanceAsOf} from './earnings-r5-reference-forward-2258.mjs';


const finite=x=>typeof x==='number'&&Number.isFinite(x);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const safe=p=>{try{return read(p)}catch{return null}};
const keys=['S1','S2','S3','S4','S5','S7','S8','S9','S10'];
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
function sicInfo(sub){const sic=Number(String(sub?.sic??'').replace(/\D/g,''));if(!Number.isInteger(sic)||sic<=0)return {sic:null,financial:null,sectorId:null};if(sic>=100&&sic<=999)return {sic,financial:false,sectorId:'A'};if(sic<=1499)return {sic,financial:false,sectorId:'B'};if(sic<=1799)return {sic,financial:false,sectorId:'C'};if(sic<=3999)return {sic,financial:false,sectorId:'D'};if(sic<=4999)return {sic,financial:false,sectorId:'E'};if(sic<=5199)return {sic,financial:false,sectorId:'F'};if(sic<=5999)return {sic,financial:false,sectorId:'G'};if(sic<=6799)return {sic,financial:true,sectorId:'H'};if(sic<=8999)return {sic,financial:false,sectorId:'I'};return {sic,financial:null,sectorId:null};}

export async function inspectEarningsReference2258({base,dates=[],reuseBls=false,reuseSec=false,reuseGuidance=false,batchSize=12}={}){
 if(!base||!Array.isArray(dates)||dates.length>400||!Number.isInteger(batchSize)||batchSize<1||batchSize>400||!dates.every(day))throw Error('RESEARCH_ARGUMENT_INVALID');
 const candidate=read(path.join(base,'local-earnings-e1-r5-production-candidate.json'));
 const asOf=candidate.asOfDate;
 if(!day(asOf)||dates.some(d=>d>=asOf))throw Error('REFERENCE_DATE_INVALID');
 const E=path.join(base,'manual-input','e1-r5'),incoming=path.join(E,'incoming'),sec=path.join(E,'sec-guidance-r17'),cfo=path.join(E,'cfo-survey-r1');
 const universe=readLatestEarningsUniverse(path.join(base,'storage','core.sqlite'));
 if(universe.status!=='PASS')throw Error('UNIVERSE_NOT_READY');
 const grid=readCfoProductionHistory(read(path.join(cfo,'production-history-r1.json')));
 const currentCfo=currentCfoRevision(read(path.join(cfo,'releases.json')),asOf+'T23:59:59Z')??grid.at(-1);
 const historical=grid.filter(x=>periodOrdinal(x.period)<periodOrdinal(currentCfo.period));
 const evalDates=[...new Set([...historical.map(x=>x.date),...dates,asOf])].sort();
 const {beaRows,ulc,baseRows}=(()=>{
 const txt=n=>fs.readFileSync(path.join(incoming,n),'utf8');
 const bea=parseBeaA051rcQuarterlyWorkbook(fs.readFileSync(path.join(incoming,'bea-section1-all.xlsx')),{asOf});
 const ulc=validateBlsUnitLaborCostSource({seriesText:txt('pr.series'),measureText:txt('pr.measure'),durationText:txt('pr.duration'),dataText:txt('pr.data.0.Current')});
 const pc=parseBlsNetOutputSeries(txt('pc.series')),mapping=validateApprovedSicNaics3Mapping(read(path.join(E,'approved-sic-naics3.json')));
 if([bea,ulc,pc,mapping].some(x=>x.status!=='PASS'))throw Error('SOURCE_PARSE_FAILED');
 const input=fs.readFileSync(path.join(incoming,'bls-satellite-input-to-industry-indexes.xlsx')),output=txt('pc.data.0.Current');
 const beaRows=bea.observations.flatMap(x=>{const p=bea.observations.find(y=>y.year===x.year-1&&y.quarter===x.quarter);const den=p?Math.abs(x.value)+Math.abs(p.value):0;return den?[{end:x.end,value:2*(x.value-p.value)/den}]:[]});
 const inputCandidates=reuseBls?collectBlsSatelliteInputCandidates(input):null;
 const outputObservations=reuseBls?parseBlsPpiOutputData(output,{series:pc.series}).series:null;
 const baseRows=new Map(),costCache=new Map();
 // Read and parse each issuer's SEC companyfacts/submissions JSON once across all evalDates
 // instead of repeating disk I/O and parsing per batchSize chunk.
 const rows=new Map(evalDates.map(d=>[d,[]]));
 for(const member of universe.members){
  const name='CIK'+String(member.cik).padStart(10,'0')+'.json';
  const facts=safe(path.join(incoming,'companyfacts',name)),sub=safe(path.join(incoming,'submissions',name)),sic=sicInfo(sub);
  const context=reuseSec?prepareFiscalIssuer2258(facts):null;
  for(const d of evalDates){const opts={companyFacts:facts,cik:member.cik,asOf:d,isFinancial:sic.financial,sectorId:sic.sectorId};rows.get(d).push({... (reuseSec?buildPreparedFiscalIssuer2258(context,opts):buildFiscalSecIssuerInputs(opts)),...sic});}
 }
 for(const d of evalDates){
  const month=d.slice(0,7)+'-01';
  if(!costCache.has(month))costCache.set(month,{input:(reuseBls?selectBlsSatelliteInputCandidates(inputCandidates,{asOf:d}):parseBlsSatelliteInputWorkbook(input,{asOf:d})).series,output:(reuseBls?selectBlsPpiOutputObservations(outputObservations,{asOfMonth:month}):parseBlsPpiOutputData(output,{series:pc.series,asOfMonth:month})).series});
  const cost=costCache.get(month),issuerRows=rows.get(d),s10=buildS10CostPressureCoverage({issuerRows,approvedMapping:mapping,inputSeries:cost.input,outputSeries:cost.output});
  const v=buildEarningsE1R5RawActual({issuerRows,s10Raw:s10.raw,s10Coverage:s10.revenueCoverage});
  baseRows.set(d,Object.fromEntries(keys.map(k=>[k,v.components?.[k]?.raw??null])));
  rows.delete(d);
 }
 return {beaRows,ulc,baseRows};
 })();
 const cp=read(path.join(sec,'checkpoint.json'));
 const guidanceContext=reuseGuidance?prepareGuidanceReuse2258(sec):null;
 const timeline=n=>{const opts={root:sec,checkpoint:cp,ledger:read(path.join(sec,'historical-backfill-r'+n+'.json'))};return guidanceContext?guidanceContext.timeline(opts):buildGuidanceTimeline(opts);};
 const r1=timeline(1),r3=timeline(3);
 const anchors=historical.filter(x=>x.date>='2025-01-01');
 const referenceAnchors=grid.filter(x=>x.date>='2025-01-01'&&x.date<asOf);
 const forward1=anchors.map(x=>guidanceAsOf(r1,x.date));
 const forward3=referenceAnchors.map(x=>guidanceAsOf(r3,x.date));
 function evaluate(d,current=false){
  const b=beaRows.filter(x=>current||x.end<=d),u=ulc.observations.filter(x=>current||x.end<=d);
  const c=current?currentCfo:grid.filter(x=>x.date<=d).at(-1);
  const f=guidanceAsOf(current?r1:r3,d);
  const raw={...baseRows.get(d),S6:b.at(-1)?.value??null,S11:u.at(-1)?.value??null,S12A:f.s12aRaw,S12B:c?.s12b??null,S13:f.s13Raw};
  const prior=historical.filter(x=>x.date<d);
  const hist=Object.fromEntries(keys.map(k=>[k,prior.map(x=>baseRows.get(x.date)?.[k]).filter(finite)]));
  hist.S6=b.slice(0,-1).map(x=>x.value);hist.S11=u.slice(0,-1).map(x=>x.value);
  hist.S12B=grid.filter(x=>current?periodOrdinal(x.period)<periodOrdinal(currentCfo.period):c&&periodOrdinal(x.period)<periodOrdinal(c.period)).map(x=>x.s12b);
  const forward=(current?forward1:forward3).filter(x=>x.date<d);
  hist.S12A=forward.map(x=>x.s12aRaw).filter(finite);hist.S13=forward.map(x=>x.s13Raw).filter(finite);
  const result=scoreEarningsE1R5Raw({raw,histories:hist,asOfDate:d,historyMode:current?'CURRENT_PARITY':'OBSERVATION_PERIOD_REFERENCE_NOT_PIT'});
  return {date:d,status:result.status,score:result.score,components:result.components,raw,historyCounts:result.historyCounts,missing:result.missing,comparableCount:f.comparableCount,cfoDate:c?.date??null,beaPeriod:b.at(-1)?.end??null,ulcPeriod:u.at(-1)?.end??null};
 }
 const current=evaluate(asOf,true);
 const equal=(a,b)=>finite(a)&&finite(b)&&Math.abs(a-b)<=1e-9;
 const parity={score:equal(current.score,candidate.score),components:Object.keys(candidate.components??{}).length===13&&Object.entries(candidate.components).every(([k,v])=>equal(current.components[k],v)),raw:Object.entries(candidate.raw??{}).every(([k,v])=>equal(current.raw[k],v)),historyCounts:Object.entries(candidate.historyCounts??{}).every(([k,v])=>current.historyCounts[k]===v)};
 return {status:Object.values(parity).every(Boolean)?'RESEARCH_CURRENT_PARITY_PASS':'RESEARCH_CURRENT_PARITY_FAIL',referenceMode:'OBSERVATION_PERIOD_REFERENCE_NOT_PIT',universeMode:'CURRENT_UNIVERSE',asOf,parity,current,reference:dates.map(d=>evaluate(d)),operationalWrites:0};
}
