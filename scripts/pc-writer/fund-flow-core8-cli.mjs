import {probeCore8Funding} from './fund-flow-core8-isolated-probe.mjs';
import {openCore8SavedReader} from './fund-flow-core8-saved-reader.mjs';
const funding=process.argv.length===3&&process.argv[2]==='--funding-probe';
const backtest=process.argv.length===4&&process.argv[2]==='--backtest';
if(!funding&&!backtest){
 process.stderr.write('CORE8_CLI_ARGUMENTS\n');
 process.exitCode=1;
}else{
 let reader;
 try{
  if(backtest)reader=openCore8SavedReader(process.argv[3]);
  const result=await probeCore8Funding({savedReader:reader??null});
  if(backtest&&(result.result?.backtest?.windows?.length!==4||result.result.backtest.publicationAllowed!==false))throw Error('CORE8_CLI_RESULT');
  if(result.status!=='PASS'||result.operationalWrites!==0||result.publicationAllowed!==false||result.result?.sqliteReopened!==true)throw Error('CORE8_CLI_RESULT');
  process.stdout.write(JSON.stringify(result)+'\n');
 }catch(e){
  const safe=new Set(['CORE8_QUOTA_INIT_FAILED','CORE8_SQLITE_INIT_FAILED','CORE8_COLLECTION_FAILED','CORE8_SQLITE_READ_FAILED','CORE8_SQLITE_REOPEN_FAILED','CORE8_SERIES_VALIDATION_FAILED']);
  const ids={NY_FED:['SOFR','SRF'],OFR:['REPO-DVP_OV_LE30-P','REPO-DVP_OV_G30-P']};
  if(Object.hasOwn(ids,e?.provider)&&ids[e.provider].includes(e.seriesId)&&Number.isInteger(e.httpStatus)&&e.code==='CORE8_PROVIDER_HTTP_'+e.httpStatus&&Number.isInteger(e.providerCalls)&&e.providerCalls>=1&&e.providerCalls<=4){
   process.stderr.write(JSON.stringify({provider:e.provider,seriesId:e.seriesId,httpStatus:e.httpStatus,providerCalls:e.providerCalls})+'\n');
  }
  process.stderr.write(((safe.has(e?.code)||/^CORE8_PROVIDER_HTTP_[45][0-9]{2}$/.test(e?.code??''))?e.code:'CORE8_PROBE_FAILED')+'\n');
  process.exitCode=1;
 }finally{reader?.close();}
}
