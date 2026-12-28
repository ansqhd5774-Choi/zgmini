import {readM5Sample} from './earnings-r5-m5-sample-readonly.mjs';
import {inventoryM5} from './earnings-r5-m5-source-inventory.mjs';
import {replayGuidanceSampleR3} from '../../lib/market-score/earnings-e1-r5-guidance-replay-r3.mjs';

// Read retained evidence only. No implicit fetch, reference generation or report writes.
export function prepareM5ReplayReadonly(base,{asOf,documents=[],references=[],filingInventories=[]}={}){
 const sample=readM5Sample(base),inventory=inventoryM5(base);
 const candidates=sample.original.map(row=>({cik:row.CIK,accession:row.Accession}));
 const replay=replayGuidanceSampleR3({sample:candidates,documents,references,filingInventories,asOf});
 const acquisitionManifest=sample.original.map((row,i)=>({
  cik:row.CIK,accession:row.Accession,form:row.Form,filed:row.Date,primaryDocument:row.PrimaryDocument,
  retainedStatus:inventory.results[i].status,
  primaryUrl:`https://www.sec.gov/Archives/edgar/data/${Number(row.CIK)}/${row.Accession.replaceAll('-','')}/${encodeURIComponent(row.PrimaryDocument)}`,
  directoryUrl:`https://www.sec.gov/Archives/edgar/data/${Number(row.CIK)}/${row.Accession.replaceAll('-','')}/index.json`,
  acceptedAt:null,inventoryComplete:false,independentReferenceComplete:false,
 }));
 return {sampleSha256:sample.sha256,sampleBytes:sample.bytes,replay,inventory,acquisitionManifest,
  notes:['Manifest is a request specification, not downloaded source evidence.','Obtain acceptedAt from official filing metadata; never infer midnight from filed day.','Inventory all exhibits; do not treat primary document alone as a complete filing.'],
  operationalWrites:0,providerCalls:0};
}
