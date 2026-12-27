import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const source=fs.readFileSync(new URL('../app/companies/ionq/filing-snapshot.ts',import.meta.url),'utf8');
const m={exports:{}};
new Function('module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports);
const {filing,formatFact}=m.exports;
const facts=filing.sections.flatMap(s=>s.facts);
const value=label=>facts.find(f=>f.label===label).value;
test('only the dated IONQ SEC filing is used, not prices or estimated scores',()=>{
 assert.equal(filing.ticker,'IONQ');
 assert.equal(filing.cik,'0001824920');
 assert.equal(filing.periodEnd,'2026-09-30');
 assert.equal(filing.filed,'2026-11-05');
 assert.match(filing.source,/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/1824920\//);
 assert.equal(facts.length,12);
 assert.ok(facts.every(f=>Number.isFinite(f.value)));
 assert.ok(filing.submissions.length>=5);
});
test('consolidated accounting and parent attribution remain separate',()=>{
 assert.equal(value('총자산'),value('총부채')+value('연결 총자본'));
 assert.equal(value('연결 총자본')-value('지배기업 주주자본'),34066000);
 assert.equal(value('지배기업 귀속 순이익')-value('연결 순이익'),843000);
});
test('dates, signs and units are explicit',()=>{
 assert.equal(facts.find(f=>f.label==='발행주식 수(공시 표지 기준)').period,'2026-10-28');
 assert.equal(facts.find(f=>f.label==='영업현금흐름(9개월 누적)').period,'2026-01-01 ~ 2026-09-30');
 assert.equal(formatFact(facts.find(f=>f.label==='영업손익')),'-433,075,000 USD');
 assert.equal(formatFact(facts.find(f=>f.label==='기본 주당순이익')),'1.42 USD/주');
 assert.equal(formatFact(facts.find(f=>f.unit==='shares')),'432,462,651주');
});

function loadRpo(){
 const file=new URL('../app/companies/company-rpo.tsx',import.meta.url),mod={exports:{}},req=createRequire(file);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',code)(req,mod,mod.exports);
 return mod.exports;
}
const rpoModule=loadRpo();
function loadV4(){
 const file=new URL('../app/companies/company-v4.tsx',import.meta.url),mod={exports:{}},req=createRequire(file);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',code)(req,mod,mod.exports);
 return mod.exports;
}
const v4Module=loadV4();
function loadDetail(){
 const file=new URL('../app/companies/company-detail.tsx',import.meta.url),mod={exports:{}},req=createRequire(file);
 const mocks={'./company-v4':v4Module,'./company-rpo':rpoModule,'next/link':{default:({children,...props})=>React.createElement('a',props,children)},'@/components/site-header':{default:()=>null},'./company-financial-history':{default:()=>null},'./company-overview':{default:({name})=>React.createElement('h1',null,name)}};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',code)(id=>Object.hasOwn(mocks,id)?mocks[id]:req(id),mod,mod.exports);
 return mod.exports;
}
const detailModule=loadDetail();
async function renderPage(history=null,rpo=null){
 const file=new URL('../app/companies/ionq/page.tsx',import.meta.url),pageModule={exports:{}},req=createRequire(file);
 const mocks={'next/link':{default:({children,...props})=>React.createElement('a',props,children)},'@/components/site-header':{default:()=>null},'./filing-snapshot':m.exports,'../../../lib/company-rpo-public.mjs':{readCompanyRpo:async(db,i)=>{assert.equal(i.securityKey,'NYSE|IONQ');return rpo;}},'cloudflare:workers':{env:{}},'../../../lib/ionq-filing-public.mjs':{readIonqPublic:async()=>null},'../../../lib/ionq-financial-history-public.mjs':{readIonqHistory:async()=>history},'../../../lib/ionq-submissions-public.mjs':{readIonqSubmissions:async()=>null},'../company-detail':detailModule,'../companies.css':{},'./ionq.css':{}};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',code)(id=>Object.hasOwn(mocks,id)?mocks[id]:req(id),pageModule,pageModule.exports);
 return renderToStaticMarkup(await pageModule.exports.default());
}
test('detail route renders actual filing rows, date, source and return navigation',async()=>{
 const html=await renderPage();
 assert.match(html,/아이온큐/);
 assert.match(html,/2026-11-05/);
 assert.match(html,/173,831,000 USD/);
 assert.match(html,/-433,075,000 USD/);
 assert.equal((html.match(/<dd>/g)||[]).length,12);
 assert.match(html,/href="\/companies\/"/);
 assert.ok(html.includes(filing.source));
 assert.match(html,/SEC CIK 0001824920/);
 assert.doesNotMatch(html,/재무자료 출처 공시/);
 assert.match(html,/최근 SEC 공시 목록/);
 assert.ok(html.includes(filing.submissions[0].accession));
});

test('verified history renders a scoped reference list without claiming a full filing feed',async()=>{
 const history={schema:'ZGMINI_IONQ_PUBLIC_HISTORY_V1',ticker:'IONQ',cik:'0001824920',asOf:'2026-12-04',series:[{quarterly:[{method:'REPORTED',sources:[{accession:'0001193125-26-449829',filed:'2026-11-05',form:'10-Q'}]}],annual:[],cumulative:[],points:[]}]};
 const html=await renderPage(history);
 assert.match(html,/재무자료 출처 공시 \(1건\)/);
 assert.match(html,/전체 공시 목록은 아닙니다/);
 assert.match(html,/0001193125-26-449829-index.htm/);
 assert.equal((html.match(/<dd>/g)||[]).length,12);
});

test('common detail rejects another issuer fallback, stored filing and history',()=>{
 const company={name:'ADP',ticker:'ADP',cik:'0000008670'};
 const history={schema:'ZGMINI_IONQ_PUBLIC_HISTORY_V1',ticker:'IONQ',cik:'0001824920',asOf:'2026-12-04',series:[]};
 const html=renderToStaticMarkup(React.createElement(detailModule.default,{company,fallback:filing,stored:{...filing,form:'10-Q',fields:[]},history,submissions:filing.submissions}));
 assert.match(html,/SEC CIK 0000008670/);assert.match(html,/공개된 재무 자료가 없습니다/);
 assert.doesNotMatch(html,/아이온큐|173,831,000|edgar\/data\/1824920/);
});

test('generic route reads only issuer-scoped stored filings and renders shared detail',async()=>{
 const entry={nameKo:'ADP',ticker:'ADP',exchange:'NASDAQ',cik:'0000008670'};
 const file=new URL('../app/companies/[company]/page.tsx',import.meta.url),mod={exports:{}},req=createRequire(file);
 const {projectCompanySubmissions,readCompanySubmissions,companySubmissionsNamespace}=await import('../lib/ionq-submissions-public.mjs');
 const {companyRouteIdentity}=await import('../lib/company-detail-route.mjs');
 const identity=companyRouteIdentity(entry),asOf='2026-12-04';
 const raw={cik:8670,tickers:['ADP'],exchanges:['NASDAQ'],filings:{recent:{accessionNumber:['0000008670-26-000001'],filingDate:[asOf],form:['8-K'],primaryDocument:['filing.htm']}}};
 const body=projectCompanySubmissions(raw,asOf,identity);
 assert.ok(body);
 let row={body:JSON.stringify(body),stored_at:Date.parse('2026-12-04T12:00:00Z')},reads=0;
 const {readCompanyRpo,companyRpoNamespace}=await import('../lib/company-rpo-public.mjs');
 let rpoRow={body:JSON.stringify(rpoFixture(identity)),stored_at:Date.parse('2026-12-04T12:00:00Z')};
 const db={prepare(sql){assert.match(sql,/^SELECT /);return {bind(key){if(key===companyRpoNamespace(identity).key)return {first:async()=>rpoRow};assert.equal(key,companySubmissionsNamespace(identity).key);return {first:async()=>{reads++;return row;}};}};}};
 const mocks={'next/navigation':{notFound(){throw Error('NOT_FOUND');}},'cloudflare:workers':{env:{DB:db}},'../../../lib/company-rpo-public.mjs':{readCompanyRpo:(db,i)=>readCompanyRpo(db,i,Date.parse('2026-12-11T12:00:00Z'))},'../company-data':{loadCompanies:async source=>{assert.equal(source,db);return [entry];}},'../company-detail':detailModule,'../../../lib/ionq-financial-history-public.mjs':{readCompanyHistory:async()=>null},'../../../lib/ionq-submissions-public.mjs':{readCompanySubmissions:(db,i)=>readCompanySubmissions(db,i,Date.parse('2026-12-11T12:00:00Z'))},'../companies.css':{},'../ionq/ionq.css':{}};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',code)(id=>Object.hasOwn(mocks,id)?mocks[id]:req(id),mod,mod.exports);
 const render=async()=>renderToStaticMarkup(await mod.exports.default({params:Promise.resolve({company:'nasdaq-adp-0000008670'})}));
 const html=await render();
 assert.match(html,/최근 SEC 공시 목록 \(1건\)/);
 assert.ok(html.includes(body.filings[0].url));
 assert.match(html,/123,456 USD/);assert.match(html,/공시 충돌/);
 rpoRow=null;assert.match(await render(),/공개된 검증 RPO 자료가 없습니다/);
 rpoRow={body:JSON.stringify({...rpoFixture(identity),cik:'0001824920'}),stored_at:Date.parse('2026-12-04T12:00:00Z')};
 assert.doesNotMatch(await render(),/123,456 USD/);
 assert.doesNotMatch(html,/edgar\/data\/1824920/);
 row=null;
 assert.doesNotMatch(await render(),/최근 SEC 공시 목록/);
 row={body:JSON.stringify({...body,cik:'0001824920'}),stored_at:Date.parse('2026-12-04T12:00:00Z')};
 assert.doesNotMatch(await render(),/최근 SEC 공시 목록/);
 assert.equal(reads,5);
 await assert.rejects(mod.exports.default({params:Promise.resolve({company:'ionq'})}),/NOT_FOUND/);
 assert.equal(reads,5);
});

function rpoFixture(i){const end='2026-09-30',filed='2026-11-05',value=123456;return {schema:'ZGMINI_COMPANY_PUBLIC_RPO_V1',ticker:i.ticker,cik:i.cik,securityKey:i.securityKey,asOf:'2026-12-04',namespace:'us-gaap',tag:'RevenueRemainingPerformanceObligation',unit:'USD',points:[{end:'2026-06-30',filed:'2026-08-05',value:null,status:'MISSING',reason:'CONFLICT',source:null},{end,filed,value,status:'REPORTED',reason:null,source:{accession:i.cik+'-26-000001',filed,form:'10-Q',end,value}}]};}
test('IONQ shared RPO display preserves dates, conflict and issuer links',async()=>{const body=rpoFixture({ticker:'IONQ',cik:'0001824920',securityKey:'NYSE|IONQ'});const html=await renderPage(null,body);assert.match(html,/123,456 USD/);assert.match(html,/공시 충돌/);assert.match(html,/2026-09-30/);assert.match(html,/1824920-26-000001-index.htm/);assert.doesNotMatch(await renderPage(null,{...body,cik:'0000008670'}),/123,456 USD/);assert.match(await renderPage(),/공개된 검증 RPO 자료가 없습니다/);});
