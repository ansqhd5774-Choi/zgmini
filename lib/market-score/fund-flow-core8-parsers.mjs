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
