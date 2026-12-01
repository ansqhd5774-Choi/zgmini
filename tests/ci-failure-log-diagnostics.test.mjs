import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {classifyFailureLog,extractFailedStepLogs,diagnoseFailedSteps} from '../scripts/ci-failure-log-diagnostics.mjs';

function makeZip(entries){
 const local=[],central=[];let offset=0;
 for(const entry of entries){
  const name=Buffer.from(entry.name,'utf8'),plain=Buffer.from(entry.text,'utf8');
  const method=entry.method??8,compressed=method===8?deflateRawSync(plain):plain;
  const header=Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);
  header.writeUInt16LE(method,8);header.writeUInt32LE(compressed.length,18);
  header.writeUInt32LE(plain.length,22);header.writeUInt16LE(name.length,26);
  local.push(header,name,compressed);
  const dir=Buffer.alloc(46);
  dir.writeUInt32LE(0x02014b50,0);dir.writeUInt16LE(20,4);dir.writeUInt16LE(20,6);
  dir.writeUInt16LE(method,10);dir.writeUInt32LE(compressed.length,20);
  dir.writeUInt32LE(plain.length,24);dir.writeUInt16LE(name.length,28);
  dir.writeUInt32LE(offset,42);
  central.push(dir,name);
  offset+=header.length+name.length+compressed.length;
 }
 const centralBytes=Buffer.concat(central),localBytes=Buffer.concat(local);
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);
 end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);
 end.writeUInt32LE(centralBytes.length,12);end.writeUInt32LE(localBytes.length,16);
 return Buffer.concat([localBytes,centralBytes,end]);
}

test('classifies known failure signatures without returning raw diagnostics',()=>{
 const cases=[
  ['npm ERR! code ERESOLVE\nERESOLVE unable to resolve dependency tree','NPM_PEER_DEPENDENCY_CONFLICT'],
  ['npm ERR! code ETARGET\nNo matching version found for pkg@99','NPM_PACKAGE_NOT_FOUND'],
  ['FetchError: request failed ECONNRESET','TRANSIENT_NETWORK_FAILURE'],
  ['upstream returned HTTP 503 Service Unavailable','TRANSIENT_HTTP_FAILURE'],
  ['upstream returned HTTP 429 Too Many Requests','RATE_LIMITED_RESPONSE'],
  ['tests/a.mjs\nParsing error: Invalid character','ESLINT_PARSE_ERROR'],
  ['src/a.ts(4,2): error TS2345: bad type','TYPESCRIPT_DIAGNOSTIC'],
  ['AssertionError [ERR_ASSERTION]: expected 1 got 2','NODE_TEST_ASSERTION'],
  ['ReferenceError: missingHelper is not defined','NODE_TEST_REFERENCE_ERROR'],
  ['not ok 4 - should render stable state','NODE_TEST_FAILURE'],
  ['.github/workflows/test.yml:5:3: actionlint: invalid key','ACTIONLINT_FAILURE'],
  ['FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory','BUILD_OUT_OF_MEMORY'],
  ["Module not found: Error: Can't resolve 'missing-pkg'",'MODULE_RESOLUTION_FAILURE']
 ];
 for(const [message,expected] of cases){
  const result=classifyFailureLog(message);
  assert.equal(result.state,'CLASSIFIED');
  assert.equal(result.signal,expected);
  assert.equal(typeof result.nextAction,'string');
  assert.equal(Object.hasOwn(result,'rawLog'),false);
  assert.equal(Object.hasOwn(result,'excerpt'),false);
 }
});

test('unknown or empty logs remain unclassified rather than guessing a root cause',()=>{
 assert.equal(classifyFailureLog('').signal,'LOG_EMPTY');
 assert.equal(classifyFailureLog('some unrelated output').signal,'NO_KNOWN_SIGNATURE');
 assert.equal(classifyFailureLog('some unrelated output').confidence,'NONE');
});

test('extracts only the explicitly failed step log and ignores unrelated successful step log',()=>{
 const zip=makeZip([
  {name:'check/15_Type check.txt',text:'src/app.ts:4 error TS2322: invalid value'},
  {name:'check/16_Regression tests.txt',text:'AssertionError [ERR_ASSERTION]: wrong expectation'},
  {name:'check/17_Lint changed source.txt',text:'Parsing error: Invalid character'}
 ]);
 const extracted=extractFailedStepLogs(zip,[{number:16,name:'Regression tests'}]);
 assert.equal(extracted.size,1);
 assert.match(extracted.get(16),/AssertionError/);
 assert.equal(extracted.has(15),false);
 assert.equal(extracted.has(17),false);
});

test('supports stored and deflated zip entries and classifies by exact failed-step identity',()=>{
 const zip=makeZip([
  {name:'check/16_Regression tests.txt',text:'AssertionError [ERR_ASSERTION]: failure',method:0},
  {name:'check/17_Lint changed source.txt',text:'Parsing error: Invalid character',method:8}
 ]);
 const diagnostics=diagnoseFailedSteps(zip,[
  {number:16,name:'Regression tests'},
  {number:17,name:'Lint changed source'}
 ]);
 assert.equal(diagnostics.get(16).signal,'NODE_TEST_ASSERTION');
 assert.equal(diagnostics.get(17).signal,'ESLINT_PARSE_ERROR');
});

test('missing failed-step log files do not borrow a diagnosis from another step',()=>{
 const zip=makeZip([{name:'check/15_Type check.txt',text:'error TS2322: wrong type'}]);
 const diagnostics=diagnoseFailedSteps(zip,[{number:16,name:'Regression tests'}]);
 assert.equal(diagnostics.get(16).signal,'FAILED_STEP_LOG_NOT_FOUND');
 assert.equal(diagnostics.get(16).confidence,'NONE');
});

test('malformed or oversized archives fail closed without exposing log contents',()=>{
 for(const buffer of [Buffer.alloc(0),Buffer.from('not a zip')]){
  const diagnostics=diagnoseFailedSteps(buffer,[{number:16,name:'Regression tests'}]);
  assert.equal(diagnostics.get(16).signal,'LOG_ARCHIVE_UNAVAILABLE');
  assert.equal(diagnostics.get(16).confidence,'NONE');
 }
});

test('raw secrets present in a log are never copied into diagnostic output',()=>{
 const raw='AssertionError [ERR_ASSERTION]\nTOKEN=ghp_super_secret_123456789';
 const result=classifyFailureLog(raw);
 const serialized=JSON.stringify(result);
 assert.equal(serialized.includes('ghp_super_secret'),false);
 assert.equal(serialized.includes('TOKEN='),false);
});

test('plain GitHub job log diagnoses only failing regression trailer and never copied secrets',()=>{
 const log=[
  '2026-12-01T16:41:20.0000000Z ✔ intentionally successful assertion fixture',
  '2026-12-01T16:41:21.0000000Z ##[group]Run node --test tests/example.mjs',
  '2026-12-01T16:41:22.0000000Z ℹ fail 2',
  '2026-12-01T16:41:22.0000000Z ✖ failing tests:',
  '2026-12-01T16:41:22.0000000Z test at tests/a.test.mjs:10:1',
  '2026-12-01T16:41:22.0000000Z   AssertionError [ERR_ASSERTION]: expected value',
  '2026-12-01T16:41:22.0000000Z TOKEN=ghp_super_secret',
  '2026-12-01T16:41:23.0000000Z ##[error]Process completed with exit code 1.'
 ].join('\\n');
 const result=diagnoseFailedSteps(Buffer.from(log),[{number:14,name:'Regression tests'},{number:15,name:'Lint changed source'}]);
 assert.equal(result.get(14).signal,'NODE_TEST_ASSERTION');
 assert.equal(result.get(14).category,'REGRESSION_ASSERTION');
 assert.equal(result.get(15).signal,'FAILED_STEP_LOG_NOT_FOUND');
 assert.equal(JSON.stringify([...result]),JSON.stringify([...result]).replace(/ghp_super_secret/g,''));
});

test('ambiguous plain job logs and malformed bytes remain unclassified',()=>{
 const input='2026-12-01T16:41:22.0000000Z AssertionError [ERR_ASSERTION]\\n';
 assert.equal(diagnoseFailedSteps(Buffer.from(input),[{number:14,name:'Regression tests'}]).signal,undefined);
 const result=diagnoseFailedSteps(Buffer.from(input),[{number:14,name:'Regression tests'}]);
 assert.equal(result.get(14).signal,'LOG_ARCHIVE_UNAVAILABLE');
});
