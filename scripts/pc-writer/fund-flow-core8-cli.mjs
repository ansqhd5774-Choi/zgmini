import {probeCore8Funding} from './fund-flow-core8-isolated-probe.mjs';
if(process.argv.length!==3||process.argv[2]!=='--funding-probe'){
 process.stderr.write('CORE8_CLI_ARGUMENTS\n');
 process.exitCode=1;
}else{
 try{
  const result=await probeCore8Funding();
  if(result.status!=='PASS'||result.operationalWrites!==0||result.publicationAllowed!==false||result.result?.sqliteReopened!==true)throw Error('CORE8_CLI_RESULT');
  process.stdout.write(JSON.stringify(result)+'\n');
 }catch{
  process.stderr.write('CORE8_PROBE_FAILED\n');
  process.exitCode=1;
 }
}
