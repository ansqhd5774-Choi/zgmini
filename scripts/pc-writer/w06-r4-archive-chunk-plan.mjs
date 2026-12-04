// Bounded acquisition plan only. No network, archive mutation or scheduler effect.
import {paidDates} from './marketparquet-paid-store.mjs';
import {planPaidEtfMarketHistory} from './etf-market-fear-greed-stored-r2.mjs';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export function selectR4ArchiveBatch({missingHistory,storedDates,currentMissing,budget}){
 if(!Number.isSafeInteger(budget)||budget<0||budget>40||![missingHistory,storedDates,currentMissing].every(a=>Array.isArray(a)&&a.every((d,i)=>day(d)&&(i===0||d>a[i-1]))))throw Error('R4_ARCHIVE_INPUT');
 const stored=new Set(storedDates),pending=missingHistory.filter(d=>!stored.has(d)),urgent=currentMissing.filter(d=>!stored.has(d));
 // Current production input always wins. One existing budget, no new quota.
 if(urgent.length||!budget||!pending.length)return {status:urgent.length?'CURRENT_WINDOW_PRIORITY':!budget?'BUDGET_EXHAUSTED':'HISTORY_PRESENT_UNVERIFIED',pending:pending.length,selected:0,targetDates:[],maxFiles:0};
 // Newest prior dates first to extend the usable contiguous evaluation interval.
 const selected=pending.slice(-budget);
 return {status:'TARGET_READY_NOT_EXECUTED',pending:pending.length,selected:selected.length,targetDates:selected,start:selected[0],end:selected.at(-1),maxFiles:selected.length,assetTypes:['etf_daily']};
}
function fixtures(){
 const m=['2020-01-02','2020-01-03','2020-01-06'],have=['2020-01-03'],base={missingHistory:m,storedDates:have,currentMissing:[],budget:2},p=selectR4ArchiveBatch(base);
 if(p.targetDates.join(',')!=='2020-01-02,2020-01-06'||p.maxFiles!==2||p.pending!==2)throw Error('R4_ARCHIVE_FIXTURE_1');
 if(selectR4ArchiveBatch({...base,budget:1}).targetDates[0]!=='2020-01-06')throw Error('R4_ARCHIVE_FIXTURE_2');
 if(selectR4ArchiveBatch({...base,budget:0}).selected!==0)throw Error('R4_ARCHIVE_FIXTURE_3');
 if(selectR4ArchiveBatch({...base,currentMissing:['2026-12-02']}).status!=='CURRENT_WINDOW_PRIORITY')throw Error('R4_ARCHIVE_FIXTURE_4');
 if(selectR4ArchiveBatch({...base,storedDates:m}).status!=='HISTORY_PRESENT_UNVERIFIED')throw Error('R4_ARCHIVE_FIXTURE_5');
 let rejected=false;try{selectR4ArchiveBatch({...base,budget:41});}catch{rejected=true;}if(!rejected)throw Error('R4_ARCHIVE_FIXTURE_6');return 6;
}
export function prepareR4ArchiveChunk(base,retained,{throughDate='2026-12-02'}={}){
 const fixtureCount=fixtures();
 if(retained?.status!=='CANDIDATE'||retained.scope!=='RETAINED_5705_DATE_INDEX_NOT_CURRENT_SYMBOL_COVERAGE'||retained.throughDate!==throughDate||retained.publicationAllowed!==false||retained.providerCalls!==0||retained.d1Writes!==0||!Array.isArray(retained.targetChunks))throw Error('R4_ARCHIVE_RETAINED');
 const targets=retained.targetChunks.flatMap(x=>{if(!Array.isArray(x.dates)||x.dates.length!==x.count||x.dates.length>753||x.dates[0]!==x.start||x.dates.at(-1)!==x.end)throw Error('R4_ARCHIVE_CHUNK');return x.dates;});
 if(targets.length!==retained.uniqueMissingDates||targets.some((d,i)=>!day(d)||(i>0&&d<=targets[i-1])))throw Error('R4_ARCHIVE_TARGETS');
 const storedDates=paidDates(base,'etf_daily');
 // Check present-date index now, not only the prior retained snapshot.
 // This is a planning observation; the real collector must use actual Core residual budget.
 const current=planPaidEtfMarketHistory(base,{market:'nasdaq',outputDays:250,store:{paidDates:()=>storedDates}});
 const args={missingHistory:targets,storedDates,currentMissing:current.missingDates};
 return {status:'CANDIDATE',fixtureCount,scope:'ACQUISITION_PREVIEW_ONLY',currentRequired:current.required,currentMissing:current.missingDates.length,currentThrough:current.lastDate,liveIndexCount:storedDates.length,scenarios:[0,10,20,40].map(budget=>({budget,...selectR4ArchiveBatch({...args,budget})})),providerCalls:0,d1Writes:0,publicationAllowed:false,actualCoreResidualBudgetVerified:false,collectionExecuted:false};
}
