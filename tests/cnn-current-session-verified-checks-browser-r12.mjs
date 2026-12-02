import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';

// Mock stored API only. A PC verification is not an observed CNN minute candle.
const base=process.env.CHAT_PREVIEW_URL??'http://127.0.0.1:5173';
const sourceObservedAt='2026-10-30T13:21:00.000Z';
const olderSourceAt='2026-10-29T13:20:00.000Z';
const original=[
 {observedAt:'2026-10-30T11:20:00.000Z',score:26.2},
 {observedAt:sourceObservedAt,score:26.3},
];
const newer={observedAt:'2026-10-30T13:22:00.000Z',score:26.4};
// A later genuine source observation has a different timestamp, not a different score.
const newerSameScore={observedAt:'2026-10-30T13:23:00.000Z',score:26.4};
const weekly=[
 ...['13:00','13:30','14:00','14:30'].map((clock,i)=>({observedAt:'2026-10-27T'+clock+':00.000Z',score:20+i})),
 ...['13:00','13:30','14:00'].map((clock,i)=>({observedAt:'2026-10-28T'+clock+':00.000Z',score:24+i})),
 ...['13:00','13:30','14:00'].map((clock,i)=>({observedAt:'2026-10-29T'+clock+':00.000Z',score:27+i})),
];
const monthly=[
 {observedAt:'2026-10-09T13:00:00.000Z',score:21},
 {observedAt:'2026-10-09T18:30:00.000Z',score:22},
];
const checkTimes=[
 '2026-10-30T13:35:04.658Z',
 '2026-10-30T13:55:04.777Z',
 '2026-10-30T14:15:04.988Z',
];
const primary={status:'verified',score:26.3,rating:'공포',
 observedAt:sourceObservedAt,observedHistoryVersion:'CNN_OBSERVED_HISTORY_R1',
 intradayObservations:original,history:[{timestamp:sourceObservedAt,score:26.3}],
 previous:{close:26.2},components:[]};
function fixture(path,period,checkSourceAt,includeNew,includeSameScore){
 if(path==='/api/fear-greed')return includeSameScore?{
  ...primary,observedAt:newerSameScore.observedAt,score:newerSameScore.score,
  intradayObservations:[...original,newer,newerSameScore],
  history:[...primary.history,{timestamp:newer.observedAt,score:newer.score},
   {timestamp:newerSameScore.observedAt,score:newerSameScore.score}],
 }:includeNew?{
  ...primary,observedAt:newer.observedAt,score:newer.score,
  intradayObservations:[...original,newer],
  history:[...primary.history,{timestamp:newer.observedAt,score:newer.score}],
 }:primary;
 if(path==='/api/fear-greed/observations')return {
  status:'READY',period:period??'1D',
  points:period==='1D'?(includeSameScore?[...original,newer,newerSameScore]:includeNew?[...original,newer]:original):
   period==='1W'?[...weekly,...original]:[...monthly,...weekly,...original],
  checkedPoints:checkTimes.map(checkedAt=>({checkedAt,sourceObservedAt:checkSourceAt,score:26.3})),
  verifiedCheckCount:3,checkTimeMeaning:'PC_VERIFIED_STORED_AT',
 };
 if(path==='/api/session')return {user:null};
 return {status:'UNAVAILABLE'};
}
// Both the first plotted source point and first continuous-axis tick must be
// at the same left plot coordinate; do not insert a fake calendar-start point.
async function assertRealLineStartsAtLeft(page,period,width){
 const line=page.locator('.zg-fg-us .cnn-history-chart-hitbox path.recharts-area-curve');
 await line.first().waitFor({state:'attached',timeout:15000});
 const geometry=await page.locator('.zg-fg-us .cnn-history-chart-hitbox').evaluate(root=>{
  const path=root.querySelector('path.recharts-area-curve');
  // ReferenceLine reaches the actual plot boundary and renders even when
  // Recharts omits an X-axis tick label on compact mobile charts.
  const guide=root.querySelector('.recharts-reference-line line');
  const clip=root.querySelector('clipPath rect');
  const left=guide?.getAttribute('x1')??clip?.getAttribute('x');
  const d=path?.getAttribute('d')??'';
  const start=d.match(/^M\s*([-\d.]+)/);
  return {firstX:start?Number(start[1]):null,
    leftEdgeX:left===null||left===undefined?null:Number(left)};
 });
 assert(Number.isFinite(geometry.firstX)&&Number.isFinite(geometry.leftEdgeX),
  period+' '+width+'px must expose first real line point and plot boundary: '+JSON.stringify(geometry));
 assert(Math.abs(geometry.firstX-geometry.leftEdgeX)<=3,
  period+' '+width+'px first real point must touch left plot edge: '+JSON.stringify(geometry));
}
// The 24h window filters genuine observations; the approved category axis uses
// equal spacing between those observations, without empty time slots.
async function assertObservedOneDaySlots(page,width,expectedPoints){
 const chart=page.locator('.zg-fg-us .cnn-history-chart-hitbox');
 const geometry=await chart.evaluate(root=>{
  const line=root.querySelector('path.recharts-area-curve');
  const latest=root.querySelector('.cnn-latest-point circle, circle.cnn-latest-point');
  const clip=root.querySelector('clipPath rect');
  const d=line?.getAttribute('d')??'';
  const start=d.match(/^M\s*([-\d.]+)/);
  return {d,firstX:start?Number(start[1]):null,
   left:clip?Number(clip.getAttribute('x')):null,
   width:clip?Number(clip.getAttribute('width')):null,
   latestFill:latest?.getAttribute('fill'),
   latestX:latest?Number(latest.getAttribute('cx')):null,
   visibleReferenceDots:[...root.querySelectorAll('circle.recharts-reference-dot, .recharts-reference-dot circle')]
    .filter(circle=>circle.getAttribute('fill')!=='transparent').length};
 });
 assert(/^M/.test(geometry.d)&&/[CLQ]/.test(geometry.d.slice(1)),'source line is connected');
 assert(!/NaN|Infinity/.test(geometry.d));
 assert(Number.isFinite(geometry.firstX)&&Number.isFinite(geometry.left)&&geometry.width>0);
 const number='[-+]?(?:\\d*\\.\\d+|\\d+\\.?\\d*)(?:[eE][-+]?\\d+)?';
 const commands=[...geometry.d.matchAll(/([MLC])([^MLC]*)/g)];
 assert.equal(commands.map(x=>x[0]).join(''),geometry.d,'complete SVG curve commands');
 assert.equal(commands[0]?.[1],'M');
 const xs=commands.map(([,command,args])=>{
  const values=(args.match(new RegExp(number,'g'))??[]).map(Number);
  assert.equal(values.length,command==='C'?6:2,'one real vertex per SVG command');
  assert.ok(values.every(Number.isFinite));
  return values.at(-2);
 });
 assert.equal(xs.length,expectedPoints,width+'px no invented or omitted observation vertices');
 const gaps=xs.slice(1).map((x,i)=>x-xs[i]);
 assert.ok(gaps.every(g=>g>0),'strictly ordered observation slots');
 assert.ok(Math.max(...gaps)-Math.min(...gaps)<=0.02,'uniform observation gaps: '+JSON.stringify(gaps));
 assert.ok(Math.abs(xs[0]-geometry.left)<=3,'first observed slot touches left plot edge');
 assert.ok(Math.abs(xs.at(-1)-(geometry.left+geometry.width))<=3,'last observed slot touches right plot edge');
 assert.ok(Math.abs(geometry.latestX-xs.at(-1))<=0.02,'latest hotspot matches final source slot');
 assert.equal(geometry.latestFill,'transparent','latest mobile tap hotspot has no visible dot');
 assert(Number.isFinite(geometry.latestX)&&geometry.latestX-geometry.firstX>=10,
  'genuine history must draw a visible line, not a cluster of dots: '+JSON.stringify(geometry));
 assert.equal(geometry.visibleReferenceDots,0,'no visible dot markers are drawn at 1D source points');
}
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
mkdirSync('artifacts/cnn-current-session-checks',{recursive:true});
try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',
   hasTouch:width===390,isMobile:width===390});
  const errors=[],requests=[];
  let archiveFailure=false,includeNew=false,includeSameScore=false,checkSourceAt=sourceObservedAt;
  let holdWeekly=false,releaseWeekly=null;
  await page.clock.install();
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://**',route=>route.abort());
  await page.route('**/api/**',async route=>{
   const url=new URL(route.request().url());
   requests.push(url.pathname+url.search);
   if(url.pathname==='/api/fear-greed/observations'
     &&url.searchParams.get('period')==='1W'&&holdWeekly){
    await new Promise(resolve=>{releaseWeekly=resolve;});
   }
   if(url.pathname==='/api/fear-greed/observations'&&archiveFailure)
    return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({status:'PENDING'})});
   return route.fulfill({status:200,contentType:'application/json',
    body:JSON.stringify(fixture(url.pathname,url.searchParams.get('period'),checkSourceAt,includeNew,includeSameScore))});
  });
  await page.addInitScript(()=>sessionStorage.setItem('zgmini-about-intro-dismissed-r1','1'));
  await page.goto(base+'/fear-greed/usa/',{waitUntil:'networkidle',timeout:45000});
  const toolbar=page.getByRole('group',{name:'CNN 지수 기간 선택'});
  const buttons=toolbar.locator('button[data-period-short]');
  await toolbar.scrollIntoViewIfNeeded();
  assert.equal(await buttons.count(),6,width+'px retains six period controls');
  const geometry=await buttons.evaluateAll(items=>items.map(button=>{
   const rect=button.getBoundingClientRect();
   const hit=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
   return {period:button.getAttribute('data-period-short'),
    hit:hit?.closest('button')?.getAttribute('data-period-short')??null};
  }));
  assert.ok(geometry.every(p=>p.period===p.hit),width+'px six period buttons clickable');

  const oneDay=toolbar.locator('button[data-period-short="1D"]');
  await oneDay.click();
  assert.equal(await oneDay.getAttribute('aria-pressed'),'true');
  assert.equal(await page.getByRole('group',{name:'CNN 원본 관측 간격'}).count(),0);
  assert.equal(await page.locator('button[data-cnn-minute]').count(),0);

  const chart=page.locator('.zg-fg-us .cnn-history-chart-hitbox');
  await chart.scrollIntoViewIfNeeded();
  const minute=page.locator('[data-cnn-intraday-mode="1"]');
  await minute.waitFor({state:'attached',timeout:20000});
  await page.waitForFunction(()=>{
   const holder=document.querySelector('[data-cnn-intraday-mode="1"]');
   const path=document.querySelector('.zg-fg-us .cnn-history-chart-hitbox path.recharts-area-curve');
   const d=path?.getAttribute('d')??'';
   return holder?.getAttribute('data-cnn-bucket-count')==='2'
    &&/^M/.test(d)&&/[CLQ]/.test(d.slice(1))&&!/NaN|Infinity/.test(d);
  },null,{timeout:20000});
  const curve=chart.locator('path.recharts-area-curve');
  const before=await curve.getAttribute('d');
  assert.ok(before?.length>20,width+'px two genuine one-minute buckets separated by 2h must draw a line');
  await assertObservedOneDaySlots(page,width,original.length);

  if(width===390){
   const latest=chart.locator('.cnn-latest-point circle, circle.cnn-latest-point').first();
   await latest.waitFor({state:'attached',timeout:12000});
   const b=await latest.boundingBox();
   assert(b&&b.width>0&&b.height>0,'touch target exists for latest genuine point');
   await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
   const tip=page.getByTestId('w04-r54-latest-touch-tooltip');
   await tip.waitFor({state:'visible',timeout:10000});
   const text=await tip.innerText();
   assert(text.includes('26.3')&&text.includes('09:21'),
    'touch tooltip shows actual score and NY observation clock: '+text);
   assert.doesNotMatch(text,/미국 동부시간|구간 마감|진행 중/,'1D tooltip is only real date/time and score');
  }
  assert.ok(requests.some(p=>p.includes('/api/fear-greed/observations?period=1D')));

  archiveFailure=true;
  await page.clock.fastForward(60_000);
  await page.getByText(/이력 갱신 지연/).first().waitFor({state:'visible',timeout:12000});
  assert.equal(await curve.getAttribute('d'),before);
  archiveFailure=false;
  includeNew=true;
  await page.clock.fastForward(60_000);
  await page.waitForFunction(()=>document.querySelector('[data-cnn-intraday-mode="1"]')
   ?.getAttribute('data-cnn-bucket-count')==='3',null,{timeout:15000});
  assert.equal(await page.getByText(/이력 갱신 지연/).count(),0);
  assert.equal(await oneDay.getAttribute('aria-pressed'),'true');

  // New observedAt, unchanged score: update the current + archive via their
  // normal mocked GETs, without a full page reload or fabricated PC samples.
  const beforeSameScore=await curve.getAttribute('d');
  includeSameScore=true;
  await page.clock.fastForward(60_000);
  await page.waitForFunction(()=>document.querySelector('[data-cnn-intraday-mode="1"]')
   ?.getAttribute('data-cnn-bucket-count')==='4',null,{timeout:15000});
  assert.notEqual(await curve.getAttribute('d'),beforeSameScore,
   width+'px new source timestamp should extend the actual chart line');
  assert.equal(await oneDay.getAttribute('aria-pressed'),'true');
  await assertObservedOneDaySlots(page,width,original.length+2);
  if(width===390){
   const latest=chart.locator('.cnn-latest-point circle, circle.cnn-latest-point').first();
   const b=await latest.boundingBox();
   assert(b&&b.width>0&&b.height>0);
   await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
   const text=await page.getByTestId('w04-r54-latest-touch-tooltip').innerText();
   assert(text.includes('26.4')&&text.includes('09:23'),
    'latest genuine source timestamp 09:23 should be shown with unchanged score 26.4: '+text);
  }
  await page.screenshot({path:'artifacts/cnn-current-session-checks/cnn-1d-minute-'+width+'.png'});

  // Mismatched verification source sessions cannot extend the genuine 1D series.
  includeNew=false;
  includeSameScore=false;
  checkSourceAt=olderSourceAt;
  await page.reload({waitUntil:'networkidle',timeout:45000});
  const toolbarReload=page.getByRole('group',{name:'CNN 지수 기간 선택'});
  await toolbarReload.scrollIntoViewIfNeeded();
  await toolbarReload.locator('button[data-period-short="1D"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-cnn-intraday-mode="1"]')
   ?.getAttribute('data-cnn-bucket-count')==='2',null,{timeout:15000});
  assert.equal(await page.locator('button[data-cnn-minute]').count(),0);
  for(const [period,minimum]of [['1W',11],['1M',6],['3M',5],['6M',5],['1Y',5]]){
   const button=toolbarReload.locator('button[data-period-short="'+period+'"]');
   if(period==='1W')holdWeekly=true;
   await button.click();
   assert.equal(await button.getAttribute('aria-pressed'),'true');
   if(period==='1W'){
    await page.locator('[data-cnn-archive-state="loading"]').waitFor({state:'visible',timeout:10000});
    assert.equal(await page.locator('.zg-fg-us .cnn-history-chart-hitbox path.recharts-area-curve').count(),0,
     width+'px must not show a coarse provisional weekly curve');
    for(let tick=0;!releaseWeekly&&tick<40;tick++)await new Promise(resolve=>setTimeout(resolve,50));
    assert(releaseWeekly,width+'px weekly GET must actually be pending');
    holdWeekly=false;
    releaseWeekly();
    releaseWeekly=null;
   }
   await page.waitForFunction(({min})=>
    !document.querySelector('[data-cnn-archive-state]')
    &&Number(document.querySelector('[data-cnn-period-point-count]')
     ?.getAttribute('data-cnn-period-point-count'))>=min
    &&!!document.querySelector('.zg-fg-us .cnn-history-chart-hitbox path.recharts-area-curve'),
    {min:minimum},{timeout:20000});
   assert.equal(await page.locator('button[data-cnn-minute]').count(),0);
   await assertRealLineStartsAtLeft(page,period,width);
  }
  // A cached detailed month must reappear without first drawing daily-only data.
  const cachedMonth=toolbarReload.locator('button[data-period-short="1M"]');
  await cachedMonth.click();
  assert.equal(await cachedMonth.getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('[data-cnn-archive-state]').count(),0,
   width+'px cached month must render without incomplete-data placeholder');
  const monthCurve=page.locator('.zg-fg-us .cnn-history-chart-hitbox path.recharts-area-curve').first();
  const stableMonth=await monthCurve.getAttribute('d');
  assert(stableMonth&&stableMonth.length>15,'cached month must retain real history geometry');
  await page.waitForTimeout(250);
  assert.equal(await monthCurve.getAttribute('d'),stableMonth,
   width+'px unchanged monthly archive must keep the same curve');
  assert.ok(requests.some(path=>path.includes('/api/fear-greed/observations?period=1W')));
  assert.ok(requests.some(path=>path.includes('/api/fear-greed/observations?period=1M')));
  await toolbarReload.locator('button[data-period-short="1D"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-cnn-intraday-mode="1"]')
   ?.getAttribute('data-cnn-bucket-count')==='2',null,{timeout:15000});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({status:'PASS',width,initialBuckets:2,afterRefresh:3,
   oldChecksExcluded:true,sameScoreNewObservedAt:true,periodCount:6,providerCalls:0,dbWrites:0}));
  await page.close();
 }
}finally{await browser.close();}
