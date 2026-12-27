import test from 'node:test';
import assert from 'node:assert/strict';
import {METRICS,AXES,CAPS} from '../lib/company-analysis-v4/registry.mjs';
import {calculateMetrics,effectiveTaxRate} from '../lib/company-analysis-v4/metrics.mjs';
import {aggregate,evaluateCompany} from '../lib/company-analysis-v4/engine.mjs';
import {midRank,peerScore} from '../lib/company-analysis-v4/percentile.mjs';
import {survival} from '../lib/company-analysis-v4/survival.mjs';
import {latestFacts} from '../lib/company-analysis-v4/pit.mjs';
import {publicSnapshot} from '../lib/company-analysis-v4/public-guard.mjs';
import {readFileSync,readdirSync} from 'node:fs';
const scores=Object.fromEntries(METRICS.map(m=>[m.id,80]));
const base={profile:'GENERAL',sector:'IT',revenue:100,prior_revenue:80,operating_income:20,prior_operating_income:10,ocf:30,capex:10,prior_ocf:20,prior_capex:10,da:5,gross_profit:50,net_income:15,income_tax:5,pretax_income:20,avg_invested_capital:100,avg_total_assets:200,total_assets:200,total_debt:40,cash:20,short_term_investments:0,current_assets:50,current_liabilities:25,interest_expense:2,stockholders_equity:100};
const market={ev:100,market_cap:90,volatility:.2,mdd:.1,return_6m:.2,return_1m:.05};
test('01 weights',()=>{assert.equal(METRICS.reduce((s,m)=>s+m.weight,0),100);assert.equal(Object.values(AXES).reduce((s,w)=>s+w,0),100)});
test('02 substitution',()=>{const r=calculateMetrics({...base,operating_income:-10},market);assert.equal(r.substitute,true);assert.equal(r.values.V01,null);assert.equal(r.values.V04,1);assert.equal(aggregate(scores,true).coverageWeight,100)});
test('03 removed metric',()=>{assert.ok(!METRICS.some(m=>m.id==='Q02'));assert.ok(!Object.hasOwn(calculateMetrics(base,market).values,'Q02'))});
test('04 survival only',()=>{assert.ok(!METRICS.some(m=>m.id==='S04'));assert.equal(survival({...base,cash:1},-12).cap,25)});
test('05 renormalization',()=>{assert.equal(aggregate({G01:80}).baseScore,80)});
test('06 coverage',()=>{assert.equal(aggregate({G01:80}).status,'PARTIAL');assert.equal(aggregate(scores).status,'READY');assert.equal(aggregate({}).status,'MISSING')});
test('07 tax',()=>{assert.equal(effectiveTaxRate(-1,10,1),0);assert.equal(effectiveTaxRate(1,10,1),.35);assert.equal(effectiveTaxRate(1,-1,1),0)});
test('08 midrank',()=>{assert.equal(midRank(2,[2,2,2]),50);assert.ok(midRank(100,[1,2,3])<=100)});
test('09 fallback',()=>{assert.equal(peerScore(1,'G01','IT',[{profile:'GENERAL',sector:'IT',values:{G01:1}}]).peerFallback,true)});
test('10 cap',()=>{const peers=[{profile:'GENERAL',sector:'IT',values:calculateMetrics(base,market).values}];for(const cash of [100,15,10,1]){const r=evaluateCompany({...base,cash,ocf:0,capex:12},market,peers);assert.ok(r.finalScore<=Math.min(r.baseScore,r.risk.cap))}});
test('11 PIT',()=>{const f={cik:'1',metric_key:'revenue',period_end:'2025-12-31',form_type:'10-K',acceptance_at:'2026-02-01T00:00:00Z',value_num:1};assert.equal(latestFacts([f,{...f,acceptance_at:'2026-03-01T00:00:00Z',value_num:2}],'2026-02-15T00:00:00Z')[0].value_num,1)});
const snapshot=()=>publicSnapshot({status:'READY',coverageWeight:100,finalScore:80,rankPct:90,axes:{G:80},risk:{grade:'Normal',flags:[]},rawValues:{V01:999},baseScore:99},{cik:'1',as_of_date:'2026-12-27'},{revenue:100,market_cap:999,price:999});
test('12 private market guard',()=>{assert.doesNotMatch(JSON.stringify(snapshot()),/market_cap|price|rawValues|V01|999/)});
test('13 no forbidden provider',()=>{const dir=new URL('../lib/company-analysis-v4/',import.meta.url);for(const f of readdirSync(dir).filter(x=>x.endsWith('.mjs')))assert.doesNotMatch(readFileSync(new URL(f,dir),'utf8'),/api\.alpaca|alpaca.markets/i)});
test('14 IP guard',()=>{assert.doesNotMatch(JSON.stringify(snapshot()),/baseScore|base_score|survival_cap|weight|metricScores|V01/i)});
test('15 objective text',()=>{assert.doesNotMatch(JSON.stringify(snapshot()),/강점|우수|양호|보통|약점|최상|부진|취약|매력 구간|독립 위젯|단순 조회용|추상 점수|세부 산식|자체 산출/)});
// Independent expected values; synthetic sector archetypes, not actual issuer data.
const golden=[
 ['IT growth',{revenue:160,prior_revenue:80},{},'G01',1],
 ['manufacturing contraction',{revenue:40,prior_revenue:80},{},'G01',-.5],
 ['consumer zero base',{prior_revenue:0},{},'G01',null],
 ['healthcare earnings growth',{operating_income:30},{},'G02',2],
 ['IT loss base',{prior_operating_income:-1},{},'G02',null],
 ['manufacturing FCF growth',{ocf:40},{},'G03',2],
 ['consumer FCF zero base',{prior_ocf:10},{},'G03',null],
 ['healthcare gross margin',{gross_profit:25},{},'P01',.25],
 ['IT negative margin',{operating_income:-10},{},'P02',-.1],
 ['manufacturing missing revenue',{revenue:null},{},'P01',null],
 ['consumer ROIC',{income_tax:5},{},'C01',.15],
 ['healthcare loss ROIC',{operating_income:-10},{},'C01',-.1],
 ['IT zero capital',{avg_invested_capital:0},{},'C01',null],
 ['manufacturing FCF margin',{ocf:5},{},'Q01',-.05],
 ['consumer accruals',{net_income:50},{},'Q03',.1],
 ['healthcare missing assets',{avg_total_assets:null},{},'Q03',null],
 ['IT coverage',{interest_expense:4},{},'S01',5],
 ['manufacturing net cash',{cash:65},{},'S02',-1],
 ['consumer zero liabilities',{current_liabilities:0},{},'S03',null],
 ['healthcare EBITDA multiple',{},{ev:200},'V01',8],
 ['IT EBITDA zero',{operating_income:-5},{},'V04',1],
 ['manufacturing negative FCF',{ocf:0},{},'V02',-.1],
 ['consumer loss PE',{net_income:-1},{},'V03',null],
 ['healthcare volatility',{},{volatility:0},'R01',0],
 ['IT invalid drawdown',{},{mdd:1.01},'R02',null],
 ['manufacturing momentum',{},{return_6m:.1,return_1m:.2},'R03',-.1]
];
for(const [name,f,m,key,expected] of golden)test('golden '+name,()=>{
 const actual=calculateMetrics({...base,...f},{...market,...m}).values[key];
 if(expected===null)assert.equal(actual,null);else {assert.ok(Number.isFinite(actual));assert.ok(Math.abs(actual-expected)<1e-12);}
});
for(const [cash,grade,cap] of [[18,'Normal',100],[12,'Caution',65],[6,'Danger',45],[5,'Severe',25]])test('golden runway '+cash,()=>{
 const result=survival({...base,cash},-12);assert.equal(result.grade,grade);assert.equal(result.cap,cap);
});
