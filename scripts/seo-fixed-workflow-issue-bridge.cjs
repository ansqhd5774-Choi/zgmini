const crypto = require('node:crypto');
const REPOSITORY='ansqhd5774-Choi/zgmini';
const WORKFLOW='seo-production-guide-audit';
const TITLE='fixed-seo-audit-run';
const keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
function parseRequest(payload){
 const issue=payload?.issue;
 if(payload?.repository?.full_name!==REPOSITORY||payload.repository.id!==1398455648||
  payload.repository.owner?.id!==327938088||payload.sender?.id!==327938088||
  issue?.user?.id!==327938088||issue?.user?.login!=='ansqhd5774-Choi'||
  issue.title!==TITLE||issue.state!=='open'||issue.pull_request||!Number.isSafeInteger(issue.number)||
  typeof issue.body!=='string'||issue.body.length>4096)return null;
 let request;try{request=JSON.parse(issue.body);}catch{return null;}
 if(!keys(request,['schema','workflow','requestId','inputs'])||request.schema!=='ZGMINI_FIXED_WORKFLOW_REQUEST_V1'||
  request.workflow!==WORKFLOW||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(request.requestId??'')||
  !keys(request.inputs,['mode'])||request.inputs.mode!=='guide-audit')return null;
 return {...request,bodySha256:crypto.createHash('sha256').update(issue.body).digest('hex')};
}
async function admit({github,context}){
 const request=parseRequest(context.payload);
 if(!request||context.eventName!=='issues'||context.payload.action!=='opened')return {accepted:false,code:'REQUEST_NOT_ADMITTED'};
 const endpoint={...context.repo,issue_number:context.issue.number};
 const current=(await github.rest.issues.get(endpoint)).data;
 if(current.body!==context.payload.issue.body||current.state!=='open'||current.user?.id!==327938088)
  return {accepted:false,code:'REQUEST_CHANGED'};
 const comments=await github.paginate(github.rest.issues.listComments,{...endpoint,per_page:100});
 const marker='<!-- fixed-seo-audit-claim:'+request.requestId+':';
 if(comments.some(c=>['Bot','User'].includes(c.user?.type)&&c.user?.login==='github-actions[bot]'&&c.body?.startsWith(marker)))
  return {accepted:false,code:'EXISTING_CLAIM_NO_REEXECUTION'};
 // Atomic repository-wide claim; never delete or reuse this ref.
 const ref='refs/tags/seo-audit-claim/'+request.requestId;
 await github.rest.git.createRef({...context.repo,ref,sha:context.sha});
 await github.rest.issues.createComment({...endpoint,body:marker+request.bodySha256+' -->\n'+
  'RUNNING: '+WORKFLOW+'; requestId='+request.requestId+'; Run '+context.runId+'.\n'+
  'https://github.com/'+REPOSITORY+'/actions/runs/'+context.runId+'\nThis claim is not execution success. Do not create a duplicate request while the outcome is unknown.'});
 return {accepted:true,requestId:request.requestId,mode:request.inputs.mode};
}
async function report({github,context,requestId,result}){
 if(!/^[a-f0-9-]{36}$/.test(requestId)||!['success','failure','cancelled','skipped'].includes(result))throw Error('RESULT_IDENTITY_INVALID');
 const endpoint={...context.repo,issue_number:context.issue.number};
 const marker='<!-- fixed-seo-audit-result:'+requestId+':'+context.runId+' -->';
 const comments=await github.paginate(github.rest.issues.listComments,{...endpoint,per_page:100});
 if(comments.some(c=>c.user?.login==='github-actions[bot]'&&c.body?.startsWith(marker)))return;
 await github.rest.issues.createComment({...endpoint,body:marker+'\n'+
  'Workflow result: '+result.toUpperCase()+'; requestId='+requestId+'; Run '+context.runId+'.\n'+
  'https://github.com/'+REPOSITORY+'/actions/runs/'+context.runId+'\n'+
  'Public HTTP evidence and SHA256SUMS are in the Run artifact seo-guide-audit. Submission alone is not PASS. No automatic execution retry.'});
}
module.exports={parseRequest,admit,report};
