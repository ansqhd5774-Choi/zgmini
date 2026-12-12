// E1-R5 reference history is separate from the approved production score and legacy trend.
import {E1_R5_SCORE_KEYS,E1_R5_WEIGHTS} from './earnings-e1-r5.mjs';
export const EARNINGS_REFERENCE_VERSION='E1-R5-OBSERVATION-REFERENCE-R1';
export const EARNINGS_REFERENCE_MODE='OBSERVATION_PERIOD_REFERENCE_NOT_PIT';
const scoreOk=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
const dateOk=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const hashOk=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const same=(a,b)=>Math.abs(a-b)<=1e-6;
function validComponents(c,score){
 if(!c||Object.keys(c).length!==E1_R5_SCORE_KEYS.length)return false;
 return E1_R5_SCORE_KEYS.every(k=>scoreOk(c[k]))&&same(E1_R5_SCORE_KEYS.reduce((s,k)=>s+E1_R5_WEIGHTS[k]*c[k],0),score);
}
export function buildEarningsReferenceHistory({asOf,sourceFingerprint,points=[]}={}){
 if(!dateOk(asOf)||!hashOk(sourceFingerprint)||!Array.isArray(points)||points.length>400)return null;
 const by=new Map();
 for(const p of points){
  if(!dateOk(p?.date)||p.date>=asOf||!['READY','PARTIAL'].includes(p.status)||!Array.isArray(p.missing))return null;
  const partial=p.status==='PARTIAL';
  if(partial){
   if(p.score!==null||!p.components||Object.keys(p.components).length!==E1_R5_SCORE_KEYS.length)return null;
   if(!E1_R5_SCORE_KEYS.every(k=>p.components[k]===null||scoreOk(p.components[k])))return null;
   const missing=E1_R5_SCORE_KEYS.filter(k=>p.components[k]===null);
   if(!missing.length||JSON.stringify(missing)!==JSON.stringify(p.missing))return null;
  }else if(!scoreOk(p.score)||!validComponents(p.components,p.score)||p.missing.length!==0)return null;
  if(!Number.isInteger(p.comparableCount)||p.comparableCount<1)return null;
  if(!dateOk(p.cfoDate)||p.cfoDate>p.date||!dateOk(p.beaPeriod)||p.beaPeriod>p.date||!dateOk(p.ulcPeriod)||p.ulcPeriod>p.date)return null;
  const row={date:p.date,score:p.score,status:p.status,components:Object.fromEntries(E1_R5_SCORE_KEYS.map(k=>[k,p.components[k]])),comparableCount:p.comparableCount,cfoDate:p.cfoDate,beaPeriod:p.beaPeriod,ulcPeriod:p.ulcPeriod,missing:[...p.missing]};
  if(by.has(row.date)&&JSON.stringify(by.get(row.date))!==JSON.stringify(row))return null;
  by.set(row.date,row);
 }
 if(!by.size||![...by.values()].some(p=>p.status==='READY'))return null;
 return {version:EARNINGS_REFERENCE_VERSION,mode:EARNINGS_REFERENCE_MODE,universeMode:'CURRENT_UNIVERSE',methodologyVersion:'E1-R5',asOf,sourceFingerprint,points:[...by.values()].sort((a,b)=>a.date.localeCompare(b.date))};
}
export function verifyEarningsReferenceHistory(doc,{asOf,sourceFingerprint}={}){
 if(doc?.version!==EARNINGS_REFERENCE_VERSION||doc.mode!==EARNINGS_REFERENCE_MODE||doc.universeMode!=='CURRENT_UNIVERSE'||doc.methodologyVersion!=='E1-R5'||doc.asOf!==asOf||doc.sourceFingerprint!==sourceFingerprint)return null;
 return buildEarningsReferenceHistory({asOf,sourceFingerprint,points:doc.points});
}
// Caller must independently verify actual rows and their publication lineage.
// Legacy trend is NOT presumed actual. No interpolation or forward fill here.
export function mergeEarningsReferenceDisplay({reference,actual=[],asOf,sourceFingerprint}={}){
 const verified=verifyEarningsReferenceHistory(reference,{asOf,sourceFingerprint});
 if(!verified||!Array.isArray(actual))return null;
 const by=new Map(verified.points.map(p=>[p.date,{date:p.date,score:p.score,kind:EARNINGS_REFERENCE_MODE}]));
 const seen=new Map();
 for(const p of actual){
  if(!dateOk(p?.date)||p.date>asOf||!scoreOk(p.score))return null;
  if(seen.has(p.date)&&seen.get(p.date)!==p.score)return null;
  seen.set(p.date,p.score);
  by.set(p.date,{date:p.date,score:p.score,kind:'VERIFIED_ACTUAL'});
 }
 if(!seen.has(asOf))return null;
 return [...by.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
