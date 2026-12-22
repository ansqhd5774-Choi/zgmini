import {isSrfExercise} from './fund-flow-core8-srf-calendar.mjs';
import {isSrfExercise} from './fund-flow-core8-srf-calendar.mjs';
import {diagnosticNumberValue} from '../diagnostic-layer/official-macro-adapters.mjs';
import {rollingSamples} from './fund-flow-core8-r1.mjs';
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function normalize(rows,asOf,frequency){
 if(!date(asOf)||!rows.length)throw Error('CORE8_EMPTY');
 for(const r of rows)if(!date(r.observationDate)||r.observationDate>asOf||!Number.isFinite(r.value))throw Error('CORE8_INVALID_POINT');
 const out=rollingSamples(rows,asOf,frequency);
 if(!out.length)throw Error('CORE8_EMPTY');
 return out.map(r=>({...r,releaseDate:null}));
}
// Existing OFR adapter uses [date,value] tuples. New mnemonic live schema pending verification.
export function parseCore8Ofr(payload,asOf){
 if(!Array.isArray(payload)||payload.some(r=>!Array.isArray(r)||r.length<2))throw Error('CORE8_OFR_SCHEMA');
 return normalize(payload.map(r=>({observationDate:r[0],value:diagnosticNumberValue(r[1])})),asOf,'daily');
}
// Candidate NY Fed SOFR schema; reject unknown response instead of guessing.
export function parseCore8Sofr(payload,asOf){
 if(!Array.isArray(payload?.refRates))throw Error('CORE8_SOFR_SCHEMA');
 return normalize(payload.refRates.map(r=>({observationDate:r.effectiveDate,value:diagnosticNumberValue(r.percentRate)})),asOf,'daily');
}
export function secCore8Components(rows,asOf){
 const sorted=[...rows].filter(r=>date(r.observationDate)&&r.observationDate<=asOf&&[r.allNetRatio,r.indexNetRatio,r.nonIndexNetRatio,r.allOutflowRatio].every(Number.isFinite)).sort((a,b)=>a.observationDate.localeCompare(b.observationDate));
 return sorted.map((r,i)=>{
 const prev=sorted[i-1];const d=new Date(r.observationDate+'T00:00:00Z');d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-1);
 const adjacent=prev?.observationDate?.slice(0,7)===d.toISOString().slice(0,7);
 return {observationDate:r.observationDate,allNet:r.allNetRatio,allNetMoM:adjacent?r.allNetRatio-prev.allNetRatio:null,indexNonIndexNet:r.indexNetRatio+r.nonIndexNetRatio,allOutflow:r.allOutflowRatio,unit:'PERCENT_OF_LAGGED_NET_ASSETS'};
 });
}

 // Explicit source unit; do not infer scale from amount magnitude.
export function parseCore8Srf(payload,asOf,{sourceUnit,expectedSessions}={}){
 if(sourceUnit!=='USD'||typeof expectedSessions!=='function'||!date(asOf)||!Array.isArray(payload?.repo?.operations))throw Error('CORE8_SRF_CONTEXT');
 const seen=new Map(),days=new Map();
 for(const op of payload.repo.operations){
  if(op.operationType!=='Repo'||op.term!=='Overnight'||!['Full Allotment','Multiple Price'].includes(op.operationMethod))continue;
  if(op.auctionStatus!=='Results')continue;
  const d=op.operationDate,id=op.operationId,t=op.releaseTime,v=diagnosticNumberValue(op.totalAmtSubmitted);
  if(!date(d)||d>asOf||typeof id!=='string'||!id||typeof t!=='string'||!/^\d{2}:\d{2}$/.test(t)||!Number.isSafeInteger(v)||v<0)throw Error('CORE8_SRF_POINT');
  if(isSrfExercise(d,t))continue;
  if(isSrfExercise(d,t))continue;
  const signature=JSON.stringify([d,t,v]);
  if(seen.has(id)){if(seen.get(id)!==signature)throw Error('CORE8_SRF_CONFLICT');continue;}
  seen.set(id,signature);
  if(!days.has(d))days.set(d,new Map());
  const sessions=days.get(d);
  if(sessions.has(t))throw Error('CORE8_SRF_SESSION_CONFLICT');
  sessions.set(t,v);
 }
 const rows=[];
 for(const [d,sessions] of days){
  const expected=expectedSessions(d);
  if(!Array.isArray(expected)||new Set(expected).size!==expected.length)throw Error('CORE8_SRF_CALENDAR');
  if(!expected.length)continue;
  if(expected.length!==sessions.size||!expected.every(t=>sessions.has(t)))continue;
  const total=[...sessions.values()].reduce((a,v)=>a+v,0);
  if(!Number.isSafeInteger(total))throw Error('CORE8_SRF_AMOUNT');
  rows.push({observationDate:d,value:total/1e9});
 }
 return normalize(rows,asOf,'daily');
}

 // SEC Table 3.1 explicitly reports USD, not percent of net assets.
export function parseSecCore8Usd(payload,asOf){
 const table=payload?.['Section.3_Flows_Table.3.1'];
 if(table?.metadata?.title!=='Aggregate Inflows, Outflows, and Net Flows of Index and Non-Index Funds (USD)')throw Error('CORE8_SEC_USD_TABLE');
 const data=table?.data?.['all-data'];
 if(!Array.isArray(data))throw Error('CORE8_SEC_USD_DATA');
 const matches=data.filter(r=>r?.name==='All - Net');
 if(matches.length!==1||!Array.isArray(matches[0].data))throw Error('CORE8_SEC_USD_SERIES');
 const seen=new Set(),rows=[];
 for(const point of matches[0].data){
  const d=typeof point?.name==='string'?point.name+'-01':null;
  if(!date(d)||!Number.isFinite(point.y)||seen.has(d))throw Error('CORE8_SEC_USD_POINT');
  if(point.x!=null&&point.x!==Date.parse(d))throw Error('CORE8_SEC_USD_DATE');
  seen.add(d);
  if(d<=asOf)rows.push({observationDate:d,value:point.y/1e9});
 }
 if(!rows.length)throw Error('CORE8_SEC_USD_EMPTY');
 return rows.sort((a,b)=>a.observationDate.localeCompare(b.observationDate));
}
