// CI failure → existing/new Issue; metadata only, never fetch or publish job logs.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {diagnoseFailedSteps} from './ci-failure-log-diagnostics.mjs';

export const REPO='ansqhd5774-Choi/zgmini';
export const WORKFLOWS=Object.freeze(["Node.js CI","CodeQL JavaScript TypeScript","Source Secret Scan","Community Chat Browser UI (Mocked API)","Community Chat Candidate Build (Read Only)"]);
const fail=code=>{throw Error('CI_INCIDENT_'+code);};
const goodId=value=>Number.isSafeInteger(value)&&value>0;
const clean=value=>String(value??'').replace(/[^A-Za-z0-9 ._():/\-]/g,' ').trim().slice(0,110);
// Classifies only the failed CI gate, never the underlying root cause.
// This is deliberately metadata-only: no source edits, retries, or policy bypasses.
export function classifyFailureStage(workflow,job,step){
 const value=[workflow,job,step].map(v=>String(v??'').toLowerCase()).join(' ');
 if(/install locked dependencies|npm ci|dependency install/.test(value))return 'DEPENDENCY_INSTALL';
 if(/audit production dependency|npm audit|dependency vulnerab/.test(value))return 'DEPENDENCY_SECURITY';
 if(/type check|typecheck|tsc/.test(value))return 'TYPE_CHECK';
 if(/regression tests|node --test|unit tests/.test(value))return 'REGRESSION_TESTS';
 if(/actionlint|workflow.*yaml|yaml.*valid/.test(value))return 'WORKFLOW_VALIDATION';
 if(/lint changed source|eslint|lint/.test(value))return 'LINT';
 if(/build|vinext|vite/.test(value))return 'BUILD';
 if(/artifact|bundle size|upload/.test(value))return 'ARTIFACT_OR_REPORT';
 return workflow==='Node.js CI'?'NODE_CI_OTHER':'WORKFLOW_OTHER';
}
export function recommendedNextAction(stage){
 const actions={
  DEPENDENCY_INSTALL:'잠금 파일과 npm registry 접근 오류를 확인합니다. package-lock.json을 자동 변경하거나 무조건 재시도하지 않습니다.',
  DEPENDENCY_SECURITY:'취약점 공지와 영향받는 production dependency를 확인합니다. 자동으로 버전을 올리지 않습니다.',
  TYPE_CHECK:'실패한 타입 진단과 변경 파일을 대조합니다. 타입 오류를 any로 우회하지 않습니다.',
  REGRESSION_TESTS:'실패 테스트와 관련 제품 변경을 대조합니다. 테스트 삭제나 기대값 완화를 자동 적용하지 않습니다.',
  LINT:'실패한 변경 파일의 ESLint 진단을 확인하고 수정합니다. 규칙 비활성화로 통과시키지 않습니다.',
  WORKFLOW_VALIDATION:'변경된 workflow YAML과 actionlint 진단을 확인합니다. 검증 단계를 제거하지 않습니다.',
  BUILD:'빌드 오류의 최초 원인과 영향 파일을 확인합니다. 배포를 자동 재시도하지 않습니다.',
  ARTIFACT_OR_REPORT:'생성 경로·파일 유무·업로드 권한을 확인합니다. 보고서 실패를 제품 빌드 실패로 해석하지 않습니다.',
  NODE_CI_OTHER:'실패 로그와 해당 단계의 목적을 확인한 뒤 수동 분류합니다.',
  WORKFLOW_OTHER:'실패 로그와 해당 워크플로의 목적을 확인한 뒤 수동 분류합니다.'
 };
 return actions[stage]??actions.WORKFLOW_OTHER;
}
const RETRYABLE_LOG_SIGNALS=new Set(['TRANSIENT_NETWORK_FAILURE','TRANSIENT_HTTP_FAILURE']);
export function boundedRetryEligibility({workflow,runAttempt,conclusion,failedStepName,failedStepCount,diagnostics}){
 const eligibleSteps=new Set([
  'Install locked dependencies',
  'Identify and read previous main bundle evidence',
  'Audit production dependency vulnerabilities (high or critical)'
 ]);
 return workflow==='Node.js CI'&&runAttempt===1&&conclusion==='failure'&&
  eligibleSteps.has(failedStepName)&&failedStepCount===1&&
  Array.isArray(diagnostics)&&diagnostics.length===1&&
  diagnostics[0]?.state==='CLASSIFIED'&&diagnostics[0]?.confidence==='HIGH'&&
  diagnostics[0]?.category==='TRANSIENT_INFRASTRUCTURE'&&
  RETRYABLE_LOG_SIGNALS.has(diagnostics[0]?.signal);
}
export const boundedRetryMarkerFor=(runId,attempt,jobId)=>
 '<!-- zgmini-ci-bounded-retry:'+runId+':'+attempt+':'+jobId+' -->';

export const keyFor=(workflow,job,step)=>createHash('sha256')
 .update(JSON.stringify([workflow,job,step])).digest('hex').slice(0,24);
export const markerFor=key=>'<!-- zgmini-ci-failure:'+key+' -->';
// Stable gate identity supports recurrence counts without merging run-specific incidents.
export const stageKeyFor=(workflow,job,step,stage)=>createHash('sha256')
 .update(JSON.stringify([workflow,job,step,stage])).digest('hex').slice(0,24);
export const stageMarkerFor=key=>'<!-- zgmini-ci-stage:'+key+' -->';

// A step locates a failed check; it does not prove the underlying cause.
// Unknown causes stay isolated by Run, Attempt, Job and Step.
export const caseKeyFor=(workflow,job,step,runId,attempt,jobId,stepNumber)=>
 createHash('sha256')
  .update(JSON.stringify([workflow,job,step,runId,attempt,jobId,stepNumber]))
  .digest('hex').slice(0,24);

// Exhaust the exact attempt inventory rather than silently ignoring later jobs.
// GitHub caps per_page at 100. Fail closed if a page is short or inconsistent.
const PAGE_SIZE=100;
const MAX_PAGES=10;
async function verifiedJobsForAttempt(request,run){
 const prefix='actions/runs/'+run.id+'/attempts/'+run.run_attempt+'/jobs?per_page=100';
 const first=await request(prefix);
 const total=first?.total_count;
 if(!Number.isSafeInteger(total)||total<0||total>PAGE_SIZE*MAX_PAGES||
    !Array.isArray(first?.jobs)||first.jobs.length!==Math.min(PAGE_SIZE,total))
   fail('JOB_INVENTORY_INCOMPLETE');
 const jobs=[...first.jobs];
 for(let page=2;jobs.length<total&&page<=MAX_PAGES;page++){
  const result=await request(prefix+'&page='+page);
  const expected=Math.min(PAGE_SIZE,total-jobs.length);
  if(result?.total_count!==total||!Array.isArray(result?.jobs)||
     result.jobs.length!==expected)fail('JOB_INVENTORY_INCOMPLETE');
  jobs.push(...result.jobs);
 }
 if(jobs.length!==total)fail('JOB_INVENTORY_INCOMPLETE');
 const identities=jobs.map(j=>j?.id);
 if(identities.some(id=>!goodId(id))||new Set(identities).size!==identities.length)
   fail('JOB_IDENTITY_INVALID');
 return jobs;
}

async function verifiedIssueComments(request,issueNumber){
 const comments=[];
 for(let page=1;page<=MAX_PAGES;page++){
  const path='issues/'+issueNumber+'/comments?per_page=100'+
   (page===1?'':'&page='+page);
  const batch=await request(path);
  if(!Array.isArray(batch)||batch.length>PAGE_SIZE)fail('COMMENTS_UNVERIFIED');
  comments.push(...batch);
  if(batch.length<PAGE_SIZE)return comments;
 }
 fail('COMMENTS_UNVERIFIED');
}

// Bounded recent closed receipts; unavailable history must not block new intake.
async function recentClosedIssues(request){
 const issues=[];
 try{
  for(let page=1;page<=3;page++){
   const batch=await request('issues?state=closed&per_page=100&page='+page);
   if(!Array.isArray(batch)||batch.length>100)throw Error('INVALID_CLOSED_ISSUE_PAGE');
   issues.push(...batch);
   if(batch.length<100)break;
  }
  return issues;
 }catch{return [];}
}

export async function triage({event,repository=REPO,request,readJobLog,rerunFailedJob}){
 if(typeof request!=='function')fail('IO_MISSING');
 const run=event?.workflow_run;
 if(event?.action!=='completed'||event.repository?.full_name!==REPO||
    event.repository.private!==false||
    repository!==REPO||!run||!WORKFLOWS.includes(run.name)||
    !['pull_request','push','workflow_dispatch'].includes(run.event)||
    run.head_repository?.full_name!==REPO||
    run.status!=='completed'||!['failure','timed_out'].includes(run.conclusion))
  return {state:'IGNORED'};
 if(!goodId(run.id)||!goodId(run.run_attempt)||
    !/^[a-f0-9]{40}$/.test(run.head_sha??''))fail('RUN_IDENTITY_INVALID');
 const jobs=await verifiedJobsForAttempt(request,run);
 const broken=jobs.filter(j=>['failure','timed_out'].includes(j.conclusion))
   .sort((a,b)=>String(a.name).localeCompare(String(b.name))||a.id-b.id);
 if(broken.some(j=>!goodId(j.id)))fail('JOB_IDENTITY_INVALID');
 const cases=[];
 for(const job of broken){
  const steps=Array.isArray(job.steps)?job.steps:[];
  const failedSteps=steps.map((step,index)=>({step,index}))
   .filter(({step})=>['failure','timed_out'].includes(step?.conclusion));
  if(!failedSteps.length)failedSteps.push({step:null,index:-1});
  let logDiagnostics=new Map();
  if(typeof readJobLog==='function'&&failedSteps.some(x=>x.step)){
   try{
    const archive=await readJobLog(job.id);
    logDiagnostics=diagnoseFailedSteps(archive??Buffer.alloc(0),
     failedSteps.filter(x=>x.step).map(x=>({number:x.step.number??x.index+1,name:x.step.name})));
   }catch{
    // Log access is diagnostic-only. Failure intake must still record safe metadata.
   }
  }
  for(const {step,index} of failedSteps){
   const jobName=clean(job.name||'FAILED_JOB_UNNAMED');
   const stepName=clean(step?.name||
    (job.conclusion==='timed_out'?'JOB_TIMEOUT':'FAILURE_STEP_UNVERIFIED'));
   const stepNumber=step?.number??(index<0?0:index+1);
   if(!Number.isSafeInteger(stepNumber)||stepNumber<0)fail('STEP_IDENTITY_INVALID');
   const stage=classifyFailureStage(run.name,jobName,stepName);
   const logDiagnostic=logDiagnostics.get(stepNumber)??{
    state:'UNCLASSIFIED',signal:'LOG_DIAGNOSTICS_NOT_REQUESTED',category:'UNKNOWN',confidence:'NONE',
    nextAction:'실패 로그 진단을 이용할 수 없어 Step 메타데이터 기준으로 수동 조사합니다.'
   };
   cases.push({job,jobName,stepName,stepNumber,stage,logDiagnostic,
    nextAction:logDiagnostic.state==='CLASSIFIED'?logDiagnostic.nextAction:recommendedNextAction(stage),
    key:caseKeyFor(run.name,jobName,stepName,run.id,run.run_attempt,job.id,stepNumber),
    legacyMarker:markerFor(keyFor(run.name,jobName,stepName))});
  }
 }
 if(!cases.length)cases.push({job:{id:0},jobName:'WORKFLOW_LEVEL_FAILURE',
  stepName:'FAILURE_STEP_UNVERIFIED',stepNumber:0,
  stage:classifyFailureStage(run.name,'WORKFLOW_LEVEL_FAILURE','FAILURE_STEP_UNVERIFIED'),
  logDiagnostic:{state:'UNCLASSIFIED',signal:'WORKFLOW_LEVEL_LOG_NOT_AVAILABLE',category:'UNKNOWN',confidence:'NONE',
   nextAction:'실패 단계가 확인되지 않아 워크플로 실행 로그를 수동 조사합니다.'},
  nextAction:recommendedNextAction(classifyFailureStage(run.name,'WORKFLOW_LEVEL_FAILURE','FAILURE_STEP_UNVERIFIED')),
  key:caseKeyFor(run.name,'WORKFLOW_LEVEL_FAILURE','FAILURE_STEP_UNVERIFIED',run.id,run.run_attempt,0,0),
  legacyMarker:markerFor(keyFor(run.name,'WORKFLOW_LEVEL_FAILURE','FAILURE_STEP_UNVERIFIED'))});
 const openIssues=[];
 for(let page=1;page<=10;page++){
  const list=await request('issues?state=open&per_page=100&page='+page);
  if(!Array.isArray(list))fail('ISSUE_INVENTORY_INVALID');
  openIssues.push(...list.filter(i=>!i.pull_request&&typeof i.body==='string'&&
    i.user?.login==='github-actions[bot]'));
  if(list.length<100)break;
  if(page===10)fail('ISSUE_INVENTORY_INCOMPLETE');
 }
 let closedHistory;
 const results=[];
 const postRetryResult=async(issueNumber,incident,retryMarker)=>{
  if(!retryMarker||typeof rerunFailedJob!=='function')return null;
  let requested=false;
  try{requested=(await rerunFailedJob(incident.job.id))===true;}catch{}
  const resultMarker='<!-- zgmini-ci-bounded-retry-result:'+run.id+':'+run.run_attempt+':'+incident.job.id+' -->';
  const note=[resultMarker,'**제한 재실행 결과**',
   '- Job ID: '+incident.job.id,
   '- Result: '+(requested?'REQUESTED':'REQUEST_NOT_ACCEPTED'),
   '- Policy: Node.js CI, 1회 한정, high-confidence transient network/gateway signature only',
   '- Follow-up: attempt 2에서는 자동 재실행하지 않습니다.'].join('\n');
  try{
   const posted=await request('issues/'+issueNumber+'/comments',{method:'POST',body:{body:note}});
   if(!goodId(posted?.id))return requested?'REQUESTED_NOTE_UNVERIFIED':'REQUEST_NOT_ACCEPTED';
   const confirmed=await request('issues/comments/'+posted.id);
   if(confirmed?.id!==posted.id||!String(confirmed.body??'').includes(resultMarker))
    return requested?'REQUESTED_NOTE_UNVERIFIED':'REQUEST_NOT_ACCEPTED';
  }catch{return requested?'REQUESTED_NOTE_UNVERIFIED':'REQUEST_NOT_ACCEPTED';}
  return requested?'REQUESTED':'REQUEST_NOT_ACCEPTED';
 };
 for(const incident of cases){
  const marker=markerFor(incident.key);
  const receipt='<!-- zgmini-ci-run:'+run.id+':'+run.run_attempt+
    ':job:'+incident.job.id+':step:'+incident.stepNumber+' -->';
  const runUrl='https://github.com/'+REPO+'/actions/runs/'+run.id;
  const legacy=openIssues.find(i=>i.body.includes(incident.legacyMarker));
  const stageMarker=stageMarkerFor(stageKeyFor(run.name,incident.jobName,incident.stepName,incident.stage));
  const openGateObservations=openIssues.filter(i=>typeof i.body==='string'&&i.body.includes(stageMarker)).length+1;
  const sameJobCases=cases.filter(item=>item.job.id===incident.job.id);
  const retryEligible=boundedRetryEligibility({workflow:run.name,runAttempt:run.run_attempt,
   conclusion:run.conclusion,failedStepName:incident.stepName,failedStepCount:sameJobCases.length,
   diagnostics:sameJobCases.map(item=>item.logDiagnostic)});
  const retryMarker=retryEligible?boundedRetryMarkerFor(run.id,run.run_attempt,incident.job.id):'';
  const evidence=[receipt,stageMarker,retryMarker,'**CI 실패 관측 (원인 미확정, 실행별 독립 사건)**',
   '- Workflow: '+clean(run.name),'- Job: '+incident.jobName,
   '- Job ID: '+incident.job.id,'- Step: '+incident.stepName,
   '- Step number: '+incident.stepNumber,'- Failure stage: '+incident.stage,
   '- Log signal: '+incident.logDiagnostic.signal,
   '- Log signal category: '+incident.logDiagnostic.category,
   '- Log signal confidence: '+incident.logDiagnostic.confidence+' (signature only; not independent root-cause proof)',
   '- Same-gate open observations: '+openGateObservations+' (same workflow/job/step/stage only; root cause not established)',
   '- Recommended next action: '+incident.nextAction,
   '- Bounded recovery: '+(retryEligible?'ONE_JOB_RERUN_ELIGIBLE':'NOT_ELIGIBLE'),
   '- Conclusion: '+run.conclusion,
   '- Run: '+runUrl,'- Attempt: '+run.run_attempt,
   '- HEAD: '+String.fromCharCode(96)+run.head_sha+String.fromCharCode(96),
   '- 분류: 실행·Job·Step 위치만 확인됨. 동일 근본 원인으로 추정하거나 로그를 게시하지 않음.'
  ].join('\n');
  const matches=openIssues.filter(i=>i.body.includes(marker));
  if(matches.length>1)fail('DUPLICATE_INCIDENT_ISSUES');
  if(matches.length){
   const found=matches[0];
   if(found.body.includes(receipt)){
    results.push({state:'REUSED',issue:found.number});continue;
   }
   const comments=await verifiedIssueComments(request,found.number);
   if(comments.some(c=>c.body?.includes(receipt))){
    results.push({state:'REUSED',issue:found.number});continue;
   }
   const posted=await request('issues/'+found.number+'/comments',
    {method:'POST',body:{body:evidence}});
   if(!goodId(posted?.id))fail('ISSUE_COMMENT_RESULT_UNKNOWN');
   const confirmed=await request('issues/comments/'+posted.id);
   if(confirmed?.id!==posted.id||typeof confirmed.body!=='string'||
      !confirmed.body.includes(receipt)||!confirmed.body.includes(runUrl))
     fail('ISSUE_COMMENT_READBACK');
   const recovery=await postRetryResult(found.number,incident,retryMarker);
   results.push({state:'COMMENTED',issue:found.number,...(recovery?{recovery}: {})});continue;
  }
  // A closed Issue with both exact identity markers is a replay, not a new incident.
  if(!closedHistory)closedHistory=await recentClosedIssues(request);
  const resolved=closedHistory.filter(i=>!i.pull_request&&
   i.user?.login==='github-actions[bot]'&&goodId(i.number)&&
   typeof i.body==='string'&&i.body.includes(marker)&&i.body.includes(receipt));
  if(resolved.length>1)fail('DUPLICATE_INCIDENT_ISSUES');
  if(resolved.length===1){
   results.push({state:'REUSED',issue:resolved[0].number});continue;
  }
  const title='[CI] '+clean(run.name)+' / '+incident.jobName+' / '+incident.stepName+
   ' / Run '+run.id+' Attempt '+run.run_attempt;
  const crossLink=legacy?'\n이전 Step 묶음 이력: #'+legacy.number+
    ' (동일 원인이라는 뜻이 아님).':'';
  const created=await request('issues',{method:'POST',
   body:{title,body:[marker,evidence,crossLink,
    '\n근본 원인이 확인되기 전에는 다른 Run과 합치지 않으며 자동 재실행·자동 종료하지 않습니다.'].join('\n')}});
  if(!goodId(created?.number))fail('ISSUE_CREATE_RESULT_UNKNOWN');
  const check=await request('issues/'+created.number);
  if(check?.number!==created.number||!check?.body?.includes(marker))fail('ISSUE_CREATE_READBACK');
  openIssues.push({number:created.number,body:check.body,user:{login:'github-actions[bot]'}});
  const recovery=await postRetryResult(created.number,incident,retryMarker);
  results.push({state:'CREATED',issue:created.number,...(recovery?{recovery}: {})});
 }
 return results.length===1?results[0]:{state:'MULTIPLE_INCIDENTS',incidents:results};
}

export async function main(env=process.env,fetcher=fetch){
 if(env.GITHUB_REPOSITORY!==REPO||env.GITHUB_EVENT_NAME!=='workflow_run')fail('EVENT_SCOPE');
 if(!env.GITHUB_TOKEN||!env.GITHUB_EVENT_PATH)fail('AUTH_OR_EVENT_MISSING');
 const event=JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH,'utf8'));
 const request=async(resource,{method='GET',body}={})=>{
  const response=await fetcher('https://api.github.com/repos/'+REPO+'/'+resource,{
   method,headers:{accept:'application/vnd.github+json',
    authorization:'Bearer '+env.GITHUB_TOKEN,
    'x-github-api-version':'2022-11-28','content-type':'application/json'},
   body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(18000)});
  if(!response.ok)fail('GITHUB_HTTP_'+response.status);
  return response.json();
 };
 const readJobLog=async jobId=>{
  const response=await fetcher('https://api.github.com/repos/'+REPO+'/actions/jobs/'+jobId+'/logs',{
   method:'GET',headers:{accept:'application/vnd.github+json',
    authorization:'Bearer '+env.GITHUB_TOKEN,'x-github-api-version':'2022-11-28'},
   signal:AbortSignal.timeout(18000)
  });
  if(!response.ok)return null;
  const declared=Number(response.headers.get('content-length')??0);
  if(declared>32*1024*1024)return null;
  const archive=Buffer.from(await response.arrayBuffer());
  return archive.length<=32*1024*1024?archive:null;
 };
 const rerunFailedJob=async jobId=>{
  const response=await fetcher('https://api.github.com/repos/'+REPO+'/actions/jobs/'+jobId+'/rerun',{
   method:'POST',headers:{accept:'application/vnd.github+json',
    authorization:'Bearer '+env.GITHUB_TOKEN,'x-github-api-version':'2022-11-28'},
   signal:AbortSignal.timeout(18000)
  });
  return response.status===201;
 };
 const result=await triage({event,request,readJobLog,rerunFailedJob});
 console.log(JSON.stringify(result));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 main().catch(e=>{console.error(e.message);process.exitCode=1;});
