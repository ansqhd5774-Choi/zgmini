// #2028 local candidate UI only. Uses the same validated source fixture as the W01 unit tests.
// Production and collection are never contacted; no new workflow or dependency.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectOfficialConsumptionGapDisplay,R5_OFFICIAL_GAP} from '../worker/consumption-r5-reader.mjs';
import {DOMAIN_WEIGHTS,buildCompositeMarketScore} from '../lib/market-score/composite-model-r1.mjs';
import {INFLATION30_WEIGHTS} from '../lib/market-score/inflation30-v1.mjs';
import {verifiedConsumptionGapDisplay} from '../lib/economic-consumption-stored-display-r4.mjs';
const asOf='2026-12-04';
const ids=[
 'realPce','realPcePerCapita','realIncome','employmentRatio','realPayroll',
 'savingRate','consumerDebtService','consumerDelinquency','realGoods','realServices',
 'category1','category2','privateEmployment','weeklyEarnings','cpi',
];
function pending(){
 const series=Object.fromEntries(ids.map(id=>[id,Array.from({length:166},(_,i)=>{
  const date=new Date(Date.UTC(2013,i,1)).toISOString().slice(0,10);
  return {observationDate:date,availableDate:date,value:100*Math.exp(i*.002)};
 })]));
 for(const id of ['employmentRatio','realPayroll','cpi'])series[id].find(r=>r.observationDate==='2025-10-01').value=null;
 return {storedAt:Date.parse('2026-12-04T06:43:11Z'),body:{series,categoryIds:['category1','category2']}};
}
function partial(){
 const base=buildCompositeMarketScore(DOMAIN_WEIGHTS.map(d=>d.id==='consumption'?{id:d.id,status:'PARTIAL',score:null,missingFactors:['R5_COLLECTION_STALE',R5_OFFICIAL_GAP]}:{id:d.id,status:'READY',score:50}),{updatedAt:asOf+'T06:00:00Z'});
 return {status:'SUCCESS',...base,asOfDate:asOf,domains:base.domains.map(d=>d.id==='consumption'?{...d,methodologyVersion:'CONSUMPTION_R5',asOfDate:asOf,historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false}:d.id==='inflation'?{...d,methodologyVersion:'CM_INFLATION_30_V2',asOfDate:asOf,freshness:'CURRENT_VINTAGE_ONLY',trend:[{date:asOf,score:50}],indicators:Object.entries(INFLATION30_WEIGHTS).map(([id,w])=>({id,status:'READY',weight:w/100,score:50,observationDate:asOf}))}:d)};
}
function stagedPending(){
 const p=pending();
 p.body.collectionEvidence={version:'CONSUMPTION_R5_STAGE_V1',acquiredAt:Object.fromEntries(['release','pce','income','employmentRatio','privateEmployment','weeklyEarnings','cpi','consumerDebtService','consumerDelinquency'].map(id=>[id,p.storedAt]))};
 p.body.sourceVersion='CONSUMPTION_R5:'+createHash('sha256').update(JSON.stringify(p.body)).digest('hex');
 return p;
}
function acceptedBeforeGap(){
 const a=stagedPending();
 for(const rows of Object.values(a.body.series))rows.splice(rows.findIndex(row=>row.observationDate==='2026-10-01'));
 a.storedAt=Date.parse('2026-11-25T04:45:25Z');
 delete a.body.sourceVersion;delete a.body.collectionEvidence;
 a.body.sourceVersion='CONSUMPTION_R5:'+createHash('sha256').update(JSON.stringify(a.body)).digest('hex');
 return a;
}

export async function verifyConsumptionCalendar(browser,base){
 const market=partial(),domain=market.domains.find(d=>d.id==='consumption');
 domain.consumptionDisplay=projectOfficialConsumptionGapDisplay(stagedPending(),asOf,acceptedBeforeGap());
 // Reproduce the observed production shape: accepted headline is September,
 // but the current-vintage curve has no valid September score and ends in August.
 const september=domain.consumptionDisplay.trend.find(point=>point.date==='2026-09-01');
 if(!september)throw Error('Expected current-vintage September point');
 september.value=null;september.status='PARTIAL';
 const gap=verifiedConsumptionGapDisplay(domain,asOf);
 assert.ok(gap?.lastAccepted,'valid official-gap fixture');
 // The browser clock differs from the saved snapshot day on purpose.
 const displayDay='2026-12-06';
 const expectedStart=Date.parse('2025-12-06'),expectedEnd=Date.parse(displayDay);
 const last=gap.trend.findLast(p=>typeof p.value==='number');
 assert.equal(gap.lastAccepted.date,'2026-09-01');
 assert.equal(last.date,'2026-08-01');
 const expectedFraction=(Date.parse(last.date)-expectedStart)/(expectedEnd-expectedStart);
 const ticks=Array.from({length:7},(_,i)=>i===6?expectedEnd:Math.floor((expectedStart+(expectedEnd-expectedStart)*i/6)/86400000)*86400000).map(t=>new Date(t).toISOString().slice(5,7));
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:width===390?844:900},locale:'ko-KR',hasTouch:width===390,isMobile:width===390,serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.clock.setFixedTime(new Date('2026-12-06T07:00:00.000Z'));
   await page.addInitScript(()=>sessionStorage.setItem('zgmini-about-intro-dismissed-r1','1'));
   await page.route('https://**',route=>route.abort());
   await page.route('**/api/**',route=>{const path=new URL(route.request().url()).pathname;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(path==='/api/market-score'?market:path==='/api/session'?{user:null}:path==='/api/market-data'?{status:'fallback',indicators:{},summary:[]}:{status:'UNAVAILABLE'})});});
   const dismiss=async()=>{const intro=page.locator('#zg-about-intro-dialog');if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();};
   await page.goto(base+'/economic-indicators/consumption/',{waitUntil:'domcontentloaded',timeout:60000});await dismiss();
   const hero=page.getByTestId('economic-consumption-hero');
   await hero.locator('svg.recharts-surface').first().waitFor({state:'visible',timeout:20000});
   await page.waitForFunction(()=>{const root=document.querySelector('[data-testid="economic-consumption-hero"]');return root?.querySelector('line.recharts-reference-line-line[stroke-dasharray="4 5"]')&&root.querySelector('path.recharts-area-curve')},null,{timeout:15000});
   const observed=await hero.evaluate(root=>{
    const chart=root.querySelector('.fg-chart-slot');
    const ticks=[...chart.querySelectorAll('.recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value, .recharts-xAxis .recharts-cartesian-axis-tick-value')].map(n=>({text:n.textContent,x:Number(n.getAttribute('x'))}));
    const lines=[...chart.querySelectorAll('line.recharts-reference-line-line[stroke-dasharray="4 5"]')].map(n=>({x1:Number(n.getAttribute('x1')),x2:Number(n.getAttribute('x2')),y1:Number(n.getAttribute('y1')),y2:Number(n.getAttribute('y2')),stroke:getComputedStyle(n).stroke}));
    const marker=chart.querySelector('.cnn-latest-point circle, circle.cnn-latest-point');
    return {ticks,lines,marker:marker?{x:Number(marker.getAttribute('cx')),y:Number(marker.getAttribute('cy'))}:null,score:root.querySelector('.cnn-spectrum-center .cnn-score-value')?.textContent,periods:[...root.querySelectorAll('.cnn-score-comparison strong')].map(n=>n.textContent),curve:!!chart.querySelector('path.recharts-area-curve[d]'),overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};
   });
   console.log('CHART_CALENDAR_PILOT_DETAIL '+JSON.stringify({width,observed,expectedFraction,ticks}));
   assert.deepEqual(observed.ticks.map(t=>t.text),ticks,'actual numeric ticks reach current December');
   const first=observed.ticks[0].x,end=observed.ticks.at(-1).x;
   assert.ok(end>first&&observed.marker&&observed.curve);
   assert.equal(observed.lines.length,1,'one retained segment, older internal gap outside selected year');
   const tail=observed.lines[0];assert.ok(Math.abs(tail.x2-end)<2&&Math.abs(tail.y2-tail.y1)<1,'tail ends at current calendar day and is flat');
   assert.ok(Math.abs((tail.x1-first)/(end-first)-expectedFraction)<.02,'tail starts at genuine September position');
   assert.ok(Math.abs(tail.x1-observed.marker.x)<2&&Math.abs(tail.y1-observed.marker.y)<2,'marker remains on actual last observation');
   assert.equal(observed.score,gap.lastAccepted.score.toFixed(1));assert.deepEqual(observed.periods,['—','—','—','—','—']);assert.ok(observed.overflow<=1);
   await page.screenshot({path:'artifacts/dashboard-history/calendar-pilot-detail-'+width+'.png'});
   await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:60000});await dismiss();
   const card=page.locator('.zg-r55-card-grid article').filter({has:page.locator('a[href="/economic-indicators/consumption/"]')});
   const spark=card.locator('.zg-r55-mini-chart');
   // A perfectly horizontal SVG path has a zero-height geometric bounding box.
   // Playwright visibility of the path itself is not a paint test.
   await spark.locator('svg').waitFor({state:'visible',timeout:20000});
   await spark.locator('svg > path[stroke-dasharray="4 5"]').waitFor({state:'attached',timeout:20000});
   const readPaint=()=>spark.evaluate(el=>{
    const svg=el.querySelector('svg'),path=svg?.querySelector('path[stroke-dasharray="4 5"]');
    if(!svg||!path)return null;
    const bounds=svg.getBoundingClientRect(),style=getComputedStyle(path);
    const chain=[];for(let n=path;n&&n!==el.parentElement;n=n.parentElement){const c=getComputedStyle(n);chain.push({display:c.display,visibility:c.visibility,opacity:Number(c.opacity)});}
    return {width:bounds.width,height:bounds.height,length:path.getTotalLength(),stroke:style.stroke,strokeWidth:parseFloat(style.strokeWidth),strokeOpacity:Number(style.strokeOpacity),visible:chain.every(c=>c.display!=='none'&&c.visibility==='visible'&&c.opacity>0)};
   });
   const assertPaint=paint=>{assert.ok(paint&&paint.width>0&&paint.height>0&&paint.length>0&&paint.visible,'nonempty visible SVG and nonzero horizontal path length');assert.ok(paint.stroke!=='none'&&paint.stroke!=='transparent'&&paint.strokeWidth>0&&paint.strokeOpacity>0,'painted retention stroke');};
   const yearPaint=await readPaint();assertPaint(yearPaint);
   const initial=await spark.evaluate(el=>({date:el.getAttribute('data-last-chart-point-at'),paths:[...el.querySelectorAll('svg > path')].map(p=>({d:p.getAttribute('d'),dash:p.getAttribute('stroke-dasharray')}))}));
   assert.equal(initial.date,last.date);assert.equal(initial.paths.length,2);
   const yearTail=initial.paths.find(p=>p.dash==='4 5').d;
   assert.match(yearTail,/^M[\d.]+,[\d.]+L214\.000,[\d.]+$/);
   const periods=page.getByRole('group',{name:'종합 시장 점수 추이 기간'});
   await periods.getByRole('button',{name:'1W',exact:true}).click();
   await page.waitForFunction(()=>{const card=[...document.querySelectorAll('.zg-r55-card-grid article')].find(el=>el.querySelector('a[href="/economic-indicators/consumption/"]'));return card?.querySelector('.zg-r55-mini-chart svg > path[stroke-dasharray="4 5"]')?.getAttribute('d')?.startsWith('M6.000,')},null,{timeout:15000});
   const week=await spark.evaluate(el=>({date:el.getAttribute('data-last-chart-point-at'),paths:[...el.querySelectorAll('svg > path')].map(p=>({d:p.getAttribute('d'),dash:p.getAttribute('stroke-dasharray')})),empty:el.textContent.includes('이력 부족')}));
   assert.equal(week.date,null);assert.equal(week.paths.length,1);assert.equal(week.empty,false);assert.match(week.paths[0].d,/^M6\.000,[\d.]+L214\.000,[\d.]+$/);assert.equal(week.paths[0].dash,'4 5');
   const weekPaint=await readPaint();assertPaint(weekPaint);
   console.log('CHART_CALENDAR_PILOT_TOOLBOX '+JSON.stringify({width,initial,week,yearPaint,weekPaint,errors}));
   assert.deepEqual(errors,[]);
   await page.screenshot({path:'artifacts/dashboard-history/calendar-pilot-toolbox-'+width+'.png'});
  }catch(error){console.log('CHART_CALENDAR_PILOT_FAIL '+JSON.stringify({width,error:String(error),errors}));await page.screenshot({path:'artifacts/dashboard-history/calendar-pilot-failure-'+width+'.png'}).catch(()=>{});throw error;}
  finally{await context.close();}
 }
}
