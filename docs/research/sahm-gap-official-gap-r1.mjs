// #2028 research only. Not imported by any production collector or scorer.
import {sahmGapScore} from '../../lib/diagnostic-layer/recession-r13-components.mjs';
const monthOk=d=>typeof d==='string'&&/^\d{4}-(0[1-9]|1[0-2])-01$/.test(d);
const shift=(d,n)=>{const t=new Date(d+'T00:00:00Z');t.setUTCMonth(t.getUTCMonth()+n);return t.toISOString().slice(0,10)};
const finite=v=>typeof v==='number'&&Number.isFinite(v);
export function assessSahmGap({date,unemployment=[],officialGapDates=[],reference=[],asOf}={}){
 if(!monthOk(date)||!monthOk(asOf)||date>asOf)return {status:'INVALID_DATE',productionEligible:false};
 const index=rows=>{const m=new Map();for(const r of rows){if(!monthOk(r?.observationDate)||r.observationDate>asOf)continue;const d=r.observationDate,v=r.value;if(m.has(d)&&m.get(d)!==v)throw Error('CONFLICTING_OBSERVATION');m.set(d,v)}return m};
 const u=index(unemployment),ref=index(reference);
 const required=Array.from({length:14},(_,i)=>shift(date,-i));
 const missing=required.filter(d=>!finite(u.get(d)));
 const result={date,missing,productionEligible:false};
 if(!missing.length){
  const av=Array.from({length:12},(_,i)=>(u.get(shift(date,-i))+u.get(shift(date,-i-1))+u.get(shift(date,-i-2)))/3);
  const gap=av[0]-Math.min(...av);
  return {...result,status:'R13_VALID',gap,score:sahmGapScore(gap),source:'UNRATE'};
 }
 if(missing.some(d=>!officialGapDates.includes(d)))return {...result,status:'UNVERIFIED_INPUT_GAP',gap:null,score:null};
 const value=ref.get(date);
 if(!finite(value))return {...result,status:'REFERENCE_UNAVAILABLE',gap:null,score:null};
 return {...result,status:'RESEARCH_REFERENCE_ONLY',gap:value,score:sahmGapScore(value),source:'SAHMCURRENT'};
}
