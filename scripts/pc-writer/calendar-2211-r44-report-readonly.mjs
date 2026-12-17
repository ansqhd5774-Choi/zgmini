import {readFileSync} from 'node:fs';
const key='market-calendar:earnings-marketcap-r44-2026-11-public';
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)?v:null;
const epoch=v=>Number.isSafeInteger(v)&&v>0?v:null;
export function extractR44(path){
 const w=JSON.parse(readFileSync(path,'utf8'));
 const r=w.deltaR44D1;
 const base={key,scope:'SAVED_WRITER_REPORT_ONLY',freshD1Verified:false};
 if(r?.key!==key)return {...base,status:'NOT_RECORDED'};
 const localBodySha256=sha(r.localBodySha256),d1BodySha256=sha(r.d1BodySha256);
 const localStoredAt=epoch(r.localStoredAt),d1StoredAt=epoch(r.d1StoredAt);
 const matched=Boolean(r.status==='MATCHED'&&localBodySha256&&localBodySha256===d1BodySha256&&localStoredAt&&localStoredAt===d1StoredAt);
 return {...base,status:matched?'RECORDED_MATCH':'UNVERIFIED',localBodySha256,d1BodySha256,localStoredAt,d1StoredAt};
}
