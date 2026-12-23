import {DatabaseSync} from 'node:sqlite';
import {gunzipSync} from 'node:zlib';
import {Buffer} from 'node:buffer';
const ids=['FORLTEQTYPOS99996','FORTREASPOS99990','FORTREASPOS99991'];
export function inspectStoredTic(file){
 const db=new DatabaseSync(file,{readOnly:true});
 try{
 const exists=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='market_input_batches_v1'").get();
 if(!exists)return {status:'INPUTS_MISSING',series:[]};
 const rows=db.prepare("SELECT batch_key,body FROM market_input_batches_v1 WHERE batch_key LIKE 'macro:%' OR batch_key LIKE 'fundFlowCore8Tic:%' ORDER BY stored_at DESC LIMIT 100").all();
 const found=new Map();
 for(const row of rows){
 const body=JSON.parse(row.body.startsWith('gzip:')?gunzipSync(Buffer.from(row.body.slice(5),'base64'),{maxOutputLength:32000000}).toString('utf8'):row.body);
 for(const id of ids){const s=body.series?.[id];if(Array.isArray(s)&&s.length&&!found.has(id))found.set(id,{id,count:s.length,first:s[0]?.observationDate??s[0]?.date??null,last:s.at(-1)?.observationDate??s.at(-1)?.date??null});}
 }
 return {status:found.size===3?'READY':'INPUTS_MISSING',series:ids.map(id=>found.get(id)??{id,count:0}),batchesInspected:rows.length};
 }finally{db.close();}
}
