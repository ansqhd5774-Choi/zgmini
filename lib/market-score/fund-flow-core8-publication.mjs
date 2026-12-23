import {IDS,METHOD,WEIGHTS} from './fund-flow-core8-r1.mjs';
export const CORE8_FIELDS=Object.freeze(['tier','data_status','source_url','unit','raw_value','previous_raw','score','observation_date','release_date','as_of','is_stale','weight_effective']);
export function projectCore8Candidate(candidate){
 if(candidate?.method!==METHOD||!Object.hasOwn(WEIGHTS,candidate.mode)||Object.keys(candidate.rows??{}).length!==8)return null;
 const rows={};
 for(const id of IDS){
  const r=candidate.rows[id];
  if(!r||Object.keys(r).length!==12||!CORE8_FIELDS.every(k=>Object.hasOwn(r,k))||!['RAW_PRESENT','DERIVED_SCORE_ONLY','MISSING'].includes(r.data_status)||!Number.isFinite(r.weight_effective)||r.weight_effective<0||r.weight_effective>1)return null;
  if(r.data_status==='MISSING'&&(r.raw_value!==null||r.previous_raw!==null||r.score!==null||r.weight_effective!==0))return null;
  if(r.raw_value===null&&r.previous_raw!==null)return null;
  rows[id]=Object.fromEntries(CORE8_FIELDS.map(k=>[k,r[k]]));
 }
 const sum=Object.values(rows).reduce((n,r)=>n+r.weight_effective,0);
 if(Math.abs(sum-(candidate.score===null?0:1))>1e-9)return null;
 return {method:METHOD,mode:candidate.mode,score:candidate.score,rows};
}
// Research or unverified candidates must not modify the official response.
export function attachCore8Candidate(official,candidate,{publicationAllowed=false}={}){
 if(publicationAllowed!==true)return official;
 const projected=projectCore8Candidate(candidate);
 return projected?{...official,fundFlowCore8:projected}:official;
}
