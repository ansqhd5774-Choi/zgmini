import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSectorRotationIndexR1,mergeSectorRotationScoresByDate,SECTOR_ROTATION_INDEX_R1_LOOKBACK_SESSIONS} from '../lib/market-score/sector-rotation-index-r1.mjs';

const ids=Array.from({length:11},(_,i)=>'s'+i);
const dateAt=day=>new Date(Date.UTC(2026,0,day)).toISOString().slice(0,10);
const row=(day,values)=>({date:dateAt(day),...Object.fromEntries(ids.map((id,index)=>[id,values[index]]))});
const descending=()=>ids.map((_,i)=>100-i*5);
const reversed=()=>descending().reverse();

test('R1 needs 20 prior observations and does not mutate the input history',()=>{
 const history=Array.from({length:20},(_,i)=>row(i+1,descending()));
 const before=structuredClone(history);
 assert.deepEqual(buildSectorRotationIndexR1(history,{sectorIds:ids}),[]);
 assert.deepEqual(history,before);
});

test('unchanged sector ranks produce a zero rotation index',()=>{
 const history=Array.from({length:21},(_,i)=>row(i+1,descending()));
 const result=buildSectorRotationIndexR1(history,{sectorIds:ids});
 assert.equal(result.length,1);
 assert.deepEqual(result[0],{date:dateAt(21),score:0,rankMovement:0,leadershipReplacement:0});
});

test('complete rank reversal uses the documented 11x10 rank-movement denominator',()=>{
 const history=[...Array.from({length:20},(_,i)=>row(i+1,descending())),row(21,reversed())];
 const result=buildSectorRotationIndexR1(history,{sectorIds:ids});
 assert.deepEqual(result[0],{date:dateAt(21),score:77.3,rankMovement:54.5,leadershipReplacement:100});
});

test('top-three replacement contributes to the score when other ranks move less',()=>{
 const prior=descending(),current=[prior[3],prior[4],prior[5],prior[0],prior[1],prior[2],...prior.slice(6)];
 const history=[...Array.from({length:20},(_,i)=>row(i+1,prior)),row(21,current)];
 const result=buildSectorRotationIndexR1(history,{sectorIds:ids});
 assert.equal(result[0].leadershipReplacement,100);
 assert.ok(result[0].rankMovement>0&&result[0].rankMovement<100);
 assert.equal(result[0].score,Math.round((result[0].rankMovement+100)/2*10)/10);
});

test('missing or invalid sector values withhold only the affected observation',()=>{
 const good=descending(),bad=[...descending()];bad[4]=null;
 const history=[...Array.from({length:20},(_,i)=>row(i+1,good)),row(21,bad),row(22,good)];
 const result=buildSectorRotationIndexR1(history,{sectorIds:ids});
 assert.equal(result.length,2);
 assert.deepEqual(result[0],{date:dateAt(21),score:null,rankMovement:null,leadershipReplacement:null});
 assert.equal(typeof result[1].score,'number');
});

test('duplicate dates and invalid configurations fail closed',()=>{
 const history=[...Array.from({length:20},(_,i)=>row(i+1,descending())),row(21,descending())];
 assert.deepEqual(buildSectorRotationIndexR1([...history,history.at(-1)],{sectorIds:ids}),[]);
 assert.deepEqual(buildSectorRotationIndexR1(history,{sectorIds:ids,lookback:0}),[]);
 assert.deepEqual(buildSectorRotationIndexR1(history,{sectorIds:['only-one']}),[]);
});

test('252 complete daily observations produce 232 valid 20-session rotation points',()=>{
 const history=Array.from({length:252},(_,day)=>{
  const values=ids.map((_,index)=>(day*7+index*(13+(day%9)))%101);
  return row(day+1,values);
 });
 const result=buildSectorRotationIndexR1(history,{sectorIds:ids});
 assert.equal(result.length,232);
 assert.equal(result[0].date,dateAt(21));
 assert.equal(result.at(-1).date,dateAt(252));
 assert.ok(result.every(point=>typeof point.score==='number'&&point.score>=0&&point.score<=100));
});

test('invalid calendar dates are excluded rather than normalized into a different day',()=>{
 const history=[...Array.from({length:20},(_,i)=>row(i+1,descending())),row(21,descending()),{...row(22,descending()),date:'2026-02-31'}];
 const result=buildSectorRotationIndexR1(history,{sectorIds:ids});
 assert.equal(result.length,1);
 assert.equal(result[0].date,dateAt(21));
});

test('overlay values align by exact date and missing dates remain null without mutating either input',()=>{
 const rows=[{date:'2026-01-01',s0:10},{date:'2026-01-02',s0:20},{date:'2026-01-03',s0:30}];
 const rotation=[{date:'2026-01-02',score:63.6},{date:'2026-01-04',score:40}];
 const beforeRows=structuredClone(rows),beforeRotation=structuredClone(rotation);
 const merged=mergeSectorRotationScoresByDate(rows,rotation);
 assert.deepEqual(merged.map(item=>item.rotationScore),[null,63.6,null]);
 assert.deepEqual(rows,beforeRows);
 assert.deepEqual(rotation,beforeRotation);
});

test('overlay alignment fails closed for non-array inputs',()=>{
 assert.deepEqual(mergeSectorRotationScoresByDate(null,[]),[]);
 assert.deepEqual(mergeSectorRotationScoresByDate([],null),[]);
});

test('the default lookback remains twenty observations',()=>{
 assert.equal(SECTOR_ROTATION_INDEX_R1_LOOKBACK_SESSIONS,20);
});
