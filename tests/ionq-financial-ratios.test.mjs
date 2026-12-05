import test from 'node:test';
import assert from 'node:assert/strict';
import {buildIonqFinancialRatios,buildIonqBookValuePerShare} from '../lib/ionq-financial-ratios.mjs';
const src=(accession='A')=>({accession,filed:'2026-11-05'});
const p=(value,start='2026-07-01',end='2026-09-30',sources=[src()],method='REPORTED')=>({start,end,value,sources,method});
const s=(id,points,group='quarterly',unit='USD')=>({id,unit,quarterly:[],annual:[],points:[],[group]:points});
const fixture=()=>({series:[s('revenue',[p(173831000)]),s('operatingIncome',[p(-433075000)]),s('consolidatedIncome',[p(563114000)]),s('operatingCashFlow',[p(-315537000,undefined,undefined,[src(),src('B')],'DERIVED_DIFFERENCE')]),s('assets',[p(7852952000,null)],'points'),s('liabilities',[p(2828513000,null)],'points'),s('parentEquity',[p(4990373000,null)],'points')]});
const get=(r,id,group='quarterly')=>r.series.find(s=>s.id===id)[group][0];
test('five ratios preserve signed margins and derive consolidated equity from A-L',()=>{
 const r=buildIonqFinancialRatios(fixture());
 assert.deepEqual(r.count,{total:5,valid:5,missing:0});
 for(const [id,expected,group] of [['operatingMargin',-249.135654745126],['netMargin',323.9433702849319],['operatingCashFlowMargin',-181.51940678014853],['debtToEquity',56.295100806279066,'points'],['equityRatio',63.98153204043524,'points']])assert.ok(Math.abs(get(r,id,group).value-expected)<1e-9);
 assert.deepEqual(get(r,'debtToEquity','points').inputs.map(i=>i.id),['assets','liabilities']);
});
test('zero or negative revenue does not produce margins; negative equity ratio remains meaningful',()=>{
 const f=fixture();f.series[0].quarterly[0].value=0;f.series[4].points[0].value=100;f.series[5].points[0].value=120;
 const r=buildIonqFinancialRatios(f);
 assert.equal(get(r,'operatingMargin').reason,'NONPOSITIVE_REVENUE');
 assert.equal(get(r,'debtToEquity','points').reason,'NONPOSITIVE_EQUITY');
 assert.equal(get(r,'equityRatio','points').value,-20);
});
test('different periods, units, filing anchors and missing data are excluded',()=>{
 const f=fixture();f.series[1].quarterly[0].sources=[src('C')];f.series[2].quarterly[0].start='2026-01-01';f.series[3].unit='shares';
 const r=buildIonqFinancialRatios(f);
 assert.equal(get(r,'operatingMargin').reason,'FILING_MISMATCH');
 assert.equal(get(r,'netMargin').reason,'MISSING_INPUT');
 assert.equal(get(r,'operatingCashFlowMargin').reason,'MISSING_INPUT');
});
test('two derived inputs require matching annual and nine-month sources',()=>{
 const f=fixture();f.series[0].quarterly[0].method='DERIVED_DIFFERENCE';f.series[0].quarterly[0].sources=[src(),src('B')];
 f.series[1].quarterly[0].method='DERIVED_DIFFERENCE';f.series[1].quarterly[0].sources=[src(),src('C')];
 assert.equal(get(buildIonqFinancialRatios(f),'operatingMargin').reason,'FILING_MISMATCH');
 assert.equal(get(buildIonqFinancialRatios(f),'operatingCashFlowMargin').reason,null);
});

test('book value uses same filing parent equity and closing common shares only',()=>{
 const equity={...s('parentEquity',[p(4990373000,null)],'points'),kind:'balance'};
 const closing={...s('balanceShares',[p(408947279,null)],'points','shares'),kind:'balance'};
 const cover={...s('coverShares',[p(432462651,null)],'points','shares'),kind:'cover'};
 const h={series:[equity,closing,cover]};
 const r=buildIonqBookValuePerShare(h);
 assert.deepEqual(r.count,{total:1,valid:1,missing:0});
 assert.ok(Math.abs(get(r,'bookValuePerShare','points').value-12.20297396819212)<1e-9);
 assert.deepEqual(get(r,'bookValuePerShare','points').inputs.map(x=>x.id),['parentEquity','balanceShares']);
 closing.points[0].sources=[src('B')];
 assert.equal(get(buildIonqBookValuePerShare(h),'bookValuePerShare','points').reason,'FILING_MISMATCH');
 closing.points[0].sources=[src()];closing.points[0].value=0;
 assert.equal(get(buildIonqBookValuePerShare(h),'bookValuePerShare','points').reason,'INVALID_SHARES');
 assert.equal(get(buildIonqBookValuePerShare({series:[equity,cover]}),'bookValuePerShare','points').reason,'MISSING_INPUT');
 closing.points[0].value=2;equity.points[0].value=-100;
 assert.equal(get(buildIonqBookValuePerShare(h),'bookValuePerShare','points').value,-50);
});
