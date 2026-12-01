import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aggregateCnnIntraday} from '../lib/cnn-intraday-buckets-r1.mjs';

const panel=readFileSync(new URL('../app/fear-greed/usa/cnn-panel.tsx',import.meta.url),'utf8');
const observation=(observedAt,score)=>({observedAt,score});

test('W06 exact integration: 1D defaults to real 1-minute CNN data across NY day boundary',()=>{
 assert.match(panel,/const \[minuteInterval,setMinuteInterval\]=useState<number\|null>\(1\)/);
 assert.match(panel,/aggregateCnnIntraday\(points,\{currentObservedAt:observedAt,minutes:minuteInterval,now,windowMinutes:1440\}\)/);
 assert.match(panel,/const chartData=minuteMode\?\(minuteHistory\?\.connectedLinePoints\?\?\[\]\):history/);
 const anchor='2026-11-27T10:00:00.000Z';
 const observations=[
  observation('2026-11-26T09:59:00.000Z',98.4),
  observation('2026-11-26T12:00:00.000Z',17.9125),
  observation('2026-11-27T08:00:00.000Z',0),
  observation(anchor,34.9875),
 ];
 const original=structuredClone(observations);
 const r=aggregateCnnIntraday(observations,{
  currentObservedAt:anchor,minutes:1,now:Date.parse(anchor),windowMinutes:1440
 });
 assert.deepEqual(r.buckets.map(x=>x.score),[17.9125,0,34.9875]);
 assert.deepEqual(r.connectedLinePoints.map(x=>x.score),[17.9,0,35.0]);
 assert.deepEqual(r.connectedLinePoints.map(x=>x.observedAt),observations.slice(1).map(x=>x.observedAt));
 assert.equal(r.connectedLinePoints.some(x=>x.kind==='gap'),false);
 assert.deepEqual(observations,original,'input precision and source chronology must not be mutated');
});

test('W06 exact integration: multiple authentic 1-minute observations, not PC check-time candles',()=>{
 const anchor='2026-11-27T10:00:00.000Z';
 const observed=[observation('2026-11-27T09:58:00.000Z',31.145),
  observation('2026-11-27T09:59:00.000Z',32.235),observation(anchor,33.325)];
 const r=aggregateCnnIntraday(observed,{
  currentObservedAt:anchor,minutes:1,now:Date.parse(anchor),windowMinutes:1440});
 assert.deepEqual(r.buckets.map(x=>x.score),[31.145,32.235,33.325]);
 assert.deepEqual(r.connectedLinePoints.map(x=>x.observedAt),observed.map(x=>x.observedAt));
 assert.equal(r.connectedLinePoints.length,observed.length);
});
test('W06 1D exact-head read never plots future source timestamps or checkedAt stand-ins',()=>{
 const anchor='2026-11-27T10:00:00.000Z';
 const observations=[
  observation('2026-11-27T09:59:00.000Z',0),
  observation(anchor,33.125),
  observation('2026-11-27T10:01:00.000Z',97),
  {checkedAt:'2026-11-27T09:59:30.000Z',sourceObservedAt:anchor,score:44}
 ];
 const r=aggregateCnnIntraday(observations,{
  currentObservedAt:anchor,minutes:1,now:Date.parse(anchor),windowMinutes:1440
 });
 assert.deepEqual(r.buckets.map(x=>x.score),[0,33.125]);
 assert.deepEqual(r.connectedLinePoints.map(x=>x.score),[0,33.1]);
 assert.equal(r.buckets.some(x=>x.score===97||x.score===44),false);
});
