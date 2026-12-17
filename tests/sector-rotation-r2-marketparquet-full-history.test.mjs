import test from 'node:test';
import assert from 'node:assert/strict';
import {buildR2ProspectiveLock,inspectR2MarketParquetFullHistory} from '../scripts/pc-writer/sector-rotation-r2-marketparquet-full-history-readonly.mjs';

test('full MarketParquet ETF history validator is import-safe and accepts one data-root argument',()=>{
 assert.equal(typeof inspectR2MarketParquetFullHistory,'function');
 assert.equal(inspectR2MarketParquetFullHistory.length,1);
});

function fixture(count=80){
 const calendar=Array.from({length:count},(_,i)=>new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10));
 const readyScores=calendar.map((date,i)=>({
  date,status:'READY',score:40+i*0.2+Math.sin(i/3)*2,
  E:55+i%7,T:60+i%5,D:35+i%3,P:45+i%11,
 }));
 return {calendar,readyScores};
}

test('prospective lock freezes the latest signal and prior-60 delta thresholds without future observations',()=>{
 const {calendar,readyScores}=fixture();
 const a=buildR2ProspectiveLock(readyScores,{calendar,throughDate:calendar.at(-1)});
 const b=buildR2ProspectiveLock(readyScores,{calendar,throughDate:calendar.at(-1)});
 assert.equal(a.status,'FROZEN_WAITING_FUTURE_5D');
 assert.equal(a.lockedSnapshot.signalDate,calendar.at(-1));
 assert.equal(a.lockedSnapshot.historical60.firstDate,calendar.at(-61));
 assert.equal(a.lockedSnapshot.historical60.lastDate,calendar.at(-2));
 assert.equal(a.lockedSnapshot.historical60.delta3Thresholds.n,60);
 assert.equal(a.lockedSnapshot.historical60.delta5Thresholds.n,60);
 assert.equal(a.lockedSnapshot.futureOutcomeObservationsAvailable,0);
 assert.equal(a.lockedSnapshot.outcomeStatus,'WAITING_FOR_FIVE_POST_LOCK_SESSIONS');
 assert.equal(a.noRetuning,true);
 assert.equal(a.probabilityCalibrated,false);
 assert.equal(a.contractHash,b.contractHash);
 assert.equal(a.snapshotHash,b.snapshotHash);
});

test('prospective lock rejects gaps in its frozen prior-60 daily lookback',()=>{
 const {calendar,readyScores}=fixture();
 const missing=calendar[calendar.length-12];
 const brokenCalendar=calendar.filter(date=>date!==missing);
 assert.throws(
  ()=>buildR2ProspectiveLock(readyScores,{calendar:brokenCalendar}),
  /R2362_PROSPECTIVE_LOCK_HISTORY_GAP/
 );
});

test('prospective lock rejects a score signal later than the requested cutoff',()=>{
 const {calendar,readyScores}=fixture();
 assert.throws(
  ()=>buildR2ProspectiveLock(readyScores,{calendar,throughDate:calendar.at(-2)}),
  /R2362_PROSPECTIVE_LOCK_SIGNAL_AFTER_CUTOFF/
 );
});
