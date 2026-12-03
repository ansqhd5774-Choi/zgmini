import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import yaml from 'js-yaml';
import {REPO,WORKFLOWS,triage,markerFor,caseKeyFor,classifyFailureStage,recommendedNextAction,stageKeyFor,stageMarkerFor,boundedRetryEligibility,boundedRetryMarkerFor} from '../scripts/ci-failure-issue.mjs';

const event=(overrides={})=>({
 action:'completed',repository:{full_name:REPO,private:false},
 workflow_run:{id:123456,run_attempt:1,name:WORKFLOWS[0],
  status:'completed',conclusion:'failure',event:'pull_request',
  head_sha:'a'.repeat(40),head_repository:{full_name:REPO},...overrides}
});
const failureJob={id:87,name:'source-check',conclusion:'failure',steps:[
 {name:'checkout',conclusion:'success'},{name:'Regression tests',conclusion:'failure'}]};
function fixture({existing=false,comments=[],commentPage2=[]}={}){
 const calls=[];
 let lastPostedComment=null;
 const hash=caseKeyFor(WORKFLOWS[0],'source-check','Regression tests',123456,1,87,2);
 const marker=markerFor(hash);
 const issue={number:6200,body:marker+'\nold failure',
  user:{login:'github-actions[bot]'}};
 const request=async(resource,{method='GET',body}={})=>{
  calls.push({resource,method,body});
  if(resource==='actions/runs/123456/attempts/1/jobs?per_page=100')
   return {total_count:1,jobs:[failureJob]};
  if(resource==='issues?state=open&per_page=100&page=1')
   return existing?[issue]:[];
  if(resource==='issues/6200/comments?per_page=100')return comments;
  if(resource==='issues/6200/comments?per_page=100&page=2')return commentPage2;
  if(resource==='issues/6200/comments'&&method==='POST'){
   lastPostedComment=body.body;return {id:1};
  }
  if(resource==='issues/comments/1')return {id:1,body:lastPostedComment};
  if(resource==='issues'&&method==='POST')return {...issue,body:body.body};
  if(resource==='issues/6200')return {...issue,body:marker+'\ncreated'};
  throw Error('unexpected route '+method+' '+resource);
 };
 return {request,calls,hash,marker};
}

test('exact failed job and step produce one metadata-only Issue with verified identity',async()=>{
 const f=fixture();
 const result=await triage({event:event(),request:f.request});
 assert.deepEqual(result,{state:'CREATED',issue:6200});
 const post=f.calls.find(x=>x.resource==='issues'&&x.method==='POST');
 assert.match(post.body.title,/\[CI\]/);
 assert.ok(post.body.body.includes(f.marker));
 assert.match(post.body.body,/actions\/runs\/123456/);
 assert.match(post.body.body,/HEAD: /);
 assert.doesNotMatch(post.body.body,/secret value|job log|raw trace/i);
 assert.equal(f.calls.filter(x=>x.method==='POST').length,1);
});
test('same failure class links to existing Issue and repeated run is idempotent',async()=>{
 const f=fixture({existing:true});
 const result=await triage({event:event(),request:f.request});
 assert.deepEqual(result,{state:'COMMENTED',issue:6200});
 assert.equal(f.calls.filter(x=>x.method==='POST'&&x.resource==='issues').length,0);
 assert.equal(f.calls.filter(x=>x.method==='POST'&&x.resource.endsWith('/comments')).length,1);
 const duplicate=fixture({existing:true,comments:[
  {body:'<!-- zgmini-ci-run:123456:1:job:87:step:2 -->\nalready reported'}]});
 assert.deepEqual(await triage({event:event(),request:duplicate.request}),
  {state:'REUSED',issue:6200});
 assert.equal(duplicate.calls.filter(x=>x.method==='POST').length,0);
});
test('success, cancelled, unknown workflow and fork origin cause no GitHub API calls',async()=>{
 for(const changed of [{conclusion:'success'},{conclusion:'cancelled'},
  {name:'unlisted workflow'},{head_repository:{full_name:'outsider/fork'}}]){
  let calls=0;
  const r=await triage({event:event(changed),request:async()=>{calls++;throw Error('must not call');}});
  assert.deepEqual(r,{state:'IGNORED'});assert.equal(calls,0);
 }
});
test('public source repository is accepted and private event is rejected',async()=>{
 const f=fixture();
 assert.deepEqual(await triage({event:event(),request:f.request}),{state:'CREATED',issue:6200});
 let called=false;
 const privateEvent=event();privateEvent.repository.private=true;
 const ignored=await triage({event:privateEvent,request:async()=>{called=true;throw Error('unexpected');}});
 assert.deepEqual(ignored,{state:'IGNORED'});
 assert.equal(called,false);
});
test('incomplete GitHub evidence fails closed without Issue writes',async()=>{
 const request=async(resource)=>{
  if(resource.startsWith('actions/runs/'))return {total_count:101,jobs:[]};
  throw Error('must not write or enumerate');
 };
 await assert.rejects(triage({event:event(),request}),/CI_INCIDENT_JOB_INVENTORY_INCOMPLETE/);
});
test('tracked workflows and intake permission are fixed, without schedule or PC operations',()=>{
 const yml=readFileSync(new URL('../.github/workflows/ci-failure-issue-intake.yml',import.meta.url),'utf8');
 for(const name of WORKFLOWS)assert.ok(yml.includes("'"+name+"'"));
 assert.match(yml,/workflow_run:/);
 assert.match(yml,/issues: write/);
 assert.match(yml,/actions: write/);
 assert.match(yml,/ref: main/);
 assert.doesNotMatch(yml,/schedule:|issue_comment:|workflow_dispatch:|pc-job\.yml/);
});

test('timed out second attempt records the exact attempt and timeout metadata',async()=>{
 const calls=[];
 const issue={number:6201,user:{login:'github-actions[bot]'}};
 const request=async(resource,{method='GET',body}={})=>{
  calls.push({resource,method,body});
  if(resource==='actions/runs/123456/attempts/2/jobs?per_page=100')
   return {total_count:1,jobs:[{id:88,name:'CI timeout',conclusion:'timed_out',steps:[]}]};
  if(resource==='issues?state=open&per_page=100&page=1')return [];
  if(resource==='issues'&&method==='POST')return {...issue,body:body.body};
  if(resource==='issues/6201')return {...issue,body:markerFor(caseKeyFor(WORKFLOWS[0],'CI timeout','JOB_TIMEOUT',123456,2,88,0))};
  throw Error('unexpected route '+resource);
 };
 assert.deepEqual(await triage({event:event({run_attempt:2,conclusion:'timed_out'}),request}),
  {state:'CREATED',issue:6201});
 assert.equal(calls.some(x=>x.resource==='actions/runs/123456/attempts/1/jobs?per_page=100'),false);
 const created=calls.find(x=>x.resource==='issues'&&x.method==='POST');
 assert.match(created.body.body,/Attempt: 2/);
 assert.match(created.body.body,/Conclusion: timed_out/);
 assert.match(created.body.title,/JOB_TIMEOUT/);
});
test('invalid run identity fails closed without GitHub API requests',async()=>{
 for(const changed of [{id:0},{run_attempt:0},{head_sha:'invalid'}]){
  let calls=0;
  await assert.rejects(triage({event:event(changed),request:async()=>{calls++;throw Error('unexpected');}}),
   /CI_INCIDENT_RUN_IDENTITY_INVALID/);
  assert.equal(calls,0);
 }
});
test('GitHub job retrieval errors are propagated with zero issue writes',async()=>{
 const calls=[];
 await assert.rejects(triage({event:event(),request:async(resource,{method='GET'}={})=>{
  calls.push({resource,method});throw Error('CI_INCIDENT_GITHUB_HTTP_403');
 }}),/CI_INCIDENT_GITHUB_HTTP_403/);
 assert.deepEqual(calls.map(x=>x.method),['GET']);
});
test('the 100-comment boundary checks the next page and reuses an exact receipt',async()=>{
 const receipt='<!-- zgmini-ci-run:123456:1:job:87:step:2 -->';
 const f=fixture({existing:true,
  comments:Array.from({length:100},()=>({body:'different observed run'})),
  commentPage2:[{body:receipt+'\noriginal evidence'}]});
 const result=await triage({event:event(),request:f.request});
 assert.deepEqual(result,{state:'REUSED',issue:6200});
 assert.ok(f.calls.some(c=>c.resource==='issues/6200/comments?per_page=100&page=2'));
 assert.equal(f.calls.filter(c=>c.method==='POST').length,0);
});
test('incomplete 1000-comment evidence fails closed without writes',async()=>{
 const calls=[];
 const hash=caseKeyFor(WORKFLOWS[0],'source-check','Regression tests',123456,1,87,2);
 const request=async(resource,{method='GET'}={})=>{
  calls.push({resource,method});
  if(resource.startsWith('actions/runs/'))return {total_count:1,jobs:[failureJob]};
  if(resource==='issues?state=open&per_page=100&page=1')return [{
   number:6200,body:markerFor(hash),user:{login:'github-actions[bot]'}}];
  if(/^issues\/6200\/comments\?per_page=100/.test(resource))
   return Array.from({length:100},()=>({body:'different incident'}));
  throw Error('must not write');
 };
 await assert.rejects(triage({event:event(),request}),/CI_INCIDENT_COMMENTS_UNVERIFIED/);
 assert.equal(calls.filter(c=>c.method==='POST').length,0);
});
test('an incorrect Issue creation readback is rejected',async()=>{
 let wrote=0;
 const request=async(resource,{method='GET',body}={})=>{
  if(resource==='actions/runs/123456/attempts/1/jobs?per_page=100')
   return {total_count:1,jobs:[failureJob]};
  if(resource==='issues?state=open&per_page=100&page=1')return [];
  if(resource==='issues'&&method==='POST'){wrote++;return {number:6202};}
  if(resource==='issues/6202')return {number:6202,body:'missing marker'};
  throw Error('unexpected route '+resource);
 };
 await assert.rejects(triage({event:event(),request}),/CI_INCIDENT_ISSUE_CREATE_READBACK/);
 assert.equal(wrote,1);
});

test('failure intake queues overlapping events instead of replacing earlier pending failures',()=>{
 const yml=readFileSync(new URL('../.github/workflows/ci-failure-issue-intake.yml',import.meta.url),'utf8');
 assert.doesNotMatch(yml,/^concurrency:/m);
 const job=yml.split('  record-verified-failure:\n')[1];
 assert.ok(job);
 assert.match(job,/^    concurrency:\n      group: ci-failure-issue-intake\n      queue: max\n      cancel-in-progress: false/m);
 assert.match(job,/github\.event\.workflow_run\.conclusion == 'failure' \|\|\n       github\.event\.workflow_run\.conclusion == 'timed_out'/);
 assert.match(yml,/workflow_run:/);
});

test('nonempty GitHub job count with omitted jobs fails closed before Issue writes',async()=>{
 const calls=[];
 const request=async(resource,{method='GET'}={})=>{
  calls.push({resource,method});
  if(resource==='actions/runs/123456/attempts/1/jobs?per_page=100')
   return {total_count:1,jobs:[]};
  throw Error('must not enumerate or write Issues');
 };
 await assert.rejects(triage({event:event(),request}),/CI_INCIDENT_JOB_INVENTORY_INCOMPLETE/);
 assert.deepEqual(calls.map(c=>c.method),['GET']);
});
test('created Issue isolates unverified causes by exact run and records its execution scope',async()=>{
 const f=fixture();
 assert.deepEqual(await triage({event:event(),request:f.request}),{state:'CREATED',issue:6200});
 const created=f.calls.find(x=>x.resource==='issues'&&x.method==='POST');
 assert.ok(created.body.body.includes('원인 미확정, 실행별 독립 사건'));
 assert.ok(created.body.body.includes('분류: 실행·Job·Step 위치만 확인됨'));
 assert.ok(created.body.body.includes('zgmini-ci-run:123456:1:job:87:step:2'));
 assert.doesNotMatch(created.body.body,/묶음 기준: 같은 Workflow\/Job\/Step/);

});

test('unknown causes in identical CI steps are separated by run and attempt',()=>{
 const a=caseKeyFor(WORKFLOWS[0],'source-check','Regression tests',123456,1,87,2);
 const b=caseKeyFor(WORKFLOWS[0],'source-check','Regression tests',123457,1,87,2);
 const c=caseKeyFor(WORKFLOWS[0],'source-check','Regression tests',123456,2,87,2);
 assert.notEqual(a,b);
 assert.notEqual(a,c);
});

test('all failing jobs and failed steps are reported without conflating causes',async()=>{
 const calls=[],stored=new Map();
 let issueNumber=6300;
 const request=async(resource,{method='GET',body}={})=>{
  calls.push({resource,method,body});
  if(resource==='actions/runs/123456/attempts/1/jobs?per_page=100')
   return {total_count:2,jobs:[
    {id:87,name:'source-check',conclusion:'failure',steps:[
     {number:1,name:'Unit',conclusion:'failure'},
     {number:2,name:'Integration',conclusion:'failure'}]},
    {id:88,name:'security-check',conclusion:'failure',steps:[
     {number:1,name:'Secret scan',conclusion:'failure'}]}
   ]};
  if(resource==='issues?state=open&per_page=100&page=1')return [];
  if(resource==='issues'&&method==='POST'){
   const n=issueNumber++;
   stored.set(n,{number:n,body:body.body});
   return {number:n};
  }
  const match=resource.match(/^issues\/(\d+)$/);
  if(match&&method==='GET')return stored.get(Number(match[1]));
  throw Error('unexpected '+method+' '+resource);
 };
 const result=await triage({event:event(),request});
 assert.equal(result.state,'MULTIPLE_INCIDENTS');
 assert.deepEqual(result.incidents.map(i=>i.state),['CREATED','CREATED','CREATED']);
 const posted=calls.filter(c=>c.resource==='issues'&&c.method==='POST');
 assert.equal(posted.length,3);
 assert.ok(posted.some(x=>x.body.body.includes('- Job ID: 88')));
 assert.ok(posted.some(x=>x.body.body.includes('- Step: Integration')));
 assert.ok(posted.every(x=>x.body.body.includes('원인 미확정')));
 assert.equal(new Set(posted.map(x=>x.body.body.match(/zgmini-ci-failure:([a-f0-9]+)/)?.[1])).size,3);
});

test('missing failed-job identity is refused before incident writes',async()=>{
 const calls=[];
 await assert.rejects(triage({event:event(),request:async(resource,{method='GET'}={})=>{
  calls.push({resource,method});
  if(resource.startsWith('actions/runs/'))return {total_count:1,jobs:[
   {name:'anonymous',conclusion:'failure',steps:[{name:'Unit',conclusion:'failure'}]}]};
  throw Error('unexpected Issue access');
 }}),/CI_INCIDENT_JOB_IDENTITY_INVALID/);
 assert.equal(calls.length,1);
});

test('Node CI keeps required gates mandatory and only gates build-dependent checks on source success',()=>{
 const source=readFileSync(new URL('../.github/workflows/node.js.yml',import.meta.url),'utf8');
 const steps=yaml.load(source,{schema:yaml.CORE_SCHEMA}).jobs.check.steps;
 const independent=['Lint changed source (ESLint)','Validate changed GitHub Actions YAML (actionlint)',
  'Validate public-to-PC architecture boundaries','PC publication recovery tests',
  'Cloudflare candidate read contracts','Audit production dependency vulnerabilities (high or critical)'];
 const gated=['Type check','Regression tests'];
 const preparation=["!cancelled()","steps.install.outcome == 'success'"];
 const sourceSuccess=[...preparation,"steps.lint.outcome == 'success'","steps.actionlint.outcome == 'success'"];
 for(const name of [...independent,...gated,'Build','Measure client JS/CSS bundle sizes']){
  const matches=steps.filter(s=>s.name===name);assert.equal(matches.length,1,name);
  const step=matches[0];assert.equal(step['continue-on-error']??false,false,name);
  if(independent.includes(name)||gated.includes(name)){
   const condition=step.if?.match(/^\s*\$\{\{([\s\S]*?)\}\}\s*$/);assert.ok(condition,name);
   const terms=condition[1].split('&&').map(s=>s.trim().replace(/\s+/g,' ')).sort();
   assert.deepEqual(terms,[...(independent.includes(name)?preparation:sourceSuccess)].sort(),name);
  }
 }
 const index=name=>steps.findIndex(s=>s.name===name);
 assert.ok(index('Lint changed source (ESLint)')<index('Build'));
 assert.ok(index('Validate changed GitHub Actions YAML (actionlint)')<index('Build'));
});

test('101 attempt jobs are fully paged, including a failure on page two',async()=>{
 const calls=[],stored=new Map();
 let issue=7500;
 const jobs=Array.from({length:101},(_,i)=>({
  id:10000+i,name:'job-'+i,conclusion:i===0||i===100?'failure':'success',
  steps:i===0||i===100?[{name:'Unit',number:1,conclusion:'failure'}]:[]}));
 const prefix='actions/runs/123456/attempts/1/jobs?per_page=100';
 const request=async(resource,{method='GET',body}={})=>{
  calls.push({resource,method});
  if(resource===prefix)return {total_count:101,jobs:jobs.slice(0,100)};
  if(resource===prefix+'&page=2')return {total_count:101,jobs:jobs.slice(100)};
  if(resource==='issues?state=open&per_page=100&page=1')return [];
  if(resource==='issues'&&method==='POST'){
   const number=issue++;
   stored.set(number,{number,body:body.body});return {number};
  }
  const m=resource.match(/^issues\/(\d+)$/);
  if(m)return stored.get(Number(m[1]));
  throw Error('unexpected '+resource);
 };
 const result=await triage({event:event(),request});
 assert.equal(result.state,'MULTIPLE_INCIDENTS');
 assert.equal(result.incidents.length,2);
 assert.ok(calls.some(c=>c.resource===prefix+'&page=2'));
 assert.equal(issue,7502);
});
test('short second job page fails closed without creating an Issue',async()=>{
 const jobs=Array.from({length:100},(_,i)=>({
  id:11000+i,name:'job-'+i,conclusion:'success',steps:[]}));
 let wrote=false;
 const request=async(resource,{method='GET'}={})=>{
  if(resource.endsWith('/jobs?per_page=100'))return {total_count:101,jobs};
  if(resource.endsWith('/jobs?per_page=100&page=2'))
   return {total_count:101,jobs:[]};
  wrote=wrote||method==='POST';throw Error('unexpected Issue access');
 };
 await assert.rejects(triage({event:event(),request}),/CI_INCIDENT_JOB_INVENTORY_INCOMPLETE/);
 assert.equal(wrote,false);
});
test('comment acknowledgement requires an exact remote receipt readback',async()=>{
 const hash=caseKeyFor(WORKFLOWS[0],'source-check','Regression tests',123456,1,87,2);
 let posts=0;
 const request=async(resource,{method='GET'}={})=>{
  if(resource.startsWith('actions/runs/'))return {total_count:1,jobs:[failureJob]};
  if(resource==='issues?state=open&per_page=100&page=1')
   return [{number:6200,body:markerFor(hash),user:{login:'github-actions[bot]'}}];
  if(resource==='issues/6200/comments?per_page=100')return [];
  if(resource==='issues/6200/comments'&&method==='POST'){posts++;return {id:5};}
  if(resource==='issues/comments/5')return {id:5,body:'missing receipt'};
  throw Error('unexpected route '+resource);
 };
 await assert.rejects(triage({event:event(),request}),/CI_INCIDENT_ISSUE_COMMENT_READBACK/);
 assert.equal(posts,1);
});


// Reuse js-yaml already present in the locked CI install. Parse mappings,
// not source layout: declaration order, indentation and comments are irrelevant.
const communityKey="${{ github.event_name == 'pull_request' && format('pr-{0}', github.event.pull_request.number) || format('manual-{0}', github.run_id) }}";
const w06Key="${{ github.event.issue.number && format('issue-{0}', github.event.issue.number) || github.event.pull_request.number || format('dispatch-{0}', github.run_id) }}";
const cancelPR="${{ github.event_name == 'pull_request' }}";
function assertWorkflowIsolation(source,{lane,key,issue=false}){
 const workflow=yaml.load(source,{schema:yaml.CORE_SCHEMA});
 assert.ok(workflow&&typeof workflow==='object'&&!Array.isArray(workflow));
 const events=workflow.on;
 assert.ok(events&&typeof events==='object'&&!Array.isArray(events));
 assert.deepEqual(Object.keys(events).sort(),issue?['issues','pull_request','workflow_dispatch']:['pull_request','workflow_dispatch']);
 if(issue)assert.deepEqual(events.issues?.types,['opened']);
 const concurrency=workflow.concurrency;
 assert.ok(concurrency&&typeof concurrency==='object'&&!Array.isArray(concurrency));
 assert.equal(concurrency.group,lane+'-'+key);
 assert.equal(concurrency['cancel-in-progress'],cancelPR);
}
test('read-only browser and candidate workflows supersede only their own PR runs',()=>{
 for(const [name,lane] of [['community-chat-browser.yml','community-browser'],['community-chat-candidate.yml','community-candidate']]){
  const source=readFileSync(new URL('../.github/workflows/'+name,import.meta.url),'utf8');
  assertWorkflowIsolation(source,{lane,key:communityKey});
 }
});
test('W06 isolates Issue and dispatch requests; only the same PR may be superseded',()=>{
 const source=readFileSync(new URL('../.github/workflows/w06-cnn-production-viewport-readonly.yml',import.meta.url),'utf8');
 assertWorkflowIsolation(source,{lane:'w06-viewport',key:w06Key,issue:true});
});
test('workflow isolation accepts equivalent YAML layouts but rejects changed event or cancel semantics',()=>{
 const opts={lane:'w06-viewport',key:w06Key,issue:true};
 const group='w06-viewport-'+w06Key;
 const source=['on:','  issues:','    types: [opened]','  pull_request:','  workflow_dispatch:','concurrency:','  group: '+group,'  cancel-in-progress: '+cancelPR].join('\n');
 const reordered=['concurrency:','    # declaration order is not a contract','    cancel-in-progress: '+cancelPR,'    group: '+group,'on:','    workflow_dispatch:','    pull_request:','    issues: {types: [opened]}'].join('\n');
 for(const positive of [source,reordered,source.replace('on:',"'on':"),source.replace('types: [opened]','types:\n      - opened')])assertWorkflowIsolation(positive,opts);
 for(const negative of [source.replace(cancelPR,'true'),source.replace(group,'shared'),source.replace('[opened]','[labeled]'),source.replace('  pull_request:','  push:\n  pull_request:'),source.replace('  workflow_dispatch:\n',''),source+'\n  group: duplicate',source.replace('  issues:\n    types: [opened]\n',''),source.replace('on:','on: []\nunused:')])assert.throws(()=>assertWorkflowIsolation(negative,opts));
});

test('exact closed bot receipt is reused, with no write or reopen',async()=>{
 const f=fixture(),calls=[];
 const request=async(resource,options={})=>{
  calls.push({resource,method:options.method??'GET'});
  if(resource==='issues?state=closed&per_page=100&page=1')return [{number:5000,user:{login:'github-actions[bot]'},body:f.marker+'\n<!-- zgmini-ci-run:123456:1:job:87:step:2 -->'}];
  return f.request(resource,options);
 };
 assert.deepEqual(await triage({event:event(),request}),{state:'REUSED',issue:5000});
 assert.ok(calls.every(c=>c.method==='GET'));
});

test('closed receipt lookalikes and unavailable history do not suppress a new failure',async()=>{
 for(const kind of ['wrong-attempt','missing-marker','owner','pr','unavailable']){
  const f=fixture(),receipt='<!-- zgmini-ci-run:123456:1:job:87:step:2 -->';
  const old={number:5000,user:{login:'github-actions[bot]'},body:f.marker+'\n'+receipt};
  if(kind==='wrong-attempt')old.body=old.body.replace('123456:1','123456:2');
  if(kind==='missing-marker')old.body=receipt;
  if(kind==='owner')old.user.login='ansqhd5774-Choi';
  if(kind==='pr')old.pull_request={url:'pr'};
  const request=async(resource,options)=>{
   if(resource==='issues?state=closed&per_page=100&page=1'){
    if(kind==='unavailable')throw Error('history unavailable');
    return [old];
   }
   return f.request(resource,options);
  };
  assert.deepEqual(await triage({event:event(),request}),{state:'CREATED',issue:6200},kind);
  assert.equal(f.calls.filter(c=>c.method==='POST').length,1,kind);
 }
});

test('open exact bot receipt avoids unnecessary comments API call',async()=>{
 const f=fixture(),calls=[];
 const request=async(resource,options={})=>{
  calls.push({resource,method:options.method??'GET'});
  if(resource==='issues?state=open&per_page=100&page=1')return [{number:6200,user:{login:'github-actions[bot]'},body:f.marker+'\n<!-- zgmini-ci-run:123456:1:job:87:step:2 -->'}];
  if(resource.includes('/comments'))throw Error('unnecessary comment read');
  return f.request(resource,options);
 };
 assert.deepEqual(await triage({event:event(),request}),{state:'REUSED',issue:6200});
 assert.equal(calls.length,2);
 assert.ok(calls.every(c=>c.method==='GET'));
});


test('browser checks retain independent outcomes and require only their actual preparation',()=>{
 const yml=readFileSync(new URL('../.github/workflows/community-chat-browser.yml',import.meta.url),'utf8');
 const names=["tests/cnn-current-session-verified-checks-browser-r12.mjs","tests/dashboard-history-browser-r5.mjs","tests/w05-bea-production-readonly-r1.mjs","tests/w06-mobile-touch-local-r1.mjs","tests/w06-production-singlepoint-readonly-r1.mjs","tests/production-assets-network-r1.mjs","tests/inflation-criterion-browser-r1.mjs","tests/earnings-r511-browser-r1.mjs","tests/employment-r6-public-browser-r1.mjs","tests/w04-r54-touch-local-r1.mjs","tests/w04-r54-production-ui-readonly-r1.mjs","tests/theme-visible-asof-browser-r1.mjs","tests/about-intro-bootstrap-browser-r6.mjs","tests/community-chat-browser-r1.mjs","tests/risk-detail-side-rails-browser-r44.mjs","tests/outbreak-scenarios-browser-r51.mjs","tests/dashboard-deferred-ui-browser-r1.mjs","tests/fear-greed-education-browser-r4.mjs","scripts/ci-performance-lab.mjs","scripts/ci-accessibility-axe.mjs","scripts/ci-cross-browser-core.mjs"];
 const live=new Set(["tests/w05-bea-production-readonly-r1.mjs","tests/w06-production-singlepoint-readonly-r1.mjs","tests/production-assets-network-r1.mjs","tests/w04-r54-production-ui-readonly-r1.mjs"]);
 const blocks=yml.split(/^      - name: /m);
 const commands=blocks.flatMap(block=>[...block.matchAll(/^        run: node ((?:tests\/|scripts\/ci-)[^\n]+)$/gm)].map(m=>({block,path:m[1]})));
 assert.deepEqual(commands.map(x=>x.path).sort(),[...names].sort());
 assert.equal(commands.length,21);
 const liveW06="tests/w06-production-singlepoint-readonly-r1.mjs";
 const boundary=yml.indexOf('\n  w06-production-readonly:\n');
 assert.ok(boundary>0);
 const localJob=yml.slice(0,boundary), liveJob=yml.slice(boundary);
 assert.ok(!localJob.includes('run: node '+liveW06));
 assert.match(liveJob,/run: npm ci/);
 assert.match(liveJob,/install --with-deps chromium/);
 assert.ok(liveJob.includes('run: node '+liveW06));
 assert.doesNotMatch(liveJob,/^    needs:/m);
 assert.ok(liveJob.includes("if: "+String.fromCharCode(36)+"{{ github.event_name == 'workflow_dispatch' && inputs.verify_w06_production }}"));
 assert.match(yml,/verify_w06_production:\n[^\n]+\n        type: boolean\n        default: false/);
 assert.match(liveJob,/Upload W06 production evidence\n        if: always\(\)/);
 for(const {block,path} of commands){
  if(path===liveW06){
   assert.doesNotMatch(block,/^        if:/m);
   continue;
  }
  const expected="        if: "+String.fromCharCode(36)+"{{ !cancelled() && steps.browsers.outcome == 'success'"+(live.has(path)?'':" && steps.local_ui.outcome == 'success'")+" }}";
  assert.ok(block.split('\n').includes(expected),path);
 }
 assert.match(yml,/Install browser for offline UI interactions\n        id: browsers\n/);
 assert.match(yml,/Start local dev UI \(no remote bindings and no deployment\)\n        id: local_ui\n/);
 assert.doesNotMatch(yml,/continue-on-error:\s*true/);
 assert.match(yml,/Upload browser UI evidence\n        if: always\(\)/);
});

test('candidate read contracts preserve every previously covered test without repeating the regression glob',()=>{
 const yml=readFileSync(new URL('../.github/workflows/node.js.yml',import.meta.url),'utf8');
 assert.match(yml,/run: node --test tests\/\*\.test\.mjs/);
 const block=yml.split('      - name: Cloudflare candidate read contracts\n')[1].split('\n      - name: ')[0];
 const command=block.match(/^        run: node --test (.+)$/m)[1].split(/\s+/);
 assert.deepEqual(command,['scripts/projection-runtime-r52.test.mjs','scripts/candidate-guard.test.mjs','scripts/candidate-2db-r5.test.mjs','scripts/candidate-shell-r7.test.mjs']);
 for(const path of ["tests/market-projection-queue.test.mjs","tests/market-public-projection-store.test.mjs","tests/projection-selective-source-r53.test.mjs","tests/projection-writer-hotpath-r54.test.mjs","tests/projection-checkpoint-r55.test.mjs","tests/liquidity-percentile-r56.test.mjs","tests/candidate-writer-r1.test.mjs"]){
  assert.match(path,/^tests\/[^/]+\.test\.mjs$/);
  assert.ok(readFileSync(new URL('../'+path,import.meta.url),'utf8').length>0,path);
  assert.ok(!command.includes(path),path);
 }
 assert.ok(block.includes("!cancelled() && steps.install.outcome == 'success'"));
});


test('failure writer rejects the same foreign and ineligible run events before reserving its runner',async()=>{
 const yml=readFileSync(new URL('../.github/workflows/ci-failure-issue-intake.yml',import.meta.url),'utf8');
 const condition=yml.split('    if: >-\n')[1].split('    runs-on:')[0];
 assert.ok(condition.includes('github.event.workflow_run.head_repository.full_name == github.repository'));
 for(const source of ['pull_request','push','workflow_dispatch'])
  assert.ok(condition.includes("github.event.workflow_run.event == '"+source+"'"));
 assert.ok(condition.includes("github.event.workflow_run.status == 'completed'"));
 for(const patch of [{head_repository:{full_name:'foreign/fork'}},{event:'schedule'},{status:'in_progress'}]){
  let reads=0;
  assert.deepEqual(await triage({event:event(patch),request:async()=>{reads++;throw Error('not eligible')}}),{state:'IGNORED'});
  assert.equal(reads,0);
 }
 assert.match(yml,/    concurrency:\n      group: ci-failure-issue-intake\n      queue: max\n      cancel-in-progress: false/);
});


test('failure stage classification never claims a root cause and maps common Node CI gates',()=>{
 assert.equal(classifyFailureStage('Node.js CI','check','Install locked dependencies'),'DEPENDENCY_INSTALL');
 assert.equal(classifyFailureStage('Node.js CI','check','Build'),'BUILD');
 assert.equal(classifyFailureStage('Node.js CI','check','Type check'),'TYPE_CHECK');
 assert.equal(classifyFailureStage('Node.js CI','check','Regression tests'),'REGRESSION_TESTS');
 assert.equal(classifyFailureStage('Node.js CI','check','Lint changed source (ESLint)'),'LINT');
 assert.equal(classifyFailureStage('Node.js CI','check','Validate changed GitHub Actions YAML (actionlint)'),'WORKFLOW_VALIDATION');
 assert.equal(classifyFailureStage('Node.js CI','check','Audit production dependency vulnerabilities (high or critical)'),'DEPENDENCY_SECURITY');
 assert.equal(classifyFailureStage('Node.js CI','check','Upload bundle size report'),'ARTIFACT_OR_REPORT');
 assert.equal(classifyFailureStage('Node.js CI','check','Unrecognized stage'),'NODE_CI_OTHER');
});

test('recommended next actions preserve fail-closed behavior and never auto-edit source or bypass checks',()=>{
 for(const stage of ['DEPENDENCY_INSTALL','DEPENDENCY_SECURITY','TYPE_CHECK','REGRESSION_TESTS','LINT','WORKFLOW_VALIDATION','BUILD','ARTIFACT_OR_REPORT','NODE_CI_OTHER']){
  const action=recommendedNextAction(stage);
  assert.equal(typeof action,'string');
  assert.ok(action.length>10);
  assert.match(action,/확인|대조/);
  assert.doesNotMatch(action,/(?:자동 수정|자동 재시도|검사 생략|강제 통과)(?!하지 않습니다)/);
 }
});

test('new incident Issues include stage classification and a bounded next action without exposing logs',async()=>{
 const f=fixture();
 const result=await triage({event:event(),request:f.request});
 assert.deepEqual(result,{state:'CREATED',issue:6200});
 const post=f.calls.find(x=>x.resource==='issues'&&x.method==='POST');
 assert.match(post.body.body,/- Failure stage: REGRESSION_TESTS/);
 assert.match(post.body.body,/- Recommended next action: /);
 assert.match(post.body.body,/원인 미확정/);
 assert.doesNotMatch(post.body.body,/raw trace|job log contents|secret value/i);
});


test('stable gate markers count repeated observations while preserving separate run incidents',async()=>{
 const issues=[];let nextIssue=8100;
 const makeRequest=runId=>async(resource,{method='GET',body}={})=>{
  if(resource.startsWith('actions/runs/'+runId+'/attempts/1/jobs?per_page=100'))
   return {total_count:1,jobs:[{id:87,name:'source-check',conclusion:'failure',
    steps:[{number:2,name:'Regression tests',conclusion:'failure'}]}]};
  if(resource==='issues?state=open&per_page=100&page=1')return issues;
  if(resource==='issues?state=closed&per_page=100&page=1')return [];
  if(resource==='issues'&&method==='POST'){
   const item={number:nextIssue++,body:body.body,user:{login:'github-actions[bot]'}};
   issues.push(item);return {number:item.number};
  }
  const match=resource.match(/^issues\/(\d+)$/);
  if(match)return issues.find(i=>i.number===Number(match[1]));
  throw Error('unexpected '+method+' '+resource);
 };
 const firstEvent=event({id:123456});
 const first=await triage({event:firstEvent,request:makeRequest(123456)});
 const secondEvent=event({id:123457,head_sha:'b'.repeat(40)});
 const second=await triage({event:secondEvent,request:makeRequest(123457)});
 assert.equal(first.state,'CREATED');
 assert.equal(second.state,'CREATED');
 assert.notEqual(first.issue,second.issue,'distinct Run identities remain separate Issues');
 assert.match(issues[0].body,/- Same-gate open observations: 1/);
 assert.match(issues[1].body,/- Same-gate open observations: 2/);
 assert.match(issues[1].body,/root cause not established/);
 const gateKey=stageKeyFor(WORKFLOWS[0],'source-check','Regression tests','REGRESSION_TESTS');
 assert.ok(issues.every(i=>i.body.includes(stageMarkerFor(gateKey))));
 assert.notEqual(gateKey,stageKeyFor(WORKFLOWS[0],'source-check','Regression tests','LINT'));
});


test('triage records a classified failed-step log signature but never includes raw log or secrets',async()=>{
 const zlib=await import('node:zlib');
 const name=Buffer.from('check/2_Regression tests.txt');
 const plain=Buffer.from('AssertionError [ERR_ASSERTION]: safe signature only\\nTOKEN=ghp_private_secret_value');
 const compressed=zlib.deflateRawSync(plain);
 const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);
 local.writeUInt16LE(8,8);local.writeUInt32LE(compressed.length,18);
 local.writeUInt32LE(plain.length,22);local.writeUInt16LE(name.length,26);
 const localBytes=Buffer.concat([local,name,compressed]);
 const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);
 central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(8,10);
 central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(plain.length,24);
 central.writeUInt16LE(name.length,28);central.writeUInt32LE(0,42);
 const directory=Buffer.concat([central,name]);
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);
 end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);
 end.writeUInt32LE(directory.length,12);end.writeUInt32LE(localBytes.length,16);
 const archive=Buffer.concat([localBytes,directory,end]);
 const f=fixture();
 let logReads=0;
 const result=await triage({event:event(),request:f.request,readJobLog:async id=>{
  assert.equal(id,87);logReads++;return archive;
 }});
 assert.deepEqual(result,{state:'CREATED',issue:6200});
 assert.equal(logReads,1);
 const post=f.calls.find(x=>x.resource==='issues'&&x.method==='POST');
 assert.match(post.body.body,/- Log signal: NODE_TEST_ASSERTION/);
 assert.match(post.body.body,/- Log signal category: REGRESSION_ASSERTION/);
 assert.doesNotMatch(post.body.body,/ghp_private_secret_value|TOKEN=|AssertionError \[ERR_ASSERTION\]/);
});

test('unavailable failed-step logs preserve metadata-only intake instead of failing the incident writer',async()=>{
 const f=fixture();
 const result=await triage({event:event(),request:f.request,readJobLog:async()=>null});
 assert.deepEqual(result,{state:'CREATED',issue:6200});
 const post=f.calls.find(x=>x.resource==='issues'&&x.method==='POST');
 assert.match(post.body.body,/- Log signal: LOG_ARCHIVE_UNAVAILABLE/);
});


test('bounded retry permits only one high-confidence transient Node CI failure',()=>{
 const network={state:'CLASSIFIED',signal:'TRANSIENT_NETWORK_FAILURE',category:'TRANSIENT_INFRASTRUCTURE',confidence:'HIGH'};
 const gateway={state:'CLASSIFIED',signal:'TRANSIENT_HTTP_FAILURE',category:'TRANSIENT_INFRASTRUCTURE',confidence:'HIGH'};
 const rate={state:'CLASSIFIED',signal:'RATE_LIMITED_RESPONSE',category:'RATE_LIMITED',confidence:'HIGH'};
 const assertion={state:'CLASSIFIED',signal:'NODE_TEST_ASSERTION',category:'REGRESSION_ASSERTION',confidence:'HIGH'};
 const eligible={workflow:'Node.js CI',runAttempt:1,conclusion:'failure',failedStepName:'Install locked dependencies',failedStepCount:1,diagnostics:[network]};
 assert.equal(boundedRetryEligibility(eligible),true);
 assert.equal(boundedRetryEligibility({...eligible,diagnostics:[gateway]}),true);
 assert.equal(boundedRetryEligibility({...eligible,diagnostics:[rate]}),false);
 assert.equal(boundedRetryEligibility({...eligible,diagnostics:[assertion]}),false);
 assert.equal(boundedRetryEligibility({...eligible,runAttempt:2}),false);
 assert.equal(boundedRetryEligibility({...eligible,runAttempt:1,conclusion:'timed_out'}),false);
 assert.equal(boundedRetryEligibility({...eligible,failedStepCount:2,diagnostics:[network,network]}),false);
 assert.equal(boundedRetryEligibility({...eligible,workflow:'CodeQL JavaScript TypeScript'}),false);
 assert.equal(boundedRetryEligibility({...eligible,failedStepName:'Regression tests'}),false);
 assert.equal(boundedRetryEligibility({...eligible,diagnostics:[{...network,confidence:'MEDIUM'}]}),false);
 assert.equal(boundedRetryMarkerFor(123456,1,87),'<!-- zgmini-ci-bounded-retry:123456:1:87 -->');
});

test('one eligible transient job requests exactly one bounded rerun after incident evidence is written',async()=>{
 const zlib=await import('node:zlib');
 const name=Buffer.from('check/2_Install locked dependencies.txt');
 const plain=Buffer.from('FetchError: request failed ECONNRESET');
 const compressed=zlib.deflateRawSync(plain);
 const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);
 local.writeUInt16LE(8,8);local.writeUInt32LE(compressed.length,18);
 local.writeUInt32LE(plain.length,22);local.writeUInt16LE(name.length,26);
 const localBytes=Buffer.concat([local,name,compressed]);
 const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);
 central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(8,10);
 central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(plain.length,24);
 central.writeUInt16LE(name.length,28);central.writeUInt32LE(0,42);
 const directory=Buffer.concat([central,name]);
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);
 end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);
 end.writeUInt32LE(directory.length,12);end.writeUInt32LE(localBytes.length,16);
 const archive=Buffer.concat([localBytes,directory,end]);
 const f=fixture();let reruns=0,issueEvidence=false;
 const request=async(resource,options={})=>{
  if(resource==='actions/runs/123456/attempts/1/jobs?per_page=100')
   return {total_count:1,jobs:[{id:87,name:'source-check',conclusion:'failure',
    steps:[{number:2,name:'Install locked dependencies',conclusion:'failure'}]}]};
  const response=await f.request(resource,options);
  if(resource==='issues/6200'&&options.method!=='POST'){
   issueEvidence=true;
   return {number:6200,body:markerFor(caseKeyFor(WORKFLOWS[0],'source-check',
    'Install locked dependencies',123456,1,87,2))+'\\ncreated',
    user:{login:'github-actions[bot]'}};
  }
  return response;
 };
 const result=await triage({event:event(),request,
 readJobLog:async()=>archive,rerunFailedJob:async jobId=>{
  assert.equal(jobId,87);
  assert.equal(issueEvidence,true,'incident evidence must be durable before rerun');
  reruns++;return true;
 }});
 assert.equal(result.state,'CREATED');
 assert.equal(result.recovery,'REQUESTED');
 assert.equal(reruns,1);
 const recoveryNote=f.calls.find(c=>c.resource==='issues/6200/comments'&&c.method==='POST');
 assert.ok(recoveryNote);
 assert.match(recoveryNote.body.body,/Result: REQUESTED/);
 assert.match(recoveryNote.body.body,/attempt 2에서는 자동 재실행하지 않습니다/);
});

test('failed or non-transient diagnosis never calls the rerun callback',async()=>{
 const f=fixture();let reruns=0;
 const result=await triage({event:event(),request:f.request,
  readJobLog:async()=>null,rerunFailedJob:async()=>{reruns++;return true;}});
 assert.equal(result.state,'CREATED');
 assert.equal(reruns,0);
});
