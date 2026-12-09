import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

function load(relative,mocks={}){
 const file=new URL(relative,import.meta.url),loadedModule={exports:{}},require=createRequire(file);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',code)(id=>Object.hasOwn(mocks,id)?mocks[id]:require(id),loadedModule,loadedModule.exports);
 return loadedModule.exports;
}
const model=load('../app/companies/company-model.ts');
const Directory=load('../app/companies/company-directory.tsx',{'./company-model':model,'next/link':{default:({children,...props})=>React.createElement('a',props,children)}}).default;
const entry=(id,nameKo,score)=>({id,nameKo,ticker:id,logoPath:null,score});
const input=[entry('LOW','리비안',28.6),entry('HIGH','엔비디아',89.4),entry('MID','버크셔 해서웨이',66.1),entry('MISSING','미제공',null),entry('ZERO','영점',0)];
test('sorts the whole list before rendering, including zero and missing, without mutating source',()=>{
 assert.deepEqual(model.rankCompanies(input).map(x=>x.id),['HIGH','MID','LOW','ZERO','MISSING']);
 assert.equal(input[0].id,'LOW');
 assert.equal(model.validCompanyScore(0),0);
 for(const value of [NaN,Infinity,-1,101,null])assert.equal(model.validCompanyScore(value),null);
 assert.equal(model.companyTone(0),'0');
 assert.equal(model.companyTone(100),'120');
 assert.equal(model.companyTone(null),'210');
});
test('renders sorted non-interactive cards without detail links or shortcut buttons',()=>{
 const html=renderToStaticMarkup(React.createElement(Directory,{entries:input}));
 const names=[...html.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m=>m[1]);
 assert.deepEqual(names,['엔비디아','버크셔 해서웨이','리비안','영점','미제공']);
 assert.doesNotMatch(html,/<a\s|href=/);
 assert.match(html,/<strong>엔비디아<\/strong>/);
 assert.match(html,/<span class="zg-company-score">0\.0<\/span>/);
 assert.match(html,/<span class="zg-company-score">—<\/span>/);
 assert.doesNotMatch(html,/<button|<svg|<img/);
});
test('empty stored data does not fabricate company cards or scores',()=>{
 const html=renderToStaticMarkup(React.createElement(Directory,{entries:[]}));
 assert.match(html,/기업 데이터 준비 중/);
 assert.doesNotMatch(html,/zg-company-card/);
});

test('only IONQ links to the verified detail route while preserving its card content',()=>{
 const html=renderToStaticMarkup(React.createElement(Directory,{entries:[{...entry('IONQ','아이온큐',null),cik:'0001824920',exchange:'NYSE'},entry('OTHER','기타',null)]}));
 assert.equal((html.match(/href="\/companies\/ionq\/"/g)||[]).length,1);
 assert.equal((html.match(/<a\s/g)||[]).length,1);
 assert.match(html,/<a[^>]*class="zg-company-card"[^>]*>/);
 assert.match(html,/<strong>아이온큐<\/strong>/);
 assert.match(html,/<article[^>]*class="zg-company-card"/);
 assert.doesNotMatch(html,/<button|<svg/);
});

test('verified new identity links through common route; unresolved cards remain inert',()=>{
 const html=renderToStaticMarkup(React.createElement(Directory,{entries:[{...entry('ADP','ADP',null),cik:'0000008670',exchange:'NASDAQ'},entry('IONQ','아이온큐',null)]}));
 assert.match(html,/href="\/companies\/nasdaq-adp-0000008670\/"/);
 assert.doesNotMatch(html,/href="\/companies\/ionq\/"/);
 assert.equal((html.match(/<a\s/g)||[]).length,1);
});
