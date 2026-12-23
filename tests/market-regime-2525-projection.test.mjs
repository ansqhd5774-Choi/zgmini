import test from 'node:test';
import assert from 'node:assert/strict';
import {projectMarketRegime} from '../lib/market-score/market-regime-2525.mjs';
const ids=['rates','credit','liquidity','fundFlows','breadth','dollarFx','inflation','employment','growth','consumption','earnings','commodities'];
const row=i=>{const date=new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),updatedAt=date+'T12:00:00.000Z',score=40+i;return {date,storedAt:Date.parse(updatedAt),body:{status:'SUCCESS',asOfDate:date,updatedAt,overall:{status:'READY',score},domains:ids.map(id=>({id,status:'READY',score}))}}};
const rows=Array.from({length:13},(_,i)=>row(i));
test('final score projection preserves input and confirms current regime',()=>{const a=structuredClone(rows),last=a.at(-1),before=JSON.stringify(a),r=projectMarketRegime(a.slice(0,-1),last.body,last.storedAt);assert.equal(r.status,'READY');assert.equal(r.points.length,13);assert.equal(r.current.provisional,false);assert.equal(JSON.stringify(a),before);assert.equal(r.points.at(-1).leading,57);});
test('missing day or incomplete current never carries confirmed state',()=>{const a=structuredClone(rows),last=a.at(-1);assert.equal(projectMarketRegime(a.slice(0,-1).filter((_,i)=>i!==5),last.body,last.storedAt).current,null);last.body.domains.pop();assert.equal(projectMarketRegime(a.slice(0,-1),last.body,last.storedAt).current,null);});
test('future snapshot and duplicate historical date do not contaminate projection',()=>{const a=structuredClone(rows),last=a.at(-1),h=a.slice(0,-1);assert.deepEqual(projectMarketRegime([...h,row(13)],last.body,last.storedAt),projectMarketRegime(h,last.body,last.storedAt));assert.equal(projectMarketRegime([...h,h[5]],last.body,last.storedAt).current,null);});
test('stale current date cannot be presented as fresh',()=>{const last=rows.at(-1);assert.equal(projectMarketRegime(rows,last.body,last.storedAt+86400000).status,'UNAVAILABLE');});

test('reference trend never overwrites actual scores or current state',()=>{
 const a=structuredClone(rows),last=a.at(-1),h=a.slice(0,-1);
 const baseline=projectMarketRegime(h,last.body,last.storedAt);
 for(const d of last.body.domains)d.trend=h.map(p=>({label:p.date,value:99}));
 assert.deepEqual(projectMarketRegime(h,last.body,last.storedAt).points.filter(p=>p.sourceMode==='ACTUAL'),baseline.points);
});
test('complete exact-date reference fills missing historical point without changing actual state',()=>{
 const a=structuredClone(rows),last=a.at(-1),missing=a[5].date,h=a.slice(0,-1).filter(p=>p.date!==missing);
 const baseline=projectMarketRegime(h,last.body,last.storedAt);
 for(const d of last.body.domains)d.trend=[{label:missing,value:45}];
 const result=projectMarketRegime(h,last.body,last.storedAt);
 assert.deepEqual(result.current,baseline.current);
 assert.deepEqual(result.points.filter(p=>p.sourceMode==='ACTUAL'),baseline.points);
 const p=result.points.find(p=>p.date===missing);
 assert.equal(p.sourceMode,'REFERENCE_NOT_PIT');
 assert.equal(p.leading,32.5);assert.equal(p.lagging,32.5);
});
test('incomplete reference and future observation fail closed without zero substitution',()=>{
 const a=structuredClone(rows),last=a.at(-1),missing=a[5].date,h=a.slice(0,-1).filter(p=>p.date!==missing);
 for(const d of last.body.domains)d.trend=[{date:missing,value:45},{date:'2026-01-14',value:90}];
 for(const d of last.body.domains.slice(0,3))d.trend[0].value=null;
 const result=projectMarketRegime(h,last.body,last.storedAt);
 assert.equal(result.points.some(p=>p.date===missing||p.date==='2026-01-14'),false);
 assert.equal(result.current,null);
});

test('reference group coverage accepts four valid domains and normalizes weights',()=>{
 const a=structuredClone(rows),last=a.at(-1),missing=a[5].date,h=a.slice(0,-1).filter(p=>p.date!==missing);
 for(const d of last.body.domains)d.trend=[{date:missing,value:45}];
 for(const i of [4,5,10,11])last.body.domains[i].trend=[];
 const p=projectMarketRegime(h,last.body,last.storedAt).points.find(p=>p.date===missing);
 assert.equal(p.sourceMode,'REFERENCE_NOT_PIT');assert.equal(p.leading,32.5);assert.equal(p.lagging,32.5);
});

test('partial reference classification preserves independent actual regime',()=>{
 const a=structuredClone(rows),last=a.at(-1),h=a.slice(0,-1),baseline=projectMarketRegime(h,last.body,last.storedAt);
 for(const [i,d] of last.body.domains.entries())if(![4,5,10,11].includes(i))d.trend=Array.from({length:13},(_,j)=>({date:new Date(Date.UTC(2025,11,19+j)).toISOString().slice(0,10),value:40+j}));
 const result=projectMarketRegime(h,last.body,last.storedAt);
 assert.deepEqual(result.current,baseline.current);
 assert.deepEqual(result.points.filter(p=>p.sourceMode==='ACTUAL'),baseline.points);
 const p=result.points.find(p=>p.date==='2025-12-31');assert.equal(p.sourceMode,'REFERENCE_NOT_PIT');assert.ok(p.displayState>=1&&p.displayState<=16);
});

test('reference uses existing observation anchors and never future values',()=>{
 const last=structuredClone(rows.at(-1));
 for(const d of last.body.domains)d.trend=[{date:'2026-01-01',value:45},{date:'2026-01-12',value:60},{date:'2026-01-14',value:99}];
 const result=projectMarketRegime([],last.body,last.storedAt),byDate=new Map(result.points.map(p=>[p.date,p]));
 assert.equal(byDate.get('2026-01-01').leading,32.5);
 assert.equal(byDate.has('2026-01-05'),false);
 assert.equal(byDate.has('2025-12-31'),false);
 assert.equal(byDate.get('2026-01-12').leading,85);
 assert.equal(byDate.has('2026-01-14'),false);
});
