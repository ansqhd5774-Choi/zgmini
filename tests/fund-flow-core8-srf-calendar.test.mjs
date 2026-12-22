import test from 'node:test';
import assert from 'node:assert/strict';
import {srfExpectedSessions,isSrfExercise} from '../lib/market-score/fund-flow-core8-srf-calendar.mjs';
test('regular SRF session boundaries',()=>{
 for(const d of ['2024-12-30','2025-01-03','2025-03-27','2025-04-02','2025-06-26'])assert.deepEqual(srfExpectedSessions(d),['08:15','13:30']);
 for(const d of ['2025-01-06','2025-03-26','2025-04-03','2025-06-25'])assert.deepEqual(srfExpectedSessions(d),['13:30']);
});
test('historical introduction, closures and explicit exceptions',()=>{
 assert.deepEqual(srfExpectedSessions('2021-07-28'),[]);
 for(const d of ['2021-07-29','2024-12-27'])assert.deepEqual(srfExpectedSessions(d),['13:30']);
 for(const d of ['2021-12-24','2022-04-15','2023-04-07','2024-03-29'])assert.deepEqual(srfExpectedSessions(d),[]);
 assert.deepEqual(srfExpectedSessions('2024-12-27',{'2024-12-27':['08:15']}),['08:15']);
});
test('documented exercises do not remove regular sessions',()=>{
 for(const d of ['2022-04-11','2022-09-08','2023-05-23','2023-11-15']){assert.equal(isSrfExercise(d,'10:30'),true);assert.equal(isSrfExercise(d,'13:30'),false);}
 assert.equal(isSrfExercise('2025-03-05','08:15'),true);
 assert.equal(isSrfExercise('2025-03-06','08:15'),false);
});
import {parseCore8Srf} from '../lib/market-score/fund-flow-core8-parsers.mjs';
test('SRF parser retains regular volume and excludes exercise and closed dates',()=>{
 const op=(operationDate,releaseTime,totalAmtSubmitted)=>({operationId:operationDate+releaseTime,operationDate,releaseTime,totalAmtSubmitted,operationType:'Repo',term:'Overnight',operationMethod:'Full Allotment',auctionStatus:'Results'});
 const operations=[op('2022-04-11','10:30',100000000),op('2022-04-11','13:30',2000000000),op('2022-04-15','13:30',1000000000),op('2021-07-28','13:30',1000000000)];
 const rows=parseCore8Srf({repo:{operations}},'2022-04-16',{sourceUnit:'USD',expectedSessions:srfExpectedSessions});
 assert.equal(rows.length,1);assert.equal(rows[0].observationDate,'2022-04-11');assert.equal(rows[0].value,2);
});
