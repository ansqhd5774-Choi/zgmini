// Read-only research adapter; no provider calls or operational writes.
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import {readStoredMarketFinalScoreDays} from '../../lib/score-history/d05-final-score-local-readback-r1.mjs';
import {inspectSnapshots} from './market-regime-2525-research.mjs';
const ids=['rates','credit','liquidity','fundFlows','breadth','dollarFx','inflation','employment','growth','consumption','earnings','commodities'];
const day=ms=>new Date(ms).toISOString().slice(0,10);
export async function compareStoredMarketReadback(rows,{now=Date.now()}={}){
 const research=inspectSnapshots(rows);
 const expected=new Map(research.points.filter(p=>p.overall!==null&&ids.every(id=>Number.isFinite(p.domains[id]?.score))).map(p=>[p.storedAt,p]));
 const results=[],errors={};
 for(const row of rows){
  const p=expected.get(row.stored_at);
  try{
   // Isolate each original UTC row so one invalid row cannot mask others.
   // Preserve the canonical query range and all validation in the reader.
   const db={prepare(sql){
    if(sql!=='SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key BETWEEN ? AND ? ORDER BY snapshot_key ASC LIMIT 373')throw Error('UNEXPECTED_READBACK_QUERY');
    return {bind(lower,upper){return {all(){return {results:row.snapshot_key>=lower&&row.snapshot_key<=upper?[row]:[]}}}}};
   }};
   const kst=day(row.stored_at+32400000);
   const read=await readStoredMarketFinalScoreDays(db,{fromDay:kst,toDay:kst,now});
   const actual=new Map(read.points.map(e=>[e.scoreId,e]));
   const checks=p?[...ids,'overall'].map(id=>{
    const e=actual.get('market:'+id),score=id==='overall'?p.overall:p.domains[id].score;
    return {id,match:!!e&&Date.parse(e.calculatedAt)===p.storedAt&&e.score===score};
   }):[];
   results.push({date:row.snapshot_key,storedAt:row.stored_at,kst,expected:!!p,status:read.status,eventCount:read.actualOutputEvents,match:!!p&&checks.every(c=>c.match),checks});
  }catch(e){
   const code=String(e?.message??e);errors[code]=(errors[code]??0)+1;
   results.push({date:row.snapshot_key,storedAt:row.stored_at,expected:!!p,status:'REJECTED',code,match:false});
  }
 }
 return {rows:rows.length,expected:expected.size,matched:results.filter(r=>r.match).length,errors,results,scope:'ROW_ISOLATED_CANONICAL_READBACK_NOT_FULL_RANGE_KST_SELECTION',operationalWrites:0,providerCalls:0};
}
export async function inspectMarketRegimeReadback(base){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
  const rows=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key GLOB '????-??-??' AND snapshot_key BETWEEN '2026-09-30' AND '2026-12-22' ORDER BY snapshot_key ASC LIMIT 370").all();
  return await compareStoredMarketReadback(rows);
 }finally{db.close()}
}

// Explicit bounded UTC coverage audit; no writes and no synthetic observations.
export async function inspectMarketRegimeYearCoverage(base,fromDay,toDay){
 const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 if(!valid(fromDay)||!valid(toDay)||Date.parse(toDay)-Date.parse(fromDay)>366*86400000||fromDay>toDay)throw Error('INVALID_COVERAGE_RANGE');
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
  const rows=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key BETWEEN ? AND ? ORDER BY snapshot_key ASC LIMIT 370").all(fromDay,toDay);
  const audit=inspectSnapshots(rows),readback=await compareStoredMarketReadback(rows);
  const matched=new Set(readback.results.filter(r=>r.match).map(r=>r.date));
  const eligible=audit.points.filter(p=>Number.isFinite(p.leading)&&matched.has(p.date));
  const present=new Set(rows.map(r=>r.snapshot_key)),missing=[];
  for(let t=Date.parse(fromDay);t<=Date.parse(toDay);t+=86400000){const d=day(t);if(!present.has(d))missing.push(d);}
  return {fromDay,toDay,rows:rows.length,first:rows[0]?.snapshot_key??null,last:rows.at(-1)?.snapshot_key??null,coverage:audit.coverage,rejected:audit.rejected,missing,eligibleDates:eligible.map(p=>p.date),ineligibleDates:rows.map(r=>r.snapshot_key).filter(d=>!eligible.some(p=>p.date===d)),matched:readback.matched,operationalWrites:0,providerCalls:0};
 }finally{db.close()}
}

// Bounded read-only annual comparison. Caller supplies the approved D1 client.
export async function compareMarketRegimeAnnualD1(base,remote,core,fromDay,toDay){
 const valid=d=>typeof d==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 if(!valid(fromDay)||!valid(toDay)||fromDay>toDay||Date.parse(toDay)-Date.parse(fromDay)>366*86400000)throw Error('INVALID_COVERAGE_RANGE');
 const sql='SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key BETWEEN ? AND ? ORDER BY snapshot_key ASC LIMIT 370';
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 let local;try{local=db.prepare(sql).all(fromDay,toDay);}finally{db.close();}
 const remoteRows=[];
 for(let t=Date.parse(fromDay);t<=Date.parse(toDay);t+=7*86400000){
  const end=Math.min(t+6*86400000,Date.parse(toDay));
  const response=await remote.query(core,sql,[day(t),day(end)]);
  if(!Array.isArray(response?.results))throw Error('D1_RESULTS_MISSING');
  remoteRows.push(...response.results);
 }
 const a=new Map(local.map(r=>[r.snapshot_key,r])),b=new Map(remoteRows.map(r=>[r.snapshot_key,r]));
 if(a.size!==local.length||b.size!==remoteRows.length)throw Error('DUPLICATE_SNAPSHOT');
 const dates=[...new Set([...a.keys(),...b.keys()])].sort();
 const matched=dates.filter(d=>a.has(d)&&b.has(d)&&a.get(d).stored_at===b.get(d).stored_at&&a.get(d).body===b.get(d).body);
 const audit=inspectSnapshots(remoteRows),readback=await compareStoredMarketReadback(remoteRows);
 const verified=new Set(readback.results.filter(r=>r.match).map(r=>r.date));
 return {fromDay,toDay,localCount:local.length,d1Count:remoteRows.length,matchedDates:matched,localOnly:dates.filter(d=>!b.has(d)),d1Only:dates.filter(d=>!a.has(d)),mismatch:dates.filter(d=>a.has(d)&&b.has(d)&&!matched.includes(d)),d1EligibleDates:audit.points.filter(p=>Number.isFinite(p.leading)&&verified.has(p.date)).map(p=>p.date),operationalWrites:0,d1Writes:0,providerCalls:0};
}
