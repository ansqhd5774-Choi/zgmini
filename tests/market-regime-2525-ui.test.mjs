import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {regimeChartRows} from '../lib/market-score/market-regime-chart-2525.mjs';
const start=Date.UTC(2026,0,1),day=86400000;
const p={date:'2026-01-01',leading:30,lagging:60,q1:20,q3:70};
test('daily chart preserves overall observations and breaks missing range',()=>{
 const overall=[{ts:start,value:55},{ts:start+2*day,value:65}];
 const rows=regimeChartRows(overall,[p,{...p,date:'2026-01-03'}],start,start+2*day,7);
 assert.deepEqual(rows.map(x=>x.regimeBand),[[20,70],null,[20,70]]);
 assert.deepEqual(rows.filter(x=>x.value!==undefined).map(({ts,value})=>({ts,value})),overall);
 assert.deepEqual(regimeChartRows(overall,[p],start,start+2*day,1),overall);
});
test('invalid or duplicate range and future date excluded',()=>{
 const rows=regimeChartRows([],[p,p,{...p,date:'2026-01-02',q1:90},{...p,date:'2026-01-04'}],start,start+2*day,7);
 assert.ok(rows.every(x=>x.regimeBand===null));
});
test('outer gauge independent marker and existing controls retained',()=>{
 const ui=readFileSync(new URL('../app/dashboard-ui.tsx',import.meta.url),'utf8');
 const chart=readFileSync(new URL('../components/dashboard-summary-chart.tsx',import.meta.url),'utf8');
 assert.match(ui,/regimeColors\.map/);assert.match(ui,/polar\(98,\(regimeIndex\+\.5\)\*6\.25\)/);
 assert.match(ui,/polar\(84,value\)/);assert.match(ui,/regimePoints=\{/);
 for(const key of ['leading','lagging','regimeBand','value'])assert.ok(chart.includes('dataKey="'+key+'"'));
 assert.ok(!chart.includes('activeBands.map'));assert.match(chart,/chartExtrema/);assert.match(chart,/공포·탐욕/);assert.match(chart,/주가지수/);
});

test('composite gauge shares typography and chart inspection contract',()=>{
 const ui=readFileSync(new URL('../app/dashboard-ui.tsx',import.meta.url),'utf8');
 const chart=readFileSync(new URL('../components/dashboard-summary-chart.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/responsive.css',import.meta.url),'utf8');
 assert.ok(ui.includes('const gaugeScore=inspectedScore??overallScore'));
 assert.ok(ui.includes('onInspectPoint={onInspectPoint}'));
 assert.ok(chart.includes('setHoverPoint(point)'));
 assert.ok(chart.includes('onInspectPoint?.({date:point.label,score:point.value})'));
 assert.ok(chart.includes('onMouseLeave={clearInspection}'));
 assert.match(chart,/const clearInspection=useCallback\(\(\)=>\{setHoverPoint\(null\);setTouchedLatestAt\(null\);onInspectPoint\?\.\(null\);\}/);
 assert.ok(chart.includes('chartPointerInsidePlot(plotScreenBounds(plot),clientX,clientY)'));
 assert.ok(chart.includes("window.addEventListener('blur',clearInspection)"));
 assert.ok(chart.includes("window.removeEventListener('blur',clearInspection)"));
 assert.ok(css.includes('.zg-composite-gauge-status,.zg-composite-gauge-regime{'));
});
