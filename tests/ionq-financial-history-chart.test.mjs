import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const file=new URL('../app/companies/company-financial-history.tsx',import.meta.url),mod={exports:{}};
new Function('require','module','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(createRequire(file),mod,mod.exports);
const source={accession:'0001193125-26-071562',filed:'2026-02-25',form:'10-K',start:'2025-01-01',end:'2025-12-31',value:130016000};
test('history chart labels derived and missing points and keeps source navigation',()=>{
 const series={id:'revenue',unit:'USD',kind:'flow',annual:[],cumulative:[],points:[],quarterly:[
 {start:'2025-07-01',end:'2025-09-30',value:null,method:'MISSING',sources:[]},
 {start:'2025-10-01',end:'2025-12-31',value:61890000,method:'DERIVED_DIFFERENCE',sources:[source,{...source,accession:'0001193125-25-266942',form:'10-Q',filed:'2025-11-05',end:'2025-09-30',value:68126000}]}]};
 const html=renderToStaticMarkup(React.createElement(mod.exports.default,{history:{anchor:{periodEnd:'2025-12-31',filed:'2026-02-25'},series:[series]}}));
 assert.match(html,/재무·실적 추이/);assert.match(html,/분기/);assert.match(html,/연간/);
 assert.match(html,/61,890,000 USD/);assert.match(html,/—/);assert.match(html,/url\(#ionq-derived-bar\)/);
 assert.match(html,/0001193125-26-071562-index.htm/);assert.match(html,/0001193125-25-266942-index.htm/);
});

test('history panel renders aligned prior period, delta, percent and prior SEC source',()=>{
 const series={id:'revenue',unit:'USD',kind:'flow',annual:[],cumulative:[],points:[],quarterly:[
 {start:'2025-07-01',end:'2025-09-30',value:39866000,method:'REPORTED',sources:[{...source,accession:'0001193125-25-266942',filed:'2025-11-05',form:'10-Q',start:'2025-07-01',end:'2025-09-30',value:39866000}]},
 {start:'2026-07-01',end:'2026-09-30',value:173831000,method:'REPORTED',sources:[{...source,accession:'0001193125-26-449829',filed:'2026-11-05',form:'10-Q',start:'2026-07-01',end:'2026-09-30',value:173831000}]}]};
 const html=renderToStaticMarkup(React.createElement(mod.exports.default,{history:{anchor:{periodEnd:'2026-09-30',filed:'2026-11-05'},series:[series]}}));
 assert.match(html,/전년 동기 대비/);assert.match(html,/39,866,000 USD/);assert.match(html,/\+133,965,000 USD/);assert.match(html,/\+336\.04%/);
 assert.match(html,/0001193125-25-266942-index.htm/);
});

test('existing chart selector gains only available ratio series with exact values and deduplicated SEC links',()=>{
 const p=(value,start='2026-07-01',method='REPORTED')=>({start,end:'2026-09-30',value,method,sources:[{...source,accession:'0001193125-26-449829',filed:'2026-11-05',form:'10-Q',value,start,end:'2026-09-30'}]});
 const s=(id,value,group='quarterly')=>({id,unit:'USD',kind:group==='points'?'balance':'flow',quarterly:[],annual:[],cumulative:[],points:[],[group]:[p(value,group==='points'?null:undefined)]});
 const history={anchor:{periodEnd:'2026-09-30',filed:'2026-11-05'},series:[s('revenue',173831000),s('operatingIncome',-433075000),s('consolidatedIncome',563114000),s('operatingCashFlow',-315537000),s('assets',7852952000,'points'),s('liabilities',2828513000,'points')]};
 const series=mod.exports.historyWithRatios(history);
 assert.equal(series.length,11);
 const margin=series.find(s=>s.id==='operatingMargin');
 assert.equal(margin.unit,'percent');assert.equal(margin.quarterly[0].method,'CALCULATED_RATIO');assert.equal(margin.quarterly[0].sources.length,1);
 assert.ok(Math.abs(margin.quarterly[0].value+249.135654745126)<1e-9);
 const html=renderToStaticMarkup(React.createElement(mod.exports.default,{history}));
 for(const label of ['영업이익률','연결 순이익률','영업현금흐름률','부채비율','자기자본비율'])assert.ok(html.includes(label));
 assert.equal(mod.exports.historyWithRatios({...history,series:[history.series[0]]}).length,1);
 // Render the selected ratio state with existing React SSR hooks; not a browser interaction test.
 const selectedModule={exports:{}},req=createRequire(file);let first=true;
 new Function('require','module','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(id=>id==='react'?{...React,useState:v=>{const init=first?'operatingMargin':v;first=false;return React.useState(init);}}:req(id),selectedModule,selectedModule.exports);
 const ratioHtml=renderToStaticMarkup(React.createElement(selectedModule.exports.default,{history}));
 assert.match(ratioHtml,/-249\.14%/);assert.match(ratioHtml,/영업손익 ÷ 매출 × 100/);
 assert.match(ratioHtml,/공시 자료 기반 계산/);assert.match(ratioHtml,/url\(#ionq-derived-bar\)/);
 assert.doesNotMatch(ratioHtml,/전년 동기 대비/);
});

test('book value uses USD per share in existing selector and derived chart',()=>{
 const p=(value)=>({start:null,end:'2026-09-30',value,method:'REPORTED',sources:[{...source,accession:'0001193125-26-449829',filed:'2026-11-05',form:'10-Q',value,start:null,end:'2026-09-30'}]});
 const s=(id,value,unit)=>({id,unit,kind:'balance',quarterly:[],annual:[],cumulative:[],points:[p(value)]});
 const history={anchor:{periodEnd:'2026-09-30',filed:'2026-11-05'},series:[s('parentEquity',4990373000,'USD'),s('balanceShares',408947279,'shares')]};
 const b=mod.exports.historyWithRatios(history).find(x=>x.id==='bookValuePerShare');
 assert.equal(b.unit,'USD/shares');assert.equal(b.points[0].method,'CALCULATED_RATIO');assert.equal(b.points[0].sources.length,1);
 const selectedModule={exports:{}},req=createRequire(file);let first=true;
 new Function('require','module','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(id=>id==='react'?{...React,useState:v=>{const init=first?'bookValuePerShare':v;first=false;return React.useState(init);}}:req(id),selectedModule,selectedModule.exports);
 const html=renderToStaticMarkup(React.createElement(selectedModule.exports.default,{history}));
 assert.match(html,/주당순자산/);assert.match(html,/12\.2 USD\/주/);assert.match(html,/지배기업 주주자본 ÷ 결산일 발행주식 수/);assert.doesNotMatch(html,/× 100/);
 assert.match(html,/url\(#ionq-derived-bar\)/);
});

test('TTM adds only a valid trailing period to additive SEC series and preserves original chart modes',()=>{
 const quarters=[
 ['2025-10-01','2025-12-31',61890000,'0001193125-26-071562','2026-02-25','10-K'],
 ['2026-01-01','2026-03-31',64668000,'0001193125-26-211876','2026-05-06','10-Q'],
 ['2026-04-01','2026-06-30',80050000,'0001193125-26-341001','2026-08-05','10-Q'],
 ['2026-07-01','2026-09-30',173831000,'0001193125-26-449829','2026-11-05','10-Q']
 ].map(([start,end,value,accession,filed,form])=>({start,end,value,method:'REPORTED',sources:[{start,end,value,accession,filed,form}]}));
 const base={id:'revenue',unit:'USD',kind:'flow',annual:[],cumulative:[],points:[],quarterly:quarters};
 const eps={...base,id:'basicEps',unit:'USD/shares',kind:'eps'};
 const history={anchor:{periodEnd:'2026-09-30',filed:'2026-11-05'},series:[base,eps]};
 const before=JSON.stringify(history),series=mod.exports.historyWithRatios(history);
 const revenue=series.find(s=>s.id==='revenue');
 assert.equal(revenue.ttm.length,1);assert.equal(revenue.ttm[0].value,380439000);
 assert.equal(revenue.ttm[0].start,'2025-10-01');assert.equal(revenue.ttm[0].end,'2026-09-30');
 assert.equal(revenue.ttm[0].sources.length,4);assert.equal(revenue.ttm[0].method,'TTM_QUARTER_SUM');
 assert.deepEqual(revenue.quarterly,quarters);assert.equal(JSON.stringify(history),before);
 assert.equal(series.find(s=>s.id==='basicEps').ttm,undefined);
 const defaultHtml=renderToStaticMarkup(React.createElement(mod.exports.default,{history}));
 assert.match(defaultHtml,/최근 12개월/);assert.match(defaultHtml,/분기/);assert.match(defaultHtml,/연간/);
 assert.match(defaultHtml,/173,831,000 USD/);
 const selectedModule={exports:{}},req=createRequire(file);let index=0;
 new Function('require','module','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(id=>id==='react'?{...React,useState:v=>React.useState(index++===1?'ttm':v)}:req(id),selectedModule,selectedModule.exports);
 const html=renderToStaticMarkup(React.createElement(selectedModule.exports.default,{history}));
 assert.match(html,/380,439,000 USD/);assert.match(html,/최근 4개 분기 합계/);assert.match(html,/url\(#ionq-derived-bar\)/);
 assert.match(html,/0001193125-26-071562-index.htm/);assert.match(html,/0001193125-26-449829-index.htm/);
 assert.doesNotMatch(html,/전년 동기 대비/);
 const invalid={...history,series:[{...base,quarterly:quarters.filter((_,i)=>i!==1)}]};
 assert.equal(mod.exports.historyWithRatios(invalid)[0].ttm,undefined);
});

test('supplemental chart preserves reported quarter/annual/YTD/balance periods and hides mismatched anchors',()=>{
 const anchor={periodEnd:'2026-09-30',filed:'2026-11-05',accession:'0001193125-26-449829'};
 const p=(value,start='2026-07-01',end=anchor.periodEnd)=>({start,end,value,method:'REPORTED',sources:[{...anchor,form:'10-Q',start,end,value}]});
 const s=(id,kind,points)=>({id,kind,unit:'USD',points});
 const history={anchor,series:[{id:'revenue',kind:'flow',unit:'USD',quarterly:[p(100)],annual:[],cumulative:[],points:[]}]};
 const supplemental={anchor,series:[s('researchDevelopment','expense',[p(40),p(100,'2026-01-01')]),s('capitalExpenditure','ytd',[p(15,'2026-01-01')]),s('currentAssets','balance',[p(423.74*100,null)]),s('currentLiabilities','balance',[p(10000,null)]),s('stockCompensation','ytd',[p(25,'2026-01-01')])],inputs:[s('revenue','flow',[p(100)]),s('operatingCashFlow','ytd',[p(-10,'2026-01-01')])]};
 // Keep all raw values safe integers, as required by the production parser.
 supplemental.series[2].points=[p(42374,null)];
 const before=JSON.stringify(supplemental),series=mod.exports.supplementalChartSeries(history,supplemental),find=id=>series.find(s=>s.id===id);
 assert.equal(series.length,9);
 assert.equal(find('researchDevelopment').quarterly[0].value,40);assert.equal(find('researchDevelopment').cumulative[0].value,100);
 assert.equal(find('researchIntensity').quarterly[0].value,40);assert.equal(find('researchIntensity').cumulative.length,0);
 assert.equal(find('freeCashFlow').cumulative[0].value,-25);assert.equal(find('freeCashFlow').quarterly.length,0);
 assert.equal(find('currentRatio').points[0].value,4.2374);assert.equal(find('currentRatio').points[0].sources.length,1);
 assert.equal(find('netWorkingCapital').points[0].value,32374);
 assert.equal(JSON.stringify(supplemental),before);
 assert.deepEqual(mod.exports.supplementalChartSeries(history,{...supplemental,anchor:{...anchor,filed:'2026-11-06'}}),[]);
 const render=(id,data=supplemental)=>{
  const selectedModule={exports:{}},req=createRequire(file);let first=true;
  new Function('require','module','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>name==='react'?{...React,useState:v=>{const init=first?id:v;first=false;return React.useState(init);}}:req(name),selectedModule,selectedModule.exports);
  return renderToStaticMarkup(React.createElement(selectedModule.exports.default,{history,supplemental:data}));
 };
 const html=render('currentRatio');assert.match(html,/4\.24배/);assert.match(html,/유동자산 ÷ 유동부채/);assert.match(html,/url\(#ionq-derived-bar\)/);assert.doesNotMatch(html,/× 100/);
 const fcf=render('freeCashFlow');assert.match(fcf,/연초 누적/);assert.match(fcf,/-25 USD/);assert.doesNotMatch(fcf,/aria-pressed="true">분기/);
 assert.doesNotMatch(render('revenue',null),/연구개발비/);
 assert.doesNotMatch(render('revenue',{...supplemental,anchor:{...anchor,accession:'0001193125-26-000001'}}),/연구개발비/);
});

test('week-based company chart uses actual fiscal labels and issuer SEC URLs',()=>{
 const p={start:'2026-05-03',end:'2026-08-01',value:50,method:'REPORTED',sources:[source]};
 const history={schema:'ZGMINI_COMPANY_PUBLIC_HISTORY_V1',ticker:'ADI',cik:'0000006281',fiscalYearEnd:'1031',reportedPeriods:[{fiscalYear:2026,quarter:3,fyStart:'2025-11-02',quarterStart:p.start,end:p.end}],anchor:{periodEnd:p.end,filed:'2026-08-19'},series:[{id:'revenue',unit:'USD',kind:'flow',quarterly:[p],annual:[],cumulative:[],points:[]}]};
 const html=renderToStaticMarkup(React.createElement(mod.exports.default,{history}));
 assert.match(html,/2026 Q3/);assert.match(html,/edgar\/data\/6281\//);assert.doesNotMatch(html,/edgar\/data\/1824920\//);
});
