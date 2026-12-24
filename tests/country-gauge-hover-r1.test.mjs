import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('US gauge consumes inspected score and restores latest when inspection clears',()=>{
 const s=read('app/fear-greed/usa/cnn-panel.tsx');
 assert.ok(s.includes('scoresAtPoint(inspectedPoint)[activeMarket]'));
 assert.ok(s.includes('value: hoverScore!==null?hoverScore.toFixed(1)'));
 assert.ok(s.includes('state: hoverStage??'));
});
test('Korean gauge consumes chart inspection and clears on period change',()=>{
 const s=read('app/korea-composite-view.tsx');
 assert.ok(s.includes('onInspectPoint={detail?undefined:setInspectedPoint}'));
 assert.ok(s.includes('value:hoverScore!==null?hoverScore.toFixed(1)'));
 assert.ok(s.includes('setInspectedPoint(null);setSelectedPeriod(period)'));
});
test('US desktop selector has bounded three-column layout',()=>{
 const s=read('app/responsive.css').split('/* US selector stays inside')[1];
 assert.ok(s.includes('margin-inline:28px 14px'));
 assert.ok(s.includes('grid-template-columns:repeat(3,minmax(0,1fr))'));
 assert.ok(s.includes('[data-us-market="russell"]{justify-self:end}'));
});
