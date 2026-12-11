// ZGMINI #1883 D246: free local browser, read-only public filings verification.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const url='https://zgmini.kr/companies/ionq/';
const base='E:/ZGmini/data/pc-writer';
const native='bdc32b0cac7ea6a358c3f89082a649eb0b890953';
const knownRaw='242a63b0cadcbe56c64288b0e9ea8475344dcf77b5742d35e7472a76cd30ce55';
const knownD1='62daf3b00509accc40df8dd4be8bd66e6924d9f3e4876f23406f35e7e07ef3a7';
const hash=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const code=v=>typeof v==='string'&&/^[A-Z0-9_]{1,100}$/.test(v)?v:null;
const hex=v=>typeof v==='string'&&/^[a-f0-9]{40,64}$/.test(v)?v:null;
const uuid=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v)?v:null;
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const statSig=s=>JSON.stringify([s.size,s.mtimeMs,s.ctimeMs,s.ino,s.dev]);
function readStable(file,max=8*1024*1024){
 const s=fs.lstatSync(file);
 if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>max)throw Error('FILE_SCOPE_UNVERIFIED');
 const b=fs.readFileSync(file);
 if(b.length!==s.size||statSig(fs.lstatSync(file))!==statSig(s))throw Error('FILE_CHANGED');
 return b;
}
function readJson(name){try{return JSON.parse(readStable(path.join(base,name)).toString('utf8').replace(/^\uFEFF/,''));}catch{return null;}}
function validList(rows){
 return Array.isArray(rows)&&rows.length>0&&rows.length<=20&&new Set(rows.map(r=>r.accession)).size===rows.length&&rows.every(r=>
 r&&/^\d{10}-\d{2}-\d{6}$/.test(r.accession)&&day(r.filed)&&typeof r.form==='string'&&r.form.length>0&&typeof r.doc==='string'&&r.doc.split('/').length<=4&&r.doc.split('/').every(s=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,255}$/.test(s)&&s!=='.'&&s!=='..')&&r.url==='https://www.sec.gov/Archives/edgar/data/1824920/'+r.accession.replace(/-/g,'')+'/'+r.doc);
}
const display=rows=>rows.map(r=>({filed:r.filed,text:r.form+' \u00b7 '+r.accession,url:r.url}));
async function expectedList(){
 const raw=readStable(path.join(base,'ionq-submissions-intake','CIK0001824920.json'));
 const sourceSha256=hash(raw),ledger=readJson('ionq-submissions-publication-ledger.json');
 if(ledger?.schema==='ZGMINI_COMPANY_SUBMISSIONS_PUBLICATION_LEDGER_V1'&&ledger.key==='public:company:ionq:submissions:v1'&&ledger.status==='VERIFIED'&&ledger.sourceSha256===sourceSha256&&typeof ledger.body==='string'){
  const b=JSON.parse(ledger.body);
  if(b.schema==='ZGMINI_IONQ_PUBLIC_SUBMISSIONS_V1'&&b.ticker==='IONQ'&&b.cik==='0001824920'&&day(b.asOf)&&validList(b.filings)){
   const bodySha256=hash(Buffer.from(ledger.body));
   return {rows:display(b.filings),sourceSha256,bodySha256,evidence:bodySha256===knownD1&&sourceSha256===knownRaw?'PREVIOUS_D1_EXACT_BODY':'CURRENT_VERIFIED_LOCAL_LEDGER'};
  }
 }
 // An UNCHANGED ledger may retain no body. Reuse the exact already approved reader.
 const dir=path.join('E:/ZGmini/projects/core-releases',native,'lib');
 const pub=path.join(dir,'ionq-submissions-public.mjs'),id=path.join(dir,'company-security-identity.mjs');
 if(hash(readStable(pub))!=='91c956dfbfe034900d87ba7aa6e78b555626252030a5d779177a0131e238449f'||blob(readStable(id))!=='6d54f0045fb3c7fb31d8c3ebcde6f4a1fcaac4eb')throw Error('APPROVED_READER_UNVERIFIED');
 const {projectCompanySubmissions,IONQ_SUBMISSIONS_IDENTITY}=await import(pathToFileURL(pub).href);
 const b=projectCompanySubmissions(JSON.parse(raw.toString('utf8')),new Date().toISOString().slice(0,10),IONQ_SUBMISSIONS_IDENTITY);
 if(!b||!validList(b.filings))throw Error('LOCAL_PROJECTION_UNVERIFIED');
 return {rows:display(b.filings),sourceSha256,bodySha256:null,evidence:sourceSha256===knownRaw?'PREVIOUS_D1_VERIFIED_SOURCE_PROJECTION':'CURRENT_LOCAL_SOURCE_PROJECTION'};
}
function refreshObservation(){
 const c=readJson('local-collection-last-run.json'),w=readJson('local-writer-last-run.json'),d=readJson('local-core-completed-last-run.json');
 return {
  collection:c?{at:iso(c.at),lane:['core','korea','cnn-minute'].includes(c.lane)?c.lane:null,cycleId:uuid(c.coreCycleId),status:code(c.status),initial:code(c.ionqSubmissions?.status),refresh:code(c.ionqSubmissionsRefresh?.status),providerRequests:count(c.ionqSubmissionsRefresh?.providerRequests),latestFiling:day(c.ionqSubmissionsRefresh?.latestFiling)?c.ionqSubmissionsRefresh.latestFiling:null,sha256:hex(c.ionqSubmissionsRefresh?.sha256)}:null,
  writer:w?{at:iso(w.at),cycleId:uuid(w.coreCycleId),source:hex(w.source),status:code(w.status),submissions:code(w.ionqSubmissions?.status),d1Writes:count(w.ionqSubmissions?.d1Writes),providerCalls:count(w.ionqSubmissions?.providerCalls)}:null,
  completed:d?{at:iso(d.at),cycleId:uuid(d.coreCycleId),source:hex(d.coreCheckoutSourceSha),status:code(d.status),collectionExit:count(d.collectionExit),publicationExit:count(d.publicationExit)}:null
 };
}
const env=process.env;
const candidates=[
 [env.ProgramFiles,'Google/Chrome/Application/chrome.exe'],[env['ProgramFiles(x86)'],'Google/Chrome/Application/chrome.exe'],[env.LOCALAPPDATA,'Google/Chrome/Application/chrome.exe'],[env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'],[env.ProgramFiles,'Microsoft/Edge/Application/msedge.exe']
].filter(([p])=>p).map(([p,s])=>path.join(p,s));
const browser=candidates.find(p=>fs.existsSync(p));
let proc,profile,ws;let stage='LOCAL_EXPECTED_LIST';
const result={schema:'ZGMINI_D246_UI_VERIFY_V1',url,observedAt:new Date().toISOString(),browser:null,expected:null,views:[],refreshObservation:null,uiStatus:'UNVERIFIED'};
try{
 let expected=null;
 try{expected=await expectedList();result.expected={count:expected.rows.length,latestFiling:expected.rows[0].filed,oldestFiling:expected.rows.at(-1).filed,sourceSha256:expected.sourceSha256,bodySha256:expected.bodySha256,evidence:expected.evidence};}
 catch(e){result.expected={status:'UNVERIFIED',code:code(e.message)??'EXPECTED_LIST_UNAVAILABLE'};}
 stage='BROWSER_START';
 if(!browser)throw Error('EXISTING_BROWSER_NOT_FOUND');
 if(typeof WebSocket!=='function')throw Error('NODE_WEBSOCKET_UNAVAILABLE');
 result.browser=path.basename(browser);
 profile=fs.mkdtempSync(path.join(os.tmpdir(),'ZGMINI-D246-UI-'));
 proc=spawn(browser,['--headless=new','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','about:blank'],{stdio:'ignore',windowsHide:true});
 let spawnFailed=false;proc.on('error',()=>{spawnFailed=true;});
 let port=null;
 for(let i=0;i<80;i++){
  if(spawnFailed||proc.exitCode!==null)throw Error('BROWSER_START_FAILED');
  try{const s=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split(/\r?\n/)[0];if(/^\d{1,5}$/.test(s)&&+s>0&&+s<=65535){port=+s;break;}}catch{}
  await sleep(250);
 }
 if(!port)throw Error('CDP_PORT_UNAVAILABLE');
 const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(5000)})).json();
 const address=targets.find(t=>t.type==='page')?.webSocketDebuggerUrl;
 if(!address)throw Error('CDP_PAGE_UNAVAILABLE');
 const parsed=new URL(address);
 if(parsed.protocol!=='ws:'||!['127.0.0.1','localhost'].includes(parsed.hostname)||+parsed.port!==port)throw Error('CDP_SCOPE_UNVERIFIED');
 ws=new WebSocket(address);
 const pending=new Map();let seq=0,responses=[];
 ws.addEventListener('message',ev=>{
  let m;try{m=JSON.parse(ev.data);}catch{return;}
  if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error('CDP_COMMAND_FAILED')):p.resolve(m.result);}
  if(m.method==='Network.responseReceived'&&m.params.type==='Document')responses.push({loader:m.params.loaderId,url:m.params.response.url,status:m.params.response.status});
 });
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('CDP_CONNECT_TIMEOUT')),8000);ws.addEventListener('open',()=>{clearTimeout(t);resolve();},{once:true});ws.addEventListener('error',()=>{clearTimeout(t);reject(Error('CDP_CONNECT_FAILED'));},{once:true});});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP_COMMAND_TIMEOUT'));},15000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const v=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error('BROWSER_EVALUATION_FAILED');return v.result.value;};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});
 for(const [name,width,height,mobile] of [['PC',1440,900,false],['MOBILE',390,844,true]]){
  stage=name;
  try{
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
   await call('Emulation.setTouchEmulationEnabled',{enabled:mobile});
   responses=[];
   const nav=await call('Page.navigate',{url});
   if(nav.errorText)throw Error('PUBLIC_NAVIGATION_FAILED');
   let ready=false;
   for(let i=0;i<80;i++){
    try{ready=await evaluate(`location.origin==='https://zgmini.kr'&&location.pathname==='/companies/ionq/'&&document.readyState==='complete'&&!!document.querySelector('details.zg-ionq-submissions')`);}catch{}
    if(ready)break;await sleep(250);
   }
   if(!ready)throw Error('PUBLIC_SECTION_NOT_READY');
   const observed=await evaluate(`(async()=>{
    const section=document.querySelector('details.zg-ionq-submissions'),summary=section.querySelector('summary');
    if(!section.open)summary.click();
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    section.scrollIntoView({block:'start'});
    await new Promise(r=>requestAnimationFrame(r));
    const items=[...section.querySelectorAll('ul > li')],rect=section.getBoundingClientRect();
    const rows=items.map(li=>({filed:li.querySelector('time')?.dateTime??null,text:li.querySelector('a')?.textContent.trim()??null,url:li.querySelector('a')?.href??null}));
    return {url:location.href,viewport:{width:innerWidth,height:innerHeight},documentWidth:document.documentElement.scrollWidth,sectionWidth:section.clientWidth,sectionScrollWidth:section.scrollWidth,sectionLeft:rect.left,sectionRight:rect.right,open:section.open,summary:summary.textContent.trim(),rows,visible:items.every(li=>li.getClientRects().length>0&&li.getBoundingClientRect().height>0&&getComputedStyle(li).visibility!=='hidden'),horizontalFit:items.every(li=>li.scrollWidth<=li.clientWidth+1&&li.getBoundingClientRect().left>=-1&&li.getBoundingClientRect().right<=innerWidth+1),responseStatus:performance.getEntriesByType('navigation')[0]?.responseStatus??null};
   })()`);
   const http=responses.findLast(x=>x.url===url&&(!nav.loaderId||nav.loaderId===x.loader))?.status??observed.responseStatus;
   const checks={http200:http===200,exactUrl:observed.url===url,viewportWidth:observed.viewport.width===width,sectionExpanded:observed.open,summaryCount:observed.summary.includes('('+observed.rows.length+'\uac74)'),expectedCount:expected!==null&&observed.rows.length===expected.rows.length,exactRows:expected!==null&&JSON.stringify(observed.rows)===JSON.stringify(expected.rows),officialLinks:observed.rows.length>0&&observed.rows.every(r=>typeof r.url==='string'&&r.url.startsWith('https://www.sec.gov/Archives/edgar/data/1824920/')),rowsVisible:observed.visible,horizontalFit:observed.horizontalFit&&observed.sectionScrollWidth<=observed.sectionWidth+1&&observed.sectionLeft>=-1&&observed.sectionRight<=width+1};
   result.views.push({name,viewport:observed.viewport,http,filingCount:observed.rows.length,latestFiling:observed.rows[0]?.filed??null,oldestFiling:observed.rows.at(-1)?.filed??null,documentWidth:observed.documentWidth,sectionWidth:observed.sectionWidth,sectionScrollWidth:observed.sectionScrollWidth,checks,status:Object.values(checks).every(Boolean)?'PASS':'REVIEW_REQUIRED'});
  }catch(e){result.views.push({name,status:'UNVERIFIED',code:code(e.message)??'UI_OBSERVATION_FAILED'});}
 }
 result.uiStatus=result.views.length===2&&result.views.every(v=>v.status==='PASS')?'PASS':'REVIEW_REQUIRED';
}catch(e){result.failure={stage,code:code(e.message)??'LOCAL_UI_OBSERVATION_FAILED'};}
finally{
 result.refreshObservation=refreshObservation();
 result.finishedAt=new Date().toISOString();
 // Close only the isolated browser started by this script, never the user's browser.
 if(ws){try{ws.close();}catch{}}
 if(proc&&proc.exitCode===null){try{proc.kill();}catch{}}
 console.log(JSON.stringify(result,null,2));
 process.exitCode=result.uiStatus==='PASS'?0:2;
}
