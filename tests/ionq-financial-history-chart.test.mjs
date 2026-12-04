import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const file=new URL('../app/companies/ionq/financial-history.tsx',import.meta.url),mod={exports:{}};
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
