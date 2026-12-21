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

export function scoreSecUsdCore8(batch,{asOf}={}){
 if(batch?.unit!=='USD_B'||!Array.isArray(batch.rows)||!batch.releaseDate||batch.releaseDate>asOf)return {};
 const rows=batch.rows.filter(r=>r.observationDate<=asOf&&Number.isFinite(r.value)).sort((a,b)=>a.observationDate.localeCompare(b.observationDate)).slice(-60);
 const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));
 const changes=rows.map((r,i)=>i&&month(r.observationDate)-month(rows[i-1].observationDate)===1?r.value-rows[i-1].value:null);
 const last=rows.at(-1);
 if(!last)return {};
 return {raw_value:last.value,previous_raw:rows.at(-2)?.value??null,derived_score:null,frequency:'monthly',observation_date:last.observationDate,release_date:batch.releaseDate,source_url:batch.sourceUrl,unit:'USD_B',component_scores:[percentile(last.value,rows.map(r=>r.value),'monthly'),percentile(changes.at(-1),changes.filter(Number.isFinite),'monthly')],mom:changes.at(-1)};
}
