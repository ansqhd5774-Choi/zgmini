import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const dashboardCss=readFileSync('components/sector-sentiment-chart.css','utf8');
const detailCss=readFileSync('app/sector-fear-greed/sector-detail.css','utf8');
const selectorCss=readFileSync('app/fear-greed/usa/market-selector.module.css','utf8');

test('dashboard rotation wrapper opts out of inline-size containment before using intrinsic auto width',()=>{
  assert.match(selectorCss,/container-type:inline-size/);
  assert.match(dashboardCss,/\.zg-sector-chart-heading \.zg-sector-rotation-row\{container-type:normal;width:auto;[^}]*flex:0 0 auto\}/);
});

test('sector detail rotation wrapper opts out of inline-size containment before using intrinsic auto width',()=>{
  assert.match(detailCss,/\.zg-sfg-comparison \.zg-sfg-rotation-row\{container-type:normal;width:auto;[^}]*flex:0 0 auto\}/);
});
