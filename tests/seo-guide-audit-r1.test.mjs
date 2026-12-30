import test from 'node:test';
import assert from 'node:assert/strict';
import {guideCases,traceGuide} from '../scripts/seo-canonical-edge-health.mjs';
import {compareGuideAgents} from '../scripts/seo-production-health.mjs';
test('32 distinct URL and agent cases',()=>{
 const cases=guideCases();
 assert.equal(cases.length,32);
 assert.equal(new Set(cases.map(c=>c.url+' '+c.agent)).size,32);
});
test('legacy redirect preserves exact entity bytes',async()=>{
 const c=guideCases().find(c=>c.url==='https://zgmini.kr/guide/fear-greed/'&&c.agent==='browser');
 const bytes=Uint8Array.from([60,255,62]);
 const r=await traceGuide(c,async url=>url===c.url?new Response(null,{status:308,headers:{location:c.expected}}):new Response(bytes,{headers:{'content-type':'text/html'}}));
 assert.equal(r.error,null);
 assert.deepEqual([...r.htmlBytes],[...bytes]);
 assert.equal(r.hops.length,2);
});
test('redirect loop is rejected',async()=>{
 const c=guideCases()[0];
 const r=await traceGuide(c,async()=>new Response(null,{status:308,headers:{location:c.url}}));
 assert.equal(r.error,'redirect_loop');
});
test('external redirect never fetched',async()=>{
 let calls=0;
 const r=await traceGuide(guideCases()[0],async()=>{calls++;return new Response(null,{status:308,headers:{location:'https://example.com/'}})});
 assert.equal(calls,1);assert.equal(r.error,'unexpected_destination');
});
test('agent differences detect blocked crawler',()=>{
 const browser={url:'https://zgmini.kr/',agent:'browser',hops:[{status:200}],error:null};
 const bot={...browser,agent:'googlebot',hops:[{status:403}],error:'invalid_redirect'};
 assert.deepEqual(compareGuideAgents([browser,bot])[0].fields,['redirects','error']);
 assert.deepEqual(compareGuideAgents([browser,{...browser,agent:'googlebot'}]),[]);
});
