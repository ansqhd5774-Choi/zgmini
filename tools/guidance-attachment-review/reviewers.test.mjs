import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createCanvas} from "@napi-rs/canvas";
import {reviewPdf,reviewImage} from "./reviewers.mjs";
import {buildAttachmentGuidancePipelineAsyncR3} from "../../lib/market-score/earnings-e1-r5-guidance-attachments-r3.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex");
const phrase="Revenue guidance 2027";
function pdf(objects){
 const chunks=[Buffer.from("%PDF-1.4\n")], offsets=[0];let size=chunks[0].length;
 for(let i=0;i<objects.length;i++){offsets.push(size);const b=Buffer.concat([Buffer.from((i+1)+" 0 obj\n"),Buffer.from(objects[i]),Buffer.from("\nendobj\n")]);chunks.push(b);size+=b.length;}
 chunks.push(Buffer.from("xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(x=>String(x).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+size+"\n%%EOF\n"));return Buffer.concat(chunks);
}
const stream=(dict,b)=>Buffer.concat([Buffer.from("<< "+dict+" /Length "+b.length+" >>\nstream\n"),b,Buffer.from("\nendstream")]);
const catalog="<< /Type /Catalog /Pages 2 0 R >>", pages="<< /Type /Pages /Kids [3 0 R] /Count 1 >>";
const textPdf=()=>pdf([catalog,pages,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",stream("",Buffer.from("BT /F1 24 Tf 30 100 Td ("+phrase+") Tj ET"))]);
function image(){const c=createCanvas(1200,400),ctx=c.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,1200,400);ctx.fillStyle="black";ctx.font="64px sans-serif";ctx.fillText(phrase,60,200);return c;}
function scannedPdf(){const jpeg=image().toBuffer("image/jpeg");return pdf([catalog,pages,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 200] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>",stream("/Type /XObject /Subtype /Image /Width 1200 /Height 400 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode",jpeg),stream("",Buffer.from("q 600 0 0 200 0 0 cm /Im1 Do Q"))]);}
const opts=b=>({sha256:hash(b),langPath:process.env.GUIDANCE_OCR_LANG_PATH});
test("actual text PDF",async()=>{const b=textPdf();const r=await reviewPdf(b,opts(b));assert.match(r.text,/Revenue guidance 2027/);assert.equal(r.sourceHash,hash(b));assert.equal(r.method,"PDF_TEXT");});
test("actual image OCR",async()=>{const b=image().toBuffer("image/png");const r=await reviewImage(b,opts(b));assert.match(r.text,/Revenue guidance 2027/i);assert.equal(r.sourceHash,hash(b));});
test("actual scanned PDF OCR",async()=>{const b=scannedPdf();const r=await reviewPdf(b,opts(b));assert.match(r.text,/Revenue guidance 2027/i);assert.equal(r.method,"PDF_OCR");assert.equal(r.sourceHash,hash(b));});
test("reject mismatched original",async()=>{await assert.rejects(reviewPdf(textPdf(),{sha256:"0".repeat(64)}),/ORIGINAL_HASH_MISMATCH/);});
test("async inventory receives actual PDF text",async()=>{const b=textPdf();const result=await buildAttachmentGuidancePipelineAsyncR3([{filing:{cik:"0000000001",accession:"0000000001-26-000001"},inventoryComplete:true,entries:[{name:"ex99.pdf",bytes:b,sha256:hash(b)}]}],"2026-12-27",{PDF:reviewPdf});assert.equal(result.inventories[0].complete,true);assert.match(result.inventories[0].documents[0].text,/Revenue guidance 2027/);});
