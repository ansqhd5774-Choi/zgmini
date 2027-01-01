import test from 'node:test';
import assert from 'node:assert/strict';
import {filterThemes,engToKor} from '../lib/theme-search.mjs';
const themes=[{id:'semi',name:'반도체',nameEn:'Semiconductor',aliases:['chip']},{id:'pet',name:'반려동물 산업'},{id:'other',name:'방산'}];
test('Korean, English, initials, caps lock and partial queries',()=>{for(const q of ['반도체','Semiconductor','semi','chip','ㅂㄷㅊ','QKSEHCP','qksehcp'])assert.deepEqual(filterThemes(themes,q),[themes[0]],q);for(const q of ['반','QKS'])assert.deepEqual(filterThemes(themes,q),themes.slice(0,2),q);assert.equal(engToKor('qksehcp'),'반도체');assert.deepEqual(filterThemes(themes,'zzz'),[]);assert.equal(filterThemes(themes,' '),themes);});

import {readFileSync} from 'node:fs';
test('catalog metadata covers every catalog key without duplicates',()=>{const source=readFileSync(new URL('../lib/theme-search.mjs',import.meta.url),'utf8');const catalog=readFileSync(new URL('../components/market-explorer-catalog.ts',import.meta.url),'utf8');const keys=[...source.matchAll(/^ "([^"]+)": \[/gm)].map(x=>x[1]);const names=[...catalog.matchAll(/items:\[([^\]]+)\]/g)].flatMap(x=>[...x[1].matchAll(/'([^']+)'/g)].map(y=>y[1]));assert.equal(keys.length,new Set(keys).size);assert.deepEqual(names.filter(n=>!keys.includes(n)),[]);assert.equal(keys.length,names.length+1);});
test('metadata search does not introduce unavailable themes',()=>{const available=[{id:'반도체',name:'반도체'},{id:'원전·SMR',name:'원전·SMR'}];assert.deepEqual(filterThemes(available,'chip'),[available[0]]);assert.deepEqual(filterThemes(available,'SMR'),[available[1]]);assert.deepEqual(filterThemes(available,'CRISPR'),[]);});
