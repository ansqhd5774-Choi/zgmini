import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const chart=readFileSync('app/sector-fear-greed/sector-detail-charts.tsx','utf8');
const css=readFileSync('app/sector-fear-greed/sector-detail.css','utf8');

test('sector detail page renders the approved borderless rotation button in its existing chart header',()=>{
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

test('sector detail overlay is one independent yellow line on the existing comparison plot',()=>{
 assert.match(chart,/const compareRows=periodRows\(rows,compareDays\)\.map\(\(row,index,array\)=>\(\{\.\.\.row,rotationScore:rotationByDate\.get\(row\.date\)\?\?null/);
 assert.match(chart,/<Line key="sector-rotation-overlay" dataKey="rotationScore" name="순환매" stroke="#f5d34f"/);
 assert.match(chart,/hide=\{!rotationVisible\|\|latestRotationScore===null\}/);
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

test('mobile sector controls reserve space in normal flow without changing chart size',()=>{
 assert.match(css,/\.zg-sfg-comparison \.zg-sfg-rotation-row\{(?:container-type:normal;)?width:auto;min-width:0;max-width:100%;height:24px/);
 assert.match(css,/\.zg-sfg-comparison \.zg-sfg-panel-head>\.zg-sfg-rotation-row\{position:absolute;top:-35px/);
 assert.match(css,/left:clamp\(128px,calc\(100vw - 250px\),160px\)/);
 const mobile=css.slice(css.indexOf('/* Sector-only mobile controls:'));
 assert.ok(mobile.includes('.zg-sector-detail:not(.zg-theme-detail) .zg-sfg-comparison .zg-sfg-panel-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;height:auto;min-height:24px;gap:4px;margin-bottom:4px}'));
 assert.ok(mobile.includes('.zg-sector-detail:not(.zg-theme-detail) .zg-sfg-comparison .zg-sfg-panel-head>.zg-sfg-rotation-row{position:static}'));
 assert.ok(mobile.includes('.zg-sector-detail:not(.zg-theme-detail) .zg-sfg-comparison .zg-sfg-panel-head>.zg-sfg-periods{position:static;margin-left:auto}'));
 const rotationRules=css.split('\n').filter(line=>line.includes('zg-sfg-rotation')).join('\n');
 assert.doesNotMatch(rotationRules,/\.zg-sfg-comparison-plot|grid-template-columns/);
});
