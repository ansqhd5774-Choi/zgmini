import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {beginChartPointer,endChartPointer,chartPointerMayLeave} from '../lib/chart-pointer-capture.mjs';
for(const pointerType of ['mouse','touch','pen']){
 test(pointerType+' holds outside chart until release or cancellation',()=>{
  const owner={current:null};const captured=new Set();
  const currentTarget={setPointerCapture:id=>captured.add(id),hasPointerCapture:id=>captured.has(id),releasePointerCapture:id=>captured.delete(id)};
  const event={pointerId:7,pointerType,button:0,isPrimary:true,currentTarget};
  assert.equal(chartPointerMayLeave(owner),true);
  assert.equal(beginChartPointer(owner,event),true);
  assert.equal(chartPointerMayLeave(owner),false);
  assert.equal(endChartPointer(owner,{...event,pointerId:8}),false);
  assert.equal(beginChartPointer(owner,{...event,pointerId:8}),false);
  assert.equal(endChartPointer(owner,event),true);
  assert.equal(chartPointerMayLeave(owner),true);
  assert.equal(captured.size,0);
  assert.equal(endChartPointer(owner,event),false);
 });
}
test('all five renderer families connect capture and cancellation',()=>{
 for(const path of ['components/dashboard-summary-chart.tsx','app/market-breadth-history-chart.tsx','app/market-breadth-r2-history-chart.tsx','app/market-fear-greed-chart-renderer.tsx','components/sector-sentiment-chart.tsx']){
  const source=readFileSync(path,'utf8');
  for(const token of ['beginChartPointer(','chartPointerMayLeave(','onPointerUp','onPointerCancel','onLostPointerCapture'])assert.ok(source.includes(token),path+' '+token);
 }
});
