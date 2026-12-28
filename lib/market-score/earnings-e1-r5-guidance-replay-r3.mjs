import {extractGuidanceR3} from './earnings-e1-r5-guidance-extractor-r3.mjs';
import {compareGuidanceTimeline} from './earnings-e1-r5-guidance-timeline-r3.mjs';

const identity=x=>JSON.stringify([x.cik,x.accession]);
const signature=r=>JSON.stringify([r.periodKey,r.metric,r.basis,r.unit,r.kind,r.low??null,r.high??null,r.qualitative??null]);
const timestamp=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x.replace(/Z$/,x.includes('.')?'Z':'.000Z');
const validId=x=>/^\d{10}$/.test(x?.cik??'')&&/^\d{10}-\d{2}-\d{6}$/.test(x?.accession??'');

// Offline benchmark only. A candidate list is neither source text nor labeled truth.
export function replayGuidanceSampleR3({sample,documents=[],references=[],filingInventories=[],asOf,expectedCount=168}={}){
 if(!Array.isArray(sample)||sample.length!==expectedCount||!sample.every(validId)||new Set(sample.map(identity)).size!==sample.length||!timestamp(asOf))throw Error('REPLAY_SAMPLE_INVALID');
 if(!Array.isArray(documents)||!Array.isArray(references)||!Array.isArray(filingInventories))throw Error('REPLAY_INPUT_INVALID');
 const scope=new Set(sample.map(identity));
 if([...documents,...references,...filingInventories].some(d=>!scope.has(identity(d))))throw Error('REPLAY_OUT_OF_SAMPLE');
 if(new Set(filingInventories.map(identity)).size!==filingInventories.length)throw Error('REPLAY_DUPLICATE_INVENTORY');
 const documentKey=d=>JSON.stringify([d.cik,d.accession,d.document]);
 if(new Set(documents.map(documentKey)).size!==documents.length||new Set(references.map(documentKey)).size!==references.length)throw Error('REPLAY_DUPLICATE_DOCUMENT');
 const rows=[],unresolved=[],events=[];let tp=0,fp=0,fn=0,scoredDocuments=0,extractedRecords=0,pitViolations=0,duplicateRecords=0;
 const extractedKeys=new Set();
 for(const candidate of sample){
  const docs=documents.filter(d=>identity(d)===identity(candidate));
  const row={...candidate,documents:docs.length,scoredDocuments:0,issues:[]};rows.push(row);
  const reject=reason=>{row.issues.push(reason);unresolved.push({...candidate,reason});};
  if(!docs.length){reject('REVIEWED_DOCUMENTS_MISSING');continue;}
  const inventory=filingInventories.find(r=>identity(r)===identity(candidate));
  if(inventory?.complete!==true||!Array.isArray(inventory.documents)||inventory.documents.length!==docs.length||
   new Set(inventory.documents.map(r=>r.document)).size!==docs.length||
   !docs.every(d=>inventory.documents.some(r=>r.document===d.document&&r.sourceHash===d.sourceHash)))reject('ATTACHMENT_INVENTORY_UNVERIFIED');
  for(const doc of docs){
   const extraction=extractGuidanceR3({...doc,asOf});
   extractedRecords+=extraction.records.length;
   events.push(...extraction.records);
   for(const issue of extraction.unresolved)unresolved.push({...candidate,document:doc.document,reason:issue.reason,evidence:issue.evidence});
   for(const r of extraction.records){
    if(Date.parse(r.acceptedAt)>Date.parse(asOf))pitViolations++;
    const key=JSON.stringify([r.cik,r.accession,r.key]);
    if(extractedKeys.has(key))duplicateRecords++;else extractedKeys.add(key);
   }
   const reference=references.find(r=>documentKey(r)===documentKey(doc));
   if(!reference){reject('INDEPENDENT_REFERENCE_MISSING');continue;}
   // References bind to these exact text bytes and independently cited spans.
   const validReference=reference.independentReview===true&&typeof reference.reviewer==='string'&&reference.reviewer.trim()&&timestamp(reference.reviewedAt)&&
    reference.sourceHash===doc.sourceHash&&Array.isArray(reference.expected)&&reference.expected.every(r=>{
     const e=r.evidence;return e&&Number.isInteger(e.start)&&Number.isInteger(e.end)&&e.start>=0&&e.end>e.start&&doc.text?.slice(e.start,e.end)===e.text&&typeof e.text==='string'&&e.text.trim();
    });
   if(!validReference){reject('INDEPENDENT_REFERENCE_UNVERIFIED');continue;}
   // Invalid/missing text cannot be promoted merely because a supplied label matches.
   if(extraction.unresolved.some(r=>['SOURCE_HASH_MISMATCH','SOURCE_METADATA_INVALID','PIT_TIMESTAMP_INVALID','DOCUMENT_TEXT_MISSING'].includes(r.reason))){reject('SOURCE_NOT_VERIFIED');continue;}
   const expected=new Map();for(const r of reference.expected)expected.set(signature(r),(expected.get(signature(r))??0)+1);
   for(const actual of extraction.records){const key=signature(actual),remaining=expected.get(key)??0;if(remaining){tp++;expected.set(key,remaining-1);}else fp++;}
   fn+=[...expected.values()].reduce((a,b)=>a+b,0);scoredDocuments++;row.scoredDocuments++;
  }
 }
 // Never label an empty or uncovered benchmark 100% accurate.
 const precision=scoredDocuments&&tp+fp?tp/(tp+fp):null;
 const recall=scoredDocuments&&tp+fn?tp/(tp+fn):null;
 // Gold-labeled deferrals remain reported, not an automatic global failure.
 // Any gold numeric fact missed by a deferral is still counted as false negative.
 const complete=rows.every(r=>r.documents>0&&r.scoredDocuments===r.documents&&r.issues.length===0);
 const timeline=compareGuidanceTimeline(events,asOf),pairKeys=timeline.comparisons.map(c=>JSON.stringify([c.key,c.prior.accession,c.current.accession,c.prior.acceptedAt,c.current.acceptedAt]));
 const duplicateWeightedComparisons=pairKeys.length-new Set(pairKeys).size;
 const passed=complete&&precision!==null&&recall!==null&&precision>=.99&&recall>=.99&&pitViolations===0&&duplicateWeightedComparisons===0;
 return {version:'E1-R5-GUIDANCE-M5-REPLAY-R3',status:passed?'PASS':!complete?'INPUTS_OR_EXTRACTION_INCOMPLETE':'ACCURACY_TARGET_NOT_MET',
  productionActivation:false,sampleCount:sample.length,asOf,documents:documents.length,scoredDocuments,extractedRecords,
  metrics:scoredDocuments?{truePositive:tp,falsePositive:fp,falseNegative:fn,precision,recall}:null,
  pitViolations,duplicateRecords,duplicateWeightedComparisons,
  comparisonSummary:{count:timeline.comparisons.length,duplicatesRemoved:timeline.duplicates.length,unresolved:timeline.unresolved.map(x=>({reason:x.reason,key:x.key??null}))},
  m5Complete:passed,rows,unresolved,operationalWrites:0,providerCalls:0};
}
