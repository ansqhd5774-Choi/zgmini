// Offline SEC index.json parsing. Completeness is never inferred from downloaded subset.
export function parseSecAttachmentIndexR3(index){
 const items=index?.directory?.item, entries=[], unresolved=[], seen=new Set();
 if(!Array.isArray(items)||!items.length)return {entries,unresolved:[{reason:"INDEX_MISSING"}],inventoryComplete:false};
 for(const item of items){
  const name=item?.name;
  if(typeof name!=="string"||!name||/[\\/]/.test(name)||name==="."||name===".."||seen.has(name)){unresolved.push({item,reason:"INDEX_ENTRY_INVALID_OR_DUPLICATE"});continue;}
  seen.add(name);
  const size=typeof item.size==="number"?item.size:typeof item.size==="string"&&/^\d+$/.test(item.size)?Number(item.size):NaN;
  if(!Number.isSafeInteger(size)||size<0){unresolved.push({item,reason:"INDEX_SIZE_UNRESOLVED"});continue;}
  entries.push({name,size,type:item.type??null});
 }
 return {entries,unresolved,inventoryComplete:unresolved.length===0};
}
export function bindSecAttachmentBytesR3(index,originals){
 const parsed=parseSecAttachmentIndexR3(index), entries=[], unresolved=[...parsed.unresolved];
 const map=new Map();
 for(const original of Array.isArray(originals)?originals:[]){
  if(map.has(original?.name))unresolved.push({name:original?.name,reason:"DUPLICATE_ORIGINAL"});
  map.set(original?.name,original);
 }
 for(const entry of parsed.entries){
  const original=map.get(entry.name);map.delete(entry.name);
  if(!(original?.bytes instanceof Uint8Array)||original.bytes.byteLength!==entry.size){unresolved.push({name:entry.name,reason:"ORIGINAL_SIZE_OR_BYTES_MISSING"});entries.push({...entry});continue;}
  entries.push({...entry,bytes:original.bytes,sha256:original.sha256});
 }
 for(const name of map.keys())unresolved.push({name,reason:"UNLISTED_ORIGINAL"});
 return {entries,unresolved,inventoryComplete:parsed.inventoryComplete&&unresolved.length===0};
}
// Only a restricted, explicit HTML subset is accepted; complex tables and markup require review.
export function reviewSimpleGuidanceHtmlR3(bytes,meta){
 const html=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
 if(/<(?:script|style|table|img|svg|object|iframe|canvas)\b/i.test(html))return {complete:false,sourceHash:meta.sha256};
 const text=html.replace(/<!doctype html>/gi,"").replace(/<\/?(?:html|body|p|div|section|article|h[1-6])\s*>|<br\s*\/?\s*>/gi,"\n").replace(/<\/?(?:b|strong|em|i|span)\s*>/gi,"").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&");
 if(/[<>]|&(?:#\w+|\w+);/.test(text))return {complete:false,sourceHash:meta.sha256};
 return {complete:true,sourceHash:meta.sha256,text:text.trim()};
}
