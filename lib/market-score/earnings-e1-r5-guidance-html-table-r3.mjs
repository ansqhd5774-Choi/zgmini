import {reviewSimpleGuidanceHtmlR3} from "./earnings-e1-r5-guidance-sec-index-r3.mjs";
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
