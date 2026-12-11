// #1883 D246-4: isolated in-memory publication effects and real retained projection.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {IONQ_SUBMISSIONS_IDENTITY,IONQ_SUBMISSIONS_KEY,companySubmissionsNamespace,projectCompanySubmissions,projectIonqSubmissions,parseCompanySubmissions,readCompanySubmissions,readIonqSubmissions,compareCompanySubmissions} from '../../lib/ionq-submissions-public.mjs';
import {publishCompanySubmissionsEffects} from '../pc-writer/company-submissions-publication.mjs';
const id=IONQ_SUBMISSIONS_IDENTITY,asOf='2026-12-11',now=Date.parse(asOf+'T12:00:00Z'),sha=b=>createHash('sha256').update(b).digest('hex');
const other={status:'RESOLVED',ticker:'TEST',exchange:'NASDAQ',cik:'0000000123',securityKey:'NASDAQ|TEST',issuerKey:'SEC:0000000123'};
const acc=n=>'0000000123-26-'+String(n).padStart(6,'0');
const make=(n=25,identity=id,offset=0)=>({cik:identity.cik,tickers:[identity.ticker],exchanges:[identity.exchange],name:'Fixture',filings:{recent:{accessionNumber:Array.from({length:n},(_,i)=>acc(i+offset+1)),filingDate:Array.from({length:n},(_,i)=>new Date(Date.UTC(2026,10,1+i+offset)).toISOString().slice(0,10)),form:Array(n).fill('8-K'),primaryDocument:Array(n).fill('filing.htm')},files:[]}});
const old=()=>make(),next=()=>make(25,id,1);
const project=(d,i=id)=>projectCompanySubmissions(d,asOf,i);
const body=d=>project(d);
const edit=(d,k,n,v)=>{d.filings.recent[k][n]=v;return d;};
const encode=b=>JSON.stringify(b);
const row=(b,stored_at=now-1000)=>({body:encode(b),stored_at});
const copy=x=>structuredClone(x);
const memory=(doc=old(),remoteRow=null,identity=id)=>{
 let current=remoteRow,ledger=null;
 const ns=companySubmissionsNamespace(identity),counts={reads:0,writes:0,sourceReads:0,ledgerWrites:0},source={doc,sha256:sha(encode(doc))};
 const args={identity,coreDb:'fixture',now,readSource:async()=>{counts.sourceReads++;return source;},isSourceCurrent:async h=>h===source.sha256,readLedger:async()=>ledger,saveLedger:async v=>{counts.ledgerWrites++;ledger=copy(v);},remote:{
 query:async(db,sql,params)=>{if(db!=='fixture'||!/^SELECT /.test(sql)||params[0]!==ns.key)throw Error('SCOPE');counts.reads++;return {results:current?[copy(current)]:[]};},
 request:async(db,batch)=>{if(db!=='fixture'||batch.length!==1||ledger?.status!=='SUBMITTING')throw Error('SCOPE_OR_PENDING');counts.writes++;const {sql,params:p}=batch[0];if(/^INSERT /.test(sql)){if(p[0]!==ns.key)throw Error('KEY');if(!current)current={body:p[1],stored_at:p[2]};}else if(/^UPDATE /.test(sql)){if(p[2]!==ns.key)throw Error('KEY');if(current?.body===p[3]&&Number(current.stored_at)===p[4])current={body:p[0],stored_at:p[1]};}else throw Error('SQL');return [{}];}
 }};
 return {args,counts,source,get row(){return current;},set row(v){current=v;},get ledger(){return ledger;},set ledger(v){ledger=v;}};
};
const run=m=>publishCompanySubmissionsEffects(m.args);
export async function verifyCompanySubmissionsPublication(file,prior,identityPrior){
 const cases=[
 ['legacy key and shape',()=>{const p=body(old());return companySubmissionsNamespace(id).key===IONQ_SUBMISSIONS_KEY&&p.schema==='ZGMINI_IONQ_PUBLIC_SUBMISSIONS_V1'&&Object.keys(p).length===5&&p.filings.length===20;}],
 ['generic separate key',()=>{const p=project(make(25,other),other);return p.securityKey===other.securityKey&&p.schema==='ZGMINI_COMPANY_PUBLIC_SUBMISSIONS_V1'&&companySubmissionsNamespace(other).key!==IONQ_SUBMISSIONS_KEY&&!!parseCompanySubmissions(p,asOf,other);}],
 ['legacy adapter',()=>{const d=old();return encode(projectIonqSubmissions({...d,ticker:'IONQ'},asOf))===encode(body(d));}],
 ['latest 20 deterministic',()=>{const p=body(old());return p.filings[0].accession===acc(25)&&p.filings.at(-1).accession===acc(6);}],
 ['same day order',()=>{const d=old();d.filings.recent.filingDate.fill('2026-11-25');return body(d).filings[0].accession===acc(25);}],
 ['SEC nested ownership document',()=>{const p=body(edit(old(),'primaryDocument',24,'xslF345X06/ownership.xml'));return p.filings[0].url.endsWith('/xslF345X06/ownership.xml');}],
 ['unsafe path exclusion',()=>{const p=body(edit(old(),'primaryDocument',24,'../bad.htm'));return p.filings.length===20&&!p.filings.some(x=>x.accession===acc(25));}],
 ['external URL exclusion',()=>!body(edit(old(),'primaryDocument',24,'https://evil.example/x')).filings.some(x=>x.accession===acc(25))],
 ['encoded traversal exclusion',()=>!body(edit(old(),'primaryDocument',24,'%2e%2e/evil.htm')).filings.some(x=>x.accession===acc(25))],
 ['duplicate accession rejected',()=>body(edit(old(),'accessionNumber',24,acc(1)))===null],
 ['future filing rejected',()=>body(edit(old(),'filingDate',24,'2026-12-12'))===null],
 ['array length mismatch rejected',()=>{const d=old();d.filings.recent.form.pop();return body(d)===null;}],
 ['wrong issuer rejected',()=>body({...old(),cik:other.cik})===null],
 ['wrong exchange rejected',()=>body({...old(),exchanges:['NASDAQ']})===null],
 ['tampered URL rejected',()=>{const p=body(old());p.filings[0].url='https://evil.example/';return parseCompanySubmissions(p,asOf,id)===null;}],
 ['extra raw field rejected',()=>parseCompanySubmissions({...body(old()),raw:[]},asOf,id)===null],
 ['foreign identity rejected',()=>parseCompanySubmissions(body(old()),asOf,other)===null],
 ['duplicate public row rejected',()=>{const p=body(old());p.filings[1]=p.filings[0];return parseCompanySubmissions(p,asOf,id)===null;}],
 ['old ordering canonicalized',()=>{const p=body(old()),q={...p,filings:p.filings.slice().reverse()};return encode(parseCompanySubmissions(q,asOf,id))===encode(p);}],
 ['future stored timestamp reader rejects',async()=>await readIonqSubmissions({prepare:()=>({bind:()=>({first:async()=>row(body(old()),now+1)})})},now)===null],
 ['reader exact key',async()=>{let key;const db={prepare:()=>({bind:k=>{key=k;return {first:async()=>row(project(make(25,other),other))};}})};return !!await readCompanySubmissions(db,other,now)&&key===companySubmissionsNamespace(other).key;}],
 ['compare same list different asOf',()=>compareCompanySubmissions(body(old()),{...body(old()),asOf:'2026-12-10'})==='UNCHANGED'],
 ['compare old head',()=>compareCompanySubmissions(body(old()),body(next()))==='OLDER'],
 ['compare bounded rolling update',()=>compareCompanySubmissions(body(next()),body(old()))==='NEWER'],
 ['compare changed overlapping filing',()=>compareCompanySubmissions(body(edit(next(),'form',23,'10-Q')),body(old()))==='CONFLICT'],
 ['insert and exact readback',async()=>{const m=memory(),v=await run(m);return v.status==='VERIFIED'&&v.d1Writes===1&&m.counts.writes===1&&m.ledger.status==='VERIFIED'&&m.row.body===encode(body(old()));}],
 ['same content no D1 write',async()=>{const m=memory(old(),row(body(old()))),v=await run(m);return v.status==='UNCHANGED'&&m.counts.writes===0;}],
 ['new list CAS update',async()=>{const m=memory(next(),row(body(old()))),v=await run(m);return v.status==='VERIFIED'&&m.counts.writes===1&&m.row.body===encode(body(next()));}],
 ['remote newer preserved',async()=>{const m=memory(old(),row(body(next()))),v=await run(m);return v.status==='REMOTE_NEWER_PRESERVED'&&m.counts.writes===0;}],
 ['remote corrupt preserved',async()=>{const m=memory(old(),{body:'{}',stored_at:now-1}),v=await run(m);return v.status==='REMOTE_INVALID_PRESERVED'&&m.counts.writes===0;}],
 ['source change no write',async()=>{const m=memory();m.args.isSourceCurrent=async()=>false;return (await run(m)).status==='SKIPPED_SOURCE_CHANGED'&&m.counts.writes===0;}],
 ['pending failure no write',async()=>{const m=memory();m.args.saveLedger=async()=>{throw Error('disk');};try{await run(m);}catch{}return m.counts.writes===0;}],
 ['lost write response exact readback',async()=>{const m=memory(),original=m.args.remote.request;m.args.remote.request=async(...a)=>{await original(...a);throw Error('lost');};return (await run(m)).status==='VERIFIED'&&m.counts.writes===1;}],
 ['unknown write never replay',async()=>{const m=memory();m.args.remote.request=async()=>{m.counts.writes++;throw Error('lost');};const a=await run(m),b=await run(m);return a.status==='OUTCOME_UNKNOWN_PRESERVED'&&a.d1Writes===null&&b.status==='OUTCOME_UNKNOWN_PRESERVED'&&m.counts.writes===1&&m.ledger.status==='SUBMITTING';}],
 ['reconcile exact committed pending',async()=>{const m=memory();m.args.remote.request=async()=>{m.counts.writes++;throw Error('lost');};await run(m);m.row={body:m.ledger.body,stored_at:m.ledger.storedAt};return (await run(m)).status==='RECONCILED'&&m.counts.writes===1&&m.ledger.status==='VERIFIED';}],
 ['CAS race preserves successor',async()=>{const m=memory(next(),row(body(old()))),req=m.args.remote.request;m.args.remote.request=async(...a)=>{m.row=row(body(make(25,id,2)));return req(...a);};return (await run(m)).status==='OUTCOME_UNKNOWN_PRESERVED'&&m.row.body===encode(body(make(25,id,2)))&&m.counts.writes===1;}],
 ['wrong namespace ledger isolated',async()=>{const m=memory();m.ledger={schema:'ZGMINI_COMPANY_SUBMISSIONS_PUBLICATION_LEDGER_V1',key:'other',status:'SUBMITTING',sourceSha256:m.source.sha256};return (await run(m)).status==='LEDGER_INVALID_PRESERVED'&&m.counts.writes===0;}]
 ];
 const fixtures=[];
 for(const [name,fn] of cases){try{fixtures.push({name,passed:await fn()===true});}catch{fixtures.push({name,passed:false});}}
 let retained={status:'UNVERIFIED'};
 try{
  const before=fs.lstatSync(file);if(!before.isFile()||before.isSymbolicLink()||before.size>8*1024*1024)throw Error('SCOPE');
  const bytes=fs.readFileSync(file),actualSha=sha(bytes),doc=JSON.parse(bytes.toString('utf8')),after=fs.lstatSync(file),identity=identityPrior?.identity;
  const p=projectCompanySubmissions(doc,new Date().toISOString().slice(0,10),identity);
  const count=doc.filings.recent.accessionNumber.length;
  const sourceMatched=prior?.retained?.sha256===actualSha&&prior.retained.recentCount===count&&prior.retained.status==='VERIFIED'&&before.size===after.size&&before.mtimeMs===after.mtimeMs&&before.ino===after.ino;
  const normalized=p&&parseCompanySubmissions(p,new Date().toISOString().slice(0,10),identity);
  retained={status:sourceMatched&&normalized&&p.filings.length===20&&identity?.securityKey==='NYSE|IONQ'?'VERIFIED':'UNVERIFIED',sha256:actualSha,sourceCount:count,projectedCount:p?.filings.length??0,latestFiling:p?.filings[0]?.filed??null,oldestDisplayed:p?.filings.at(-1)?.filed??null,allOfficialLinks:!!p&&p.filings.every(x=>x.url.startsWith('https://www.sec.gov/Archives/edgar/data/1824920/')),legacyKey:companySubmissionsNamespace(identity).key===IONQ_SUBMISSIONS_KEY};
 }catch{}
 const ok=fixtures.every(x=>x.passed)&&retained.status==='VERIFIED'&&retained.allOfficialLinks&&retained.legacyKey;
 return {status:ok?'CANDIDATE':'REVIEW_REQUIRED',fixtures,retained,providerCalls:0,d1Writes:0,operationalWrites:0,publicationAllowed:false,checks:ok?[{fixtureCount:fixtures.length,sourceCount:retained.sourceCount,projectedCount:retained.projectedCount}]:[]};
}
