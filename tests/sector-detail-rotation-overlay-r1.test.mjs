import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const chart=readFileSync('app/sector-fear-greed/sector-detail-charts.tsx','utf8');
const css=readFileSync('app/sector-fear-greed/sector-detail.css','utf8');

test('sector detail page renders the rotation button in its existing chart header',()=>{
 assert.match(chart,/market-selector\.module\.css/);
 assert.match(chart,/marketSelectorStyles\.row\+' zg-sfg-rotation-row'/);
 assert.match(chart,/className=\{marketSelectorStyles\.tab\}/);
 assert.match(chart,/marketSelectorStyles\.dot/);
 assert.match(chart,/marketSelectorStyles\.label/);
 assert.match(chart,/marketSelectorStyles\.score/);
 assert.match(chart,/data-market-label>순환매/);
 assert.match(chart,/aria-pressed=\{rotationVisible\}/);
 assert.match(chart,/onClick=\{\(\)=>setRotationVisible\(value=>!value\)\}/);
});

test('sector detail overlay is one independent yellow background bar series on the existing comparison plot',()=>{
 assert.match(chart,/const compareRows=periodRows\(rows,compareDays\)\.map\(\(row,index,array\)=>\(\{\.\.\.row,rotationScore:rotationByDate\.get\(row\.date\)\?\?null/);
 assert.match(chart,/<Bar key="sector-rotation-overlay" dataKey="rotationScore" name="순환매" fill="#f5d34f" fillOpacity=\{0\.22\}/);
 assert.match(chart,/hide=\{latestRotationScore===null\}/);
 assert.match(chart,/transformOrigin:'bottom'/);
 assert.match(chart,/transform:rotationVisible\?'scaleY\(1\)':'scaleY\(0\)'/);
 assert.match(chart,/rotationVisible\?1500:500/);
 assert.match(chart,/setRotationVisible\(value=>!value\)/);
 assert.doesNotMatch(chart,/섹터 순환매/);
});

test('sector detail score uses confirmed published rows and leaves provisional tail without a fabricated overlay value',()=>{
 assert.match(chart,/const confirmedDate=snapshot\?\.confirmedObservationDate/);
 assert.match(chart,/row\.date!==provisionalDate/);
 assert.match(chart,/row\.date<=confirmedDate/);
 assert.match(chart,/buildSectorRotationIndexR1\(confirmedHistory/);
 assert.match(chart,/findLast\(point=>typeof point\.score==='number'&&Number\.isFinite\(point\.score\)\)/);
 assert.match(chart,/rotationScore:rotationByDate\.get\(row\.date\)\?\?null/);
});

test('mobile rotation button occupies the existing title-to-period header gap without changing chart size',()=>{
 assert.match(css,/\.zg-sfg-comparison \.zg-sfg-rotation-row\{(?:container-type:normal;)?width:auto;min-width:0;max-width:100%;height:24px/);
 assert.match(css,/\.zg-sfg-comparison \.zg-sfg-panel-head>\.zg-sfg-rotation-row\{position:absolute;top:-35px/);
 assert.match(css,/left:auto;right:calc\(1px \+ 5 \* 31px \+ 4 \* 3px \+ 4px\)/);
 assert.match(css,/\.zg-sfg-panel-head>\.zg-sfg-periods\{position:absolute;top:-35px;right:1px;display:flex;gap:3px/);
 assert.match(css,/\.zg-sfg-panel-head>\.zg-sfg-periods button\{box-sizing:border-box;width:31px;height:23px;min-width:31px/);
 assert.match(css,/zg-sfg-rotation-row\{position:absolute;top:-35px;[^}]*height:23px/);
 const rotationRules=css.split('\n').filter(line=>line.includes('zg-sfg-rotation')).join('\n');
 assert.doesNotMatch(rotationRules,/\.zg-sfg-comparison-plot|grid-template-columns/);
});
