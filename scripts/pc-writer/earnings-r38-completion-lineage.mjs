// Pure evidence comparison only. Never grants execution or publication authority.
const sha40=/^[a-f0-9]{40}$/;
const sha64=/^[a-f0-9]{64}$/;
export function compareR38Completion({marker,completion,now=Date.now()}={}){
 const start=Date.parse(marker?.at),end=Date.parse(completion?.at);
 if(marker?.status!=='BEGIN'||!Number.isFinite(start)||!Number.isFinite(now)||now<start||now-start>30*60000)return {ok:false,code:'CORE_BEGIN_MISSING_OR_EXPIRED'};
 if(completion?.lane!=='core'||completion.status!=='COMPLETE'||!Number.isFinite(end)||end<start||end>now)return {ok:false,code:'CORE_COMPLETION_NOT_OBSERVED'};
 const pin=completion.coreReleaseExecution, lineage=completion.coreResultLineage;
 if(!sha40.test(marker.source??'')||!sha64.test(marker.manifestSha256??'')||!marker.runId||pin?.runId!==marker.runId||pin?.coreRelease?.source!==marker.source||pin?.coreRelease?.manifestSha256!==marker.manifestSha256||completion.coreCheckoutSourceSha!==marker.source||pin.nativeOriginVerified!==true)return {ok:false,code:'CORE_EXECUTION_IDENTITY_MISMATCH'};
 if(!completion.coreCycleId||lineage?.status!=='VERIFIED'||lineage.coreCycleId!==completion.coreCycleId||lineage.collection?.coreCycleId!==completion.coreCycleId||lineage.writer?.coreCycleId!==completion.coreCycleId||lineage.writer?.source!==marker.source)return {ok:false,code:'CORE_COMPLETION_LINEAGE_MISMATCH'};
 if(completion.publishRequested!==true||completion.publishSkipped!==false||completion.collectionExit!==0||completion.publicationExit!==0||lineage.allBusinessDataVerified!==true||lineage.collection.status!=='COMPLETE'||lineage.writer.status!=='VERIFIED')return {ok:false,code:'CORE_BUSINESS_COMPLETION_UNVERIFIED'};
 return {ok:true,code:'COMPLETION_EVIDENCE_MATCHED',publicationAllowed:false,executionAllowed:false};
}
