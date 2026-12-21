import test from 'node:test';
import assert from 'node:assert/strict';
import {srfExpectedSessions} from '../lib/market-score/fund-flow-core8-srf-calendar.mjs';
test('regular SRF session boundaries',()=>{
 for(const d of ['2024-12-30','2025-01-03','2025-03-27','2025-04-02','2025-06-26'])assert.deepEqual(srfExpectedSessions(d),['08:15','13:30']);
 for(const d of ['2025-01-06','2025-03-26','2025-04-03','2025-06-25'])assert.deepEqual(srfExpectedSessions(d),['13:30']);
});
test('unverified dates fail closed and explicit exceptions override',()=>{
 assert.throws(()=>srfExpectedSessions('2024-12-27'),/UNVERIFIED/);
 assert.deepEqual(srfExpectedSessions('2024-12-27',{'2024-12-27':['13:30']}),['13:30']);
});
