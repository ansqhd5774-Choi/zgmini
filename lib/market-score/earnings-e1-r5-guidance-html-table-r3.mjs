import {reviewSimpleGuidanceHtmlR3} from "./earnings-e1-r5-guidance-sec-index-r3.mjs";
import {createHash} from 'node:crypto';
import {normalizeSecGuidanceText} from './earnings-e1-r5-guidance-r2.mjs';

// Real retained SEC HTML uses attributes, inline XBRL and numeric entities.
// Normalize visible text using the existing parser, without synthesizing the
// extractor's grammar, inferring table headers or treating its output as truth.
export function reviewRetainedSecHtmlR3(bytes,meta){
 const sourceHash=createHash('sha256').update(bytes).digest('hex');
 if(sourceHash!==meta?.sha256?.toLowerCase())return {complete:false,sourceHash,reason:'ORIGINAL_HASH_MISMATCH'};
 const html=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 if(!/<html\b/i.test(html)||!/<\/html\s*>/i.test(html))return {complete:false,sourceHash,reason:'HTML_ROOT_INCOMPLETE'};
 const visible=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<ix:(?:header|hidden)\b[^>]*>[\s\S]*?<\/ix:(?:header|hidden)\s*>/gi,'');
 let invalid=false;
 const text=normalizeSecGuidanceText(visible).replace(/&#(?:x([0-9a-f]+)|(\d+));/gi,(entity,hex,decimal)=>{
  const cp=Number.parseInt(hex??decimal,hex?16:10);
  if(cp<=0||cp>0x10ffff||(cp>=0xd800&&cp<=0xdfff)){invalid=true;return entity;}
  return String.fromCodePoint(cp);
 });
 if(invalid||!text.trim())return {complete:false,sourceHash,reason:invalid?'ENTITY_INVALID':'EMPTY_REVIEW'};
 return {complete:true,sourceHash,text,textHash:createHash('sha256').update(text).digest('hex'),method:'RETAINED_SEC_HTML_VISIBLE_TEXT_R3',contextInferred:false};
}
// Only explicit six-column guidance tables; no inferred headers or merged cells.
export function reviewGuidanceHtmlTableR3(bytes,meta){
 const html=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
 const fail=()=>({complete:false,sourceHash:meta.sha256});
 if(!/<table\s*>/i.test(html))return reviewSimpleGuidanceHtmlR3(bytes,meta);
 let invalid=false;
 const replaced=html.replace(/<table\s*>([\s\S]*?)<\/table\s*>/gi,(_,body)=>{
  const rows=[];
  const rest=body.replace(/<\/?(?:thead|tbody|tfoot)\s*>/gi,"").replace(/<tr\s*>([\s\S]*?)<\/tr\s*>/gi,(_,row)=>{
   const cells=[];
   const remainder=row.replace(/<(td|th)\s*>([\s\S]*?)<\/\1\s*>/gi,(_,tag,value)=>{
    const clean=reviewSimpleGuidanceHtmlR3(Buffer.from(value),meta);
    if(!clean.complete||/[|\r\n]/.test(clean.text??"")||!clean.text?.trim())invalid=true;
    cells.push({tag:tag.toLowerCase(),text:clean.text});return "";
   });
   if(remainder.trim()||cells.length!==6){invalid=true;return "";}
   if(cells.every(c=>c.tag==="th")){
    if(cells.map(c=>c.text.toLowerCase()).join("|")!=="type|period|basis|metric|unit|value")invalid=true;
   }else if(cells.every(c=>c.tag==="td")&&/^(guidance|outlook|forecast)$/i.test(cells[0].text??""))rows.push("| "+cells.map(c=>c.text).join(" | ")+" |");
   else invalid=true;
   return "";
  });
  if(rest.trim()||!rows.length)invalid=true;
  return "\n"+rows.join("\n")+"\n";
 });
 if(invalid)return fail();
 return reviewSimpleGuidanceHtmlR3(Buffer.from(replaced),meta);
}
