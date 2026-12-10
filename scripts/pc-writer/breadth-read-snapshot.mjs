/** #6737: scoped read-only Breadth snapshot. No provider, writer or D1 calls.
 * In WAL, concurrent unrelated commits are permitted; relevant query-result
 * changes still fail closed. Other journal modes retain optimistic checking
 * rather than holding a long reader lock against the writer.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';

const active=new WeakMap();
const digest=value=>createHash('sha256').update(JSON.stringify([value])).digest('hex');
const version=db=>Number(db.prepare('PRAGMA data_version').get().data_version);
function begin(db){
 db.exec('BEGIN');
 // Establish the read view before capturing its version.
 db.prepare('SELECT name FROM sqlite_master LIMIT 1').get();
}
export function useBreadthReadScope(core,scope,fn){
 const entry=active.get(scope);
 if(!entry||entry.core!==path.resolve(core))throw Error('BREADTH_READ_SCOPE_INVALID');
 return fn(scope);
}
export function withBreadthReadScope(core,fn){
 if(!fs.existsSync(core))throw Error('CORE_SQLITE_MISSING');
 const db=new DatabaseSync(core,{readOnly:true});
 let inRead=false,scope;
 const records=new Map();
 try{
  db.exec('PRAGMA query_only=ON');db.exec('PRAGMA busy_timeout=2500');
  const wal=db.prepare('PRAGMA journal_mode').get().journal_mode==='wal';
  if(wal){inRead=true;begin(db);}
  const before=version(db);
  function capture(sql,method,args){
   if(!active.has(scope))throw Error('BREADTH_READ_SCOPE_EXPIRED');
   const key=JSON.stringify([sql,method,args]);
   const result=db.prepare(sql)[method](...args);
   const hash=digest(result);
   if(records.has(key)){
    if(records.get(key).hash!==hash)throw Error('SOURCE_CHANGED_DURING_READ');
   }else{
    if(records.size>=3000)throw Error('BREADTH_READ_SCOPE_LIMIT');
    records.set(key,{sql,method,args,hash});
   }
   return result;
  }
  scope=Object.freeze({version:before,prepare(sql){
   // Internal caller uses only SELECT and fixed metadata PRAGMA statements.
   if(typeof sql!=='string'||!/^\s*(SELECT\b|PRAGMA\s+table_info\()/i.test(sql))
    throw Error('BREADTH_READ_QUERY_FORBIDDEN');
   return Object.freeze({get:(...args)=>capture(sql,'get',args),all:(...args)=>capture(sql,'all',args)});
  }});
  active.set(scope,{core:path.resolve(core)});
  const result=fn(scope);
  if(result&&typeof result.then==='function')throw Error('BREADTH_READ_SCOPE_ASYNC_FORBIDDEN');
  active.delete(scope);
  if(wal){db.exec('COMMIT');inRead=false;}
  if(version(db)!==before){
   if(!wal)throw Error('SOURCE_CHANGED_DURING_READ');
   // Recheck exactly the read inputs and metadata in one newer coherent view.
   // This proves equality at that snapshot, not perpetual freshness.
   inRead=true;begin(db);
   for(const {sql,method,args,hash} of records.values()){
    if(digest(db.prepare(sql)[method](...args))!==hash)
     throw Error('SOURCE_CHANGED_DURING_READ');
   }
   db.exec('COMMIT');inRead=false;
  }
  return result;
 }finally{
  if(scope)active.delete(scope);
  try{if(inRead)db.exec('ROLLBACK');}finally{db.close();}
 }
}
