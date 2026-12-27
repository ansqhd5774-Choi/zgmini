import {extractGuidanceR3} from "./earnings-e1-r5-guidance-extractor-r3.mjs";
import {compareGuidanceTimeline} from "./earnings-e1-r5-guidance-timeline-r3.mjs";
// Conservative shadow integration: unresolved evidence blocks the affected issuer.
export function buildGuidancePipelineR3(documents,asOf){
 const records=[], extractionUnresolved=[], extractionDuplicates=[], blocked=new Set();
 const result={productionActivation:false,status:"SHADOW_ONLY",records,extractionUnresolved,extractionDuplicates,comparisons:[],unresolved:[],duplicates:[]};
 if(!Array.isArray(documents)){result.unresolved.push({reason:"INPUT_INVALID"});return result;}
 let globalBlock=false;
 for(const document of documents){
  const extracted=extractGuidanceR3({...document,asOf});
  records.push(...extracted.records);
  extractionUnresolved.push(...extracted.unresolved);
  extractionDuplicates.push(...extracted.duplicates);
  for(const issue of extracted.unresolved){
   if(issue.reason==="PIT_FUTURE")continue;
   if(/^\d{10}$/.test(issue.cik??""))blocked.add(issue.cik);else globalBlock=true;
  }
 }
 const eligible=records.filter(r=>!globalBlock&&!blocked.has(r.cik));
 const timeline=compareGuidanceTimeline(eligible,asOf);
 result.comparisons=timeline.comparisons;
 result.unresolved=[...timeline.unresolved,...records.filter(r=>globalBlock||blocked.has(r.cik)).map(event=>({event,reason:"EXTRACTION_UNRESOLVED_BARRIER"}))];
 result.duplicates=timeline.duplicates;
 return result;
}
