import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {reviewRetainedSecHtmlR3} from '../lib/market-score/earnings-e1-r5-guidance-html-table-r3.mjs';
function review(html,override={}){const bytes=Buffer.from(html),sha256=createHash('sha256').update(bytes).digest('hex');return reviewRetainedSecHtmlR3(bytes,{sha256,...override});}
test('styled actual-format SEC HTML retains visible numbers and table cells without invented context',()=>{
 const html='<html><head><style>.x{color:red}</style></head><body><ix:header><ix:hidden>FY2099 EPS 999</ix:hidden></ix:header><div style="font-size:12px">FY2027 outlook</div><table style="width:100%"><tr><td>GAAP EPS</td><td>$1.20&#8211;$1.50</td></tr></table><script>invented=999</script></body></html>';
 const r=review(html);assert.equal(r.complete,true);assert.equal(r.contextInferred,false);
 assert.ok(r.text.includes('FY2027 outlook'));assert.ok(r.text.includes('GAAP EPS | $1.20–$1.50'));
 assert.ok(!r.text.includes('2099'));assert.ok(!r.text.includes('invented'));assert.ok(!r.text.includes('color:red'));
 assert.equal(r.textHash,createHash('sha256').update(r.text).digest('hex'));
});
test('bad source, truncated roots and invalid numeric entities remain explicit failures',()=>{
 assert.equal(review('<html><body>data</body></html>',{sha256:'a'.repeat(64)}).reason,'ORIGINAL_HASH_MISMATCH');
 assert.equal(review('<html>truncated').reason,'HTML_ROOT_INCOMPLETE');
 assert.equal(review('<html><body>&#0;</body></html>').reason,'ENTITY_INVALID');
});
