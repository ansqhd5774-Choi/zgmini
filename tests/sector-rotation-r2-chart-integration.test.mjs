import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mergeSectorRotationScoresByDate} from '../lib/market-score/sector-rotation-index-r1.mjs';
test('R2 overlay aligns by date without modifying sector values or filling gaps',()=>{
 const original=[{date:'2026-12-14',technology:70},{date:'2026-12-15',technology:72},{date:'2026-12-16',technology:73}];
 const snapshot=structuredClone(original);
 assert.deepEqual(mergeSectorRotationScoresByDate(original,[{date:'2026-12-15',score:61.46795737256915}]),original.map((r,i)=>({...r,rotationScore:i===1?61.46795737256915:null})));
 assert.deepEqual(original,snapshot);
});
test('both charts use shared R2 hook and retain existing rotation controls',()=>{
 for(const path of ['../components/sector-sentiment-chart.tsx','../app/sector-fear-greed/sector-detail-charts.tsx']){
  const source=fs.readFileSync(new URL(path,import.meta.url),'utf8');
  assert.match(source,/const improvedRotation=useSectorRotationR2\(/);
  assert.match(source,/dataKey="rotationScore"/);
  assert.match(source,/<Bar key="sector-rotation-[^"]+" dataKey="rotationScore" name="순환매" fill="#f5d34f" fillOpacity=\{0\.22\}/);
  assert.match(source,/barCategoryGap="10%"/);
  assert.match(source,/hide=\{!rotationVisible\|\|latestRotationScore===null\}/);
  assert.doesNotMatch(source,/<Line key="sector-rotation-/);
  const bar=source.indexOf('<Bar key="sector-rotation-');
  assert.ok(bar<source.indexOf('<Line key={sector.id',bar), "rotation bars must precede sector lines");
  assert.match(source,/connectNulls=\{false\}/);
  assert.match(source,/aria-pressed=\{rotationVisible\}/);
  assert.match(source,/>순환매<\/span>/);
  assert.match(source,/latestRotationScore\.toFixed\(1\)/);
 }
});
