import {createHash} from 'node:crypto';
import {officialIcsReleaseAt} from '../release-calendar.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');

export function decodeSecUuAttachment(bytes,filename){
 const lines=Buffer.from(bytes).toString('latin1').replace(/\r\n/g,'\n').trimEnd().split('\n');
 if(lines[0]!==`begin 644 ${filename}`||lines.at(-1)!=='end')throw Error('UU_ENVELOPE_INVALID');
 const chunks=[];let ended=false;
 for(const line of lines.slice(1,-1)){
  if(!line.length){ended=true;continue;}
  if([...line].some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)>96))throw Error('UU_LINE_INVALID');
  const n=(line.charCodeAt(0)-32)&63;
  if(n===0){ended=true;continue;}
  const width=1+4*Math.ceil(n/3);
  if(ended||n>45||line.length>width)throw Error('UU_LENGTH_INVALID');
  // SEC UU lines omit trailing ASCII spaces (zero sextets). Restore only this
  // defined encoding padding, never change the verified parent or business text.
  const encoded=line.padEnd(width,' ');
  const out=Buffer.alloc(n);let at=0;
  for(let j=1;j<encoded.length;j+=4){const v=[0,1,2,3].map(k=>(encoded.charCodeAt(j+k)-32)&63);for(const b of [(v[0]<<2)|(v[1]>>4),(v[1]<<4)|(v[2]>>2),(v[2]<<6)|v[3]])if(at<n)out[at++]=b&255;}
  chunks.push(out);
 }
 if(!ended)throw Error('UU_TERMINATOR_MISSING');
 return Buffer.concat(chunks);
}

// Retained SEC complete-submission envelope. Byte offsets refer to the verified
// parent, including XML/comment prefixes; no HTML sanitization or size waiver.
export function reviewRetainedSubmissionR3({bytes,sha256,cik,accession,primaryDocument}={}){
 const issues=[],documents=[],observations=[];
 const result=()=>({status:issues.length?'INCOMPLETE':'VERIFIED_ENVELOPE',inventoryComplete:false,sourceHash:hash(bytes),cik,accession,acceptedAt,declaredCount,documents,issues,observations});
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>128*1024*1024||!/^[a-f0-9]{64}$/i.test(sha256??'')||hash(bytes)!==sha256.toLowerCase())throw Error('SUBMISSION_HASH_OR_BYTES_INVALID');
 if(!/^\d{10}$/.test(cik??'')||!/^\d{10}-\d{2}-\d{6}$/.test(accession??'')||typeof primaryDocument!=='string'||/[\\/]/.test(primaryDocument))throw Error('SUBMISSION_IDENTITY_INVALID');
 const original=Buffer.from(bytes),raw=original.toString('latin1');
 const headerEnd=raw.indexOf('</SEC-HEADER>');if(headerEnd<0)throw Error('SUBMISSION_HEADER_MISSING');
 const header=raw.slice(0,headerEnd);
 if(!new RegExp('ACCESSION NUMBER:[ \\t]*'+accession+'(?:\\r?\\n|$)').test(header)||!new RegExp('CENTRAL INDEX KEY:[ \\t]*0*'+Number(cik)+'(?:\\r?\\n|$)').test(header))throw Error('SUBMISSION_IDENTITY_MISMATCH');
 const accepted=/<ACCEPTANCE-DATETIME>(\d{14})/.exec(header)?.[1];
 const acceptedAt=accepted?officialIcsReleaseAt(';TZID=America/New_York',accepted.slice(0,8)+'T'+accepted.slice(8)):null;
 const declaredCount=Number(/PUBLIC DOCUMENT COUNT:[ \t]*(\d+)/.exec(header)?.[1]);
 if(!acceptedAt)issues.push({reason:'ACCEPTANCE_TIMESTAMP_UNRESOLVED'});
 const starts=[...raw.matchAll(/^<DOCUMENT>\r?$/gm)];const seen=new Set();
 for(let i=0;i<starts.length;i++){
  const start=starts[i].index,end=i+1<starts.length?starts[i+1].index:raw.length;
  const section=raw.slice(start,end),textTag=/^<TEXT>\r?\n/m.exec(section);
  const close=/^<\/TEXT>\r?$/m.exec(section),docClose=/^<\/DOCUMENT>\r?$/m.exec(section);
  const name=/^<FILENAME>([^\r\n]+)/m.exec(section)?.[1]?.trim();
  const type=/^<TYPE>([^\r\n]+)/m.exec(section)?.[1]?.trim();
  if(!name||/[\\/]/.test(name)||seen.has(name)||!type||!textTag||!close||!docClose||close.index<textTag.index||docClose.index<close.index){issues.push({reason:'DOCUMENT_ENVELOPE_INVALID',name:name??null});continue;}
  seen.add(name);let byteStart=start+textTag.index+textTag[0].length,byteEnd=start+close.index;
  const body=raw.slice(byteStart,byteEnd),openWrapper=/^<XBRL>\r?\n/.exec(body),closeWrapper=/^<\/XBRL>\r?\n?$/.exec(body.slice(body.lastIndexOf('</XBRL>')));
  if(openWrapper&&closeWrapper){byteStart+=openWrapper[0].length;byteEnd-=closeWrapper[0].length;}
  const documentBytes=original.subarray(byteStart,byteEnd);
  const sectionEnd=start+docClose.index+docClose[0].length+(raw[start+docClose.index+docClose[0].length]==='\n'?1:0);
  const variants=[{kind:'TEXT_BODY',byteStart,byteEnd},{kind:'DOCUMENT_ENVELOPE',byteStart:start,byteEnd:sectionEnd}].map(v=>({...v,sha256:hash(original.subarray(v.byteStart,v.byteEnd)),bytes:original.subarray(v.byteStart,v.byteEnd)}));
  documents.push({document:name,type,sourceHash:hash(documentBytes),parentSourceHash:sha256.toLowerCase(),byteStart,byteEnd,bytes:documentBytes,variants});
 }
 if(!documents.length||starts.length!==documents.length)issues.push({reason:'DOCUMENT_ENVELOPE_COUNT_MISMATCH',found:documents.length,sections:starts.length});
 // Header count is retained as evidence, never treated as the directory inventory.
 // A verified envelope still needs its independently verified index binding.
 if(declaredCount!==documents.length)observations.push({reason:'HEADER_COUNT_DIFFERS_FROM_EMBEDDED',declared:declaredCount,found:documents.length});
 if(!documents.some(d=>d.document===primaryDocument&&['8-K','8-K/A'].includes(d.type)))issues.push({reason:'PRIMARY_DOCUMENT_MISSING'});
 return result();
}
