// Supervise only the reference calculator child. No scheduler or production writes.
import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const self=fileURLToPath(import.meta.url);
const marker='--reference-calculator-child';
const limit=8*1024*1024;
const fail=code=>Object.assign(Error(code),{code});
export function superviseReferenceChild2258({module=self,args=[marker],request,timeoutMs,signal,execPath=process.execPath}={}){
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>2147483647||typeof module!=='string'||!module||!Array.isArray(args))return Promise.reject(fail('REFERENCE_CHILD_ARGUMENT_INVALID'));
 if(signal?.aborted)return Promise.reject(fail('REFERENCE_CHILD_ABORTED'));
 return new Promise((resolve,reject)=>{
  let child;
  try{child=fork(module,args,{execPath,execArgv:[],windowsHide:true,stdio:['ignore','ignore','ignore','ipc'],serialization:'json'});}
  catch{reject(fail('REFERENCE_CHILD_START_FAILED'));return;}
  let receipt=null,problem=null,closed=false;
  const stop=code=>{
   problem??=code;
   if(!closed&&child.exitCode===null&&child.signalCode===null){try{child.kill();}catch{}}
  };
  const abort=()=>stop('REFERENCE_CHILD_ABORTED');
  const timer=setTimeout(()=>stop('REFERENCE_CHILD_TIMEOUT'),timeoutMs);
  signal?.addEventListener('abort',abort,{once:true});
  child.on('error',()=>stop('REFERENCE_CHILD_ERROR'));
  child.on('message',message=>{
   if(receipt!==null||message?.type!=='REFERENCE_RESULT'||!message.result||typeof message.result!=='object'){
    stop('REFERENCE_CHILD_PROTOCOL_INVALID');return;
   }
   try{if(Buffer.byteLength(JSON.stringify(message))>limit)throw Error('LIMIT');}
   catch{stop('REFERENCE_CHILD_PROTOCOL_INVALID');return;}
   receipt=message.result;
  });
  child.once('close',(code,exitSignal)=>{
   closed=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);
   if(problem)return reject(fail(problem));
   if(code!==0||exitSignal)return reject(fail('REFERENCE_CHILD_EXIT_FAILED'));
   if(!receipt)return reject(fail('REFERENCE_CHILD_RESULT_MISSING'));
   resolve(receipt);
  });
  if(signal?.aborted){abort();return;}
  try{child.send({type:'REFERENCE_REQUEST',request},error=>{if(error&&!closed)stop('REFERENCE_CHILD_SEND_FAILED');});}
  catch{stop('REFERENCE_CHILD_SEND_FAILED');}
 });
}
export function createReferenceExecutor2258({timeoutMs,signal}={}){
 return request=>superviseReferenceChild2258({request,timeoutMs,signal});
}
if(process.argv[1]===self&&process.argv[2]===marker&&typeof process.send==='function'){
 // Calculation reads local sources only; reject accidental provider access.
 globalThis.fetch=async()=>{throw Error('REFERENCE_NETWORK_FORBIDDEN');};
 process.once('message',async message=>{
  try{
   if(message?.type!=='REFERENCE_REQUEST')throw Error('REFERENCE_REQUEST_INVALID');
   const {inspectEarningsReference2258}=await import('./earnings-r5-reference-research-2258.mjs');
   const result=await inspectEarningsReference2258(message.request);
   process.send({type:'REFERENCE_RESULT',result},error=>{
    if(error)process.exitCode=1;
    if(process.connected)process.disconnect();
   });
  }catch{process.exitCode=1;if(process.connected)process.disconnect();}
 });
}
