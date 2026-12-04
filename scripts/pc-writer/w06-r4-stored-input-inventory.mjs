// R4 inventory only: no source calls, production mutation, or raw data output.
import {DatabaseSync} from 'node:sqlite';
import {gunzipSync} from 'node:zlib';
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function decode(body){const s=String(body);return JSON.parse(s.startsWith('gzip:')?gunzipSync(Buffer.from(s.slice(5),'base64')).toString('utf8'):s);}
function summary(rows,field){const input=Array.isArray(rows)?rows:[],dates=input.filter(r=>day(r?.observationDate??r?.date)&&finite(r?.[field])).map(r=>r.observationDate??r.date),unique=[...new Set(dates)].sort();return {count:unique.length,inputRows:input.length,duplicateDates:dates.length-unique.length,invalidRows:input.length-dates.length,firstDate:unique[0]??null,lastDate:unique.at(-1)??null};}
export function inspectR4StoredInputs(file){
 const db=new DatabaseSync(file,{readOnly:true,timeout:1000});
 try{
  db.exec('PRAGMA query_only=ON');
  const table=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='market_input_batches_v1'").get();
  const membershipTables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND (lower(name) LIKE '%membership%' OR lower(name) LIKE '%constituent%' OR lower(name) LIKE '%universe%') ORDER BY name").all().map(r=>r.name);
  const ids=['NFCICREDIT','BAMLH0A0HYM2','BAMLC0A0CM','VIXCLS','VXNCLS','VXDCLS','RVXCLS'];
  const batches=table?db.prepare("SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE ? ORDER BY stored_at DESC LIMIT 10"):null;
  const read=key=>{const rows=batches?.all(key+':%')??[];return rows.map(r=>{try{return {body:decode(r.body),storedAt:r.stored_at};}catch{return null;}}).filter(Boolean);};
  const credit=read('credit'),macro=read('macro');
  const cmdi=credit.find(r=>['hy','ig','market'].every(k=>summary(r.body?.external?.cmdiRows,k).count>0));
  const series=ids.map(id=>{const src=macro.find(r=>summary(r.body?.series?.[id],'value').count>0);return {id,...summary(src?.body?.series?.[id],'value'),storedAt:src?.storedAt??null};});
  return {status:'CANDIDATE',scope:'CORE_STORED_BATCHES_ONLY',publicationAllowed:false,providerCalls:0,d1Writes:0,tablePresent:!!table,decodedCreditBatches:credit.length,decodedMacroBatches:macro.length,membershipTables,cmdi:['hy','ig','market'].map(id=>({id,...summary(cmdi?.body?.external?.cmdiRows,id),storedAt:cmdi?.storedAt??null})),series,releaseAvailabilityVerified:false,otherDiskSourcesVerified:false};
 }finally{db.close();}
}
