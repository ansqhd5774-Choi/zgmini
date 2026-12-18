import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {projectArchiveOuterInvocation6876,projectArchiveRequiredEffects6876,projectNativeArchiveDisposition6876} from './core-release-native.mjs';
import {localDatabase} from './local-db.mjs';
import {appendCompositeObservedFromCurrent} from './composite-observed-archive-r1.mjs';
const base='E:/ZGmini/data/pc-writer';
const inner=base+'/cutover-evidence/inflation-r37-2026-10-20T19-39-19-549Z/run-local-core.vbs';
function input(){
 const row=(pid,parentPid,createdAtMs,executable,script,args='')=>({pid,parentPid,createdAtMs,executable,commandLine:`"${executable}" "${script}"${args}`});
 return {entryPid:50,leaf:inner+'.r38-865e799b8991.vbs',leafSha256:'a'.repeat(64),observedAtMs:10000,taskEnginePids:[20],processes:[
  row(50,40,9000,'E:/ZGmini/runtime/node.exe',base+'/core-release-entry.mjs',' --publish'),
  {...row(40,30,8000,'C:/Windows/System32/wscript.exe',inner+'.r38-865e799b8991.vbs'),commandLine:`"C:/Windows/System32/wscript.exe" //B //Nologo "${inner}.r38-865e799b8991.vbs"`},
  row(30,20,7000,'C:/Windows/System32/wscript.exe',inner),
  row(20,10,6000,'C:/Windows/System32/wscript.exe',base+'/archive-sidecar-r7/run-original-then-archive.vbs'),
  row(10,1,1000,'C:/Windows/System32/svchost.exe','-k netsvcs'),
 ]};
}
test('binds actual entry→leaf→inner→outer→registered Task engine without publishing commands',()=>{
 const result=projectArchiveOuterInvocation6876(input());
 assert.equal(result.status,'VERIFIED');assert.equal(result.outerPid,20);assert.equal(result.entryPid,50);
 assert.equal(result.outerCreatedAtMs,6000);assert.equal(result.enginePid,20);
 assert.equal(JSON.stringify(result).includes('commandLine'),false);
 assert.equal(JSON.stringify(result).includes('Windows'),false);
});
for(const [name,mutate] of [
 ['unknown engine',x=>x.taskEnginePids=[11]],
 ['missing ancestor',x=>x.processes.splice(2,1)],
 ['PID reuse',x=>x.processes[3].createdAtMs=9500],
 ['future process',x=>x.processes[0].createdAtMs=11000],
 ['extra entry argument',x=>x.processes[0].commandLine+=' --force'],
 ['malformed quoting',x=>x.processes[0].commandLine=x.processes[0].commandLine.replace('node.exe','n"ode.exe')],
 ['adjacent quoted tokens',x=>x.processes[0].commandLine=x.processes[0].commandLine.replace('" "','""')],
 ['different outer script',x=>x.processes[3].commandLine+=' .bak'],
 ['wrong executable',x=>x.processes[3].executable='C:/Windows/SysWOW64/wscript.exe'],
 ['wrong leaf',x=>x.leaf=inner+'.unreviewed.vbs'],
 ['duplicate PID',x=>x.processes.push({...x.processes[0]})],
 ['cyclic ancestry',x=>x.processes[2].parentPid=50],
 ['missing creation time',x=>delete x.processes[2].createdAtMs],
 ['missing leaf digest',x=>delete x.leafSha256],
 ['empty inventory',x=>x.processes=[]],
 ['too many Task instances',x=>x.taskEnginePids=Array(13).fill(10)],
 ])test(`fails closed: ${name}`,()=>{
 const fixture=input();mutate(fixture);
 assert.deepEqual(projectArchiveOuterInvocation6876(fixture),{schema:'ZGMINI_ARCHIVE_OUTER_INVOCATION_V1',status:'UNVERIFIED',code:'ARCHIVE_OUTER_INVOCATION_UNVERIFIED'});
 });
test('accepts equivalent ordinary Windows quoting and separators',()=>{
 const x=input();for(const row of x.processes){row.executable=row.executable.replaceAll('/','\\');row.commandLine=row.commandLine.replaceAll('/','\\');}
 assert.equal(projectArchiveOuterInvocation6876(x).status,'VERIFIED');
});
test('registered Task action requires no SYSTEM service process observation',()=>{
 const x=input();x.processes.pop();
 const proof=projectArchiveOuterInvocation6876(x);assert.equal(proof.status,'VERIFIED');
 assert.equal(proof.engineExecutablePathVerified,true);assert.equal(proof.engineOriginEvidence,'REGISTERED_TASK_ACTION_PID_AND_CREATION');
});
for(const [name,mutate] of [
 ['service parent is not the registered action',x=>x.taskEnginePids=[10]],
 ['different visible action executable',x=>x.processes[3].executable='C:/untrusted/wscript.exe'],
 ['missing action executable',x=>x.processes[3].executable=''],
 ['extra leaf host option',x=>x.processes[1].commandLine=x.processes[1].commandLine.replace('//Nologo','//E:jscript')],
 ])test(`registered action still blocks ${name}`,()=>{
 const x=input();mutate(x);
 assert.equal(projectArchiveOuterInvocation6876(x).status,'UNVERIFIED');
 });
test('malformed input never throws or grants authority',()=>{
 for(const x of [undefined,null,{},[],{processes:[null]},input()]){
  const result=projectArchiveOuterInvocation6876(x);
  assert.equal(Object.hasOwn(result,'effectAuthorized'),false);
 }
});
const hashCompletion=c=>createHash('sha256').update(JSON.stringify(c)).digest('hex');
function sealCompletion(x){
 x.completedSha256=hashCompletion(x.completed);
 x.launchReceipt.archiveRequiredEffects.coreCompletionSha256=x.completedSha256;
 return x;
}
function disposition(){
 const x=input(),proof={...projectArchiveOuterInvocation6876(x)};
 const source='a'.repeat(40),runId='11111111-1111-4111-8111-111111111111',cycle='22222222-2222-4222-8222-222222222222';
 const consumer={pid:60,parentPid:20,createdAtMs:12000,executable:'E:/ZGmini/runtime/node.exe',commandLine:`"E:/ZGmini/runtime/node.exe" "${base}/archive-sidecar-r7/archive-run.mjs" --quiet`};
 const writer={coreCycleId:cycle,source,status:'VERIFIED',mode:'PUBLISH'};
 const effects={...writer,cnnCurrentPublication:{status:'VERIFIED'},cnnObservedArchive:{status:'VERIFIED'},compositeObserved:{status:'UNCHANGED'},compositeObservedPublication:{status:'VERIFIED'}};
 return sealCompletion({launchReceipt:{status:'CHILD_EXIT_OBSERVED',exitCode:0,source,runId,archiveOuterInvocation:proof,archiveRequiredEffects:effects},
  completed:{lane:'core',status:'COMPLETE',publicationExit:0,coreProcessPid:55,coreParentPid:50,coreNodeCreatedAtMs:10001,
   coreCheckoutSourceSha:source,coreCycleId:cycle,coreOriginEvidence:'TASK_ENGINE_WMI_CAPTURED_AT_START',coreOriginCode:'CORE_TASK_ENGINE_CAPTURED_AT_START',
   coreReleaseExecution:{schema:'ZGMINI_CORE_RELEASE_EXECUTION_V1',pid:55,createdAtMs:10001,launcherPid:50,launcherCreatedAtMs:9000,runId,nativeOriginVerified:true,coreRelease:{source}},
   coreResultLineage:{status:'VERIFIED',coreCycleId:cycle,writer}},
  writer:effects,
  consumer,processes:[...x.processes.slice(3),consumer],taskEnginePids:[20],observedAtMs:13000});
}
test('actual WMI second precision is compatible with the exact pinned Native process creation',()=>{
 const code=fs.readFileSync(new URL('./core-origin-wmi.mjs',import.meta.url),'utf8');
 const fn=/function parsedTime\(raw\)\{[\s\S]+?\n \}/.exec(code);assert.ok(fn);
 const parse=vm.runInNewContext('('+fn[0]+')',{Date,String,Number});
 assert.equal(parse('20261218192006.474639+540'),1797589206000);
 const x=disposition();x.completed.coreNodeCreatedAtMs=Math.floor(x.completed.coreReleaseExecution.createdAtMs/1000)*1000;
 sealCompletion(x);
 assert.equal(projectNativeArchiveDisposition6876(x).status,'RETIRED_NATIVE_DUPLICATE');
});
for(const value of [9000,11000,10002,10000.5,null,NaN])test(`origin creation is not an arbitrary tolerance window: ${value}`,()=>{
 const x=disposition();x.completed.coreNodeCreatedAtMs=value;sealCompletion(x);
 assert.equal(projectNativeArchiveDisposition6876(x).code,'ARCHIVE_NATIVE_COMPLETION_NOT_VERIFIED');
});
test('same-second Native pin mutation after parent capture is rejected by exact completed-byte binding',()=>{
 const x=disposition();x.completed.coreNodeCreatedAtMs=10000;sealCompletion(x);
 x.completed.coreReleaseExecution.createdAtMs++;
 x.completedSha256=hashCompletion(x.completed);
 assert.equal(projectNativeArchiveDisposition6876(x).code,'ARCHIVE_CORE_RECEIPT_CHANGED');
});
test('missing, mismatched or rewritten raw completion bytes never gain retirement',()=>{
 for(const value of [undefined,null,'e'.repeat(64),createHash('sha256').update(JSON.stringify(disposition().completed)+'\n').digest('hex')]){
  const x=disposition();x.completedSha256=value;
  assert.equal(projectNativeArchiveDisposition6876(x).code,'ARCHIVE_CORE_RECEIPT_CHANGED');
 }
});
test('closed diagnostic code preserves the real failed predicate and never returns raw errors',()=>{
 const x=disposition();x.launchReceipt.exitCode=1;
 assert.equal(projectNativeArchiveDisposition6876(x).code,'ARCHIVE_NATIVE_LAUNCH_NOT_VERIFIED');
 assert.equal(projectNativeArchiveDisposition6876({completed:{coreReleaseExecution:{}},get launchReceipt(){throw Error('PRIVATE_VALUE');}}).code,'ARCHIVE_NATIVE_INVOCATION_UNVERIFIED');
});
test('Native disposition joins exact live outer process, launcher, Core and feature publication',()=>{
 const x=disposition(),a=projectNativeArchiveDisposition6876(x);
 assert.equal(a.status,'RETIRED_NATIVE_DUPLICATE');assert.equal(a.coreCycleId,x.completed.coreCycleId);
 assert.equal(a.checkedHistoryProduction,'NOT_PRODUCED');assert.equal(a.historicalDataPreserved,true);
 assert.equal(a.providerCalls+a.databaseWrites+a.d1Writes,0);
 // The same immutable proof may yield the same no-data-effect decision again.
 assert.deepEqual(projectNativeArchiveDisposition6876(x),a);
});
test('Native disposition accepts the actual Composite LOCAL_STORED result',()=>{
 const x=disposition();x.writer.compositeObserved={status:'LOCAL_STORED',date:'2026-12-17',points:6};
 assert.equal(projectNativeArchiveDisposition6876(x).status,'RETIRED_NATIVE_DUPLICATE');
});
test('actual SQLite Composite append and unchanged results survive receipt projection and disposition',async t=>{
 const db=localDatabase(':memory:');t.after(()=>db.close());
 await db.exec('CREATE TABLE market_public_snapshots_v1(snapshot_key TEXT PRIMARY KEY,body TEXT NOT NULL,stored_at INTEGER NOT NULL)');
 const now=Date.parse('2026-12-17T20:54:30Z');
 const body={status:'SUCCESS',asOfDate:'2026-12-17',overall:{status:'READY',score:51},domains:Array.from({length:12},(_,i)=>({id:'d'+i,status:'READY',score:50}))};
 await db.prepare("INSERT INTO market_public_snapshots_v1 VALUES('current',?,?)").bind(JSON.stringify(body),now).run();
 for(const expected of ['LOCAL_STORED','UNCHANGED']){
  const actual=await appendCompositeObservedFromCurrent(db,now);assert.equal(actual.status,expected);
  const x=disposition(),w={...x.writer,compositeObserved:actual};
  x.launchReceipt.archiveRequiredEffects=projectArchiveRequiredEffects6876(w,w.source,w.coreCycleId,x.completedSha256);
  assert.equal(x.launchReceipt.archiveRequiredEffects.compositeObserved.status,expected);
  assert.equal(projectNativeArchiveDisposition6876(x).status,'RETIRED_NATIVE_DUPLICATE');
 }
});
for(const status of ['STORED','FAILED','PARTIAL','PENDING',undefined])test(`unknown Composite status remains blocked: ${status}`,()=>{
 const x=disposition(),w={...x.writer,compositeObserved:{status}};
 x.launchReceipt.archiveRequiredEffects=projectArchiveRequiredEffects6876(w,w.source,w.coreCycleId,x.completedSha256);
 assert.equal(x.launchReceipt.archiveRequiredEffects.compositeObserved.status,'UNVERIFIED');
 assert.equal(projectNativeArchiveDisposition6876(x).status,'BLOCKED');
 x.launchReceipt.archiveRequiredEffects.compositeObserved.status=status;
 assert.equal(projectNativeArchiveDisposition6876(x).status,'BLOCKED');
});
test('Native disposition accepts equivalent Windows executable and command separators',()=>{
 const x=disposition();for(const row of x.processes){row.executable=row.executable.replaceAll('/','\\');row.commandLine=row.commandLine.replaceAll('/','\\');}
 assert.equal(projectNativeArchiveDisposition6876(x).status,'RETIRED_NATIVE_DUPLICATE');
});
test('Native consumer binds the same registered action without reading its SYSTEM parent',()=>{
 const x=disposition();x.processes.splice(1,1);
 assert.equal(projectNativeArchiveDisposition6876(x).status,'RETIRED_NATIVE_DUPLICATE');
 x.taskEnginePids=[11];assert.equal(projectNativeArchiveDisposition6876(x).status,'BLOCKED');
});
for(const [name,mutate] of [
 ['old outer PID reused',x=>x.processes[0].createdAtMs++],
 ['another outer invocation',x=>x.launchReceipt.archiveOuterInvocation.outerPid=21],
 ['missing producer proof',x=>delete x.launchReceipt.archiveOuterInvocation],
 ['different launcher',x=>x.completed.coreReleaseExecution.launcherPid++],
 ['reused launcher PID',x=>x.completed.coreReleaseExecution.launcherCreatedAtMs++],
 ['different Core child',x=>x.completed.coreReleaseExecution.pid++],
 ['different source',x=>x.completed.coreCheckoutSourceSha='b'.repeat(40)],
 ['different run',x=>x.launchReceipt.runId='33333333-3333-4333-8333-333333333333'],
 ['failed original exit',x=>x.launchReceipt.exitCode=1],
 ['failed publication',x=>x.completed.publicationExit=1],
 ['missing Task origin',x=>x.completed.coreReleaseExecution.nativeOriginVerified=false],
 ['writer overwritten by another lane',x=>x.writer.coreCycleId='33333333-3333-4333-8333-333333333333'],
 ['CNN current not verified',x=>x.writer.cnnCurrentPublication.status='FAILED'],
 ['CNN history not verified',x=>x.writer.cnnObservedArchive.status='PARTIAL'],
 ['composite not stored',x=>x.writer.compositeObserved.status='FAILED'],
 ['composite publication not verified',x=>x.writer.compositeObservedPublication.status='FAILED'],
 ['consumer changed command',x=>x.consumer.commandLine+=' --force'],
 ['consumer preceded producer',x=>x.consumer.createdAtMs=5000],
 ['unregistered scheduler engine',x=>x.taskEnginePids=[11]],
 ['wrapper hash drift',x=>x.launchReceipt.archiveOuterInvocation.outerSha256='b'.repeat(64)],
 ['missing Native proof is not Legacy proof',x=>delete x.completed.coreReleaseExecution],
 ])test(`Native disposition blocks: ${name}`,()=>{
 const x=disposition();mutate(x);assert.equal(projectNativeArchiveDisposition6876(x).status,'BLOCKED');
 });
test('unrelated business gaps do not become a global retirement gate',()=>{
 const x=disposition();x.completed.status='COMPLETE_WITH_COLLECTION_GAPS';x.completed.coreResultLineage.allBusinessDataVerified=false;
 sealCompletion(x);
 assert.equal(projectNativeArchiveDisposition6876(x).status,'RETIRED_NATIVE_DUPLICATE');
});
test('another lane overwriting shared Writer last-run does not overwrite the attested feature summary',()=>{
 const x=disposition();x.writer={status:'FAILED',source:'b'.repeat(40),coreCycleId:'unrelated'};
 assert.equal(projectNativeArchiveDisposition6876(x).status,'RETIRED_NATIVE_DUPLICATE');
});
test('fixed Windows observer script parses in PowerShell 5.1 without running it',{skip:process.platform!=='win32'},()=>{
 const source=fs.readFileSync(new URL('./core-release-native.mjs',import.meta.url),'utf8');
 const match=/const ps=("(?:[^"\\]|\\.)*");/.exec(source);assert.ok(match);
 const script=JSON.parse(match[1]),encoded=Buffer.from(script,'utf8').toString('base64');
 const code="$s=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($args[0]));$t=$null;$e=$null;[void][Management.Automation.Language.Parser]::ParseInput($s,[ref]$t,[ref]$e);if($e.Count){exit 1};'PARSE_PASS'";
 // Encoded script is parsed only; no Task/COM/process query is executed.
 const invocation=`& { ${code} } '${encoded}'`;
 assert.equal(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',invocation],{encoding:'utf8',windowsHide:true,timeout:15000}).trim(),'PARSE_PASS');
});
