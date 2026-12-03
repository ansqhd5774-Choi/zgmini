import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeCnnObservedHistory,CNN_OBSERVED_HISTORY_VERSION} from '../lib/cnn-observed-history-r1.mjs';
import {refreshPublicFeeds} from '../worker/public-feed-refresh.mjs';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const point=(date,score)=>({status:'verified',observedAt:date,score,history:[{timestamp:date,score}]});
const run=(old,next)=>mergeCnnObservedHistory(old,next,Date.parse(next.observedAt)+1000);

test('preserves the intraday 17.9 dip and rebound without rewriting closing history',()=>{
 const a=run(null,point('2026-10-23T13:30:00Z',35));
 const b=run(a,point('2026-10-23T15:00:00Z',17.9));
 const c=run(b,point('2026-10-23T20:00:00Z',28));
 assert.equal(c.observedHistoryVersion,CNN_OBSERVED_HISTORY_VERSION);
 assert.deepEqual(c.intradayObservations.map(p=>p.score),[35,17.9,28]);
 assert.deepEqual(c.dailyObservedRanges[0],{
  date:'2026-10-23',first:{observedAt:'2026-10-23T13:30:00.000Z',score:35},
  last:{observedAt:'2026-10-23T20:00:00.000Z',score:28},
  low:{observedAt:'2026-10-23T15:00:00.000Z',score:17.9},
  high:{observedAt:'2026-10-23T13:30:00.000Z',score:35},
 });
 assert.deepEqual(c.history,point('2026-10-23T20:00:00Z',28).history);
});

test('repeated verified observation does not fabricate extra 15-minute samples',()=>{
 const a=run(null,point('2026-10-23T15:00:00Z',0));
 const b=run(a,point('2026-10-23T15:00:00Z',0));
 assert.equal(b.intradayObservations.length,1);
 assert.equal(b.dailyObservedRanges[0].low.score,0);
});

test('keeps older daily extrema after recent detail expires; never backfills missing hours',()=>{
 const a=run(null,point('2026-10-01T15:00:00Z',17.9));
 const b=run(a,point('2026-10-01T20:00:00Z',30));
 const c=run(b,point('2026-10-17T15:00:00Z',45));
 assert.deepEqual(c.intradayObservations.map(p=>p.score),[45]);
 assert.deepEqual(c.dailyObservedRanges.map(p=>p.low.score),[17.9,45]);
 assert.equal(c.dailyObservedRanges[0].last.score,30);
});

test('legacy current headline seeds one real point without synthetic historical points',()=>{
 const old=point('2026-10-23T15:00:00Z',17.9);
 const c=run(old,point('2026-10-23T20:00:00Z',28));
 assert.deepEqual(c.intradayObservations.map(p=>p.score),[17.9,28]);
 assert.equal(c.dailyObservedRanges.length,1);
});

test('rejects invalid/future/regressing observation without altering existing output',()=>{
 const old=run(null,point('2026-10-23T15:00:00Z',17.9));
 assert.throws(()=>mergeCnnObservedHistory(old,point('2026-10-23T14:00:00Z',30),Date.parse('2026-10-23T15:00:00Z')),/REGRESSION/);
 assert.throws(()=>mergeCnnObservedHistory(old,point('2026-10-23T16:00:00Z',101),Date.parse('2026-10-23T16:00:00Z')),/INVALID/);
 assert.throws(()=>mergeCnnObservedHistory(old,point('2026-10-24T16:00:00Z',30),Date.parse('2026-10-23T16:00:00Z')),/INVALID/);
 assert.equal(old.dailyObservedRanges[0].low.score,17.9);
});

test('PC feed path stores bounded observed scores without changing other feed outputs',async()=>{
 const outputs=new Map();let time=Date.parse('2026-10-23T15:00:00Z');let score=17.9;
 const store={
  initialize:async()=>{},readOutput:async key=>outputs.get(key)??null,readAttempt:async()=>null,
  writeAttempt:async()=>{},writeOutput:async(key,body,now)=>{outputs.set(key,{body,storedAt:now});},
 };
 const locks={claim:async()=>1,finish:async()=>{}};
 const collectors={'fear-greed':async()=>Response.json(point(new Date(time).toISOString(),score))};
 let result=await refreshPublicFeeds({store,locks,collectors,now:time,maxFeedsPerRun:1});
 assert.equal(result.feeds.find(row=>row.key==='fear-greed').status,'COMPLETE');
 time+=15*60000;score=28;
 result=await refreshPublicFeeds({store,locks,collectors,now:time,maxFeedsPerRun:1});
 assert.equal(result.feeds.find(row=>row.key==='fear-greed').status,'COMPLETE');
 assert.deepEqual(outputs.get('fear-greed').body.intradayObservations.map(row=>row.score),[17.9,28]);
 assert.equal(outputs.size,1);
});

// Source contract: inspect the actual JSX element, not property order or whitespace.
function hasCnnPeriodControl(source){
 const ast=ts.createSourceFile('fixture.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 if(ast.parseDiagnostics.length)return false;
 const selected=[];
 function visit(node){
  if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&node.tagName.getText(ast)==='MarketPeriodControls'){
   const props=node.attributes.properties;
   const named=name=>props.filter(p=>ts.isJsxAttribute(p)&&p.name.getText(ast)===name);
   const active=named('activeKey');
   const isSelected=p=>p.initializer&&ts.isJsxExpression(p.initializer)&&p.initializer.expression&&ts.isIdentifier(p.initializer.expression)&&p.initializer.expression.text==='selectedPeriod';
   if(active.some(isSelected)){
    const day=named('includeOneDay');
    selected.push(active.length===1&&day.length===1&&!props.some(ts.isJsxSpreadAttribute)&&(!day[0].initializer||(ts.isJsxExpression(day[0].initializer)&&day[0].initializer.expression?.kind===ts.SyntaxKind.TrueKeyword)));
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(ast);
 return selected.length===1&&selected[0];
}

test('CNN period source contract accepts reordered properties without weakening the 1D requirement',()=>{
 for(const source of [
  '<MarketPeriodControls activeKey={selectedPeriod} includeOneDay />',
  '<MarketPeriodControls includeOneDay activeKey={selectedPeriod} disableOneDay={other}/>',
  '<MarketPeriodControls<UsaPeriod> onChange={setSelectedPeriod} includeOneDay={true} activeKey={selectedPeriod}/>',
 ])assert.equal(hasCnnPeriodControl(source),true,source);
 for(const source of [
  '<MarketPeriodControls activeKey={selectedPeriod}/>',
  '<MarketPeriodControls activeKey={selectedPeriod} includeOneDay={false}/>',
  '<MarketPeriodControls activeKey={other} includeOneDay/>',
  '<MarketPeriodControls activeKey={selectedPeriod} includeOneDay {...other}/>',
  '<MarketPeriodControls activeKey={selectedPeriod} includeOneDay includeOneDay={false}/>',
  '// <MarketPeriodControls activeKey={selectedPeriod} includeOneDay />',
  '<><MarketPeriodControls activeKey={selectedPeriod} includeOneDay/><MarketPeriodControls activeKey={selectedPeriod} includeOneDay/></>',
 ])assert.equal(hasCnnPeriodControl(source),false,source);
});

test('US-only 1D button and observed ranges reuse the current chart; Korea gets no new period',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const cnn=read('app/fear-greed/usa/cnn-panel.tsx');
 const kr=read('app/korea-composite-view.tsx');
 const controls=read('app/market-period-controls.tsx');
 const shared=read('app/market-card-shared.ts');
 const css=read('app/globals.css');
 const store=read('worker/public-feed-store.mjs');
 assert.equal(hasCnnPeriodControl(cnn),true);
 assert.match(cnn,/observedRanges=\{observedRanges\}/);
  // A real 1D minute bucket comes from CNN observedAt, never PC checkedAt.
  assert.match(cnn,/windowMinutes:1440/);
  assert.match(cnn,/minuteHistory\?\.connectedLinePoints/);
  assert.match(cnn,/minutes:1,now/);
  assert.doesNotMatch(cnn,/currentCnnSessionHistory\(payload\?\.observedAt/);
  assert.doesNotMatch(cnn,/currentSessionPcDates|CNN 원본 관측 간격|data-cnn-minute/);
  assert.ok(cnn.includes('formatTooltipLabel={selectedPeriod==="1D"'));
  assert.ok(cnn.includes('intradayLabel(value)'));
  assert.doesNotMatch(cnn,/archiveHistory\.length>=2\?combinedObserved:allIntraday/);
  assert.match(cnn,/daily\.filter\(point=>!observedDays\.has/);
  assert.match(cnn,/const maxTime=end\?\?Number\.POSITIVE_INFINITY/);
 assert.doesNotMatch(kr,/includeOneDay/);
 assert.match(controls,/data-usa-one-day=/);
 assert.doesNotMatch(shared,/key:\s*["']1D["']/);
 assert.match(css,/data-usa-one-day="true"/);
 assert.match(store,/intervalMs:15\*60000/);
});

test('US mobile 1D joins the same rounded period bar without detaching buttons',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const detail=read('app/fear-greed/usa/usa-mobile-r8.css');
 const dashboard=read('app/globals.css');
 const responsive=read('app/responsive.css');
 const controls=read('app/market-period-controls.tsx');
 assert.ok(controls.includes('includeOneDay ? [{ key: "1D"'));
 // The unchanged Korea mobile row uses five 28px cells.
 assert.ok(responsive.includes('--mobile-period-width:calc(5 * var(--zg-ui-period-width) + 2px)'));
 assert.ok(responsive.includes('--zg-ui-period-width:28px'));
 // Only the USA card reserves exactly one extra cell on the LEFT.
 assert.ok(responsive.includes('.fg-card.fg-shared-shell:has(.cnn-period-toolbar[data-usa-one-day="true"])'));
 assert.ok(responsive.includes('--mobile-period-width:calc(6 * var(--zg-ui-period-width) + 2px)'));
 // The existing compact bar itself owns the rounded outline and equal gaps.
 assert.ok(responsive.includes('gap:0;border:1px solid #31506d;border-radius:6px;overflow:hidden;'));
 assert.ok(responsive.includes('height:calc(var(--zg-ui-period-height) + 2px)'));
 assert.ok(!dashboard.includes('right:calc(100% + 4px)'));
 assert.ok(!dashboard.includes('--zg-usa-compact-period-width'));
 // USA detail page also keeps all six squares inside a rounded 176px rail.
 assert.ok(detail.includes('grid-template-rows: 176px;'));
 assert.ok(detail.includes('width:30px;\n  min-width:30px;\n  max-width:30px;\n  height:170px;'));
 assert.ok(detail.includes('border-radius:6px;\n  overflow:hidden;'));
 assert.ok(detail.includes('position:relative;\n  flex:0 0 28px;'));
 assert.ok(!detail.includes('right:calc(100% + 4px)'));
 assert.ok(!detail.includes('.zg-fg-korea'));
});
