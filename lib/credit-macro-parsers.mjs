import {parseCsvLine} from './diagnostic-layer/bis-bulk-parser.mjs';
import {CREDIT_MACRO_SERIES,CREDIT_MACRO_FRED_IDS,creditMacroDate as day,creditMacroNumber as number} from './credit-macro-registry.mjs';
const stop=()=>{throw Error('CREDIT_MACRO_SCHEMA_INVALID');};
function csv(text,headers){
 if(typeof text!=='string'||text.length>4_000_000)stop();
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());
 if(lines.length<2||lines.length>30000)stop();
 const head=parseCsvLine(lines.shift());if(JSON.stringify(head)!==JSON.stringify(headers))stop();
 return lines.map(line=>{const cells=parseCsvLine(line);if(cells.length!==head.length)stop();return cells;});
}
function normalized(rows,asOf){
 if(!day(asOf))stop();const byKey=new Map();
 for(const row of rows){
  if(!Object.hasOwn(CREDIT_MACRO_SERIES,row.seriesId)||!day(row.observationDate)||(row.value!==null&&!Number.isFinite(row.value)))stop();
  if(row.observationDate>asOf)continue;
  const key=row.seriesId+'/'+row.observationDate,old=byKey.get(key);
  if(old&&old.value!==row.value)stop();byKey.set(key,row);
 }
 if(!byKey.size)stop();return [...byKey.values()].sort((a,b)=>a.seriesId.localeCompare(b.seriesId)||a.observationDate.localeCompare(b.observationDate));
}
function value(cell){if(['','.','NA','N/A'].includes(cell?.trim()))return null;const n=number(cell);if(n===null)stop();return n;}
export function parseOfrFsi(text,asOf){
 const headers=['Date','OFR FSI','Credit','Equity valuation','Safe assets','Funding','Volatility','United States','Other advanced economies','Emerging markets'];
 const ids=['OFR_FSI','OFR_CREDIT','OFR_EQUITY','OFR_SAFE','OFR_FUNDING','OFR_VOLATILITY','OFR_US','OFR_AE','OFR_EM'];
 return normalized(csv(text,headers).flatMap(row=>ids.map((seriesId,i)=>({seriesId,observationDate:row[0],value:value(row[i+1])}))),asOf);
}
export function parseEbp(text,asOf){
 return normalized(csv(text,['date','gz_spread','ebp','est_prob']).flatMap(row=>['GZ_SPREAD','EBP','EBP_RECESSION_PROB'].map((seriesId,i)=>{
  const n=value(row[i+1]);if(!row[0].endsWith('-01')||(seriesId==='EBP_RECESSION_PROB'&&n!==null&&(n<0||n>1)))stop();
  return {seriesId,observationDate:row[0],value:n};
 })),asOf);
}
export function parseCreditMacroFred(payload,seriesId,asOf){
 if(!CREDIT_MACRO_FRED_IDS.includes(seriesId)||payload?.error_code||payload?.units!=='lin'||!Array.isArray(payload.observations)||payload.observations.length>10000)stop();
 return normalized(payload.observations.map(r=>({seriesId,observationDate:r.date,value:value(r.value)})),asOf);
}
export function parseTreasuryCmt(text,asOf){
 if(typeof text!=='string'||text.length>4_000_000||/<!DOCTYPE|<!ENTITY/i.test(text)||!text.includes('BC_10YEAR'))stop();
 const entries=[...text.matchAll(/<m:properties>([\s\S]*?)<\/m:properties>/g)];if(!entries.length||entries.length>400)stop();
 const fields=[['BC_3MONTH','CMT_3M'],['BC_2YEAR','CMT_2Y'],['BC_5YEAR','CMT_5Y'],['BC_10YEAR','CMT_10Y'],['BC_30YEAR','CMT_30Y']];
 return normalized(entries.flatMap(([,body])=>{
  const date=body.match(/<d:NEW_DATE\b[^>]*>([^<]+)<\/d:NEW_DATE>/)?.[1]?.slice(0,10);
  return fields.map(([tag,seriesId])=>{const cell=body.match(new RegExp('<d:'+tag+'\\b([^>]*?)(?:\\/>|>([^<]*)<\\/d:'+tag+'>)'));if(!cell)return {seriesId,observationDate:date,value:null};
   const n=/m:null="true"/.test(cell[1])?null:value(cell[2]??'');return {seriesId,observationDate:date,value:n};});
 }),asOf);
}
export const normalizeCreditMacroRows=normalized;
