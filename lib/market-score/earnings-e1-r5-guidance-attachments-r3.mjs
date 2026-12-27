import {createHash} from "node:crypto";
import {buildGuidancePipelineR3} from "./earnings-e1-r5-guidance-pipeline-r3.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex");
const kind=name=>/\.html?$/i.test(name)?"HTML":/\.txt$/i.test(name)?"TXT":/\.pdf$/i.test(name)?"PDF":/\.(png|jpe?g|gif|webp|tiff?)$/i.test(name)?"IMAGE":"OTHER";
// Input is an externally obtained complete SEC directory inventory, never a live fetch.
// Binary review adapters must return text bound to the verified original digest.
export function inventoryGuidanceAttachmentsR3({filing,entries,inventoryComplete,reviewers={}}={}){
 const inventory=[],unresolved=[],documents=[],originals=[];
 const reject=(entry,reason)=>unresolved.push({cik:filing?.cik,accession:filing?.accession,entry,reason});
 if(inventoryComplete!==true||!Array.isArray(entries)||!entries.length)reject(null,"INVENTORY_INCOMPLETE");
 const seen=new Set();
 for(const entry of Array.isArray(entries)?entries:[]){
  const name=entry?.name;
  const type=typeof name==="string"?kind(name):"OTHER";
  const row={name:name??null,type,expectedHash:entry?.sha256??null,actualHash:null,status:"UNRESOLVED"};
  inventory.push(row);
  if(typeof name!=="string"||!name||/[\\/]/.test(name)||name==="."||name===".."){reject(row,"INVALID_NAME");continue;}
  if(seen.has(name)){reject(row,"DUPLICATE_INVENTORY_ENTRY");continue;}seen.add(name);
  if(!(entry.bytes instanceof Uint8Array)){reject(row,"ORIGINAL_MISSING");continue;}
  const bytes=Buffer.from(entry.bytes);row.actualHash=hash(bytes);
  originals.push({name,sha256:row.actualHash,bytes});
  if(!/^[a-f0-9]{64}$/i.test(entry.sha256??"")||row.actualHash!==entry.sha256.toLowerCase()){reject(row,"ORIGINAL_HASH_MISMATCH");continue;}
  let text;
  try{
   if(type==="TXT")text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
   else if(["HTML","PDF","IMAGE"].includes(type)){
    if(typeof reviewers[type]!=="function"){reject(row,"REVIEW_REQUIRED");continue;}
    const review=reviewers[type](Buffer.from(bytes),{name,sha256:row.actualHash});
    if(review?.sourceHash!==row.actualHash||review?.complete!==true||typeof review?.text!=="string"){reject(row,"REVIEW_UNVERIFIED");continue;}
    text=review.text;
   }else{reject(row,"UNSUPPORTED_ATTACHMENT");continue;}
  }catch{reject(row,"REVIEW_FAILED");continue;}
  if(!text.trim()){reject(row,"EMPTY_REVIEW");continue;}
  row.status="TEXT_READY";row.textHash=hash(Buffer.from(text,"utf8"));
  documents.push({...filing,document:name,text,sourceHash:row.textHash,originalSourceHash:row.actualHash});
 }
 return {productionActivation:false,status:"SHADOW_ONLY",inventory,originals,documents,unresolved,complete:unresolved.length===0};
}
export function buildAttachmentGuidancePipelineR3(filings,asOf,reviewers={}){
 const inventories=[],documents=[],blocked=new Set();let globalBlock=false;
 for(const input of Array.isArray(filings)?filings:[]){
  const result=inventoryGuidanceAttachmentsR3({...input,reviewers});inventories.push(result);
  documents.push(...result.documents);
  if(!result.complete){if(/^\d{10}$/.test(input?.filing?.cik??""))blocked.add(input.filing.cik);else globalBlock=true;}
 }
 if(!Array.isArray(filings))globalBlock=true;
 const eligible=documents.filter(d=>!globalBlock&&!blocked.has(d.cik));
 return {productionActivation:false,status:"SHADOW_ONLY",inventories,blockedIssuers:[...blocked].sort(),globalBlock,pipeline:buildGuidancePipelineR3(eligible,asOf)};
}
