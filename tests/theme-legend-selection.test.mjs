import test from 'node:test';
import assert from 'node:assert/strict';
import {dashboardThemeLegend} from '../lib/theme-legend-selection.mjs';
const ranked=Array.from({length:23},(_,i)=>({id:'theme-'+i}));
test('initial theme row contains only the highest eight even before default chart selection',()=>{
 for(const hidden of [new Set(),new Set(ranked.slice(1).map(x=>x.id))])
  assert.deepEqual(dashboardThemeLegend(ranked,hidden,new Set()),ranked.slice(0,8));
});
test('manual additions extend the row without removing the initial eight or limiting the picker',()=>{
 const hidden=new Set(ranked.slice(1).map(x=>x.id));hidden.delete('theme-22');hidden.delete('theme-12');
 const picked=new Set(['theme-22','theme-12']);
 assert.deepEqual(dashboardThemeLegend(ranked,hidden,picked).map(x=>x.id),[...ranked.slice(0,8).map(x=>x.id),'theme-12','theme-22']);
 assert.equal(ranked.length,23);assert.equal(hidden.has('theme-22'),false);
 hidden.add('theme-22');
 assert.equal(dashboardThemeLegend(ranked,hidden,picked).some(x=>x.id==='theme-22'),false);
});
test('small feeds and stale selection IDs neither duplicate nor invent themes',()=>{
 assert.deepEqual(dashboardThemeLegend(ranked.slice(0,3),new Set(),new Set(['missing'])),ranked.slice(0,3));
 assert.deepEqual(dashboardThemeLegend([],new Set(),new Set(['missing'])),[]);
});
