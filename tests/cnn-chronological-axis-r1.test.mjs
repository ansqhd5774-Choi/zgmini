import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCnnPeriodChart} from '../lib/cnn-period-chart-r1.mjs';
import {aggregateCnnIntraday} from '../lib/cnn-intraday-buckets-r1.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const usa=read('app/fear-greed/usa/cnn-panel.tsx');
const shared=read('app/market-fear-greed-chart-renderer.tsx');
const korea=read('app/korea-composite-view.tsx');
const live=read('tests/w06-cnn-production-1d-viewport-readonly-r1.mjs');

test('USA CNN uses existing categorical observation slots across six periods; shared and Korea contracts remain',()=>{
 assert.doesNotMatch(usa,/timeAxis=|buildChartTimeAxis|chartTimeAxis/);
 assert.match(usa,/data=\{chartData\}/);
 assert.match(usa,/axisTicks=\{chartAxis\.ticks\}/);
 assert.match(usa,/axisLabels=\{chartAxis\.labels\}/);
 assert.doesNotMatch(korea,/timeAxis=/);
 assert.match(shared,/type=\{timeAxis\?"number":"category"\}/);
 assert.match(shared,/dataKey=\{timeAxis\?"chartTime":"date"\}/);
 assert.match(shared,/const chartX=\(date:string\)=>timeAxis\?Date\.parse\(date\):date/);
 assert.match(shared,/const sourceLabel=timeAxis&&typeof tooltipPayload/);
 assert.match(shared,/samples=\{data\.map\(p=>\(\{x:chartX\(p\.date\)/);
});

test('weekend without observations adds no slots, actual weekend source is preserved',()=>{
 const rows=[
  {observedAt:'2026-11-27T20:00:00.000Z',score:23},
  {observedAt:'2026-11-27T20:30:00.000Z',score:24},
  {observedAt:'2026-11-30T14:30:00.000Z',score:30},
  {observedAt:'2026-11-30T15:00:00.000Z',score:31},
 ];
 const original=structuredClone(rows);
 const chart=buildCnnPeriodChart({period:'1W',days:7,observedPoints:rows});
 assert.deepEqual(chart.map(p=>p.date),rows.map(p=>p.observedAt));
 assert.deepEqual(chart.map(p=>p.score),rows.map(p=>p.score));
 assert.equal(chart.length,4);
 const weekend={observedAt:'2026-11-30T00:00:00.000Z',score:30};
 const withWeekend=buildCnnPeriodChart({period:'1W',days:7,observedPoints:[...rows,weekend]});
 assert.equal(withWeekend.length,5);
 assert.ok(withWeekend.some(p=>p.date===weekend.observedAt&&p.score===weekend.score));
 assert.deepEqual(rows,original);
});

test('1D remains a genuine 24h input window with only populated one-minute buckets',()=>{
 const anchor='2026-11-30T15:00:00.000Z';
 const rows=[
  {observedAt:'2026-11-29T14:59:00.000Z',score:9},
  {observedAt:'2026-11-29T15:00:00.000Z',score:23},
  {observedAt:'2026-11-30T14:59:00.000Z',score:30},
  {observedAt:anchor,score:31},
 ];
 const result=aggregateCnnIntraday(rows,{currentObservedAt:anchor,now:Date.parse(anchor),minutes:1,windowMinutes:1440});
 assert.deepEqual(result.connectedLinePoints.map(p=>p.date),rows.slice(1).map(p=>p.observedAt));
 assert.match(usa,/windowMinutes:1440/);
 assert.match(usa,/CNN 원본 기준 최근 24시간/);
 assert.match(usa,/usIntradayDay\.format\(at\)/);
});

test('production measurement distinguishes uniform slots from elapsed-time gaps, without changing source',()=>{
 const begin=live.indexOf('function observationSpacing(');
 const end=live.indexOf('\nasync function inspect(',begin);
 assert.ok(begin>=0&&end>begin);
 const spacing=new Function(live.slice(begin,end)+'\nreturn observationSpacing;')();
 const equal=spacing('M0,10C3,10,7,20,10,20C13,20,17,30,20,30C23,30,27,25,30,25');
 assert.deepEqual(equal,{vertices:4,minGap:10,maxGap:10,maxDeviation:0});
 assert.ok(spacing('M0,10C3,10,7,20,10,20C40,20,70,30,100,30').maxDeviation>0.02);
 assert.deepEqual(spacing('M0,10L20,20'),{vertices:2,minGap:20,maxGap:20,maxDeviation:0});
 assert.throws(()=>spacing('M0,10L0,20'),/Invalid chart observation spacing/);
});
