import {DatabaseSync} from 'node:sqlite';
import {CAPACITY_SQL,PAGE_SQL,verifyArchiveWithPreflight} from './cnn-archive-parity-readonly.mjs';

// Isolated adapter only. Caller supplies an approved file and D1 client.
// A single local read transaction spans both samples; D1 remains non-atomic.
export async function verifyArchiveFromFile({sqlitePath,d1Client,core}){
 let db;
 try{
  db=new DatabaseSync(sqlitePath,{readOnly:true,timeout:1000});
  db.exec('PRAGMA query_only=ON; BEGIN');
  const localQuery=async(sql,args)=>{
   if(sql===CAPACITY_SQL&&Array.isArray(args)&&args.length===0)return db.prepare(CAPACITY_SQL).all();
   if(sql!==PAGE_SQL||!Array.isArray(args)||args.length!==2||typeof args[0]!=='string'||!Number.isSafeInteger(args[1])||args[1]<1||args[1]>100)throw Error('QUERY_DENIED');
   return db.prepare(PAGE_SQL).all(...args);
  };
  const result=await verifyArchiveWithPreflight({localQuery,d1Client,core});
  return {...result,localSnapshot:'SINGLE_READ_TRANSACTION',remoteSnapshot:'NON_ATOMIC'};
 }catch{return {status:'UNKNOWN',evidenceScope:'READ_ONLY_ADAPTER_FAILURE'};}
 finally{if(db){try{db.close();}catch{}}}
}
