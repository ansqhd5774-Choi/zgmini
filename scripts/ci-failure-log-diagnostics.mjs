import {inflateRawSync} from 'node:zlib';

const MAX_ARCHIVE_BYTES=32*1024*1024;
const MAX_ENTRY_BYTES=8*1024*1024;
const MAX_TOTAL_UNCOMPRESSED=32*1024*1024;
const MAX_ENTRIES=256;

const fail=code=>{throw Error('CI_LOG_DIAGNOSTICS_'+code);};
const compact=value=>String(value??'').toLowerCase().replace(/[^a-z0-9]/g,'');

const SIGNALS=[
 {signal:'NPM_PEER_DEPENDENCY_CONFLICT',category:'DEPENDENCY_CONFLICT',confidence:'HIGH',
  pattern:/ERESOLVE unable to resolve dependency tree|Conflicting peer dependency/i,
  action:'npm peer dependency 제약과 package.json·package-lock.json의 실제 충돌 항목을 확인합니다. 잠금 파일은 자동 변경하지 않습니다.'},
 {signal:'NPM_PACKAGE_NOT_FOUND',category:'DEPENDENCY_RESOLUTION',confidence:'HIGH',
  pattern:/npm ERR! code ETARGET|No matching version found for /i,
  action:'요청한 패키지 버전의 registry 존재 여부와 package.json 범위를 확인합니다. 임의 버전 변경은 하지 않습니다.'},
 {signal:'TRANSIENT_NETWORK_FAILURE',category:'TRANSIENT_INFRASTRUCTURE',confidence:'HIGH',
  pattern:/\bECONNRESET\b|\bECONNREFUSED\b|\bEAI_AGAIN\b|\bETIMEDOUT\b|\bENETUNREACH\b/i,
  action:'실패한 외부 호스트·네트워크 응답을 확인합니다. 동일 실행 무한 재시도나 소스 변경은 하지 않습니다.'},
 {signal:'RATE_LIMITED_RESPONSE',category:'RATE_LIMITED',confidence:'HIGH',
  pattern:/(?:HTTP|status(?: code)?)\s*429\b|\bToo Many Requests\b/i,
  action:'서버의 Retry-After 및 rate-limit reset 시각을 확인합니다. 즉시 자동 재실행하지 않습니다.'},
 {signal:'TRANSIENT_HTTP_FAILURE',category:'TRANSIENT_INFRASTRUCTURE',confidence:'HIGH',
  pattern:/(?:HTTP|status(?: code)?)\s*(?:502|503|504)\b|\bBad Gateway\b|\bService Unavailable\b|\bGateway Timeout\b/i,
  action:'외부 서비스의 502/503/504 응답을 확인합니다. 자동 복구는 1회로 제한합니다.'},
 {signal:'ESLINT_PARSE_ERROR',category:'LINT_CONFIGURATION_OR_SYNTAX',confidence:'HIGH',
  pattern:/Parsing error:\s*(?:Invalid character|Unexpected token|Expression expected)/i,
  action:'표시된 파일과 줄의 문법 및 문자 인코딩을 확인합니다. ESLint 규칙을 비활성화하지 않습니다.'},
 {signal:'TYPESCRIPT_DIAGNOSTIC',category:'TYPE_CHECK_FAILURE',confidence:'HIGH',
  pattern:/\berror TS\d{4}:|\bTS\d{4}: error/i,
  action:'TypeScript 진단 코드와 실제 변경 타입을 대조합니다. any로 오류를 우회하지 않습니다.'},
 {signal:'NODE_TEST_ASSERTION',category:'REGRESSION_ASSERTION',confidence:'HIGH',
  pattern:/AssertionError \[ERR_ASSERTION\]|ERR_ASSERTION|AssertionError:/i,
  action:'실패한 assertion의 입력·기대값과 제품 동작을 대조합니다. 테스트를 삭제하거나 기대값을 완화하지 않습니다.'},
 {signal:'NODE_TEST_REFERENCE_ERROR',category:'TEST_HARNESS_OR_RUNTIME',confidence:'HIGH',
  pattern:/ReferenceError:\s*[^\n]+ is not defined/i,
  action:'누락된 심볼의 import·fixture·스코프를 확인합니다. 테스트 결과를 무시하지 않습니다.'},
 {signal:'NODE_TEST_FAILURE',category:'REGRESSION_TEST_FAILURE',confidence:'MEDIUM',
  pattern:/✖\s+.+\n|not ok \d+\s+-/i,
  action:'실패 테스트 이름과 실제 예외를 추가 확인합니다. 로그 신호만으로 제품 결함을 단정하지 않습니다.'},
 {signal:'ACTIONLINT_FAILURE',category:'WORKFLOW_VALIDATION',confidence:'HIGH',
  pattern:/actionlint:|\.github\/workflows\/[^\s:]+:\d+:\d+:/i,
  action:'actionlint가 지목한 workflow 파일과 줄을 확인합니다. 워크플로 검증 단계를 제거하지 않습니다.'},
 {signal:'BUILD_OUT_OF_MEMORY',category:'BUILD_RESOURCE_FAILURE',confidence:'HIGH',
  pattern:/JavaScript heap out of memory|Reached heap limit|FATAL ERROR:.*heap/i,
  action:'빌드 메모리 사용량과 반복 여부를 확인합니다. 무작정 메모리 한도를 올리기 전에 빌드 입력을 조사합니다.'},
 {signal:'MODULE_RESOLUTION_FAILURE',category:'BUILD_DEPENDENCY_OR_IMPORT',confidence:'HIGH',
  pattern:/Cannot find module ['"][^'"]+['"]|Module not found: Error: Can't resolve/i,
  action:'누락 모듈의 설치 여부, import 경로, 대소문자 및 export 경계를 확인합니다.'},
 {signal:'VITE_BUILD_FAILURE',category:'BUILD_FAILURE',confidence:'MEDIUM',
  pattern:/(?:vite|vinext).*(?:build failed|error during build)|error during build:/i,
  action:'최초 Vite/Vinext 오류와 후속 연쇄 오류를 분리해 확인합니다. 배포 재시도로 덮지 않습니다.'}
];

export function classifyFailureLog(text){
 if(typeof text!=='string'||!text.trim())return {
  state:'UNCLASSIFIED',signal:'LOG_EMPTY',category:'UNKNOWN',confidence:'NONE',
  nextAction:'로그 내용을 확인할 수 없어 실패 단계와 실행 메타데이터만으로 수동 조사합니다.'
 };
 const sample=text.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g,'').slice(-2*1024*1024);
 for(const item of SIGNALS){
  if(item.pattern.test(sample))return {
   state:'CLASSIFIED',signal:item.signal,category:item.category,
   confidence:item.confidence,nextAction:item.action
  };
 }
 return {
  state:'UNCLASSIFIED',signal:'NO_KNOWN_SIGNATURE',category:'UNKNOWN',confidence:'NONE',
  nextAction:'등록된 오류 패턴과 일치하지 않습니다. 실패 로그의 최초 오류를 수동 분석합니다.'
 };
}

// Extract only the failed-step log entries from GitHub's ZIP job-log response.
// Raw log contents are returned to the caller for in-memory classification only.
export function extractFailedStepLogs(zipValue,failedSteps){
 const zip=Buffer.isBuffer(zipValue)?zipValue:Buffer.from(zipValue??[]);
 if(zip.length<22||zip.length>MAX_ARCHIVE_BYTES)fail('ARCHIVE_SIZE_INVALID');
 const min=Math.max(0,zip.length-65557);
 let eocd=-1;
 for(let i=zip.length-22;i>=min;i--){
  if(zip.readUInt32LE(i)===0x06054b50){eocd=i;break;}
 }
 if(eocd<0)fail('ZIP_DIRECTORY_MISSING');
 if(zip.readUInt16LE(eocd+4)!==0||zip.readUInt16LE(eocd+6)!==0)fail('MULTI_DISK_UNSUPPORTED');
 const count=zip.readUInt16LE(eocd+10);
 const directorySize=zip.readUInt32LE(eocd+12);
 const directoryOffset=zip.readUInt32LE(eocd+16);
 if(count>MAX_ENTRIES||directoryOffset+directorySize>eocd)fail('ZIP_DIRECTORY_INVALID');

 const requested=(failedSteps??[]).map(step=>({
  stepNumber:step.number,
  name:compact(step.name)
 })).filter(x=>Number.isSafeInteger(x.stepNumber)&&x.stepNumber>0&&x.name);
 const result=new Map();
 let cursor=directoryOffset,total=0,seen=0;
 while(cursor<directoryOffset+directorySize){
  if(cursor+46>zip.length||zip.readUInt32LE(cursor)!==0x02014b50)fail('ZIP_ENTRY_INVALID');
  const flags=zip.readUInt16LE(cursor+8),method=zip.readUInt16LE(cursor+10);
  const compressed=zip.readUInt32LE(cursor+20),uncompressed=zip.readUInt32LE(cursor+24);
  const nameLength=zip.readUInt16LE(cursor+28),extraLength=zip.readUInt16LE(cursor+30),commentLength=zip.readUInt16LE(cursor+32);
  const localOffset=zip.readUInt32LE(cursor+42);
  const entryEnd=cursor+46+nameLength+extraLength+commentLength;
  if(entryEnd>zip.length)fail('ZIP_ENTRY_BOUNDS');
  const name=zip.toString('utf8',cursor+46,cursor+46+nameLength);
  cursor=entryEnd;seen++;
  if(flags&1)continue;
  if(!name.toLowerCase().endsWith('.txt'))continue;
  const normalized=compact(name.split('/').pop().replace(/\.txt$/i,''));
  const target=requested.find(x=>normalized.includes(compact(String(x.stepNumber)))&&normalized.includes(x.name));
  if(!target)continue;
  if(compressed>MAX_ENTRY_BYTES||uncompressed>MAX_ENTRY_BYTES)fail('ZIP_ENTRY_SIZE_INVALID');
  if(localOffset+30>zip.length||zip.readUInt32LE(localOffset)!==0x04034b50)fail('ZIP_LOCAL_HEADER_INVALID');
  const localName=zip.readUInt16LE(localOffset+26),localExtra=zip.readUInt16LE(localOffset+28);
  const dataStart=localOffset+30+localName+localExtra,dataEnd=dataStart+compressed;
  if(dataEnd>zip.length)fail('ZIP_DATA_BOUNDS');
  const payload=zip.subarray(dataStart,dataEnd);
  let decoded;
  if(method===0)decoded=Buffer.from(payload);
  else if(method===8)decoded=inflateRawSync(payload,{maxOutputLength:MAX_ENTRY_BYTES});
  else continue;
  if(decoded.length!==uncompressed)fail('ZIP_UNCOMPRESSED_SIZE_MISMATCH');
  total+=decoded.length;if(total>MAX_TOTAL_UNCOMPRESSED)fail('ZIP_TOTAL_SIZE_INVALID');
  result.set(target.stepNumber,decoded.toString('utf8'));
 }
 if(seen!==count)fail('ZIP_ENTRY_COUNT_MISMATCH');
 return result;
}

// GitHub Actions /actions/jobs/{id}/logs may return a redirected plain-text
// job log rather than a ZIP archive. Only inspect the explicit failing-test
// trailer for the failed Regression tests step; never scan all successful steps
// or expose raw output. Other plaintext layouts remain unknown/fail-closed.
function diagnosePlainJobLog(value,failedSteps){
 const bytes=Buffer.isBuffer(value)?value:Buffer.from(value??[]);
 if(!bytes.length||bytes.length>MAX_ARCHIVE_BYTES)return null;
 const prefix=bytes.subarray(0,256).toString('utf8');
 if(!/^\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d\\./.test(prefix))return null;
 const plain=bytes.toString('utf8');
 const marker='✖ failing tests:';
 const start=plain.lastIndexOf(marker);
 if(start<0||!plain.includes('##[error]'))return null;
 const tail=plain.slice(start,Math.min(plain.length,start+256*1024));
 const end=tail.indexOf('##[error]');
 if(end<0||end>128*1024)return null;
 const failure=tail.slice(0,end);
 return new Map((failedSteps??[]).map(step=>[step.number,
  /regression tests/i.test(step.name??'')?classifyFailureLog(failure):{
   state:'UNCLASSIFIED',signal:'FAILED_STEP_LOG_NOT_FOUND',category:'UNKNOWN',confidence:'NONE',
   nextAction:'평문 Job 로그에서 해당 실패 Step을 안전하게 분리하지 못했습니다.'
  }
 ]));
}

export function diagnoseFailedSteps(zipValue,failedSteps){
 const textDiagnostics=diagnosePlainJobLog(zipValue,failedSteps);
 if(textDiagnostics)return textDiagnostics;
 try{
  const entries=extractFailedStepLogs(zipValue,failedSteps);
  return new Map((failedSteps??[]).map(step=>{
   const log=entries.get(step.number);
   return [step.number,log?classifyFailureLog(log):{
    state:'UNCLASSIFIED',signal:'FAILED_STEP_LOG_NOT_FOUND',category:'UNKNOWN',confidence:'NONE',
    nextAction:'해당 실패 Step의 개별 로그 파일을 찾지 못했습니다. 원문 로그를 별도로 확인합니다.'
   }];
  }));
 }catch{
  return new Map((failedSteps??[]).map(step=>[step.number,{
   state:'UNCLASSIFIED',signal:'LOG_ARCHIVE_UNAVAILABLE',category:'UNKNOWN',confidence:'NONE',
   nextAction:'로그 ZIP을 안전하게 읽지 못했습니다. 원문 로그를 이슈에 복사하지 말고 수동으로 확인합니다.'
  }]));
 }
}
