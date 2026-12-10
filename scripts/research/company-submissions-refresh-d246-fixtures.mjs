// Isolated synthetic effects; retained IONQ read-only validation only.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createCompanyIdentityResolver} from '../../lib/company-security-identity.mjs';
import {refreshCompanySubmissions,validateCompanySubmissions,SEC_SUBMISSIONS_REFRESH_MAX_BYTES} from '../../lib/company-submissions-refresh.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const bytes=v=>Buffer.from(JSON.stringify(v));
const now=Date.parse('2026-12-10T09:10:00Z');
const identity=createCompanyIdentityResolver({fields:['cik','ticker','exchange'],data:[['123','TEST','NASDAQ']]},{asOf:'2026-12-10'}).resolve({ticker:'TEST',exchange:'NASDAQ'});
const guard={flagState:'TRUE',rootStatus:'EXISTS_VERIFIED',ledgerStatus:'VALID'};
const old=()=>({cik:123,name:'Test Company',tickers:['TEST'],exchanges:['Nasdaq'],filings:{recent:{accessionNumber:['0000000123-26-000001'],filingDate:['2026-12-04'],form:['10-Q'],primaryDocument:['test.htm']},files:[]}});
function newer(){
 const d=old(),r=d.filings.recent;
 for(const [k,v] of Object.entries({accessionNumber:'0000000123-26-000002',filingDate:'2026-12-10',form:'8-K',primaryDocument:'next.htm'}))r[k].unshift(v);
 return d;
}
function memory(initial=bytes(old()),validator=null){
 let current=initial===null?null:{bytes:initial,sha256:hash(initial),validator};
 const attempts=new Map(),receipts=[],state={claims:0,replacements:0,fetches:0};
 const store={
  read:async()=>current?{...current,bytes:Buffer.from(current.bytes)}:null,
  claim:async(cik,date,expected)=>{
   const key=cik+'|'+date;
   if(attempts.has(key))return false;
   if(current?.sha256!==expected)return null;
   attempts.set(key,expected);state.claims++;return true;
  },
  isCurrent:async(cik,expected)=>current?.sha256===expected,
  compareAndReplace:async(cik,expected,next,meta)=>{
   if(current?.sha256!==expected)return false;
   if(hash(next)!==meta.sha256)throw Error('BAD_DIGEST');
   current={bytes:Buffer.from(next),...meta};state.replacements++;return true;
  },
  finish:async(cik,date,receipt)=>{receipts.push(receipt);}
 };
 return {store,state,receipts,current:()=>current,set:v=>{current=v;}};
}
function env(initial=bytes(old()),validator=null){
 const m=memory(initial,validator);
 const args={identity,guard,store:m.store,now,fetchImpl:async(url,opts)=>{
  m.state.fetches++;m.url=url;m.opts=opts;return new Response(bytes(newer()),{headers:{etag:'"v2"'}});
 }};
 m.args=args;return m;
}
const unchanged=m=>m.current()?.sha256===hash(bytes(old()));
const result=(name,passed)=>({name,passed:!!passed});
export async function verifyCompanySubmissionsRefresh(retainedFile,prior,priorIdentity){
 const cases=[
 ['valid generic issuer update',async()=>{const m=env(),r=await refreshCompanySubmissions(m.args);return r.status==='UPDATED'&&r.providerRequests===1&&r.recentCount===2&&m.state.replacements===1&&m.url==='https://data.sec.gov/submissions/CIK0000000123.json'&&m.opts.redirect==='error'&&m.opts.method==='GET'&&m.current().sha256===hash(bytes(newer()));}],
 ['same KST day no second request',async()=>{const m=env();await refreshCompanySubmissions(m.args);const r=await refreshCompanySubmissions(m.args);return r.status==='ALREADY_ATTEMPTED_KST_DATE'&&m.state.fetches===1;}],
 ['next day valid attempt',async()=>{const m=env();await refreshCompanySubmissions(m.args);const r=await refreshCompanySubmissions({...m.args,now:now+86400000});return r.status==='SAME_HASH'&&m.state.fetches===2&&m.state.replacements===1&&m.opts.headers['If-None-Match']==='"v2"';}],
 ['concurrent same day one logical call',async()=>{const m=env(),rs=await Promise.all([refreshCompanySubmissions(m.args),refreshCompanySubmissions(m.args)]);return m.state.fetches===1&&m.state.claims===1&&rs.some(r=>r.status==='UPDATED')&&rs.some(r=>r.status==='ALREADY_ATTEMPTED_KST_DATE');}],
 ['guard disabled no read or claim',async()=>{const m=env();m.store.read=()=>{throw Error('unexpected');};const r=await refreshCompanySubmissions({...m.args,guard:{...guard,flagState:'FALSE'}});return r.status==='SEC_SHARED_GUARD_REQUIRED'&&m.state.claims===0&&m.state.fetches===0;}],
 ['invalid ledger no request',async()=>{const m=env(),r=await refreshCompanySubmissions({...m.args,guard:{...guard,ledgerStatus:'INVALID'}});return r.status==='SEC_SHARED_GUARD_REQUIRED'&&m.state.claims===0;}],
 ['before KST18 no request',async()=>{const m=env(),r=await refreshCompanySubmissions({...m.args,now:now-3600000});return r.status==='BEFORE_KST_18'&&m.state.claims===0;}],
 ['missing source preserves initial lane',async()=>{const m=env(null),r=await refreshCompanySubmissions(m.args);return r.status==='INITIAL_INTAKE_REQUIRED'&&m.state.claims===0;}],
 ['corrupt source no request',async()=>{const m=env(Buffer.from('{')),r=await refreshCompanySubmissions(m.args);return r.status==='INVALID_EXISTING_PRESERVED'&&m.state.claims===0;}],
 ['source hash mismatch',async()=>{const m=env();m.set({...m.current(),sha256:'a'.repeat(64)});const r=await refreshCompanySubmissions(m.args);return r.status==='INVALID_EXISTING_PRESERVED'&&m.state.claims===0;}],
 ['ambiguous identity no request',async()=>{const m=env(),r=await refreshCompanySubmissions({...m.args,identity:{...identity,status:'AMBIGUOUS'}});return r.status==='IDENTITY_UNVERIFIED'&&m.state.claims===0;}],
 ['wrong response identity preserved',async()=>{const m=env(),r=await refreshCompanySubmissions({...m.args,fetchImpl:async()=>new Response(bytes({...newer(),cik:456}))});return r.status==='INVALID_RESPONSE'&&unchanged(m);}],
 ['wrong exchange preserved',async()=>{const m=env(),r=await refreshCompanySubmissions({...m.args,fetchImpl:async()=>new Response(bytes({...newer(),exchanges:['NYSE']}))});return r.status==='INVALID_RESPONSE'&&unchanged(m);}],
 ['duplicate accession rejected',async()=>{const m=env(),d=newer();d.filings.recent.accessionNumber[1]=d.filings.recent.accessionNumber[0];const r=await refreshCompanySubmissions({...m.args,fetchImpl:async()=>new Response(bytes(d))});return r.status==='INVALID_RESPONSE'&&unchanged(m);}],
 ['future filing rejected',async()=>{const m=env(),d=newer();d.filings.recent.filingDate[0]='2026-12-11';const r=await refreshCompanySubmissions({...m.args,fetchImpl:async()=>new Response(bytes(d))});return r.status==='INVALID_RESPONSE'&&unchanged(m);}],
 ['mismatched arrays rejected',async()=>{const m=env(),d=newer();d.filings.recent.form.pop();const r=await refreshCompanySubmissions({...m.args,fetchImpl:async()=>new Response(bytes(d))});return r.status==='INVALID_RESPONSE'&&unchanged(m);}],
 ['older response preserved',async()=>{const m=env(),d=old();d.filings.recent.filingDate[0]='2026-12-03';const r=await refreshCompanySubmissions({...m.args,fetchImpl:async()=>new Response(bytes(d))});return r.status==='REGRESSION_PRESERVED'&&unchanged(m);}],
 ['missing retained accession conflict',async()=>{const m=env(),d=newer();for(const v of Object.values(d.filings.recent))v.pop();const r=await refreshCompanySubmissions({...m.args,fetchImpl:async()=>new Response(bytes(d))});return r.status==='CONFLICT_PRESERVED'&&unchanged(m);}],
 ['changed retained filing conflict',async()=>{const m=env(),d=newer();d.filings.recent.primaryDocument[1]='different.htm';const r=await refreshCompanySubmissions({...m.args,fetchImpl:async()=>new Response(bytes(d))});return r.status==='CONFLICT_PRESERVED'&&unchanged(m);}],
 ['bound remote ETag conditional 304',async()=>{const m=env(bytes(old()),{sha256:hash(bytes(old())),etag:'"v1"'});let sent=false;const r=await refreshCompanySubmissions({...m.args,fetchImpl:async(u,o)=>{sent=o.headers['If-None-Match']==='"v1"';return new Response(null,{status:304});}});return sent&&r.status==='NOT_MODIFIED'&&unchanged(m);}],
 ['unbound ETag ignored, unsolicited 304 rejected',async()=>{const m=env(bytes(old()),{sha256:'a'.repeat(64),etag:'"v1"'});let sent=false;const r=await refreshCompanySubmissions({...m.args,fetchImpl:async(u,o)=>{sent=Object.hasOwn(o.headers,'If-None-Match');return new Response(null,{status:304});}});return !sent&&r.status==='UNSOLICITED_304_PRESERVED'&&unchanged(m);}],
 ['HTTP 429 consumes attempt, no same-day retry',async()=>{const m=env();let n=0;const a={...m.args,fetchImpl:async()=>{n++;return new Response('',{status:429});}};const r=await refreshCompanySubmissions(a),r2=await refreshCompanySubmissions(a);return r.status==='HTTP_FAILED_PRESERVED'&&r2.status==='ALREADY_ATTEMPTED_KST_DATE'&&n===1&&unchanged(m);}],
 ['network error consumes attempt',async()=>{const m=env();let n=0;const a={...m.args,fetchImpl:async()=>{n++;throw Error('synthetic timeout');}};const r=await refreshCompanySubmissions(a),r2=await refreshCompanySubmissions(a);return r.status==='FAILED_ATTEMPT_PRESERVED'&&r2.status==='ALREADY_ATTEMPTED_KST_DATE'&&n===1&&unchanged(m);}],
 ['content-length cap',async()=>{const m=env(),r=await refreshCompanySubmissions({...m.args,fetchImpl:async()=>new Response('',{headers:{'content-length':String(SEC_SUBMISSIONS_REFRESH_MAX_BYTES+1)}})});return r.status==='SIZE_LIMIT_PRESERVED'&&unchanged(m);}],
 ['stream byte cap',async()=>{const m=env(),r=await refreshCompanySubmissions({...m.args,fetchImpl:async()=>new Response(new Uint8Array(SEC_SUBMISSIONS_REFRESH_MAX_BYTES+1))});return r.status==='SIZE_LIMIT_PRESERVED'&&unchanged(m);}],
 ['CAS conflict preserves successor',async()=>{const m=env(),replacement=bytes(newer());m.store.compareAndReplace=async()=>{m.set({bytes:replacement,sha256:hash(replacement)});return false;};const r=await refreshCompanySubmissions(m.args);return r.status==='SOURCE_CHANGED_PRESERVED'&&m.current().sha256===hash(replacement);}],
 ['replacement uncertainty never reported as preserved',async()=>{const m=env();m.store.compareAndReplace=async()=>{throw Error('uncertain');};const r=await refreshCompanySubmissions(m.args),r2=await refreshCompanySubmissions(m.args);return r.status==='REPLACEMENT_OUTCOME_UNVERIFIED'&&r2.status==='ALREADY_ATTEMPTED_KST_DATE';}],
 ['finish uncertainty no repeat',async()=>{const m=env();m.store.finish=async()=>{throw Error('uncertain receipt');};const r=await refreshCompanySubmissions(m.args),r2=await refreshCompanySubmissions(m.args);return r.status==='ATTEMPT_OUTCOME_UNVERIFIED'&&r2.status==='ALREADY_ATTEMPTED_KST_DATE'&&m.state.fetches===1;}],
 ['claim failure no request',async()=>{const m=env();m.store.claim=async()=>{throw Error('claim');};const r=await refreshCompanySubmissions(m.args);return r.status==='ATTEMPT_CLAIM_UNVERIFIED'&&m.state.fetches===0;}],
 ['older index loss preserved',async()=>{const d=old();d.filings.files=[{name:'CIK0000000123-submissions-001.json',filingFrom:'2020-01-01',filingTo:'2021-01-01',filingCount:100}];const m=env(bytes(d)),r=await refreshCompanySubmissions(m.args);return r.status==='CONFLICT_PRESERVED'&&m.current().sha256===hash(bytes(d));}]
 ];
 const fixtures=[];
 for(const [name,fn] of cases){try{fixtures.push(result(name,await fn()));}catch{fixtures.push(result(name,false));}}
 let retained={status:'UNVERIFIED'};
 try{
  const s=fs.lstatSync(retainedFile);if(!s.isFile()||s.isSymbolicLink()||s.size>SEC_SUBMISSIONS_REFRESH_MAX_BYTES)throw Error('SCOPE');
  const b=fs.readFileSync(retainedFile),after=fs.lstatSync(retainedFile),sha256=hash(b),doc=JSON.parse(b.toString('utf8'));
  const id=priorIdentity?.identity,actual=validateCompanySubmissions(doc,id,new Date().toISOString().slice(0,10));
  const matched=prior?.submissions?.sha256===sha256&&prior.submissions.recentCount===actual?.recentCount&&prior.submissions.latestFiling===actual?.latestFiling&&s.size===after.size&&s.mtimeMs===after.mtimeMs&&s.ino===after.ino;
  retained={status:matched?'VERIFIED':'CHANGED_OR_UNVERIFIED',sha256,recentCount:actual?.recentCount??null,latestFiling:actual?.latestFiling??null,identityMatched:id?.cik==='0001824920'&&id?.ticker==='IONQ'};
 }catch{}
 const ok=fixtures.every(v=>v.passed)&&retained.status==='VERIFIED'&&retained.identityMatched;
 return {status:ok?'CANDIDATE':'REVIEW_REQUIRED',fixtures,retained,providerCalls:0,operationalWrites:0,d1Writes:0,publicationAllowed:false,checks:ok?[{fixtureCount:fixtures.length,retainedRecords:retained.recentCount,identityVerified:1}]:[]};
}
