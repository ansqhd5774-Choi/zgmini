import test from 'node:test';
import assert from 'node:assert/strict';
import {dashboardThemeLegend} from '../lib/theme-legend-selection.mjs';
const ranked=Array.from({length:23},(_,i)=>({id:'theme-'+i}));
test('initial legend equals the eight actually selected defaults',()=>{
 const hidden=new Set(ranked.slice(8).map(x=>x.id));
 assert.deepEqual(dashboardThemeLegend(ranked,hidden),ranked.slice(0,8));
});
test('clear all then select only semiconductor shows no default or stale labels',()=>{
 const hidden=new Set(ranked.map(x=>x.id));
 assert.deepEqual(dashboardThemeLegend(ranked,hidden),[]);
 hidden.delete('theme-22');
 assert.deepEqual(dashboardThemeLegend(ranked,hidden),[ranked[22]]);
 hidden.add('theme-22');
 assert.deepEqual(dashboardThemeLegend(ranked,hidden),[]);
});
test('manual additions and removals track active IDs without capping the full picker',()=>{
 const hidden=new Set(ranked.slice(8).map(x=>x.id));hidden.delete('theme-22');
 assert.equal(dashboardThemeLegend(ranked,hidden).length,9);
 hidden.add('theme-0');
 assert.deepEqual(dashboardThemeLegend(ranked,hidden),[...ranked.slice(1,8),ranked[22]]);
 assert.equal(ranked.length,23);
 assert.deepEqual(dashboardThemeLegend([...ranked].reverse(),hidden).map(x=>x.id),[...dashboardThemeLegend(ranked,hidden)].reverse().map(x=>x.id));
});
test('empty feeds and stale hidden IDs do not invent or duplicate themes',()=>{
 assert.deepEqual(dashboardThemeLegend(ranked.slice(0,3),new Set(['missing'])),ranked.slice(0,3));
 assert.deepEqual(dashboardThemeLegend([],new Set()),[]);
});
