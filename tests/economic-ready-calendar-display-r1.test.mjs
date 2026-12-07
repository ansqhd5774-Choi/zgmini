import test from 'node:test';
import assert from 'node:assert/strict';
import {economicCalendarReadyIds,isEconomicCalendarReadyId,readyEconomicCalendarDisplayWindow} from '../lib/economic-ready-calendar-display-r1.mjs';

test('calendar window adapter is limited to the four approved READY economic groups',()=>{
 assert.deepEqual(economicCalendarReadyIds,['growth','earnings','liquidity','fundFlows','credit']);
 for(const id of ['growth','earnings','liquidity','fundFlows','credit'])assert.equal(isEconomicCalendarReadyId(id),true,id);
 for(const id of ['inflation','employment','rates','credit','consumption','breadth','dollarFx','commodities'])assert.equal(isEconomicCalendarReadyId(id),false,id);
});

test('non-target or invalid domain cannot create a calendar projection',()=>{
 for(const id of ['inflation','employment','consumption','breadth']){
  assert.equal(readyEconomicCalendarDisplayWindow({id,status:'READY'},'2026-11-01','2026-12-07'),null);
 }
 assert.equal(readyEconomicCalendarDisplayWindow({id:'growth',status:'PARTIAL'},'2026-11-01','2026-12-07'),null);
 assert.equal(readyEconomicCalendarDisplayWindow({id:'growth',status:'READY'},'2026-11-01','2026-10-31'),null);
});
