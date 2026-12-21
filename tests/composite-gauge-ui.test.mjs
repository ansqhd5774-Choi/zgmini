import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('gauge and independent comparison controls retain UI-only contract',()=>{
 const ui=read('app/dashboard-ui.tsx'),chart=read('components/dashboard-summary-chart.tsx'),css=read('app/responsive.css');
 assert.match(ui,/zg-composite-gauge/);
 assert.match(ui,/zg-composite-gauge-value/);
 assert.match(ui,/zg-composite-gauge-status/);
 for(const id of ['usa','korea','sp500','kospi'])assert.ok(chart.includes('id:"'+id+'"'));
 assert.match(chart,/aria-pressed/);
 assert.match(chart,/setSelected/);
 assert.match(chart,/<AreaChart data=\{scaled\.points\}/);
 assert.doesNotMatch(chart,/useStoredIndex|useKoreaFunds|fetch\(/);
 assert.match(chart,/ticks=\{\[0,35,50,75,100\]\}/);
 assert.match(css,/zg-composite-overlay-controls/);
 assert.match(css,/max-width:192px/);
 assert.match(css,/max-width:132px/);
});
