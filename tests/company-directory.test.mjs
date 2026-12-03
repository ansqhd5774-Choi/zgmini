import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

function load(relative,mocks={}){
 const file=new URL(relative,import.meta.url),module={exports:{}},require=createRequire(file);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',code)(id=>Object.hasOwn(mocks,id)?mocks[id]:require(id),module,module.exports);
 return module.exports;
}
const model=load('../app/companies/company-model.ts');
const Directory=load('../app/companies/company-directory.tsx',{'./company-model':model}).default;
const data=load('../app/companies/company-data.ts');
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
test('renders sorted full-card links, centered identity slots, no shortcut buttons or fake logo',()=>{
 const html=renderToStaticMarkup(React.createElement(Directory,{entries:input}));
 const hrefs=[...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(hrefs,['/companies/HIGH/','/companies/MID/','/companies/LOW/','/companies/ZERO/','/companies/MISSING/']);
 assert.match(html,/<strong>엔비디아<\/strong>/);
 assert.match(html,/<span class="zg-company-score">0\.0<\/span>/);
 assert.match(html,/<span class="zg-company-score">—<\/span>/);
 assert.doesNotMatch(html,/<button|<svg|<img/);
});
test('no sample records or investment scores enter the live data boundary',()=>{
 assert.deepEqual(data.companies,[]);
 const html=renderToStaticMarkup(React.createElement(Directory,{entries:data.companies}));
 assert.match(html,/기업 데이터 준비 중/);
 assert.doesNotMatch(html,/zg-company-card/);
});
