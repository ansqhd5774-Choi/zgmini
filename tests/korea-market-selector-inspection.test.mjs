import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {koreaRev7DisplayDayMs} from '../lib/korea-rev7-display-day-r4.mjs';
import {fearGreedStateColor} from '../lib/fear-greed-state-color.mjs';
const require=createRequire(import.meta.url);
const source=fs.readFileSync(new URL('../app/korea-market-selector.tsx',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
const exports={};
vm.runInNewContext(code,{exports,require:id=>id==='react'?{
 useMemo:fn=>fn(),useSyncExternalStore:(_subscribe,snapshot)=>snapshot(),
}:id.endsWith('.css')?{__esModule:true,default:{}}:id.includes('korea-rev7-display-day')?{koreaRev7DisplayDayMs}:id.includes('fear-greed-state-color')?{fearGreedStateColor}:require(id)});
const markets=Object.fromEntries(['KOSPI','KOSDAQ','KONEX'].map((market,i)=>[market,{
 market,status:'READY',score:60+i,history:[{date:'20261221',score:[0,40,80][i]},{date:'20261222',score:[26,50,null][i]}],
}]));
function fixture(){let point=null;const store={subscribe:()=>()=>{},getSnapshot:()=>point,getServerSnapshot:()=>null,publish:value=>{point=value;}};let toggled;
 const render=()=>exports.KoreanMarketButtons({markets,selected:[],store,onToggle:id=>{toggled=id;}}).props.children;
 const scores=()=>Array.from(render(),button=>button.props.children[1].props.children[1].props.children.props);
 return {store,render,scores,toggled:()=>toggled};}

test('actual selector renders latest, exact inspected values and state colors, then restores latest',()=>{
 const f=fixture();assert.deepEqual(f.scores().map(p=>p.children),['60.0','61.0','62.0']);
 f.store.publish({date:'20261221',score:99});
 assert.deepEqual(f.scores().map(p=>p.children),['0.0','40.0','80.0']);
 assert.deepEqual(f.scores().map(p=>p.style['--usa-score-color']),['#ff7076','#ff7076','#45d99f']);
 assert.ok(f.render().every(b=>b.props['data-inspection-date']==='20261221'));
 f.store.publish(null);assert.deepEqual(f.scores().map(p=>p.children),['60.0','61.0','62.0']);
});
test('missing date, missing market and impossible date never substitute latest or national score',()=>{
 const f=fixture();f.store.publish({date:'20261222',score:99});assert.deepEqual(f.scores().map(p=>p.children),['26.0','50.0','—']);
 f.store.publish({date:'20261220',score:99});assert.deepEqual(f.scores().map(p=>p.children),['—','—','—']);
 f.store.publish({date:'20260230',score:99});assert.deepEqual(f.scores().map(p=>p.children),['—','—','—']);
});
test('toggle clears inspection before changing selection',()=>{
 const f=fixture();f.store.publish({date:'20261221'});f.render()[1].props.onClick();
 assert.equal(f.store.getSnapshot(),null);assert.equal(f.toggled(),'kosdaq');
});
