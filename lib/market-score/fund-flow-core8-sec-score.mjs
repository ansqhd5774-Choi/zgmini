import {percentile} from './fund-flow-core8-r1.mjs';
import {secCore8Components} from './fund-flow-core8-parsers.mjs';
// No implicit blend: owner-approved component weights must be supplied.
export function scoreSecCore8(rows,{asOf,weights,sourceUrl,releaseDate=null}={}){
 if(typeof asOf!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(asOf))throw Error('CORE8_SEC_CONTEXT');
 if(releaseDate!==null&&releaseDate>asOf)return {};
 const start=new Date(asOf+'T00:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-5);
 const series=secCore8Components(rows,asOf).filter(r=>r.observationDate>=start.toISOString().slice(0,10)).slice(-60);
 const last=series.at(-1),previous=series.at(-2);
 if(!last)return {};
 const definitions=[['C4_FUND_NET_FLOW','allNet','allNetMoM',false],['C5_INDEX_NONINDEX_OUTFLOW','indexNonIndexNet','allOutflow',true]];
 return Object.fromEntries(definitions.map(([id,a,b,reverse])=>{
  const w=weights?.[id];
  if(w!==undefined&&(!Array.isArray(w)||w.length!==2||w.some(v=>!Number.isFinite(v)||v<0)||Math.abs(w[0]+w[1]-1)>1e-12))throw Error('CORE8_SEC_BLEND');
  const scores=[percentile(last[a],series.map(r=>r[a]),'monthly'),percentile(last[b],series.map(r=>r[b]),'monthly',{reverse})];
  const score=w&&scores.every(Number.isFinite)?scores[0]*w[0]+scores[1]*w[1]:null;
  return [id,{raw_value:last[a],previous_raw:previous?.[a]??null,derived_score:score,frequency:'monthly',observation_date:last.observationDate,release_date:releaseDate,source_url:sourceUrl,unit:last.unit,component_scores:scores}];
 }));
}
