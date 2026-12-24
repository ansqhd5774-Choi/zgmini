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
 assert.ok(s.includes('onInspectPoint={detail?undefined:inspectionStore.publish}'));
 assert.ok(s.includes('score={score===null?value:score.toFixed(1)}'));
 assert.ok(s.includes('inspectionStore.publish(null);setSelectedPeriod(period)'));
});
test('US desktop selector has bounded three-column layout',()=>{
 const s=read('app/responsive.css').split('/* US selector stays inside')[1];
 assert.ok(s.includes('margin-inline:28px 14px'));
 assert.ok(s.includes('grid-template-columns:repeat(3,max-content)'));
 assert.ok(s.includes('[data-us-market="russell"]{justify-self:end}'));
});

test('Korean inspection subscription is confined to the gauge leaf',()=>{
 const s=read('app/korea-composite-view.tsx');
 const [leaf,parent]=s.split('export function KoreanCountryCard');
 assert.ok(leaf.includes('useSyncExternalStore(store.subscribe,store.getSnapshot,store.getServerSnapshot)'));
 assert.ok(!parent.includes('useSyncExternalStore('));
 assert.ok(!parent.includes('setInspectedPoint'));
 assert.ok(parent.includes('scoreOverride={!detail?<KoreanInspectedGauge'));
 const store=read('components/chart-inspection-observer.tsx');
 assert.ok(store.includes('point.date===next.date&&point.score===next.score'));
});

test('Dow is pink and desktop switches use mobile palette',()=>{
 assert.ok(read('app/fear-greed/usa/market-selector.tsx').includes("{id:'dow',label:'다우',color:'#ec4899'}"));
 const css=read('app/responsive.css').split('/* US selector stays inside')[1];
 assert.ok(css.includes('gap:6px'));
 assert.ok(css.includes('#9cb8cb'));
});

test('Korean dashboard opts into shared date-only hover and touch presentation',()=>{
 assert.ok(read('app/korea-composite-view.tsx').includes('axisDateOnly={!detail}'));
 const renderer=read('app/market-fear-greed-chart-renderer.tsx');
 assert.ok(renderer.includes('heldTouch&&!dateAxis'));
 assert.ok(renderer.includes('dateAxis&&<MarketHoverAxisDate'));
});
