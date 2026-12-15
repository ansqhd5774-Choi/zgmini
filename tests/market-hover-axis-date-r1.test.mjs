import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hoverAxisDatePlacement,overlapsHoverAxisDate} from '../lib/market-hover-axis-layout.mjs';
const date='2026-11-04';
test('hover date stays on cursor except at edges, with space for full date',()=>{
 assert.deepEqual(hoverAxisDatePlacement(120,204,date),{x:120,half:32.5});
 assert.equal(hoverAxisDatePlacement(8,204,date).x,34.5);
 assert.equal(hoverAxisDatePlacement(195,204,date).x,169.5);
 assert.equal(hoverAxisDatePlacement(20,50,date),null);
 assert.equal(hoverAxisDatePlacement(NaN,204,date),null);
 assert.equal(hoverAxisDatePlacement(120,204,'—'),null);
});
test('only overlapping date ticks are hidden and all return when hover clears',()=>{
 const p=hoverAxisDatePlacement(120,204,date);
 assert.equal(overlapsHoverAxisDate(119,'11-04',p),true);
 assert.equal(overlapsHoverAxisDate(82,'10-23',p),true);
 assert.equal(overlapsHoverAxisDate(35,'09-11',p),false);
 assert.equal(overlapsHoverAxisDate(200,'12-04',p),false);
 assert.equal(overlapsHoverAxisDate(119,'11-04',null),false);
});
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('only opted-in market charts suppress duplicated value cards, retaining inspection and cursor',()=>{
 const renderer=read('app/market-fear-greed-chart-renderer.tsx');
 const comparison=read('components/sector-sentiment-chart.tsx');
 const panel=read('app/fear-greed/usa/cnn-panel.tsx');
 const label=read('components/market-hover-axis-date.tsx');
 assert.match(renderer,/axisDateOnly=false/);
 assert.match(renderer,/!dateAxis&&<div className="cnn-history-tooltip">/);
 assert.match(renderer,/onInspectPoint&&!touchInspecting&&<ChartInspectionObserver/);
 assert.match(comparison,/const dateAxis=Boolean\(reportInspection\)&&\(embeddedMarket\|\|Boolean\(inspectionStore\)\)/);
 assert.match(comparison,/!dateAxis&&date!==null&&payload\?\.length/);
 assert.match(comparison,/reportInspection&&!heldRow&&<ChartInspectionObserver/);
 assert.match(panel,/axisDateOnly=\{!showEducation&&selectedPeriod!=="1D"\}/);
 assert.match(label,/plot\.y\+plot\.height\+5/);
 assert.match(label,/!suppressHover&&active/);
 assert.match(label,/cnnUsMultiDayTooltipDate\(raw\)/);
});

test('axis date cannot reactivate from Recharts retained touch state after release',()=>{
 const renderer=read('app/market-fear-greed-chart-renderer.tsx');
 const comparison=read('components/sector-sentiment-chart.tsx');
 assert.match(renderer,/suppressHover:touchReleased\|\|!mouseHover/);
 assert.match(renderer,/dateAxis&&!mouseHover\) \? false : undefined/);
 assert.match(renderer,/if\(dateAxis\)\{setTouchReleased\(true\);setMouseHover\(false\);\}/);
 assert.match(renderer,/source\?\.firesTouchEvents\|\|inspectionPointer\.current!==null\|\|touchOrigin\.current/);
 assert.match(comparison,/suppressHover:touchTooltip===false\|\|!mouseHover/);
 assert.match(comparison,/if\(dateAxis\)setMouseHover\(false\);reportInspection\?\.\(null\)/);
 assert.match(comparison,/dateAxis&&!mouseHover\)\?false:undefined/);
});
