
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {runEarningsR5SecCrossFilingAudit as defaultCrossAudit} from "./earnings-r5-sec-cross-filing-audit.mjs";
import {runForwardReadinessR3 as defaultReadiness} from "./earnings-r5-forward-readiness-r3.mjs";
import {runForwardShadowSnapshotR1 as defaultSnapshot} from "./earnings-r5-forward-shadow-snapshot-r1.mjs";
import {runG4PitLedgerR1} from "./earnings-r5-g4-pit-ledger-r1.mjs";

export const E1_R5_FORWARD_PROSPECTIVE_CYCLE_R1_VERSION="E1-R5-FORWARD-PROSPECTIVE-CYCLE-R1";
export const E1_R5_FORWARD_PROSPECTIVE_CYCLE_R1_CONTRACT=Object.freeze({
  researchOnly:true,
  productionActivation:false,
  networkCalls:0,
  dbWrites:0,
  formulaChanged:false,
  weightChanged:false,
  normalizationChanged:false,
  productionBaseline:"E1-R4",
  refreshPolicy:"UTC_DAY_OR_CHANGED_INPUT_OR_VALIDATOR",
  nonBlockingCaller:true,
  g4PitLedger:"E1-R5-G4-PIT-R1",
  g4PitNonBlocking:true,
  g4PitOrder:"BEFORE_HEAVY_SEC_CROSS_AUDIT",
});

const DEFAULT_BASE=process.env.ZGMINI_PC_HOME??path.join(os.homedir(),".zgmini","pc-writer");
const clean=v=>String(v??"").trim();

function parseArgs(argv=process.argv.slice(2)){
  const out={};
  for(const item of argv){
    const m=item.match(/^--([^=]+)=(.*)$/);
    if(m)out[m[1]]=m[2];
  }
  return out;
}
function readJson(file){return JSON.parse(fs.readFileSync(file,"utf8"));}
function ensureDir(dir){fs.mkdirSync(dir,{recursive:true});}
function writeJsonAtomic(file,value){
  ensureDir(path.dirname(file));
  const part=`${file}.${process.pid}.part`;
  fs.writeFileSync(part,JSON.stringify(value,null,2)+"\n","utf8");
  fs.renameSync(part,file);
}
function safeIso(value){
  const ms=Date.parse(clean(value));
  return Number.isFinite(ms)?new Date(ms).toISOString():null;
}
function latestSnapshot(ledger){
  const rows=Array.isArray(ledger?.snapshots)?ledger.snapshots:[];
  return [...rows].filter(x=>safeIso(x?.recordedAt)).sort((a,b)=>Date.parse(a.recordedAt)-Date.parse(b.recordedAt)).at(-1)??null;
}
// Metadata fingerprints avoid loading large SEC JSON into memory just to
// decide whether validation is needed. Include nested file edits, not only
// directory mtime, and keep independent G4/SQLite changes out of SEC's key.
export function prospectiveInputFingerprints({base,now,validatorFingerprint}){
  if(fs.existsSync(base))base=fs.realpathSync.native(base);
  const day=safeIso(now)?.slice(0,10);
  if(!day)throw Error("NOW_INVALID");
  const root=path.join(base,"manual-input","e1-r5");
  const stamp=paths=>{
    const h=createHash("sha256").update(JSON.stringify({day,validatorFingerprint}));
    const visit=file=>{
      let st;try{st=fs.lstatSync(file,{bigint:true});}catch(e){if(e.code!=="ENOENT")throw e;h.update(JSON.stringify([file,"MISSING"]));return;}
      h.update(JSON.stringify([file,String(st.size),String(st.mtimeNs),String(st.ctimeNs)]));
      if(st.isSymbolicLink())throw Error("PROSPECTIVE_INPUT_LINK_UNVERIFIED");
      if(st.isDirectory())for(const name of fs.readdirSync(file).filter(n=>!n.endsWith(".part")&&!n.endsWith(".tmp")).sort())visit(path.join(file,name));
    };
    for(const file of paths)visit(file);
    return h.digest("hex");
  };
  const sec=stamp([path.join(root,"incoming/companyfacts")]),bea=stamp([path.join(root,"incoming/bea-section1-all.xlsx")]),cfo=stamp([path.join(root,"cfo-survey-r1/releases.json")]);
  const growth=stamp([path.join(base,"storage/core.sqlite"),path.join(base,"storage/core.sqlite-wal")]);
  return {day,sec,bea,cfo,heavy:stamp(["sec-guidance-r17/checkpoint.json","sec-guidance-r17/historical-backfill-r1.json","sec-guidance-r17/documents","reports/e1-r5-sec-history-backfill-last.json","cfo-survey-r1/releases.json"].map(p=>path.join(root,p))),
    g4:createHash("sha256").update(JSON.stringify({sec,bea,cfo,growth})).digest("hex")};
}
function prospectiveValidatorFingerprint(){
  const h=createHash("sha256"),seen=new Set();
  const visit=file=>{
    if(seen.has(file))return;seen.add(file);
    const bytes=fs.readFileSync(file);h.update(path.relative(path.dirname(fileURLToPath(import.meta.url)),file).replaceAll('\\','/'));h.update(bytes);
    for(const match of bytes.toString("utf8").matchAll(/\b(?:import|export)\s+(?:[^'";]*?\s+from\s*)?["'](\.[^"']+)["']/g)){
      if(match[1].endsWith(".mjs"))visit(path.resolve(path.dirname(file),match[1]));
    }
  };
  visit(fileURLToPath(import.meta.url));return h.digest("hex");
}
function reusableProcessedInput(previous,inputs,ledger){
  const p=previous?.processedInputs;
  return p?.schema==="E1_R5_PROCESSED_INPUTS_V1"&&p.heavy===inputs.heavy&&p.day===inputs.day&&
    ["SNAPSHOT_STORED","SNAPSHOT_NOOP","NOOP_UNCHANGED"].includes(previous.status)&&
    previous.crossStatus==="PASS"&&["STORED","NOOP"].includes(previous.snapshotStatus)&&
    typeof previous.snapshotId==="string"&&Array.isArray(ledger?.snapshots)&&ledger.snapshots.some(s=>s.snapshotId===previous.snapshotId);
}
function runG4PitNonBlocking({runG4Pit,base,recordedAt,e1,readers={}}){
  try{
    return runG4Pit({base,recordedAt,readers});
  }catch(error){
    return {
      status:"FAILED",
      code:clean(error?.code??error?.message??"G4_PIT_FAILED"),
      snapshot:null,
      snapshotCount:null,
      ledgerFile:path.join(e1,"g4-pit-r1","snapshots.json"),
      networkCalls:0,
      dbWrites:0,
      productionActivation:false,
    };
  }
}
function g4ReportFields(g4Pit){
  return {
    g4PitStatus:g4Pit?.status??null,
    g4PitCode:g4Pit?.code??null,
    g4PitSnapshotId:g4Pit?.snapshot?.snapshotId??null,
    g4PitSnapshotDate:g4Pit?.snapshot?.snapshotDate??null,
    g4PitSnapshotCount:g4Pit?.snapshotCount??null,
    g4PitLedgerFile:g4Pit?.ledgerFile??null,
  };
}

export function evaluateProspectiveRefresh({now=new Date().toISOString(),ledger=null,inputStats=[]}={}){
  const nowIso=safeIso(now);
  if(!nowIso)throw Object.assign(new Error("NOW_INVALID"),{code:"NOW_INVALID"});
  const latest=latestSnapshot(ledger);
  if(!latest)return {refresh:true,reason:"NO_PRIOR_SNAPSHOT",latestSnapshot:null,maxInputMtime:null};

  const latestIso=safeIso(latest.recordedAt);
  const latestMs=Date.parse(latestIso);
  const today=nowIso.slice(0,10);
  const latestDate=clean(latest.snapshotDate)||latestIso.slice(0,10);
  const mtimes=inputStats.map(x=>Date.parse(clean(x?.mtime))).filter(Number.isFinite);
  const maxInputMs=mtimes.length?Math.max(...mtimes):null;

  if(latestDate!==today){
    return {refresh:true,reason:"NEW_UTC_DAY",latestSnapshot:latestIso,maxInputMtime:maxInputMs===null?null:new Date(maxInputMs).toISOString()};
  }
  if(maxInputMs!==null&&maxInputMs>latestMs){
    return {refresh:true,reason:"INPUT_CHANGED_AFTER_LAST_SNAPSHOT",latestSnapshot:latestIso,maxInputMtime:new Date(maxInputMs).toISOString()};
  }
  return {refresh:false,reason:"UNCHANGED_SAME_UTC_DAY",latestSnapshot:latestIso,maxInputMtime:maxInputMs===null?null:new Date(maxInputMs).toISOString()};
}

export function runForwardProspectiveCycleR1({base=DEFAULT_BASE,now=new Date().toISOString(),runG4Pit=runG4PitLedgerR1,
  runEarningsR5SecCrossFilingAudit=defaultCrossAudit,runForwardReadinessR3=defaultReadiness,runForwardShadowSnapshotR1=defaultSnapshot,
  validatorFingerprint=prospectiveValidatorFingerprint()}={}){
  const e1=path.join(base,"manual-input","e1-r5");
  const reports=path.join(e1,"reports");
  const sourceFiles=[
    path.join(e1,"sec-guidance-r17","checkpoint.json"),
    path.join(e1,"sec-guidance-r17","historical-backfill-r1.json"),
    path.join(reports,"e1-r5-sec-history-backfill-last.json"),
    path.join(e1,"cfo-survey-r1","releases.json"),
  ];
  const optionalG4Inputs=[
    path.join(e1,"incoming","companyfacts"),
    path.join(e1,"incoming","bea-section1-all.xlsx"),
  ];
  const missing=sourceFiles.filter(f=>!fs.existsSync(f));
  const ledgerFile=path.join(e1,"forward-shadow-r1","snapshots.json");
  const lastRunFile=path.join(base,"local-earnings-r5-forward-prospective-last-run.json");

  if(missing.length){
    const report={version:E1_R5_FORWARD_PROSPECTIVE_CYCLE_R1_VERSION,at:new Date().toISOString(),status:"INPUT_MISSING",missing,networkCalls:0,dbWrites:0,productionActivation:false};
    writeJsonAtomic(lastRunFile,report);
    return report;
  }

  const ledger=fs.existsSync(ledgerFile)?readJson(ledgerFile):null;
  let previous=null;try{if(fs.statSync(lastRunFile).size<=131072)previous=readJson(lastRunFile);}catch{}
  const inputs=prospectiveInputFingerprints({base,now,validatorFingerprint});
  const reuseHeavy=reusableProcessedInput(previous,inputs,ledger);
  const inputStats=[...sourceFiles,...optionalG4Inputs.filter(fs.existsSync)].map(file=>({file,mtime:fs.statSync(file).mtime.toISOString(),size:fs.statSync(file).size}));
  const decision=reuseHeavy?{refresh:false,reason:"UNCHANGED_PROCESSED_INPUT",validatedAt:previous.processedInputs.validatedAt}:
    previous?.processedInputs?{refresh:true,reason:"INPUT_OR_VALIDATOR_CHANGED"}:evaluateProspectiveRefresh({now,ledger,inputStats});

  if(!decision.refresh&&!reuseHeavy){
    const report={version:E1_R5_FORWARD_PROSPECTIVE_CYCLE_R1_VERSION,at:new Date().toISOString(),status:"NOOP_UNCHANGED",decision,snapshotCount:Array.isArray(ledger?.snapshots)?ledger.snapshots.length:0,ledgerFile,lastRunFile,networkCalls:0,dbWrites:0,productionActivation:false};
    writeJsonAtomic(lastRunFile,report);
    return report;
  }

  // G4 is independent of the heavier SEC cross-filing audit. Persist the current
  // approved PIT state first so a long shadow validation cannot prevent G4 history
  // accumulation after an official/local input change.
  let g4Fields,g4Fingerprint=null,g4Cache=previous?.processedInputs?.g4Cache??{};
  if(previous?.processedInputs?.schema==="E1_R5_PROCESSED_INPUTS_V1"&&previous.processedInputs.g4===inputs.g4&&["STORED","NOOP"].includes(previous.g4PitStatus)){
    g4Fields=Object.fromEntries(Object.entries(previous).filter(([key])=>key.startsWith("g4Pit")));g4Fingerprint=inputs.g4;
  }else{
    const readers={};
    if(g4Cache.sec?.fingerprint===inputs.sec&&g4Cache.sec.S1&&g4Cache.sec.S2)readers.sec=()=>({S1:g4Cache.sec.S1,S2:g4Cache.sec.S2});
    if(g4Cache.bea?.fingerprint===inputs.bea&&g4Cache.bea.S6)readers.s6=()=>g4Cache.bea.S6;
    if(g4Cache.cfo?.fingerprint===inputs.cfo&&g4Cache.cfo.S12B)readers.s12b=()=>g4Cache.cfo.S12B;
    const g4Pit=runG4PitNonBlocking({runG4Pit,base,recordedAt:now,e1,readers});
    g4Fields=g4ReportFields(g4Pit);
    const observed=prospectiveInputFingerprints({base,now,validatorFingerprint});
    if(["STORED","NOOP"].includes(g4Pit.status)){
      if(observed.g4===inputs.g4)g4Fingerprint=inputs.g4;
      const s=g4Pit.snapshot?.state;
      g4Cache={sec:observed.sec===inputs.sec&&s?.S1&&s?.S2?{fingerprint:inputs.sec,S1:s.S1,S2:s.S2}:null,
        bea:observed.bea===inputs.bea&&s?.S6?{fingerprint:inputs.bea,S6:s.S6}:null,
        cfo:observed.cfo===inputs.cfo&&s?.S12B?{fingerprint:inputs.cfo,S12B:s.S12B}:null};
    }else g4Cache={};
  }
  if(reuseHeavy){
    const report={...previous,...g4Fields,at:new Date().toISOString(),status:"NOOP_UNCHANGED",decision,
      processedInputs:{...previous.processedInputs,g4:g4Fingerprint,g4Cache},heavyValidationReused:true,networkCalls:0,dbWrites:0,productionActivation:false};
    writeJsonAtomic(lastRunFile,report);return report;
  }

  const cross=runEarningsR5SecCrossFilingAudit({base,asOf:now});
  if(cross.report.status!=="PASS"){
    const report={version:E1_R5_FORWARD_PROSPECTIVE_CYCLE_R1_VERSION,at:new Date().toISOString(),status:"CROSS_AUDIT_NOT_READY",decision,crossStatus:cross.report.status,crossReason:cross.report.reason??null,...g4Fields,networkCalls:0,dbWrites:0,productionActivation:false};
    writeJsonAtomic(lastRunFile,report);
    return report;
  }

  const readiness=runForwardReadinessR3({base,asOf:now});
  if(readiness.report.rawComponentsReady!==true){
    const report={version:E1_R5_FORWARD_PROSPECTIVE_CYCLE_R1_VERSION,at:new Date().toISOString(),status:"READINESS_NOT_READY",decision,readinessStatus:readiness.report.status,...g4Fields,networkCalls:0,dbWrites:0,productionActivation:false};
    writeJsonAtomic(lastRunFile,report);
    return report;
  }

  const snapshot=runForwardShadowSnapshotR1({base,recordedAt:now});
  const report={
    version:E1_R5_FORWARD_PROSPECTIVE_CYCLE_R1_VERSION,
    at:new Date().toISOString(),
    status:snapshot.status==="STORED"?"SNAPSHOT_STORED":"SNAPSHOT_NOOP",
    decision,
    crossStatus:cross.report.status,
    readinessStatus:readiness.report.status,
    snapshotStatus:snapshot.status,
    snapshotId:snapshot.snapshot.snapshotId,
    snapshotDate:snapshot.snapshot.snapshotDate,
    snapshotCount:snapshot.snapshotCount,
    checkpoint:snapshot.snapshot.checkpoint,
    ledgerFile:snapshot.ledgerFile,
    ...g4Fields,
    lastRunFile,
    networkCalls:0,
    dbWrites:0,
    productionActivation:false,
  };
  const after=prospectiveInputFingerprints({base,now,validatorFingerprint});
  if(["STORED","NOOP"].includes(snapshot.status)&&after.heavy===inputs.heavy){
    report.processedInputs={schema:"E1_R5_PROCESSED_INPUTS_V1",day:inputs.day,heavy:inputs.heavy,g4:g4Fingerprint,g4Cache,validatedAt:now};
  }
  writeJsonAtomic(lastRunFile,report);
  return report;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const cli=parseArgs();
  try{
    const report=runForwardProspectiveCycleR1({base:cli.base?path.resolve(cli.base):undefined,now:cli.now??undefined});
    console.log(JSON.stringify(report));
  }catch(error){
    const code=String(error?.code??error?.message??"FORWARD_PROSPECTIVE_CYCLE_R1_FAILED");
    console.log(JSON.stringify({status:"FAILED",code,networkCalls:0,dbWrites:0,productionActivation:false}));
    process.exitCode=1;
  }
}
