import {readM5SubmissionsReadonly} from './earnings-r5-m5-submissions-readonly.mjs';
import {reviewRetainedSecHtmlR3} from '../../lib/market-score/earnings-e1-r5-guidance-html-table-r3.mjs';
import {extractGuidanceR3} from '../../lib/market-score/earnings-e1-r5-guidance-extractor-r3.mjs';
import {createHash} from 'node:crypto';
// Existing M4 reviewer and M2 extractor, on actual retained primary + EX-99 text.
// This measures applicability, not accuracy; the extractor never labels itself.
export function inspectM5RetainedTextReadonly(base,{asOf,retained,includeReviewPacket=false}={}){
 const sources=retained??readM5SubmissionsReadonly(base),rows=[],reviewPacket=[];
 for(const filing of sources.filings)for(const doc of filing.documents){
  if(!/^(8-K(?:\/A)?|EX-99(?:\.|$))/.test(doc.type))continue;
  const row={cik:filing.cik,accession:filing.accession,document:doc.document,type:doc.type,sourceHash:doc.sourceHash,parentSourceHash:doc.parentSourceHash,status:'REVIEW_REQUIRED',reason:null};rows.push(row);
  try{
   let text;
   if(/\.html?$/i.test(doc.document)){
    const review=reviewRetainedSecHtmlR3(doc.bytes,{sha256:doc.sourceHash});
    if(review.complete!==true){row.reason=review.reason??'HTML_REVIEW_REQUIRED';continue;}text=review.text;
   }else if(/\.txt$/i.test(doc.document))text=new TextDecoder('utf-8',{fatal:true}).decode(doc.bytes);
   else{row.reason='BINARY_REVIEW_REQUIRED';continue;}
   row.textHash=createHash('sha256').update(text).digest('hex');row.status='TEXT_READY';
   if(includeReviewPacket)reviewPacket.push({cik:filing.cik,accession:filing.accession,document:doc.document,form:'8-K',acceptedAt:filing.acceptedAt,
    sourceHash:row.textHash,originalSourceHash:doc.sourceHash,parentSourceHash:doc.parentSourceHash,text,
    referenceDraft:{cik:filing.cik,accession:filing.accession,document:doc.document,sourceHash:row.textHash,independentReview:false,reviewer:null,reviewedAt:null,expected:null}});
   const extraction=extractGuidanceR3({cik:filing.cik,accession:filing.accession,document:doc.document,form:'8-K',acceptedAt:filing.acceptedAt,asOf,text,sourceHash:row.textHash});
   row.extractedRecords=extraction.records.length;
   row.extractionUnresolved=extraction.unresolved.reduce((a,r)=>(a[r.reason]=(a[r.reason]??0)+1,a),{});
  }catch(error){row.reason=error.code??'TEXT_REVIEW_FAILED';row.errorMessage=String(error.message).slice(0,200);}
 }
 return {version:'E1-R5-M5-ACTUAL-TEXT-READINESS-R3',sampleSha256:sources.sampleSha256,manifestSha256:sources.manifestSha256,
  sourceFilings:sources.report.length,verifiedEnvelopes:sources.report.filter(f=>f.status==='VERIFIED_ENVELOPE').length,
  completeInventories:sources.report.filter(f=>f.inventoryComplete).length,
  unassessedGraphics:sources.filings.reduce((n,f)=>n+f.documents.filter(d=>d.type==='GRAPHIC').length,0),
  embeddedDocuments:sources.filings.reduce((n,f)=>n+f.documents.length,0),eligibleDocuments:rows.length,textReady:rows.filter(r=>r.status==='TEXT_READY').length,
  extractedRecords:rows.reduce((n,r)=>n+(r.extractedRecords??0),0),rows,metrics:null,independentReferenceDocuments:0,m5Complete:false,
  ...(includeReviewPacket?{reviewPacket}:{}),productionActivation:false,operationalWrites:0,providerCalls:0};
}
