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
const dirMod=load('../app/companies/company-directory.tsx',{'./company-model':model,'next/link':{default:({children,...props})=>React.createElement('a',props,children)}});
const viewMod=load('../app/companies/company-list-view.tsx',{
 './company-model':model,
 './company-directory':dirMod,
 'next/link':{default:({children,...props})=>React.createElement('a',props,children)},
});

const {classifyScoreTier,default:CompanyListView}=viewMod;

test('classifyScoreTier maps scores deterministically and keeps missing as pending',()=>{
 assert.equal(classifyScoreTier(82),'buy');
 assert.equal(classifyScoreTier(70),'buy');
 assert.equal(classifyScoreTier(65),'overweight');
 assert.equal(classifyScoreTier(46.3),'hold');
 assert.equal(classifyScoreTier(35),'underweight');
 assert.equal(classifyScoreTier(20),'sell');
 assert.equal(classifyScoreTier(null),'pending');
 assert.equal(classifyScoreTier(NaN),'pending');
});

test('CompanyListView renders IONQ real score, target price, tier badge, sparkline and pagination',()=>{
 const entries=[
  {id:'IONQ',nameKo:'아이온큐',ticker:'IONQ',cik:'0001824920',exchange:'NYSE',sectorCode:'73',logoPath:null,score:46.33,targetPrice:5.71,survivalGrade:'Caution',scoreHistory:[58.1,58.5,57.8,59.1,58.0,52.9,47.9,46.3]},
  {id:'AAPL',nameKo:'애플',ticker:'AAPL',cik:'0000320193',exchange:'NASDAQ',logoPath:null,score:null},
 ];
 const html=renderToStaticMarkup(React.createElement(CompanyListView,{entries}));
 assert.match(html,/href="\/companies\/ionq\/"/);
 assert.match(html,/아이온큐/);
 assert.match(html,/46\.3/);
 assert.match(html,/\$5\.71/);
 assert.match(html,/Caution/);
 assert.match(html,/zg-cl-badge-hold/);
 assert.match(html,/zg-cl-badge-pending/);
 assert.match(html,/zg-cl-spark/);
 assert.match(html,/1-2 \/ 2/);
});

test('CompanyListView paginates large lists to 25 rows per page',()=>{
 const many=Array.from({length:30},(_,i)=>({id:'T'+i,nameKo:'기업'+i,ticker:'T'+String(i).padStart(2,'0'),logoPath:null,score:50}));
 const html=renderToStaticMarkup(React.createElement(CompanyListView,{entries:many}));
 assert.equal((html.match(/class="zg-cl-row"/g)||[]).length,25);
 assert.match(html,/1-25 \/ 30/);
 assert.match(html,/1 \/ 2/);
});

test('CompanyListView shows empty message without fabricating scores',()=>{
 const html=renderToStaticMarkup(React.createElement(CompanyListView,{entries:[]}));
 assert.match(html,/기업 데이터 준비 중/);
 assert.doesNotMatch(html,/class="zg-cl-row"/);
});
