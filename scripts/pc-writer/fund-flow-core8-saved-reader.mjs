import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {gunzipSync} from 'node:zlib';
import {readValidatedInput,VALIDATED_INPUT_KEYS} from '../../worker/market-input-validation.mjs';
const keys=new Set(['macro','fundFlowCore8','fundFlows','fundFlowCore8SecUsd','fundFlowCore8Tic','fundFlowCore8Funding']);
const decode=text=>JSON.parse(text.startsWith('gzip:')?gunzipSync(Buffer.from(text.slice(5),'base64'),{maxOutputLength:32000000}).toString('utf8'):text);
export function openCore8SavedReader(file){
 if(typeof file!=='string'||!path.isAbsolute(file)||file.includes('\0'))throw Error('SQLITE_READONLY_PATH_INVALID');
 const sqlite=new DatabaseSync(file,{readOnly:true,timeout:4000});
 try{sqlite.exec('PRAGMA query_only=ON');sqlite.exec('BEGIN');}catch(error){sqlite.close();throw error;}
 const db={prepare(sql){return {bind(...args){return {async all(){return {results:sqlite.prepare(sql).all(...args)};}};}};}};
 return {
  async readInput(key){
   if(!keys.has(key))throw Error('CORE8_BACKTEST_KEY');
   if(VALIDATED_INPUT_KEYS.includes(key))return readValidatedInput(db,key,decode);
   const row=sqlite.prepare('SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE ? ORDER BY stored_at DESC LIMIT 1').get(key+':%');
   return row?{body:decode(row.body),storedAt:row.stored_at}:null;
  },
  close(){sqlite.close();}
 };
}
