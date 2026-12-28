import {readM5Sample} from './earnings-r5-m5-sample-readonly.mjs';
import {inventoryM5} from './earnings-r5-m5-source-inventory.mjs';
import {replayGuidanceSampleR3} from '../../lib/market-score/earnings-e1-r5-guidance-replay-r3.mjs';
import {readM5SubmissionsReadonly} from './earnings-r5-m5-submissions-readonly.mjs';

// Read retained evidence only. No implicit fetch, reference generation or report writes.
export function prepareM5ReplayReadonly(base,{asOf,documents=[],references=[],filingInventories=[],retained}={}){
 const sample=readM5Sample(base),inventory=inventoryM5(base);
 const sources=retained??readM5SubmissionsReadonly(base);
 const candidates=sample.original.map(row=>({cik:row.CIK,accession:row.Accession}));
 const replay=replayGuidanceSampleR3({sample:candidates,documents,references,filingInventories,asOf});
 const acquisitionManifest=sample.original.map((row,i)=>({
  cik:row.CIK,accession:row.Accession,form:row.Form,filed:row.Date,primaryDocument:row.PrimaryDocument,
  legacyArchiveStatus:inventory.results[i].status,
  retainedStatus:sources.report[i].status,sourceAction:'REUSE_RETAINED_SUBMISSION',
  submissionSourceHash:sources.report[i].sourceHash??null,indexSourceHash:sources.report[i].indexSourceHash??null,
  primaryUrl:`https://www.sec.gov/Archives/edgar/data/${Number(row.CIK)}/${row.Accession.replaceAll('-','')}/${encodeURIComponent(row.PrimaryDocument)}`,
  directoryUrl:`https://www.sec.gov/Archives/edgar/data/${Number(row.CIK)}/${row.Accession.replaceAll('-','')}/index.json`,
  acceptedAt:sources.report[i].acceptedAt??null,inventoryComplete:sources.report[i].inventoryComplete===true,independentReferenceComplete:false,
 }));
 return {sampleSha256:sample.sha256,sampleBytes:sample.bytes,replay,inventory,acquisitionManifest,retainedSourceReport:sources.report,
  notes:['Reuse verified retained M5 submission sources; legacy archive absence is not global source absence.','acceptedAt is bound to the source SGML Eastern clock via existing DST-aware conversion.','Inventory all exhibits; keep the remaining directory binding discrepancy unresolved.','Do not use the extractor under test as its own independent reference.'],
  operationalWrites:0,providerCalls:0};
}
