import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
export async function runFscProbeOnly(base,args,{probe}={}){
 if(args.length===1&&args[0]==='--konex-staged-research-readonly')return (await import('./konex-replay-readonly.mjs')).replayLocalKonex(base,'E:\\ZGmini\\data\\konex-2535-backfill',{replay:(await import('../../worker/korea-rev7-konex-research.mjs')).researchStoredKonex});
 if(args.length===1&&args[0]==='--konex-staged-replay-readonly')return (await import('./konex-replay-readonly.mjs')).replayLocalKonex(base,'E:\\ZGmini\\data\\konex-2535-backfill');
 if(args.length===1&&args[0]==='--konex-replay-readonly')return (await import('./konex-replay-readonly.mjs')).replayLocalKonex(base);
 if(![2,6].includes(args.length)||args[0]!=='--fsc-probe'||!/^\d{8}$/.test(args[1]))throw Error('FSC_PROBE_SCOPE');
 const date=args[1];
 const parsed=new Date(date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6,8)+'T00:00:00Z');
 if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10).replaceAll('-','')!==date)throw Error('FSC_PROBE_SCOPE');
 const history=[];
 const extended={};
 if(args.length===6&&args[2]==='long-options'){
  const [,, ,begin,end,limit]=args;
  if(!/^\d{8}$/.test(begin)||!/^\d{8}$/.test(end)||begin>=end||!/^\d+$/.test(limit)||Number(limit)<1||Number(limit)>2000)throw Error('FSC_PROBE_SCOPE');
  extended.longOptions={begin,end,maxRequests:Number(limit)};
 }else if(args.length===6&&args[2]==='extended'){
  const [,mode,begin,end]=args.slice(2);
  if(mode!=='equities-options'||!/^\d{8}$/.test(begin)||!/^\d{8}$/.test(end)||begin>=end)throw Error('FSC_PROBE_SCOPE');
  extended.equities=true;extended.continuity={begin,end};
 }else if(args.length===6){
  const [kind,idxNm,beginBasDt,endBasDt]=args.slice(2);
  if(!['stock','bond','derivative'].includes(kind)||!idxNm||idxNm.length>100||!/^\d{8}$/.test(beginBasDt)||!/^\d{8}$/.test(endBasDt)||beginBasDt>=endBasDt)throw Error('FSC_PROBE_SCOPE');
  history.push({kind,idxNm,beginBasDt,endBasDt});
 }
 const run=probe??(await import('./fsc-2535-probe-local.mjs')).probeLocalFsc;
 return {status:'PASS',result:await run(base,date,history,extended),operationalWrites:0,publicationAllowed:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(await runFscProbeOnly(process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer'),process.argv.slice(2))));}
 catch(error){const candidate=error?.code??String(error?.message??'').split(':')[0];const code=/^(?:KONEX_|FSC_|ERR_SQLITE_)[A-Z0-9_]+$/.test(candidate)?candidate:'FSC_PROBE_FAILED';console.log(JSON.stringify({status:'FAIL',code,firstFail:'FSC_ISOLATED_READONLY',publicationAllowed:false}));process.exitCode=1;}
}
