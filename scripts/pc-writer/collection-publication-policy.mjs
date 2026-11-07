// Collection transport failure is not a calculation verdict. The publisher still
// enforces source approval, input validity, freshness, leases and read-back.
// The synchronous child receipt belongs to this invocation, not the shared
// last-success file (which may belong to another cycle or lane).
export function currentCollectionReceipt(child,{cycleId,lane,startedAt,finishedAt}={}){
 const unknown={status:'COLLECTION_OUTCOME_UNKNOWN'};
 if(child?.error||child?.signal||!Number.isInteger(child?.status)||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(cycleId??'')||
    !['core','korea'].includes(lane)||!Number.isFinite(startedAt)||!Number.isFinite(finishedAt)||finishedAt<startedAt)return unknown;
 let receipt;
 try{
  const output=Buffer.isBuffer(child.stdout)?child.stdout.toString('utf8'):child.stdout;
  if(typeof output!=='string'||Buffer.byteLength(output)>2_000_000)return unknown;
  receipt=JSON.parse(output.trim().split(/\r?\n/).at(-1));
 }catch{return unknown;}
 const at=Date.parse(receipt?.at);
 if(receipt?.coreCycleId!==cycleId||receipt?.lane!==lane||
    !Number.isFinite(at)||at<startedAt||at>finishedAt||
    typeof receipt?.status!=='string'||!/^[A-Z][A-Z0-9_]{0,79}$/.test(receipt.status))return unknown;
 if(child.status!==0&&!['FAILED','ERROR','SOURCE_FAILED'].includes(receipt.status))return unknown;
 return receipt;
}
export function collectionPublicationPolicy({requested=false,collectionExit,collectionStatus,quotaGuarded=false}){
 const degraded=collectionExit!==0||['PARTIAL','ERROR','FAILED','SOURCE_FAILED','COLLECTION_OUTCOME_UNKNOWN'].includes(collectionStatus)||quotaGuarded;
 return {publishAllowed:requested===true,collectionDegraded:degraded,
  inputPolicy:degraded?'VALID_STORED_INPUTS_ONLY':'NORMAL_STORED_INPUTS',
  collectionReason:quotaGuarded?'QUOTA_GUARD':degraded?'COLLECTION_FAILED':null};
}
export function validDegradedMarket(body){
 return body?.status==='SUCCESS'&&body.overall?.status==='READY'
  &&Number.isFinite(body.overall.score)&&body.overall.score>=0&&body.overall.score<=100
  &&Array.isArray(body.domains)&&body.domains.length===12
  &&new Set(body.domains.map(d=>d.id)).size===12
  &&body.domains.every(d=>d.status==='READY'&&Number.isFinite(d.score)&&d.score>=0&&d.score<=100);
}

// Existing runner's explicit CNN-only lane. A successful collection receipt
// (including a known cached/cooldown tick) is required before saved publication.
// The shared feed lease prevents duplicate collection; D1 CAS/readback protects
// publication. Unknown child outcomes are not automatically replayed.
export async function runCnnMinuteCycle({collect,publish}){
 const report={lane:'cnn-minute',collection:null,publication:null};
 try{report.collection=await collect();}catch{return {...report,status:'COLLECTION_OUTCOME_UNKNOWN'};}
 const c=report.collection;
 if(c?.lane!=='cnn-minute')return {...report,status:'COLLECTION_OUTCOME_UNKNOWN'};
 if(c.status==='ALREADY_RUNNING')return {...report,status:'SKIPPED_ACTIVE_COLLECTION'};
 if(!['COMPLETE','PARTIAL'].includes(c.status)||!Array.isArray(c.feeds)||c.feeds.length!==1||
    c.feeds[0]?.key!=='fear-greed'||!['COMPLETE','CACHED','COOLDOWN','FAILED'].includes(c.feeds[0]?.status))
  return {...report,status:'COLLECTION_NOT_VERIFIED'};
 // A failed provider request may still leave previously saved data available.
 // Publish only the existing validated stored output, and report degradation.
 const degraded=c.status==='PARTIAL'||c.feeds[0].status==='FAILED';
 try{report.publication=await publish();}catch{return {...report,status:'PUBLICATION_OUTCOME_UNKNOWN'};}
 if(report.publication?.lane!=='cnn-minute'||report.publication?.status!=='VERIFIED')
  return {...report,status:'PUBLICATION_NOT_VERIFIED'};
 return {...report,status:degraded?'COMPLETE_WITH_COLLECTION_GAPS':'COMPLETE'};
}
