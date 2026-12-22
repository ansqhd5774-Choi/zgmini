// Read-only source-specific receipts for collectors that do not use the shared
// market job clock. Never fetch, renew a source timestamp, or publish raw data.
import fs from 'node:fs';import path from 'node:path';import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import {readEarningsApiPrivateProjection} from '../../lib/earnings-api-private-projection.mjs';
import {readPaidProjection,paidDates} from './marketparquet-paid-store.mjs';
import {latestCompletedBreadthSession as latestCompletedSession} from '../../lib/market-score/breadth-b1-r3-freshness-calendar.mjs';
import {releasePlanForGroup} from '../../lib/market-score/employment-r6-scheduler.mjs';
import {EMPLOYMENT_R6_GROUPS} from '../../lib/market-score/employment-r6-contract.mjs';
import {calculateConsumptionR65} from '../../lib/market-score/consumption-r65.mjs';
import {readGrowthR2ChartHistory,normalizeGrowthR2StoreRow} from '../../lib/market-score/growth-r2-d1-store-r1.mjs';
import {readGrowthR2VerifiedBfsForwardMonth} from '../../lib/market-score/growth-r2-bfs-forward-proof.mjs';
import {normalizeBls8WithLastGood,BLS8_IDS} from './inflation-causal-bls8.mjs';
import {reconstructPitUniverses} from '../../lib/market-score/sp500-pit-universe-r1.mjs';
import {latestMatureFrame} from '../../lib/market-score/sec-earnings-e1-r2-provider.mjs';
import {REALTIME_QUARTER_LAG_DAYS,previousQuarterFrame} from '../../lib/market-score/sec-earnings-e1-r4-provider.mjs';
import {buildEarningsE1R4} from '../../lib/market-score/earnings-e1-r4.mjs';
import {PUBLIC_DISPLAY_MAX_AGE_MS} from '../../worker/public-display-freshness.mjs';
import {validMarketJobProviders} from './collection-events.mjs';
import {readSupplyProviderProofs} from './supply-r10-extra-authenticated.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export const CONSUMPTION_TRANSIENT_HTTP_FAILURE_THRESHOLD=4;
const TRANSIENT_HTTP_STATUSES=new Set(['429','500','502','503','504','NETWORK_ERROR','TIMEOUT','ABORTED']);
const positiveStatusEntries=statuses=>(statuses&&typeof statuses==='object'&&!Array.isArray(statuses))?Object.entries(statuses).filter(([,n])=>Number.isSafeInteger(n)&&n>0):[];
const isOkStatus=code=>/^2\d\d$/.test(code)||code==='304';
const isTransientStatuses=statuses=>{const e=positiveStatusEntries(statuses);return e.length>0&&e.some(([k])=>TRANSIENT_HTTP_STATUSES.has(k))&&e.every(([k])=>isOkStatus(k)||TRANSIENT_HTTP_STATUSES.has(k));};
const isAllOkStatuses=statuses=>{const e=positiveStatusEntries(statuses);return e.length>0&&e.every(([k])=>isOkStatus(k));};
const decode=x=>JSON.parse(x.startsWith('gzip:')?gunzipSync(Buffer.from(x.slice(5),'base64'),{maxOutputLength:32000000}).toString('utf8'):x);
const stamp=x=>typeof x==='number'?x:Date.parse(x??'');
function json(home,name){try{const f=path.join(home,name),s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size>16000000)return null;const bytes=fs.readFileSync(f),after=fs.statSync(f);return s.size===after.size&&s.mtimeMs===after.mtimeMs?JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,'')):null;}catch{return null;}}
// Connection evidence follows the exact downloaded anchor consumed by the theme,
// independently of whether a newer market session has already closed.
// Both successful publisher paths verify the D1 readback. A newly applied CAS
// must also carry the producer's exact one-write receipt and body digest.
export function verifiedPaidReceipt(receipt){
 return receipt?.status==='UNCHANGED_READBACK_VERIFIED'||
  (receipt?.status==='D1_CAS_READBACK_VERIFIED'&&receipt.d1Writes===1&&typeof receipt.bodySha256==='string'&&/^[a-f0-9]{64}$/.test(receipt.bodySha256));
}
export function verifiedPaidDownloadAnchor(home,theme,now,{dates=paidDates,projection=readPaidProjection}={}){
 const anchor=theme?.sourceLatestDate,at=theme?.storedAt;
 if(!verifiedPaidReceipt(theme)||theme.provider!=='MARKETPARQUET_PAID'||!/^\d{4}-\d{2}-\d{2}$/.test(anchor??'')||theme.confirmedDate!==anchor||!Number.isSafeInteger(at)||at>now||now-at>=4*86400000||!Array.isArray(theme.expectedIds)||!theme.expectedIds.length||!theme.expectedIds.every(id=>theme.readyIds?.includes(id))||theme.pendingIds?.length)return null;
 try{for(const type of ['stock_daily','etf_daily']){if(dates(home,type).at(-1)!==anchor)return null;const rows=projection(home,type,anchor);if(!Array.isArray(rows)||!rows.length)return null;}return at;}catch{return null;}
}
export async function readStoredProviderProofs(core,home,now=Date.now(),{events=[]}={}){
 const roles=[],conclusions=[],retirements=[];
 const supply=readSupplyProviderProofs(home,now);roles.push(...supply.roles);retirements.push(...supply.retirements);
 const add=(host,method,role,at,ttl,verdict='NORMAL',code='STORED_LINEAGE_VERIFIED')=>{
  at=stamp(at);if(!Number.isSafeInteger(at)||at<=0||at>now||now-at>ttl)return;
  roles.push({host,method,role,at,validFor:ttl,verdict,verified:verdict==='NORMAL'});
  conclusions.push({host,method,role,verdict,code});
 };
 const one=async(sql,args=[])=>core.prepare(sql).bind(...args).first();
 const all=async(sql,args=[])=>((await core.prepare(sql).bind(...args).all())?.results??[]);
 const readInput=async key=>{const r=await one("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='input' AND feed_key=? AND snapshot_key='current'",[key]);return r?{body:decode(r.body),storedAt:r.stored_at}:null;};
 const session=latestCompletedSession(new Date(now));
 // Existing R30 contract verifies every dated raw snapshot and exact NY window.
 try{const state=await readInput('release-calendar:earnings-api:status');const p=await readEarningsApiPrivateProjection({store:{readInput},sourceState:state?.body,now});if(p.status==='READY_PRIVATE')add('api.earningsapi.com','API','earnings-calendar',p.checkedAt,36*3600000);}catch{}
 // A skipped refresh does not erase a validated stored financial quarter.
 // Use the same existing display-evidence retention as other shared job roles;
 // the collector's six-hour refresh cadence is not calculation invalidity.
 // The existing store initializes DDL even from its getters; fixed SELECTs
 // deliberately avoid those getters while reusing the pure score validator.
 try{const asOf=new Date(now).toISOString().slice(0,10),rtFrame=latestMatureFrame(asOf,{lagDays:REALTIME_QUARTER_LAG_DAYS});
  for(const frame of [rtFrame,previousQuarterFrame(rtFrame)].filter(Boolean)){
   const [row,facts,r]=await Promise.all([
    one('SELECT body_json,security_count,wikipedia_revision_id FROM market_score_earnings_e1_r3_universe_v1 WHERE period_end=?',[frame.end]),
    all('SELECT cik,metric,value FROM market_score_earnings_e1_r3_current_v1 WHERE period_end=?',[frame.end]),
    one("SELECT status,completed_at FROM market_score_earnings_e1_r3_runs_v1 WHERE period_end=? AND status='SUCCESS' ORDER BY completed_at DESC LIMIT 1",[frame.end])]);
   if(!row)continue;
   const u={...JSON.parse(row.body_json),securityCount:row.security_count,wikipediaRevisionId:row.wikipedia_revision_id};
   if(r?.status==='SUCCESS'&&now-stamp(r.completed_at)<PUBLIC_DISPLAY_MAX_AGE_MS&&/^\d+$/.test(String(u.wikipediaRevisionId??''))){
    const map=new Map(facts.map(x=>[x.cik+'|'+x.metric,x.value]));
    const issuerRows=u.members.map(m=>({cik:m.cik,ticker:m.ticker,name:m.name,...Object.fromEntries(['epsGrowth','revenueGrowth','operatingMargin'].map(k=>[k,map.get(m.cik+'|'+k)??null]))}));
    const result=buildEarningsE1R4({asOfDate:asOf,financialPeriodEnd:frame.end,issuerRows,retrievedAt:r.completed_at,universeMeta:{securityCount:u.securityCount,validCikSecurityCount:u.members.length,uniqueIssuerCount:u.members.length,wikipediaRevisionId:u.wikipediaRevisionId}});
    if(result.status==='READY'){for(const [host,role] of [['data.sec.gov','earnings'],['en.wikipedia.org','earnings-universe']])add(host,'API',role,r.completed_at,PUBLIC_DISPLAY_MAX_AGE_MS);break;}
   }
  }
 }catch{}
 // Verify actual paid bytes, projection hashes and rows for the current session.
 // Listing a file or trusting the scheduler's exit code is insufficient.
 const paidDownloadAt=verifiedPaidDownloadAnchor(home,json(home,'marketparquet-paid/theme-last-run.json'),now);
 if(paidDownloadAt!==null)add('marketparquet.com','HTTP','paid-raw-download',paidDownloadAt,4*86400000);
 // Independent Korea collection uses History DB, not the US Core job row.
 // The verified calculator result must match stored rows and daily series.
 let history;
 try{const file=path.join(home,'storage','history.sqlite');if(!fs.existsSync(file))throw Error('HISTORY_ABSENT');history=new DatabaseSync(file,{readOnly:true});
  const r=history.prepare("SELECT date,rows_stored,krx_request_count,bok_request_count,fetched_at FROM kfg_rev7_market_dates WHERE status='COMPLETE' ORDER BY date DESC LIMIT 1").get();
  const result=json(home,'korea-inputs/result.json');
  if(r&&result?.status==='READY'&&result.observationDate===r.date&&Number.isFinite(result.score)&&r.krx_request_count>0&&r.bok_request_count>0&&
   history.prepare('SELECT COUNT(*) AS n FROM kfg_rev7_kospi_rows WHERE date=?').get(r.date).n===r.rows_stored&&r.rows_stored>0&&
   history.prepare('SELECT COUNT(*) AS n FROM kfg_rev7_daily_series WHERE date=?').get(r.date).n===1)
   for(const host of ['data-dbg.krx.co.kr','ecos.bok.or.kr'])add(host,'API','korea',r.fetched_at,4*86400000);
 }catch{}finally{history?.close();}
 // Membership acquisition is not a price-session freshness test. Authenticate
 // the actually consumed universe and its recent retrieval/success receipt.
 let verifiedUniverseDate=null,verifiedUniverseHash=null;
 try{const u=await one('SELECT trade_date,members_json,member_count,provenance_json,retrieved_at FROM market_score_breadth_b1_r3_universe_v1 ORDER BY trade_date DESC LIMIT 1');
  const p=JSON.parse(u.provenance_json),members=JSON.parse(u.members_json);
  const r=await one("SELECT status,coverage,completed_at,started_at,detail_json FROM market_score_breadth_b1_r3_runs_v1 WHERE trade_date=? AND status='SUCCESS' ORDER BY completed_at DESC LIMIT 1",[u.trade_date]);
  const retrieved=stamp(u.retrieved_at),completed=stamp(r?.completed_at);
  if(/^\d{4}-\d{2}-\d{2}$/.test(u.trade_date)&&u.trade_date<=session&&new URL(p.sourceUrl).hostname==='raw.githubusercontent.com'&&Array.isArray(members)&&members.length>0&&new Set(members).size===u.member_count&&r?.coverage>=.98&&
   Number.isSafeInteger(retrieved)&&retrieved>0&&retrieved<=completed&&completed<=now&&now-retrieved<=4*86400000){
   add('raw.githubusercontent.com','HTTP','breadth-universe',retrieved,4*86400000);
   verifiedUniverseDate=u.trade_date;
   verifiedUniverseHash=hash([...members].sort());
   // A later SKIPPED scheduler entry does not erase the completed catalogue
   // validation and persisted universe. This proves the IEX catalogue role,
   // not that retained price rows were downloaded from IEX.
   let detail;try{detail=JSON.parse(r.detail_json);}catch{}
   const catalogueAt=stamp(p.catalogueUpdated),started=stamp(r.started_at);
   if(p.methodology==='B1-R3-IEX-HIST-R1'&&detail?.sourceMode==='IEX_HIST_FALLBACK'&&detail.catalogueUpdated===p.catalogueUpdated&&Number.isSafeInteger(catalogueAt)&&catalogueAt<=retrieved&&Number.isSafeInteger(started)&&started<=retrieved&&retrieved<=completed)
    add('bars.sophostechne.com','HTTP','breadth-bars',retrieved,4*86400000,'NORMAL','IEX_CATALOGUE_STORED_RUN_VERIFIED');
   else if(p.methodology==='B1-R7-MARKETPARQUET-PRIMARY-R1'&&detail?.sourceMode==='MARKETPARQUET_PRIMARY'&&Number.isSafeInteger(started)&&started<=retrieved&&retrieved<=completed)
    retirements.push({host:'bars.sophostechne.com',method:'HTTP',retirementReason:'REPLACED',retiredAt:completed,retirementVerified:true});
  }
 }catch{}
 // A PARTIAL shared consumption job does not imply BEA acquisition failed.
 // Check the original staged batch hash before isolating the missing factors.
 // Match the existing consumption reader's seven-day stored-input retention,
 // not the collector's 24-hour reuse window. Preserve acquisition clocks.
 // A newer unsuccessful shared job cannot authenticate older source evidence.
 try{const r=await one("SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE 'consumption-r5-pending:%' ORDER BY stored_at DESC LIMIT 1");
  const b=decode(r.body),{sourceVersion,...payload}=b,at=payload.collectionEvidence?.acquiredAt;
  const job=await one("SELECT finished_at,status FROM market_collection_jobs_v1 WHERE job='consumption'");
  const ttl=7*86400000;
  const unsuccessful=status=>!['COMPLETE','PARTIAL','SKIPPED','RUNNING'].includes(status);
  const failedHosts=new Set();
  const transientCounts=new Map([['apps.bea.gov',0],['api.stlouisfed.org',0]]);
  const both=()=>{failedHosts.add('api.stlouisfed.org');failedHosts.add('apps.bea.gov');};
  const failures=events.filter(e=>e.job==='consumption'&&stamp(e.at)>r.stored_at&&stamp(e.at)<=now&&unsuccessful(e.status)).sort((a,b)=>stamp(a.at)-stamp(b.at));
  for(const e of failures){
   // The shared collector preserves the first failed group. Isolate a host when
   // the other host was unattempted OR had only HTTP 2xx/304 responses during a
   // transient HTTP failure; apply a 4-run grace threshold before escalating.
   const m=/^R5_GROUP_(RELEASE|PCE|INCOME|EMPLOYMENTRATIO|PRIVATEEMPLOYMENT|WEEKLYEARNINGS|CPI|CONSUMERDEBTSERVICE|CONSUMERDELINQUENCY)_(.+)$/.exec(e.reason??'');
   const host=m&&(['PCE','INCOME'].includes(m[1])?'apps.bea.gov':'api.stlouisfed.org');
   const other=host==='apps.bea.gov'?'api.stlouisfed.org':'apps.bea.gov';
   const scoped=Object.hasOwn(e,'jobStartedAt');
   const validScope=!scoped||(Number.isSafeInteger(e.jobStartedAt)&&e.jobStartedAt>0&&e.jobStartedAt<=stamp(e.at)&&validMarketJobProviders(e.jobProviders));
   const provMap=scoped?e.jobProviders:e.providers;
   const hostProv=host?provMap?.[host]:null,otherProv=host?provMap?.[other]:null;
   const hostTransient=m?.[2]==='PROVIDER_HTTP'&&hostProv?.requests>0&&isTransientStatuses(hostProv.statuses);
   const otherUnattempted=!(otherProv?.requests>0);
   const otherAllOk=otherProv?.requests>0&&isAllOkStatuses(otherProv.statuses);
   if(host&&validScope&&(otherUnattempted||(hostTransient&&otherAllOk))){
    if(hostTransient)transientCounts.set(host,(transientCounts.get(host)??0)+1);
    else failedHosts.add(host);
   }else both();
  }
  for(const [h,count] of transientCounts)if(count>=CONSUMPTION_TRANSIENT_HTTP_FAILURE_THRESHOLD)failedHosts.add(h);
  if(job&&Number.isSafeInteger(job.finished_at)&&job.finished_at>r.stored_at&&job.finished_at<=now&&unsuccessful(job.status)&&
   !failures.some(e=>Object.hasOwn(e,'jobStartedAt')?e.jobStartedAt===job.finished_at&&stamp(e.at)>=e.jobStartedAt:Math.abs(stamp(e.at)-job.finished_at)<=60000))both();
  const groups=['release','pce','income','employmentRatio','privateEmployment','weeklyEarnings','cpi','consumerDebtService','consumerDelinquency'];
  if(sourceVersion==='CONSUMPTION_R5:'+hash(payload)&&payload.collectionEvidence?.version==='CONSUMPTION_R5_STAGE_V1'&&Number.isSafeInteger(r.stored_at)&&r.stored_at<=now&&Object.keys(at??{}).length===groups.length&&groups.every(k=>Number.isSafeInteger(at?.[k])&&at[k]>0&&at[k]<=r.stored_at&&r.stored_at-at[k]<86400000&&now-at[k]<=ttl)){
   const result=calculateConsumptionR65(b,{asOfDate:new Date(now).toISOString().slice(0,10)});
   const bea=['realPce','realGoods','realServices','realIncome','savingRate','population',...(b.categoryIds??[])];
   const beaGrace=transientCounts.get('apps.bea.gov')??0;
   const fredGrace=transientCounts.get('api.stlouisfed.org')??0;
   const graceCode=(count,fallback)=>count>0?`TRANSIENT_HTTP_GRACE_${count}_OF_${CONSUMPTION_TRANSIENT_HTTP_FAILURE_THRESHOLD}`:fallback;
   if(!failedHosts.has('apps.bea.gov')&&bea.length>=22&&bea.every(k=>Array.isArray(b.series[k])&&b.series[k].length>=120&&b.series[k].every(x=>Number.isFinite(x.value))))add('apps.bea.gov','API','consumption',Math.min(at.pce,at.income),ttl,'NORMAL',graceCode(beaGrace,'STORED_LINEAGE_VERIFIED'));
   if(!failedHosts.has('api.stlouisfed.org')&&result.status==='READY')add('api.stlouisfed.org','API','consumption',Math.min(...groups.map(k=>at[k])),ttl,'NORMAL',graceCode(fredGrace,'STORED_LINEAGE_VERIFIED'));
   else if(!failedHosts.has('api.stlouisfed.org')&&result.status==='PARTIAL'&&result.missingFactors?.length&&result.missingFactors.every(k=>['employment','payroll'].includes(k))&&
    b.series.realPce.at(-1)?.observationDate==='2026-10-01'&&['employmentRatio','cpi'].every(k=>b.series[k]?.some(x=>x.observationDate==='2025-10-01'&&x.value===null))&&
    ['employmentRatio','cpi','realPayroll'].every(k=>b.series[k]?.filter(x=>x.observationDate<='2026-10-01').every(x=>Number.isFinite(x.value)||(x.observationDate==='2025-10-01'&&x.value===null))))
    // Official shutdown non-publication is a verified source condition, not a
    // connection or collector fault. Keep calculation PARTIAL in its own data.
    add('api.stlouisfed.org','API','consumption',Math.min(...groups.map(k=>at[k])),ttl,'NORMAL',graceCode(fredGrace,'OFFICIAL_OCT2025_CPS_CPI_NOT_PUBLISHED'));
  }
 }catch{}
 // R6 BLS groups have release-scoped successful durable runs. A later SKIPPED
 // generic employment job does not erase that independent release receipt.
 try{const groups=Object.keys(EMPLOYMENT_R6_GROUPS).filter(k=>k.startsWith('BLS_')),runs=[];
  for(const group of groups){const r=await one("SELECT status,completed_at,collected_rows,rejected_count,detail_json FROM market_score_employment_r4_shadow_runs_v1 WHERE provider=? AND json_extract(detail_json,'$.mode')='RELEASE' ORDER BY completed_at DESC LIMIT 1",['EMPLOYMENT_R6_'+group]);
   const b=JSON.parse(r.detail_json);if(r.collected_rows<=0||r.rejected_count!==0||b.missingSeries?.length||releasePlanForGroup(group,{now:new Date(now),latestRun:r}).status!=='RELEASE_ALREADY_STORED')throw Error('BLS_RELEASE_NOT_VERIFIED');runs.push(r);
  }
  if(runs.length===groups.length){const at=Math.min(...runs.map(r=>stamp(r.completed_at)));add('api.bls.gov','API','employment',at,now-at+15*60000);}
 }catch{}
 // Reflect the latest actual DOL outcome, including a precise non-transport
 // failure. This prevents a PDF/parser failure being concealed as UNKNOWN.
 try{const r=await one("SELECT status,completed_at,collected_rows,rejected_count,failure_code,detail_json FROM market_score_employment_r4_shadow_runs_v1 WHERE provider='EMPLOYMENT_R6_DOL_UI_WEEKLY_CLAIMS' AND json_extract(detail_json,'$.mode')='RELEASE' ORDER BY completed_at DESC LIMIT 1");
  const b=JSON.parse(r.detail_json);if(r.status==='SUCCESS'&&r.collected_rows>0&&r.rejected_count===0&&b.nationalResponseEvidence?.parsedNationalSeriesCount===4&&!b.missingSeries?.length)add('oui.doleta.gov','HTTP','employment',r.completed_at,8*86400000);
  else if(['PARTIAL','FAIL'].includes(r.status)&&/^[A-Z][A-Z0-9_]+$/.test(r.failure_code??''))add('oui.doleta.gov','HTTP','employment',r.completed_at,86400000,r.status==='FAIL'?'FAILED':'PARTIAL',r.failure_code);
 }catch{}
 // The monthly CSV is intentionally cached until a stored official forward
 // release proves a newer month. Verify those records, not their file age.
 try{const date=new Date(now).toISOString().slice(0,10),proof=await readGrowthR2VerifiedBfsForwardMonth(core,{asOf:date});
  const chart=(await readGrowthR2ChartHistory(core,{initializeSchema:false})).filter(r=>['G060','G061','G062'].includes(r.candidateId)&&r.provider==='Census BFS Monthly CSV');
  if(proof.status==='VERIFIED_STORED_FORWARD'){
   for(const id of ['G060','G061','G062']){const rows=chart.filter(r=>r.candidateId===id);if(rows.length<16||!rows.some(r=>r.observationDate===proof.latestMonth))throw Error('BFS_CHART_INCOMPLETE');
    for(const row of rows){const {recordHash,...rest}=row;if(!/^[a-f0-9]{64}$/.test(row.sourceHash??'')||(await normalizeGrowthR2StoreRow(rest)).recordHash!==recordHash)throw Error('BFS_CHART_HASH');}
   }
   const at=Math.max(...chart.map(r=>stamp(r.retrievedAt)));add('cdn.www.census.gov','HTTP','growth-history',at,now-at+15*60000);
  }
 }catch{}
 // Published-release checkpoint, raw BLS series and stored values must agree.
 // A release suppressed by a planner defect is explicitly PARTIAL until fixed.
 try{const row=await one("SELECT body FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key='release-calendar' AND snapshot_key='current'");
  const calendar=decode(row.body),doc=json(home,'inflation-causal-r1/bls-ppi8.json'),checkpoint=json(home,'inflation-causal-r1/recurring-checkpoint-r1.json');
  const today=new Date(now).toISOString().slice(0,10),release=(calendar.events??[]).filter(e=>e.source==='bls'&&e.id==='ppi'&&e.date<today).map(e=>e.date).sort().at(-1);
  const raw=normalizeBls8WithLastGood({status:'REQUEST_SUCCEEDED',Results:{series:doc.providerRawSeries}},doc);
  if(doc.schemaVersion===1&&doc.provider==='BLS'&&doc.ids.join('|')===BLS8_IDS.join('|')&&BLS8_IDS.every(id=>raw[id].every(r=>doc.series[id]?.some(s=>s.date===r.date&&s.value===r.value)))){
   const at=stamp(doc.sourceStoredAt),quarantined=raw.quarantinedSeries.length>0,done=release&&checkpoint?.processed?.bls8===release&&!quarantined;
   add('api.bls.gov','API','inflation',at,now-at+15*60000,done?'NORMAL':'PARTIAL',done?'BLS_RAW_STORED_RELEASE_VERIFIED':quarantined?'BLS_SERIES_QUARANTINED_LAST_GOOD_PRESERVED':'DUE_PPI_RELEASE_NOT_COLLECTED');
  }
 }catch{}
 // The PIT universe is a functional output in its own right. A separate
 // prospective-return benchmark failure must not be labelled S&P transport.
 try{const pit=json(home,'local-breadth-r7-pit-universe.json'),report=json(home,'local-breadth-r7-pit-universe-last-run.json');
  if(verifiedUniverseDate&&pit?.status==='READY'&&report?.status==='READY'&&report.currentDate===verifiedUniverseDate&&pit.currentDate===verifiedUniverseDate&&pit.last===verifiedUniverseDate&&pit.membershipLookAheadSafe===true&&pit.currentUniverseSurvivorshipBiasRemoved===true&&Array.isArray(pit.releaseAudit)&&pit.releaseAudit.length&&pit.releaseAudit.every(x=>new URL(x.url).hostname==='press.spglobal.com')){
   const digest=hash(pit.events.map(({effectiveDate,action,ticker,sourceUrl,releaseDate})=>({effectiveDate,action,ticker,sourceUrl,releaseDate})));
   const current=pit.universes.find(x=>x.tradeDate===verifiedUniverseDate)?.members;
   const rebuilt=reconstructPitUniverses({currentMembers:current,currentDate:verifiedUniverseDate,targetDates:pit.universes.map(x=>x.tradeDate),events:pit.events});
   const anchorVerified=pit.currentAnchorReconciled===true?(Number.isSafeInteger(pit.currentAnchorRepairCount)&&pit.currentAnchorRepairCount>0&&pit.sourceCurrentMemberHash===verifiedUniverseHash):(pit.currentMemberHash===verifiedUniverseHash);
   if(digest===pit.eventDigest&&anchorVerified&&hash([...current].sort())===pit.currentMemberHash&&!rebuilt.anomalies.length&&hash(rebuilt.universes)===hash(pit.universes))add('press.spglobal.com','HTTP','pit-universe',report.completedAt,4*86400000);
  }
 }catch{}
 return {roles,conclusions,retirements};
}
