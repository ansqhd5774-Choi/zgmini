import {readFileSync} from 'node:fs';
const KEY='market-calendar:earnings-er1-score-2026-11-public';
const SHA=/^[a-f0-9]{64}$/;
export function extractNovemberER1(ledgerPath){
 const ledger=JSON.parse(readFileSync(ledgerPath,'utf8'));
 const rows=Array.isArray(ledger.er1FeedReadbacks)?ledger.er1FeedReadbacks:[];
 const matches=rows.filter(row=>row?.key===KEY);
 const base={key:KEY,verificationScope:'SAVED_WRITER_LEDGER_ONLY',freshD1Verified:false};
 if(matches.length!==1)return {...base,status:matches.length?'AMBIGUOUS':'NOT_RECORDED'};
 const r=matches[0];
 const localBodySha256=SHA.test(r.localBodySha256??'')?r.localBodySha256:null;
 const d1BodySha256=SHA.test(r.d1BodySha256??'')?r.d1BodySha256:null;
 const localStoredAt=Number.isSafeInteger(r.localStoredAt)&&r.localStoredAt>0?r.localStoredAt:null;
 const d1StoredAt=Number.isSafeInteger(r.d1StoredAt)&&r.d1StoredAt>0?r.d1StoredAt:null;
 const observed=Date.parse(r.observedAt);
 const at=Number.isSafeInteger(ledger.at)?ledger.at:Date.parse(ledger.at);
 const valid=Boolean(localBodySha256&&localBodySha256===d1BodySha256&&localStoredAt!==null&&localStoredAt===d1StoredAt&&r.status==='MATCHED'&&['VERIFIED','PARTIAL'].includes(ledger.status)&&Number.isFinite(observed)&&Number.isFinite(at)&&observed<=at);
 return {...base,status:valid?'RECORDED_MATCH':'UNVERIFIED',localBodySha256,d1BodySha256,localStoredAt,d1StoredAt,observedAt:Number.isFinite(observed)?new Date(observed).toISOString():null};
}
