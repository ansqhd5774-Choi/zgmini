const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const {parseRequest,admit,report}=require('../scripts/calendar-production-issue-bridge.cjs');
const body=JSON.stringify({schema:'ZGMINI_FIXED_WORKFLOW_REQUEST_V1',workflow:'calendar-production-readonly',requestId:'37eac64e-dd43-4f66-8be6-0290ea36d015',inputs:{mode:'full'}});
const base=()=>({repository:{full_name:'ansqhd5774-Choi/zgmini',id:1398455648,owner:{id:327938088}},sender:{id:327938088},action:'opened',issue:{number:9000,title:'calendar-production-readonly',state:'open',user:{id:327938088,login:'ansqhd5774-Choi'},body}});
test('fixed workflow accepts authenticated owner and full/full only',()=>{const p=base();assert.equal(parseRequest(p).inputs.mode,'full');const b=JSON.parse(p.issue.body);b.inputs.mode='full';p.issue.body=JSON.stringify(b);assert.equal(parseRequest(p).inputs.mode,'full');});
for(const [name,change] of Object.entries({foreignRepo:p=>p.repository.id++,foreignOwner:p=>p.issue.user.id++,foreignSender:p=>p.sender.id++,pullRequest:p=>p.issue.pull_request={},closed:p=>p.issue.state='closed',badJson:p=>p.issue.body='no',command:p=>{const b=JSON.parse(p.issue.body);b.command='whoami';p.issue.body=JSON.stringify(b);},wrongWorkflow:p=>{const b=JSON.parse(p.issue.body);b.workflow='deploy';p.issue.body=JSON.stringify(b);},shellMode:p=>{const b=JSON.parse(p.issue.body);b.inputs.mode='$(whoami)';p.issue.body=JSON.stringify(b);},refOverride:p=>{const b=JSON.parse(p.issue.body);b.inputs.ref='other';p.issue.body=JSON.stringify(b);}}))test('rejects '+name,()=>{const p=base();change(p);assert.equal(parseRequest(p),null);});
function fixture(comments=[]){const payload=base(),created=[];return {context:{payload,eventName:'issues',repo:{owner:'ansqhd5774-Choi',repo:'zgmini'},issue:{number:9000},runId:123},github:{rest:{issues:{get:async()=>({data:payload.issue}),listComments:()=>{},createComment:async v=>{created.push(v);}}},paginate:async()=>comments},created};}
test('admission claims before execution; repeated event reuses existing claim',async()=>{const x=fixture();const r=await admit(x);assert.equal(r.accepted,true);assert.equal(x.created.length,1);const comment={user:{login:'github-actions[bot]',type:'Bot'},body:x.created[0].body};const y=fixture([comment]);assert.equal((await admit(y)).code,'EXISTING_CLAIM_NO_REEXECUTION');assert.equal(y.created.length,0);});
test('changed body and non-opened event cannot execute',async()=>{const x=fixture();x.github.rest.issues.get=async()=>({data:{...x.context.payload.issue,body:'changed'}});assert.equal((await admit(x)).accepted,false);assert.equal(x.created.length,0);const y=fixture();y.context.payload.action='edited';assert.equal((await admit(y)).accepted,false);});
test('ambiguous claim POST failure propagates without resubmission',async()=>{const x=fixture();let calls=0;x.github.rest.issues.createComment=async()=>{calls++;throw Error('timeout');};await assert.rejects(admit(x));assert.equal(calls,1);});
test('terminal report preserves run association and is idempotent',async()=>{const x=fixture();await report({...x,requestId:JSON.parse(body).requestId,result:'failure'});assert.match(x.created[0].body,/FAILURE/);assert.match(x.created[0].body,/actions\/runs\/123/);const y=fixture([{user:{login:'github-actions[bot]'},body:x.created[0].body}]);await report({...y,requestId:JSON.parse(body).requestId,result:'failure'});assert.equal(y.created.length,0);});
test('workflow keeps render job read-only, receipt jobs pinned and issue identity serialized',()=>{const s=fs.readFileSync('.github/workflows/calendar-production-readonly.yml','utf8');assert.match(s,/issues:\s+types: \[opened\]/);assert.match(s,/cancel-in-progress: \$\{\{ github.event_name == 'pull_request' \}\}/);const live=s.split('  calendar-live-ui:')[1].split('  report-issue:')[0];assert.doesNotMatch(live,/issues: write/);assert.match(s,/EXISTING|admit-issue.outputs.accepted/);assert.equal((s.match(/ref: \$\{\{ github.sha \}\}/g)||[]).length,2);});

test('rejects other modes and arbitrary URL',()=>{for(const inputs of [{mode:'current-point'},{mode:'full',url:'https://example.com'}]){const p=base();const b=JSON.parse(p.issue.body);b.inputs=inputs;p.issue.body=JSON.stringify(b);assert.equal(parseRequest(p),null);}});
test('API and UI fail closed independently',async()=>{const {inspect,verifyRow,targets}=await import('./calendar-production-readonly-r1.mjs');const events=Object.keys(targets).map(id=>({id,date:'2026-12-22',source:'nyfed',releaseAt:'2026-12-22T15:00:00Z'}));const body=()=>JSON.stringify({events});assert.equal(inspect(200,body()).length,2);assert.throws(()=>inspect(503,body()));assert.throws(()=>inspect(200,'bad'));assert.throws(()=>inspect(200,JSON.stringify({events:[]})));assert.throws(()=>inspect(200,JSON.stringify({events:[...events,events[0]]})));assert.throws(()=>inspect(200,JSON.stringify({events:events.map(e=>({...e,source:'other'}))})));assert.throws(()=>inspect(200,JSON.stringify({events:events.map(e=>({...e,releaseAt:'2026-12-22T16:00:00Z'}))})));const row={count:1,visible:true,datetime:events[0].releaseAt,time:'00:00',date:'12.23'};verifyRow(row,events[0]);for(const patch of [{count:0},{visible:false},{time:'01:00'},{date:'12.22'},{datetime:'bad'}])assert.throws(()=>verifyRow({...row,...patch},events[0]));});

test('independent target counts preserve other target and actual dates',async()=>{
 const {inspectIndependent}=await import('./calendar-production-readonly-r1.mjs');
 const good={id:'richmond-manufacturing',date:'2026-12-22',source:'nyfed',releaseAt:'2026-12-22T15:00:00Z'};
 const other={...good,id:'cb-consumer-confidence',date:'2026-12-23'};
 const rows=inspectIndependent(200,JSON.stringify({events:[good,other]}));
 assert.equal(rows[0].pass,false);assert.equal(rows[0].count,0);assert.deepEqual(rows[0].dates,['2026-12-23']);
 assert.equal(rows[1].pass,true);assert.equal(rows[1].count,1);
 const reversed=inspectIndependent(200,JSON.stringify({events:[{...good,id:other.id}]}));
 assert.equal(reversed[0].pass,true);assert.equal(reversed[1].pass,false);
});
test('intro dismissal uses normal controls and verifies hidden state',async()=>{
 const {dismissIntro}=await import('./calendar-production-readonly-r1.mjs');
 for(const count of [0,1]){
  const calls=[];
  const dialog={isVisible:async()=>true,getByRole:()=>({count:async()=>count,click:async()=>calls.push('click')}),waitFor:async o=>{assert.equal(o.state,'hidden');calls.push('hidden');}};
  await dismissIntro({locator:()=>dialog,keyboard:{press:async k=>calls.push(k)}});
  assert.deepEqual(calls,[count?'click':'Escape','hidden']);
 }
 await dismissIntro({locator:()=>({isVisible:async()=>false})});
});
test('hosted workflow installs and checks Korean fonts before Chromium',()=>{
 const s=fs.readFileSync('.github/workflows/calendar-production-readonly.yml','utf8');
 assert.match(s,/apt-get install -y fonts-noto-cjk/);
 assert.match(s,/fc-list :lang=ko/);
 assert.ok(s.indexOf('Install and verify Korean fonts')<s.indexOf('Install Chromium for public read-only checks'));
});
