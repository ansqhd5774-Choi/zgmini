import test from 'node:test';
import assert from 'node:assert/strict';
import {isMarketSession} from '../lib/market-score/breadth-b1-r3-calendar.mjs';
import {buildMarketParquetR10QualityRows as build} from '../scripts/pc-writer/asset-r10-marketparquet-input.mjs';

function fixture(n=1){
 const calendar=[];
 for(let d=new Date('2024-05-01T00:00:00Z');calendar.length<200;d.setUTCDate(d.getUTCDate()+1)){
  const s=d.toISOString().slice(0,10);if(isMarketSession(s)&&s!=='2025-01-09')calendar.push(s);
 }
 const tradeDate=calendar.at(-1),members=Array.from({length:n},(_,i)=>'T'+i);
 const pricesByTicker=new Map(members.map(t=>[t,new Map(calendar.map((d,i)=>[d,i===199?200:100]))]));
 return {calendar,eligibleUniverses:[{tradeDate,members}],pricesByTicker};
}
test('200 sessions above average',()=>assert.deepEqual(build(fixture())[0],{
 observationDate:fixture().calendar.at(-1),members:1,valid200:1,above200:1,coverage:1,participation:1,missing:[]}));
test('equal to average is not above',()=>{
 const f=fixture();f.pricesByTicker.get('T0').set(f.calendar.at(-1),100);
 assert.equal(build(f)[0].participation,0);
});
test('98 percent coverage is eligible',()=>{
 const f=fixture(100);f.pricesByTicker.delete('T98');f.pricesByTicker.delete('T99');
 const row=build(f)[0];assert.equal(row.coverage,.98);assert.equal(row.participation,1);assert.equal(row.members,100);
});
test('97 percent coverage remains missing',()=>{
 const f=fixture(100);for(let i=97;i<100;i++)f.pricesByTicker.delete('T'+i);
 const row=build(f)[0];assert.equal(row.coverage,.97);assert.equal(row.participation,null);
});
test('199 prices and missing trading session are not silently accepted',()=>{
 const f=fixture();f.pricesByTicker.get('T0').delete(f.calendar[5]);
 assert.deepEqual(build(f)[0].missing,['T0']);
 f.calendar.splice(5,1);assert.throws(()=>build(f),/MP_R10_CALENDAR_GAP/);
});
test('invalid prices are missing',()=>{
 for(const p of [null,NaN,Infinity,0,-1]){
  const f=fixture();f.pricesByTicker.get('T0').set(f.calendar[5],p);
  assert.equal(build(f)[0].valid200,0);assert.equal(build(f)[0].participation,null);
 }
});
test('existing and additional quarantines keep original denominator',()=>{
 const f=fixture(3);f.eligibleUniverses[0].members[0]='HON';
 f.pricesByTicker.set('HON',f.pricesByTicker.get('T0'));
 f.quarantinedWindows=[{ticker:'T1',start:f.calendar[10],end:f.calendar[10]}];
 const row=build(f)[0];assert.equal(row.members,3);assert.equal(row.valid200,1);assert.deepEqual(row.missing,['HON','T1']);
});
test('duplicate calendar dates, universe dates and members rejected',()=>{
 const f=fixture();assert.throws(()=>build({...f,calendar:[f.calendar[0],...f.calendar]}),/CALENDAR_ORDER/);
 assert.throws(()=>build({...f,eligibleUniverses:[...f.eligibleUniverses,...f.eligibleUniverses]}),/UNIVERSE_DATE_ORDER/);
 f.eligibleUniverses[0].members.push('T0');assert.throws(()=>build(f),/MEMBERS_INVALID/);
});
test('official closure and future prices do not affect evaluation',()=>{
 const f=fixture();const baseline=build(f);
 assert.ok(f.calendar[0]<'2025-01-09'&&f.calendar.at(-1)>'2025-01-09');
 f.calendar.push('2025-01-09');f.calendar.sort();
 f.eligibleUniverses.unshift({tradeDate:'2025-01-09',members:['T0']});
 f.pricesByTicker.get('T0').set('2025-01-09',999999);
 f.pricesByTicker.get('T0').set('2026-12-31',999999);
 assert.deepEqual(build(f),baseline);
});
