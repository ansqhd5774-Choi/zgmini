import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {readM5Sample} from './earnings-r5-m5-sample-readonly.mjs';
import {reviewRetainedSubmissionR3,decodeSecUuAttachment} from '../../lib/market-score/earnings-e1-r5-guidance-submission-r3.mjs';
import {parseSecAttachmentIndexR3} from '../../lib/market-score/earnings-e1-r5-guidance-sec-index-r3.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function readM5SubmissionsReadonly(base){
 const sample=readM5Sample(base),root=path.join(base,'manual-input/e1-r5/research/m5/sec-originals-v2');
 const manifestBytes=fs.readFileSync(path.join(root,'sha256-manifest.json'));
 const manifest=JSON.parse(manifestBytes.toString('utf8').replace(/^\uFEFF/,''));
 if(!Array.isArray(manifest))throw Error('SUBMISSION_MANIFEST_INVALID');
 const report=[],filings=[];
 for(const row of sample.original){
  const out={cik:row.CIK,accession:row.Accession,status:'UNVERIFIED'};report.push(out);
  try{
   const name=row.Accession+'.txt',matches=manifest.filter(m=>m.CIK===row.CIK&&m.Accession===row.Accession&&m.Name===name);
   if(matches.length!==1)throw Error('SUBMISSION_REFERENCE_NOT_UNIQUE');
   const file=path.join(root,row.CIK,row.Accession.replaceAll('-',''),name),stat=fs.lstatSync(file);
   if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||path.relative(file,fs.realpathSync.native(file)))throw Error('SUBMISSION_FILE_UNTRUSTED');
   if(stat.size>128*1024*1024)throw Error('SUBMISSION_SIZE_LIMIT');
   const bytes=fs.readFileSync(file);if(bytes.length!==matches[0].Bytes)throw Error('SUBMISSION_LENGTH_MISMATCH');
   const filing=reviewRetainedSubmissionR3({bytes,sha256:matches[0].SHA256,cik:row.CIK,accession:row.Accession,primaryDocument:row.PrimaryDocument});
   const directory=path.dirname(file);
   const readVerified=name=>{
    if(/[\\/]/.test(name)||name==='.'||name==='..')throw Error('ATTACHMENT_PATH_INVALID');
    const refs=manifest.filter(m=>m.CIK===row.CIK&&m.Accession===row.Accession&&m.Name===name);
    if(!refs.length)throw Error('ATTACHMENT_REFERENCE_MISSING');
    if(refs.length>1)throw Error('ATTACHMENT_REFERENCE_DUPLICATE');
    const target=path.join(directory,name),st=fs.lstatSync(target);
    if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||path.relative(target,fs.realpathSync.native(target)))throw Error('ATTACHMENT_FILE_UNTRUSTED');
    if(st.size>128*1024*1024)throw Error('ATTACHMENT_SIZE_LIMIT');
    const b=fs.readFileSync(target);if(b.length!==refs[0].Bytes||hash(b)!==refs[0].SHA256.toLowerCase())throw Error('ATTACHMENT_HASH_OR_LENGTH_MISMATCH');
    return b;
   };
   const indexBytes=readVerified('index.json'),index=JSON.parse(indexBytes.toString('utf8'));
   if(!Array.isArray(index.directory?.item)||index.directory.item.some(e=>typeof e?.name!=='string'||/[\\/]/.test(e.name)||e.name==='.'||e.name==='..')||new Set(index.directory.item.map(e=>e.name)).size!==index.directory.item.length)throw Error('DIRECTORY_INDEX_INVALID_OR_DUPLICATE');
   const isMetadata=name=>name==='index.json'||[row.Accession+'.txt',row.Accession+'.zip',row.Accession+'-index.html',row.Accession+'-index-headers.html',row.Accession+'-index.json'].includes(name);
   const metadataItems=(index.directory?.item??[]).filter(e=>isMetadata(e.name));
   const parsed=parseSecAttachmentIndexR3({directory:{item:(index.directory?.item??[]).filter(e=>!isMetadata(e.name))}});
   const inventory=metadataItems.map(e=>({name:e.name,size:e.size,role:'FILING_METADATA',status:'NOT_AN_EXHIBIT'})),attachmentIssues=[...parsed.unresolved];
   for(const entry of parsed.entries){
    const embedded=filing.documents.find(d=>d.document===entry.name);
    try{
     const variants=(embedded?.variants??[]).filter(v=>v.bytes.length===entry.size);
     if(new Set(variants.map(v=>v.sha256)).size>1)throw Error('AMBIGUOUS_PARENT_BYTE_RANGE');
     if(variants.length){const v=variants[0];inventory.push({...entry,role:'CONTENT',status:'VERIFIED',method:'SUBMISSION_BYTE_RANGE',variant:v.kind,sha256:v.sha256,parentSourceHash:embedded.parentSourceHash,byteStart:v.byteStart,byteEnd:v.byteEnd,bytes:v.bytes});continue;}
     try{
      const retained=readVerified(entry.name);
      if(retained.length!==entry.size)throw Error('INDEX_SIZE_MISMATCH');
      inventory.push({...entry,role:'CONTENT',status:'VERIFIED',method:'RETAINED_HASHED_FILE',sha256:hash(retained),bytes:retained});
     }catch(retainedError){
      if(!embedded||!/^(GRAPHIC|ZIP|PDF)$/.test(embedded.type))throw retainedError;
      const decoded=decodeSecUuAttachment(embedded.bytes,entry.name);
      if(decoded.length!==entry.size)throw Error('DECODED_INDEX_SIZE_MISMATCH');
      inventory.push({...entry,role:'CONTENT',status:'VERIFIED',method:'SUBMISSION_UUDECODE',sha256:hash(decoded),parentSourceHash:embedded.parentSourceHash,encodedSourceHash:embedded.sourceHash,bytes:decoded});
     }
    }catch(e){const detail={name:entry.name,reason:e.code??e.message,expectedIndexBytes:entry.size,embeddedBodyBytes:embedded?.bytes.length??null};inventory.push({...entry,role:'CONTENT',status:'UNRESOLVED',...detail});attachmentIssues.push(detail);}
   }
   for(const d of filing.documents)if(!inventory.some(e=>e.name===d.document))attachmentIssues.push({name:d.document,reason:'SUBMISSION_DOCUMENT_UNLISTED'});
   filing.indexSourceHash=hash(indexBytes);filing.inventory=inventory;filing.attachmentIssues=attachmentIssues;
   filing.inventoryComplete=parsed.inventoryComplete&&attachmentIssues.length===0;
   filings.push(filing);
   Object.assign(out,{status:filing.status,inventoryComplete:filing.inventoryComplete,indexSourceHash:filing.indexSourceHash,inventory:inventory.map(({bytes,...e})=>e),attachmentIssues,sourceHash:filing.sourceHash,acceptedAt:filing.acceptedAt,declaredCount:filing.declaredCount,documents:filing.documents.map(({bytes,variants,...d})=>({...d,variants:variants.map(({bytes,...v})=>v)})),issues:filing.issues,observations:filing.observations});
  }catch(e){out.reason=e.code??e.message;}
 }
 return {sampleSha256:sample.sha256,manifestSha256:createHash('sha256').update(manifestBytes).digest('hex'),report,filings,operationalWrites:0,providerCalls:0};
}
