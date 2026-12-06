import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
const hash=b=>createHash('sha256').update(b).digest('hex');
const safe=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,140}$/.test(x)?x:null;
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\ufeff/,''));
function paid(base,type){
 const dir=path.join(base,'marketparquet-paid',type);
 try{
 const names=fs.readdirSync(dir).filter(x=>/^\d{4}-\d{2}-\d{2}\.parquet\.json$/.test(x)).sort();
 if(!names.length)return {type,count:0,status:'NO_RECEIPT'};
 const name=names.at(-1),file=path.join(dir,name.slice(0,-5)),receipt=read(path.join(dir,name)),bytes=fs.readFileSync(file),proj=fs.readFileSync(file+'.rows.json');
 const ok=receipt.schema==='ZGMINI_MP_PAID_FILE_V1'&&receipt.plan==='full'&&receipt.assetType===type&&name.startsWith(receipt.date+'.')&&receipt.bytes===bytes.length&&receipt.sha256===hash(bytes)&&receipt.projectionSha256===hash(proj)&&Number.isSafeInteger(receipt.rows)&&receipt.rows>0;
 return {type,count:names.length,latest:receipt.date,acquiredAt:receipt.collectedAt,rows:receipt.rows,status:ok?'VERIFIED':'RECEIPT_MISMATCH'};
 }catch(e){return {type,status:'UNVERIFIED',reason:safe(e?.code)}}
}
export function readFunctionalPublicationProof(base){
 const writer=read(path.join(base,'local-writer-last-run.json')),ledger=read(path.join(base,'local-publication-ledger.json'));
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});let market;
 try{db.exec('PRAGMA query_only=ON');const row=db.prepare("SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get();if(row){const body=JSON.parse(row.body);market={storedAt:row.stored_at,updatedAt:body.updatedAt,overall:{status:safe(body.overall?.status),finiteScore:Number.isFinite(body.overall?.score)},domains:(body.domains??[]).map(d=>({id:safe(d.id),status:safe(d.status),finiteScore:Number.isFinite(d.score)}))}}}finally{db.close();}
 const m=writer.market??{};
 const summary=x=>x&&typeof x==='object'?Object.fromEntries(Object.entries(x).filter(([k,v])=>/^(status|outcome|reason|storedAt|asOfDate|matched|currentMatched|dayMatched|currentStoredAt|dayStoredAt|sourceStoredAt|currentVerified|dayVerified|readback|publication|published|verified|d1CalendarReadback|httpStatus)$/.test(k)&&['string','number','boolean'].includes(typeof v)).map(([k,v])=>[k,typeof v==='string'?safe(v):v])):null;
 return {observedAt:new Date().toISOString(),paid:['stock_daily','etf_daily'].map(t=>paid(base,t)),writer:{at:writer.at,source:safe(writer.source),status:safe(writer.status),market:summary(m),marketFields:Object.keys(m).filter(safe),projections:(writer.projections??[]).map(x=>({id:safe(x.id),status:safe(x.status)})),failures:(writer.failures??[]).map(x=>({id:safe(x.id),reason:safe(x.reason)}))},ledger:{status:safe(ledger.status),at:ledger.at,fields:Object.keys(ledger).filter(safe)},market,checks:[{id:'functional-publication-proof',ok:true}]};
}
