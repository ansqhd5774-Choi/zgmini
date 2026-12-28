import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {reviewRetainedSecHtmlR3} from '../lib/market-score/earnings-e1-r5-guidance-html-table-r3.mjs';
import {inspectM5RetainedTextReadonly} from '../scripts/pc-writer/earnings-r5-m5-text-readiness-readonly.mjs';
function review(html,override={}){const bytes=Buffer.from(html),sha256=createHash('sha256').update(bytes).digest('hex');return reviewRetainedSecHtmlR3(bytes,{sha256,...override});}
test('styled actual-format SEC HTML retains visible numbers and table cells without invented context',()=>{
 const html='<html><head><style>.x{color:red}</style></head><body><ix:header><ix:hidden>FY2099 EPS 999</ix:hidden><ix:references>GHOST GUIDANCE</ix:references></ix:header><div style="font-size:12px">FY2027 outlook</div><table style="width:100%"><tr><td>GAAP EPS</td><td>$1.20&#8211;$1.50</td></tr></table><script>invented=999</script></body></html>';
 const r=review(html);assert.equal(r.complete,true);assert.equal(r.contextInferred,false);
 assert.ok(r.text.includes('FY2027 outlook'));assert.ok(r.text.includes('GAAP EPS | $1.20–$1.50'));
 assert.ok(!r.text.includes('2099'));assert.ok(!r.text.includes('invented'));assert.ok(!r.text.includes('color:red'));
 assert.ok(!r.text.includes('GHOST GUIDANCE'));
 assert.equal(r.textHash,createHash('sha256').update(r.text).digest('hex'));
});
test('bad source, truncated roots and invalid numeric entities remain explicit failures',()=>{
 assert.equal(review('<html><body>data</body></html>',{sha256:'a'.repeat(64)}).reason,'ORIGINAL_HASH_MISMATCH');
 assert.equal(review('<html>truncated').reason,'HTML_ROOT_INCOMPLETE');
 assert.equal(review('<html><body>&#0;</body></html>').reason,'ENTITY_INVALID');
});
test('removed comments and hidden XBRL do not concatenate surrounding tokens into markup or invented words',()=>{
 const r=review('<html><body><p>GA<!-- comment -->AP</p><p>EPS<ix:hidden>999</ix:hidden>USD/SHARE</p></body></html>');
 assert.equal(r.complete,true);assert.ok(r.text.includes('GA AP'));assert.ok(!r.text.includes('GAAP'));
 assert.ok(r.text.includes('EPS USD/SHARE'));
});
test('review packet preserves full normalized text but never populates its own expected labels',()=>{
 const bytes=Buffer.from('<html><body><p>Guidance FY2027 GAAP EPS (USD/SHARE): 1 to 2</p></body></html>');
 const retained={sampleSha256:'s',manifestSha256:'m',report:[{status:'VERIFIED_ENVELOPE',inventoryComplete:true}],filings:[{
  cik:'0000000001',accession:'0000000001-26-000001',acceptedAt:'2026-12-27T12:00:00.000Z',documents:[{document:'ex99.htm',type:'EX-99.1',bytes,sourceHash:createHash('sha256').update(bytes).digest('hex'),parentSourceHash:'p'}],
 }]};
 const r=inspectM5RetainedTextReadonly(null,{asOf:'2026-12-27T23:59:59.000Z',retained,includeReviewPacket:true});
 assert.equal(r.extractedRecords,1);assert.equal(r.reviewPacket.length,1);
 assert.equal(r.reviewPacket[0].referenceDraft.expected,null);assert.equal(r.reviewPacket[0].referenceDraft.independentReview,false);
 assert.equal(r.reviewPacket[0].sourceHash,createHash('sha256').update(r.reviewPacket[0].text).digest('hex'));
 assert.equal(r.metrics,null);assert.equal(r.m5Complete,false);
});
