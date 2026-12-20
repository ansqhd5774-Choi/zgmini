import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {rotationColorsByDate,ROTATION_COLORS} from '../lib/market-score/sector-rotation-colors.mjs';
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
  assert.match(source,/rotationColorsByDate\(rotationRows\)/);
  assert.match(source,/<Cell key=\{row.date\} fill=\{rotationColors.get\(row.date\)/);
  assert.match(source,new RegExp('<Bar key="sector-rotation-[^"]+" dataKey="rotationScore" name="순환매" fill="#f5d34f" fillOpacity=\\{'+(path.includes('sector-sentiment-chart')?'0\\.45':'0\\.22')+'\\}'));
  assert.match(source,/barCategoryGap="10%"/);
  assert.match(source,/hide=\{latestRotationScore===null\}/);
  assert.match(source,/transformOrigin:'bottom',transformBox:'fill-box'/);
  assert.match(source,/rotationVisible\?'scaleY\(1\)':'scaleY\(0\)'/);
  assert.match(source,/rotationVisible\?1500:500/);
  assert.match(source,/prefers-reduced-motion/);
  assert.doesNotMatch(source,/<Line key="sector-rotation-/);
  const bar=source.indexOf('<Bar key="sector-rotation-');
  assert.ok(bar<source.indexOf('<Line key={sector.id',bar), "rotation bars must precede sector lines");
  assert.match(source,/connectNulls=\{false\}/);
  assert.match(source,/aria-pressed=\{rotationVisible\}/);
  assert.match(source,/>순환매<\/span>/);
  assert.match(source,/latestRotationScore\.toFixed\(1\)/);
 }
});

test('rotation colors are causal, symmetric and preserve missing observations',()=>{
 const rows=[50,51,50,51,50,50,51,49,49,null,60].map((score,i)=>({date:String(i).padStart(2,'0'),score}));
 const before=structuredClone(rows);
 const colors=rotationColorsByDate(rows,4);
 assert.equal(colors.get('00'),ROTATION_COLORS.flat);
 assert.equal(colors.get('01'),ROTATION_COLORS.up[0]);
 assert.equal(colors.get('02'),ROTATION_COLORS.down[0]);
 assert.equal(colors.get('05'),ROTATION_COLORS.flat);
 assert.equal(colors.get('06'),ROTATION_COLORS.up[1]);
 assert.equal(colors.get('07'),ROTATION_COLORS.down[2]);
 assert.equal(colors.has('09'),false);
 assert.equal(colors.get('10'),ROTATION_COLORS.flat);
 assert.deepEqual(rotationColorsByDate(rows.slice(0,8),4),new Map([...colors].slice(0,8)));
 assert.deepEqual(rows,before);
});

 test('sector rotation outer capsule is borderless without changing the score divider',()=>{
 const css=fs.readFileSync(new URL('../components/sector-sentiment-chart.css',import.meta.url),'utf8');
 assert.match(css,/\.zg-sector-chart-heading \.zg-sector-rotation-row \.zg-sector-rotation-tab\{border:0;background:transparent;/);
 assert.match(css,/\.zg-sector-rotation-tab \[data-market-score\]\{border-left:1px solid #365367;padding-left:4px\}/);
});
