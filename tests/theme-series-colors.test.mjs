import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {assignThemeColors,rankedThemeColorIds} from '../lib/theme-series-colors.mjs';
const ids=Array.from({length:23},(_,i)=>'theme-'+i);
test('all available themes receive unique colors with eight separated initial hues',()=>{
 const colors=assignThemeColors(ids,{},()=>.25);
 assert.equal(new Set(Object.values(colors)).size,23);
 const hues=ids.slice(0,8).map(id=>Number(colors[id].match(/hsl\(([^ ]+)/)[1])).sort((a,b)=>a-b);
 for(let i=1;i<8;i++)assert.equal(hues[i]-hues[i-1],45);
});
test('random palettes differ between sessions and keep existing colors on update',()=>{
 const first=assignThemeColors(ids,{},()=>.1),other=assignThemeColors(ids,{},()=>.8);
 assert.notDeepEqual(first,other);
 assert.equal(assignThemeColors([...ids].reverse(),first,()=>.9),first);
 const expanded=assignThemeColors([...ids,'new'],first,()=>.1);
 for(const id of ids)assert.equal(expanded[id],first[id]);
 assert.equal(new Set(Object.values(expanded)).size,24);
});
test('dashboard clears all selections without the non-dashboard minimum-one guard',()=>{
 const source=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 assert.match(source,/const clearThemeSelection=\(\)=>\{dashboardThemeDefaultApplied.current=true;setHidden\(new Set\(series.map\(item=>item.id\)\)\);setManuallyPickedThemeIds\(new Set\(\)\);\}/);
 assert.match(source,/onClick=\{clearThemeSelection\} disabled=\{series.every\(item=>hidden.has\(item.id\)\)\}>전체 해제<\/button>/);
 assert.match(source,/if\(!dashboardThemeScores&&series.length>0&&series.every/);
});

test('separated initial palette follows score rank rather than registry order',()=>{
 const order=rankedThemeColorIds(ids.map(id=>({id})),[Object.fromEntries(ids.map((id,i)=>[id,i]))]);
 assert.deepEqual(order.slice(0,8),ids.slice(-8).reverse());
 const colors=assignThemeColors(order,{},()=>.25);
 const hues=order.slice(0,8).map(id=>Number(colors[id].match(/hsl\(([^ ]+)/)[1])).sort((a,b)=>a-b);
 for(let i=1;i<8;i++)assert.equal(hues[i]-hues[i-1],45);
});

test('all 23 theme hues are separated by at least 15 degrees, including wraparound',()=>{
 const colors=assignThemeColors(ids,{},()=>.123456);
 const hues=Object.values(colors).map(color=>Number(color.match(/hsl\(([^ ]+)/)[1])).sort((a,b)=>a-b);
 for(let i=0;i<hues.length;i++)assert.ok(((hues[(i+1)%hues.length]-hues[i]+360)%360)>=14.9999);
});
