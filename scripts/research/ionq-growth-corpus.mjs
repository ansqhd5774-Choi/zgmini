// D224: read only fixed IONQ submissions and existing guidance cache; no network.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const safeName=s=>typeof s==='string'&&/^[A-Za-z0-9_.-]+$/.test(s)&&s!=='.'&&s!=='..';
const read=(f,max)=>{const s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>max)throw Error('FILE_INVALID');const b=fs.readFileSync(f);if(b.length!==s.size)throw Error('FILE_CHANGED');return b;};
export function inspectIonqGrowthCorpus(submissionFile,documentsRoot,asOf,expectedSha){
 if(!day(asOf)||!/^[a-f0-9]{64}$/.test(expectedSha))throw Error('ARGUMENT_INVALID');
 const bytes=read(submissionFile,8*1024*1024),sha256=hash(bytes);
 if(sha256!==expectedSha)throw Error('SUBMISSIONS_GENERATION_CHANGED');
 const d=JSON.parse(bytes.toString('utf8')),r=d.filings?.recent,keys=['accessionNumber','filingDate','form','primaryDocument'];
 if(String(d.cik).padStart(10,'0')!=='0001824920'||!d.tickers?.includes('IONQ')||!r||!Array.isArray(r.accessionNumber)||r.accessionNumber.length>10000||keys.some(k=>!Array.isArray(r[k])||r[k].length!==r.accessionNumber.length))throw Error('SUBMISSIONS_INVALID');
 const seen=new Set(),forms={},selected=[];
 for(let i=0;i<r.accessionNumber.length;i++){
  const accession=r.accessionNumber[i],filed=r.filingDate[i],form=r.form[i],doc=r.primaryDocument[i];
  if(!/^\d{10}-\d{2}-\d{6}$/.test(accession)||seen.has(accession)||!day(filed)||filed>asOf||typeof form!=='string'||!form.trim())throw Error('SUBMISSION_ROW_INVALID');
  seen.add(accession);forms[form]=(forms[form]??0)+1;
  if(filed>='2025-01-01'&&['8-K','8-K/A','10-Q','10-Q/A','10-K','10-K/A'].includes(form)&&safeName(doc))selected.push({accession,filed,form,doc});
 }
 if(selected.length>250)throw Error('SCOPE_LIMIT');
 const corpus=selected.map(x=>{
  const dir=path.join(documentsRoot,x.accession.replace(/-/g,''));let names;
  try{const s=fs.lstatSync(dir);if(!s.isDirectory()||s.isSymbolicLink())throw Error('DIRECTORY_INVALID');names=fs.readdirSync(dir);}catch(e){return {...x,status:e.code==='ENOENT'?'MISSING':'UNVERIFIED',files:[]};}
  if(names.length>80)return {...x,status:'UNVERIFIED',files:[]};
  const files=[];
  for(const n of names.filter(n=>safeName(n)&&/\.(?:html?|txt)$/i.test(n)).sort()){
   try{const b=read(path.join(dir,n),16*1024*1024);files.push({name:n,bytes:b.length,sha256:hash(b),primary:n===x.doc});}catch{files.push({name:n,status:'UNVERIFIED'});}
  }
  return {...x,status:files.some(f=>f.primary&&f.sha256)?'PRIMARY_PRESENT':files.some(f=>f.sha256)?'EXHIBIT_ONLY':'MISSING',files};
 });
 return {status:'CANDIDATE',ticker:'IONQ',asOf,submissions:{sha256,bytes:bytes.length,recentCount:seen.size,olderFileCount:d.filings.files?.length??null,sic:d.sic??null,sicDescription:d.sicDescription??null,forms},corpus,coverage:{selected:corpus.length,primary:corpus.filter(x=>x.status==='PRIMARY_PRESENT').length,exhibitOnly:corpus.filter(x=>x.status==='EXHIBIT_ONLY').length,missing:corpus.filter(x=>x.status==='MISSING').length,unverified:corpus.filter(x=>x.status==='UNVERIFIED').length},providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
