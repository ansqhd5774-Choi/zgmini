import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {parseReleaseCalendar} from '../../lib/release-calendar.mjs';
const ids=['cb-consumer-confidence','richmond-manufacturing'];
const digest=x=>createHash('sha256').update(x).digest('hex');
const summarize=events=>ids.map(id=>({id,events:events.filter(e=>e.id===id).map(({date,releaseAt,source})=>({date,releaseAt,source}))}));
export function inspectNyFedStorage(dbPath){
 const db=new DatabaseSync(dbPath,{readOnly:true});
 try{
 db.exec('PRAGMA query_only=ON');
 const q=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key='current'");
 const read=(kind,key)=>{const r=q.get(kind,key);return r?{storedAt:r.stored_at,sha256:digest(r.body),body:JSON.parse(r.body)}:null};
 const output=read('output','release-calendar'),attempt=read('attempt','release-calendar'),diagnostic=read('input','release-calendar:nyfed:diagnostic');
 const months=['2026-12','2027-01'].map(month=>{
 const r=read('input','release-calendar:nyfed:'+month);if(!r)return {month,present:false};
 const {body,...meta}=r;const [year,m]=month.split('-').map(Number);
 const item={month,present:true,...meta,sourceUrl:body.sourceUrl,htmlSha256:digest(body.text),titleCounts:['Consumer Confidence','Richmond Fed Survey of Manufacturing Activity'].map(t=>({title:t,count:body.text.split(t).length-1}))};
 try{item.parsed=summarize(parseReleaseCalendar(body.text,'nyfed',{year,month:m,url:body.sourceUrl}));}catch(e){item.parseError=String(e.message);}
 return item;
 });
 return {observedAt:new Date().toISOString(),attempt,diagnostic,months,output:output?{storedAt:output.storedAt,sha256:output.sha256,updatedAt:output.body.updatedAt,status:output.body.status,nyfed:output.body.sources?.nyfed,targets:summarize(output.body.events??[])}:null,checks:[{id:'sqlite-read-completed',ok:true}]};
 }finally{db.close();}
}
