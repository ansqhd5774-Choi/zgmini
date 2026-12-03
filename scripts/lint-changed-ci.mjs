// Run the repository's existing ESLint against changed source paths only.
// The full legacy audit remains available as "npm run lint".
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const SHA=/^[0-9a-f]{40}$/;
const SOURCE=/\.(?:[cm]?[jt]s|[jt]sx)$/i;
// GitHub workflows, top-level config and other source directories also carry
// executable code. Scope the gate by changed source extension, not a stale
// hard-coded directory allowlist; continue excluding generated dependencies.
const GENERATED=/^(?:node_modules|dist|out|build|coverage|\.next|\.wrangler|\.sites-runtime|\.git)\//;

export function selectChangedSource(paths){
  return [...new Set(paths.filter(p=>typeof p==='string'
    && p.length>0 && !p.startsWith('/') && !p.includes('\\')
    && !p.split('/').some(segment=>segment==='..'||segment==='.')
    && SOURCE.test(p) && !GENERATED.test(p)))].sort();
}
export function chooseDiffBase({event, before, headParent}){
  if(event==='pull_request')return headParent;
  if(event==='push'&&SHA.test(before??'')&&!/^0+$/.test(before))return before;
  if(event==='workflow_dispatch')return headParent;
  throw Error('LINT_BASE_UNAVAILABLE');
}
export function lintChanged({event=process.env.GITHUB_EVENT_NAME,
  before=process.env.GITHUB_EVENT_BEFORE}={}){
  const git=args=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024}).trim();
  const head=git(['rev-parse','HEAD']);
  const parent=git(['rev-parse','HEAD^1']);
  const base=chooseDiffBase({event,before,headParent:parent});
  if(!SHA.test(base)||!SHA.test(head))throw Error('LINT_SHA_INVALID');
  const changed=execFileSync('git',['diff','--name-only','--diff-filter=ACMR','-z',
    base,head],{encoding:'utf8',maxBuffer:8*1024*1024}).split('\0').filter(Boolean);
  const paths=selectChangedSource(changed);
  console.log(`Changed-source ESLint: ${paths.length} file(s); baseline=${base.slice(0,12)}`);
  if(!paths.length)return 0;
  const args=['scripts/sites-env.sh','--','./node_modules/.bin/eslint',
    '--ignore-pattern','dist','--ignore-pattern','.next','--',...paths];
  // The production source, config and approval gates never use this test-only path.
  let reportDir=null,reportPath=null;
  if(['pull_request','push'].includes(event)&&paths.length<=20&&paths.every(p=>/^tests\/[A-Za-z0-9._-]+\.test\.mjs$/.test(p))){
    try{
      const raw=execFileSync('git',['diff','--name-status','--no-renames','-z',base,head],{encoding:'utf8',maxBuffer:2*1024*1024,timeout:2000});
      const entries=raw.split('\0');entries.pop();
      if(entries.length===paths.length*2&&entries.every((v,i)=>i%2===0?v==='M':paths.includes(v))){
        reportDir=mkdtempSync(join(tmpdir(),'zgmini-lint-debt-'));reportPath=join(reportDir,'report.json');
      }
    }catch{/* Original path remains available. */}
  }
  let result;
  try{
    if(reportPath){
      const withReport=[...args.slice(0,-paths.length-1),'--format','./scripts/ci-lint-report-format.mjs','--',...paths];
      result=spawnSync('bash',withReport,{stdio:'inherit',env:{...process.env,ZG_CI_LINT_REPORT:reportPath}});
      // Formatter/config failure is not a waiver; retain the original CLI path.
      if(!result.error&&result.status===2)result=spawnSync('bash',args,{stdio:'inherit',env:process.env});
      else if(!result.error&&result.status===1){
        const proof=spawnSync('bash',['scripts/sites-env.sh','--',process.execPath,'scripts/ci-lint-debt-gate.mjs',base,head,event,reportPath,...paths],{
          encoding:'utf8',timeout:15000,maxBuffer:64*1024,env:process.env
        });
        const line=proof.stdout?.split('\n').find(s=>s.startsWith('CI_LINT_TEST_DEBT '));
        if(line)console.log(line);
        if(!proof.error&&proof.status===0&&line)return 0;
      }
    }else result=spawnSync('bash',args,{stdio:'inherit',env:process.env});
    if(result.error)throw result.error;
  }finally{
    if(reportDir)try{rmSync(reportDir,{recursive:true,force:true});}catch{/* Temp cleanup is not a gate. */}
  }
  // Failure-only advisory evidence. The original lint process remains authoritative.
  if(result.status===1&&paths.length<=40){
    try{
      const shadow=spawnSync('bash',['scripts/sites-env.sh','--',process.execPath,
        'scripts/ci-lint-shadow.mjs',base,head,...paths],{
        encoding:'utf8',timeout:15000,maxBuffer:64*1024,env:process.env
      });
      if(!shadow.error&&shadow.status===0){
        const line=shadow.stdout.split('\n').find(s=>s.startsWith('CI_LINT_SHADOW '));
        if(line)console.log(line);
      }else console.log('CI_LINT_SHADOW unavailable');
    }catch{console.log('CI_LINT_SHADOW unavailable');}
  }
  return result.status??1;
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
  process.exitCode=lintChanged();
}
