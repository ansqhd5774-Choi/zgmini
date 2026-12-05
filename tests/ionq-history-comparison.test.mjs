import test from 'node:test';
import assert from 'node:assert/strict';
import {compareIonqHistoryPoint,summarizeIonqComparisons} from '../lib/ionq-history-comparison.mjs';
const p=(year,value,method=value===null?'MISSING':'REPORTED')=>({start:year+'-07-01',end:year+'-09-30',value,method,sources:[]});
const make=(id,a,b,unit='USD')=>({id,unit,quarterly:[p('2025',a),p('2026',b)],annual:[],cumulative:[],points:[]});
const cmp=s=>compareIonqHistoryPoint(s,'quarterly',s.quarterly[1]);
test('same-quarter revenue comparison uses only same-year-ago dates',()=>{
 const s=make('revenue',39866000,173831000),r=cmp(s);
 assert.equal(r.delta,133965000);assert.ok(Math.abs(r.percent-336.03822806401445)<1e-9);
 assert.equal(r.status,'PERCENT_COMPARABLE');
 s.quarterly[0].start='2025-01-01';assert.equal(cmp(s),null);
});
test('negative values and sign changes never become misleading percentages',()=>{
 for(const [a,b,status] of [[-100,-200,'NEGATIVE_WIDENED'],[-200,-100,'NEGATIVE_NARROWED'],[-100,50,'POSITIVE_TURNAROUND'],[50,-100,'NEGATIVE_TURNAROUND'],[0,10,'ZERO_OR_SIGN_BOUNDARY'],[0,0,'UNCHANGED_ZERO']]){
  const r=cmp(make('operatingCashFlow',a,b));assert.equal(r.percent,null);assert.equal(r.status,status);assert.equal(r.delta,b-a);
 }
});
test('missing EPS, distinct periods, duplicate prior rows and unsupported series stay distinct',()=>{
 const s=make('basicEps',null,1.42,'USD/shares');assert.equal(cmp(s).status,'MISSING');assert.equal(cmp(s).delta,null);
 assert.equal(cmp(make('assets',1,2)),null);assert.equal(compareIonqHistoryPoint(s,'cumulative',s.quarterly[1]),null);
 s.quarterly.push({...s.quarterly[0]});assert.equal(cmp(s),null);
 assert.equal(cmp(make('basicEps',-1.56,-1.82,'USD/shares')).delta,-0.26);
});
test('summarizes only aligned prior periods and keeps missing pairs in denominator',()=>{
 const r=summarizeIonqComparisons({series:[make('revenue',100,120),make('basicEps',null,1.42,'USD/shares'),make('assets',100,150)]});
 assert.deepEqual(r.totals,{total:2,valid:1,percent:1,missing:1});
 assert.equal(r.providerCalls,0);assert.equal(r.publicationAllowed,false);
});

test('balance and closing share counts compare exact prior-year reporting dates only',()=>{
 const point=(end,value)=>({start:null,end,value,method:'REPORTED',sources:[]});
 const s={id:'balanceShares',kind:'balance',unit:'shares',points:[point('2025-09-30',325308961),point('2026-09-30',408947279)]};
 const r=compareIonqHistoryPoint(s,'points',s.points[1]);
 assert.equal(r.delta,83638318);assert.ok(Math.abs(r.percent-25.71042548071709)<1e-9);
 assert.equal(compareIonqHistoryPoint({...s,id:'coverShares',kind:'cover'},'points',s.points[1]),null);
 assert.equal(compareIonqHistoryPoint(s,'points',{...s.points[1],end:'2026-09-29'}),null);
 assert.equal(compareIonqHistoryPoint(s,'points',{...s.points[1],start:'2026-01-01'}),null);
 assert.equal(compareIonqHistoryPoint({...s,points:[...s.points,s.points[0]]},'points',s.points[1]),null);
 assert.equal(compareIonqHistoryPoint(s,'points',{...s.points[1],method:'DERIVED_DIFFERENCE'}).status,'MISSING');
 assert.deepEqual(summarizeIonqComparisons({series:[s]}).totals,{total:1,valid:1,percent:1,missing:0});
});
