// Minimal read-only observation of saved E1-R5 Writer/display output.
// Deliberately does not open the reference-cache path or verify cache bytes.
import fs from 'node:fs';
import path from 'node:path';
import {
 verifiedEconomicEarningsScore,
 verifiedEconomicEarningsReferenceChart,
} from '../../lib/economic-earnings-stored-display-r4.mjs';
import {EARNINGS_REFERENCE_MODE} from '../../lib/market-score/earnings-e1-r5-reference-history.mjs';

const FILES=Object.freeze({
 writer:'local-writer-last-run.json',
 market:'local-market-result.json',
});
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&
 Number.isFinite(Date.parse(x+'T00:00:00Z'))&&
 new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const validHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validSource=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);

function readLocalJson(base,name,{fileSystem=fs,maxBytes=32*1024*1024}={}){
 const root=fileSystem.realpathSync.native(base);
 const file=path.join(root,name);
 const st=fileSystem.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||
  !Number.isSafeInteger(st.size)||st.size<2||st.size>maxBytes)
  throw Error('EARNINGS_SAVED_EVIDENCE_FILE_UNSAFE');
 const real=fileSystem.realpathSync.native(file);
 const relative=path.relative(root,real);
 if(!relative||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))
  throw Error('EARNINGS_SAVED_EVIDENCE_PATH_UNSAFE');
 const bytes=fileSystem.readFileSync(real);
 if(bytes.length!==st.size)throw Error('EARNINGS_SAVED_EVIDENCE_FILE_CHANGED');
 const value=JSON.parse(bytes.toString('utf8'));
 if(!value||typeof value!=='object'||Array.isArray(value))
  throw Error('EARNINGS_SAVED_EVIDENCE_JSON_INVALID');
 return value;
}

function readLocalJsonExact(file,name,{fileSystem=fs,maxBytes=32*1024*1024}={}){
 if(typeof file!=='string'||!file)throw Error('EARNINGS_SAVED_EVIDENCE_FILE_PATH_INVALID');
 const suffix=('/pc-writer/'+name).toLowerCase();
 const normalized=file.replace(/\\\\/g,'/').toLowerCase();
 if(!normalized.endsWith(suffix))throw Error('EARNINGS_SAVED_EVIDENCE_FILE_PATH_UNEXPECTED');
 const st=fileSystem.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||
  !Number.isSafeInteger(st.size)||st.size<2||st.size>maxBytes)
  throw Error('EARNINGS_SAVED_EVIDENCE_FILE_UNSAFE');
 const real=fileSystem.realpathSync.native(file);
 const realNormalized=real.replace(/\\\\/g,'/').toLowerCase();
 if(!realNormalized.endsWith(suffix))throw Error('EARNINGS_SAVED_EVIDENCE_PATH_ESCAPE');
 const bytes=fileSystem.readFileSync(real);
 if(bytes.length!==st.size)throw Error('EARNINGS_SAVED_EVIDENCE_FILE_CHANGED');
 const value=JSON.parse(bytes.toString('utf8'));
 if(!value||typeof value!=='object'||Array.isArray(value))
  throw Error('EARNINGS_SAVED_EVIDENCE_JSON_INVALID');
 return value;
}

const countKind=(rows,kind)=>rows.filter(row=>row?.kind===kind).length;
const resultUnknown=code=>({
 status:'STATE_UNKNOWN',code,
 currentScoreVerified:false,displayVerified:false,
 cacheRead:'NOT_ATTEMPTED',cacheValid:null,cacheHitIndependentlyVerified:null,
 providerCalls:0,productionWrites:0,d1Writes:0,publicApiVerified:false,
});

export function inspectEarningsSavedWriterDisplay2258({base,writerFile,marketFile,fileSystem=fs}={}){
 const exactFiles=writerFile!==undefined||marketFile!==undefined;
 if(exactFiles&&(typeof writerFile!=='string'||typeof marketFile!=='string'))return resultUnknown('EARNINGS_SAVED_EVIDENCE_FILE_ARGS_INVALID');
 if(!exactFiles&&(typeof base!=='string'||!base))return resultUnknown('EARNINGS_SAVED_EVIDENCE_BASE_INVALID');
 let writer,body;
 try{
  writer=exactFiles?readLocalJsonExact(writerFile,FILES.writer,{fileSystem}):readLocalJson(base,FILES.writer,{fileSystem});
  body=exactFiles?readLocalJsonExact(marketFile,FILES.market,{fileSystem}):readLocalJson(base,FILES.market,{fileSystem});
 }catch{return resultUnknown('EARNINGS_SAVED_WRITER_OR_MARKET_RESULT_UNAVAILABLE');}
 const matches=Array.isArray(body.domains)?body.domains.filter(row=>row?.id==='earnings'):[];
 const domain=matches.length===1?matches[0]:null;
 const currentDate=domain?.indicators?.[0]?.asOfDate;
 const currentScoreVerified=Boolean(
  body.status==='SUCCESS'&&validDate(body.asOfDate)&&validDate(currentDate)&&
  domain?.methodologyVersion==='E1-R5'&&
  verifiedEconomicEarningsScore(domain,body.asOfDate)===domain.score
 );
 if(!currentScoreVerified)return resultUnknown('EARNINGS_SAVED_CURRENT_SCORE_UNVERIFIED');

 const history=domain.earningsReferenceHistory;
 const rows=Array.isArray(history?.points)?history.points:[];
 const chart=verifiedEconomicEarningsReferenceChart(domain,body.asOfDate,domain.score);
 const actualPoints=countKind(rows,'VERIFIED_ACTUAL');
 const referencePoints=countKind(rows,EARNINGS_REFERENCE_MODE);
 const last=rows.at(-1);
 const writerReference=writer.earningsReference;
 const gates={
  writerCompleted:['VERIFIED','VERIFIED_WITH_GAPS'].includes(writer.status)&&writer.mode==='PUBLISH',
  writerReferenceReady:writerReference?.status==='READY'&&
   writerReference.mode===EARNINGS_REFERENCE_MODE,
  writerCountsMatch:writerReference?.points===rows.length&&
   writerReference?.actualPoints===actualPoints&&
   writerReference?.referencePoints===referencePoints,
  displayProvenance:history?.mode===EARNINGS_REFERENCE_MODE&&
   history?.universeMode==='CURRENT_UNIVERSE'&&
   history?.methodologyVersion==='E1-R5'&&
   history?.actualHistoryMode==='VERIFIED_STORED_E1_R5_SNAPSHOTS'&&
   history?.asOf===currentDate&&validHash(history?.sourceFingerprint),
  displayDatesValid:chart.length===rows.length&&rows.length>=365&&rows.length<=400,
  displayLastPoint:last?.date===currentDate&&last?.kind==='VERIFIED_ACTUAL'&&
   typeof last?.score==='number'&&Number.isFinite(last.score)&&last.score>=0&&last.score<=100,
 };
 const displayVerified=Object.values(gates).every(Boolean);
 return {
  status:'OBSERVED',code:'EARNINGS_SAVED_WRITER_DISPLAY_OBSERVED',
  writerAt:typeof writer.at==='string'?writer.at:null,
  writerSource:validSource(writer.source)?writer.source:null,
  writerStatus:writer.status??null,writerMode:writer.mode??null,
  writerReferenceStatus:writerReference?.status??null,
  writerReferenceMode:writerReference?.mode??null,
  writerReportedCacheHit:writerReference?.cacheHit===true,
  writerReportedPoints:Number.isSafeInteger(writerReference?.points)?writerReference.points:null,
  currentDate,currentScoreVerified:true,
  displayMode:history?.mode??null,displayAsOf:history?.asOf??null,
  displayPoints:rows.length,actualPoints,referencePoints,
  lastPointDate:validDate(last?.date)?last.date:null,
  lastPointKind:typeof last?.kind==='string'?last.kind:null,
  verifiedChartPoints:chart.length,displayVerified,gates,
  cacheRead:'NOT_ATTEMPTED',cacheValid:null,cacheHitIndependentlyVerified:null,
  providerCalls:0,productionWrites:0,d1Writes:0,publicApiVerified:false,
 };
}
