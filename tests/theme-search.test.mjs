import test from 'node:test';
import assert from 'node:assert/strict';
import {filterThemes,engToKor} from '../lib/theme-search.mjs';
const themes=[{id:'semi',name:'반도체',nameEn:'Semiconductor',aliases:['chip']},{id:'pet',name:'반려동물 산업'},{id:'other',name:'방산'}];
test('Korean, English, initials, caps lock and partial queries',()=>{for(const q of ['반도체','Semiconductor','semi','chip','ㅂㄷㅊ','QKSEHCP','qksehcp'])assert.deepEqual(filterThemes(themes,q),[themes[0]],q);for(const q of ['반','QKS'])assert.deepEqual(filterThemes(themes,q),themes.slice(0,2),q);assert.equal(engToKor('qksehcp'),'반도체');assert.deepEqual(filterThemes(themes,'zzz'),[]);assert.equal(filterThemes(themes,' '),themes);});
