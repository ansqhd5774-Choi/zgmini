import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {verifiedEconomicConsumptionScore,verifiedEconomicConsumptionChart,consumptionGapGuides,verifiedConsumptionGapDisplay,consumptionGapDisplayIndicators} from '../lib/economic-consumption-stored-display-r4.mjs';

// Read-only Production acceptance for #1324. No page routing, POST, auth,
// browser storage sharing, provider collection, database or deployment writes.
import {marketDetailRows} from '../lib/market-score/detail-catalog.mjs';
const ORIGIN='https://zgmini.kr';
const ROUTES=['/debt-risk/','/supply-shock/','/inflation/','/economic-indicators/inflation/','/economic-indicators/consumption/'];
const VIEWPORTS=[{width:390,height:844},{width:1440,height:900}];
const RETIRED_VIRTUAL_JS=[
 'shared-risk-indicator-width-r1-BPME5l_j.js',
 'risk-last3-hero-parity-r2-CDVIG9AY.js',
];
const isFirstParty=url=>{try{return new URL(url).hostname==='zgmini.kr';}catch{return false;}};
const pathname=url=>{try{return new URL(url).pathname;}catch{return '';}}
const isJavaScript=url=>/\.m?js$/i.test(pathname(url));
const isRetired=url=>RETIRED_VIRTUAL_JS.some(name=>pathname(url).endsWith('/'+name));
const concise=url=>pathname(url);
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const reports=[];
const consumptionReports=[];
mkdirSync('artifacts/production-assets-network',{recursive:true});
try{
 for(const route of ROUTES)for(const viewport of VIEWPORTS){
  const context=await browser.newContext({viewport,locale:'ko-KR',serviceWorkers:'block'});
  const page=await context.newPage();
  const requestedRetired=[],js404=[],jsFailed=[],pageErrors=[],requestedJS=[];
  page.on('request',request=>{
   if(!isFirstParty(request.url()))return;
   if(isRetired(request.url()))requestedRetired.push(concise(request.url()));
   if(isJavaScript(request.url()))requestedJS.push(concise(request.url()));
  });
  page.on('response',response=>{
   if(isFirstParty(response.url())&&isJavaScript(response.url())&&response.status()===404)
    js404.push({path:concise(response.url()),status:404});
  });
  page.on('requestfailed',request=>{
   if(isFirstParty(request.url())&&isJavaScript(request.url()))
    jsFailed.push({path:concise(request.url()),error:request.failure()?.errorText??'UNKNOWN'});
  });
  page.on('pageerror',error=>pageErrors.push(String(error.message).slice(0,200)));
  let documentStatus=null,mainCount=0,scriptCount=0,stylesheetCount=0,error=null;
  try{
   const response=await page.goto(ORIGIN+route,{waitUntil:'domcontentloaded',timeout:60000});
   documentStatus=response?.status()??null;
   try{await page.waitForLoadState('networkidle',{timeout:12000});}
   catch{await page.waitForTimeout(1500);}
   mainCount=await page.locator('main').count();
   scriptCount=await page.locator('script[src]').count();
   stylesheetCount=await page.locator('link[rel=stylesheet]').count();
  }catch(e){error=String(e.message).slice(0,240);}
  if(route==='/economic-indicators/consumption/'&&error===null){
   const observation={viewport:viewport.width+'x'+viewport.height,phase:'UNVERIFIED'};
   try{
    const api=await context.request.get(ORIGIN+'/api/market-score',{timeout:35000,headers:{accept:'application/json','cache-control':'no-cache'}});
    assert.equal(api.status(),200);
    const snapshot=await api.json(),domain=snapshot.domains?.find(d=>d?.id==='consumption');
    const score=verifiedEconomicConsumptionScore(domain,snapshot.asOfDate);
    const chart=verifiedEconomicConsumptionChart(domain,snapshot.asOfDate,score);
    const guides=consumptionGapGuides(chart);
    Object.assign(observation,{apiStatus:api.status(),asOfDate:snapshot.asOfDate,domainStatus:domain?.status??null,observationDate:domain?.updatedAt??null,score,chartPoints:chart.length,nullPoints:chart.filter(p=>p.score===null).map(p=>p.date),expectedGuides:guides.map(g=>({from:g.from.date,to:g.to.date}))});
    const hero=page.getByTestId('economic-consumption-hero');
    await hero.waitFor({state:'visible',timeout:30000});
    const gap=verifiedConsumptionGapDisplay(domain,snapshot.asOfDate);
    if(gap){
     const expected=marketDetailRows('consumption',consumptionGapDisplayIndicators(domain,snapshot.asOfDate),'CONSUMPTION_R5');
     Object.assign(observation,{displayVerified:true,readyFactors:gap.factors.filter(f=>f.status==='READY').length,otherReady:snapshot.domains.filter(d=>d.id!=='consumption'&&d.status==='READY').length,overallNull:snapshot.overall?.score===null});
     assert.equal(score,null);assert.equal(domain.score,null);assert.equal(observation.overallNull,true);
     assert.equal(observation.readyFactors,11);assert.equal(observation.otherReady,11);
     assert.ok(gap.lastAccepted&&gap.boundary,'new consumption display not yet published');
     Object.assign(observation,{lastAccepted:gap.lastAccepted,boundary:gap.boundary});
     assert.equal(chart.length,14);assert.equal(chart.filter(p=>Number.isFinite(p.score)).length,12);assert.equal(chart[1].score,null);assert.equal(chart.at(-1).score,null);
     assert.deepEqual(guides.map(g=>[g.from.date,g.to.date]),[['2025-09-01','2025-11-01']]);
     const end=gap.lastAccepted.date;
     const month=m=>{const d=new Date(end+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-m);return d.toISOString().slice(0,10)};
     const expectedWindow=chart.filter(p=>p.date>=month(12)&&p.date<=end);
     assert.equal(expectedWindow.length,13);assert.equal(expectedWindow.at(-1).date,end);assert.equal(expectedWindow[1].score,null);
     const actualEnd=expectedWindow.at(-1).score;
     const delta=m=>{const v=expectedWindow.find(p=>p.date===month(m))?.score;return Number.isFinite(v)?Math.round((actualEnd-v)*10)/10:null};
     const expectedPeriods=[null,delta(1),delta(3),delta(6),delta(12)].map(v=>v===null?'—':(v>0?'+':'')+v.toFixed(1));
     const expectedColor=gap.lastAccepted.score<25?'rgb(239, 68, 68)':gap.lastAccepted.score<40?'rgb(245, 158, 11)':gap.lastAccepted.score<60?'rgb(148, 163, 184)':gap.lastAccepted.score<75?'rgb(34, 197, 94)':'rgb(16, 185, 129)';
     const expectedTicks=expectedWindow.filter((p,i)=>i===0||i===expectedWindow.length-1||i%Math.max(1,Math.floor(expectedWindow.length/6))===0).map(p=>p.date.slice(5,7));
     Object.assign(observation,{expectedWindow:{start:expectedWindow[0].date,end,slots:expectedWindow.length},expectedPeriods,expectedColor,expectedTicks});
     await hero.locator('svg.recharts-surface').first().waitFor({state:'visible',timeout:40000});
     await page.waitForFunction(()=>document.querySelector('#economic-consumption-indicators')?.textContent?.includes('(13개)'),null,{timeout:30000});
     const rows=await page.locator('.economic-indicators table tbody tr').count();
     const scoreCells=await page.locator('.economic-indicators table td[data-value-kind="score"]').count();
     const missingCells=await page.locator('.economic-indicators table td[data-value-kind="missing"]').count();
     assert.equal(rows,13);assert.equal(scoreCells,11);assert.equal(missingCells,2);
     const dashed=hero.locator('.recharts-reference-line line[stroke-dasharray="4 5"][stroke-opacity="0.65"]');
     await page.waitForFunction(n=>document.querySelector('[data-testid="economic-consumption-hero"]')?.querySelectorAll('.recharts-reference-line line[stroke-dasharray="4 5"][stroke-opacity="0.65"]').length===n,guides.length,{timeout:20000});
     const rendered=await dashed.evaluateAll(lines=>lines.map(line=>({x1:Number(line.getAttribute('x1')),x2:Number(line.getAttribute('x2')),y1:Number(line.getAttribute('y1')),y2:Number(line.getAttribute('y2'))})));
     assert(rendered.every(l=>[l.x1,l.x2,l.y1,l.y2].every(Number.isFinite)&&l.x2>l.x1),'bounded guide geometry');
     await page.waitForFunction(expected=>document.querySelector('[data-testid="economic-consumption-hero"] .fg-score-slot')?.textContent?.includes(expected),gap.lastAccepted.score.toFixed(1),{timeout:20000});
     const expectedState=gap.lastAccepted.score<25?'위험':gap.lastAccepted.score<40?'주의':gap.lastAccepted.score<60?'중립':gap.lastAccepted.score<75?'양호':'안정';
     await page.waitForFunction(expected=>document.querySelector('[data-testid="economic-consumption-hero"] .cnn-spectrum-center > span')?.textContent?.trim()===expected,expectedState,{timeout:30000});
     const header=await hero.locator('.fg-header-slot').innerText();
     assert(header.includes('데이터 기준일')&&!header.includes('점수 관측일'));
     assert.equal(await hero.locator('.fg-footer-slot .cnn-panel-note strong').innerText(),'관측기간 재계산, 당시 저장 점수 아님 · 최신 종합점수 결측');
     const state=await hero.locator('.cnn-spectrum-center > span').first().evaluate(el=>{const range=document.createRange();range.selectNodeContents(el);return {text:el.textContent.trim(),lines:new Set([...range.getClientRects()].map(x=>Math.round(x.top))).size}});
     assert.equal(state.text,expectedState);assert.equal(state.lines,1,'gauge state must occupy a single line');
     observation.restoredGaugeState=state;
     const scoreNode=hero.locator('.cnn-spectrum-center .cnn-score-value');
     const mainLine=hero.locator('.fg-chart-slot path.recharts-area-curve');
     await mainLine.first().waitFor({state:'visible',timeout:30000});
     await page.waitForFunction(expected=>{
      const root=document.querySelector('[data-testid="economic-consumption-hero"]');
      const score=root?.querySelector('.cnn-spectrum-center .cnn-score-value'),line=root?.querySelector('.fg-chart-slot path.recharts-area-curve');
      return score&&line&&getComputedStyle(score).color===expected&&getComputedStyle(line).stroke===expected;
     },expectedColor,{timeout:30000});
     const scoreColor=await scoreNode.evaluate(el=>getComputedStyle(el).color);
     const lineColors=await mainLine.evaluateAll(els=>els.map(el=>getComputedStyle(el).stroke));
     assert.equal(scoreColor,expectedColor);assert(lineColors.length&&lineColors.every(c=>c===expectedColor));
     await page.waitForFunction(expected=>{
      const root=document.querySelector('[data-testid="economic-consumption-hero"]');
      const values=[...(root?.querySelectorAll('.cnn-score-comparison strong')??[])].map(el=>el.textContent.trim());
      return JSON.stringify(values)===JSON.stringify(expected);
     },expectedPeriods,{timeout:30000});
     const periodValues=await hero.locator('.cnn-score-comparison strong').allTextContents();
     assert.deepEqual(periodValues,expectedPeriods);
     Object.assign(observation,{scoreColor,lineColors,periodValues});
     await hero.locator('.fg-chart-slot .recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value, .fg-chart-slot .recharts-xAxis .recharts-cartesian-axis-tick-value').first().waitFor({state:'visible',timeout:10000});
     const ticks=await hero.locator('.fg-chart-slot .recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value, .fg-chart-slot .recharts-xAxis .recharts-cartesian-axis-tick-value').allTextContents();
     assert.deepEqual(ticks,expectedTicks,'one-year actual axis ticks exclude trailing unscored October');
     const tickRects=await hero.locator('.fg-chart-slot .recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value, .fg-chart-slot .recharts-xAxis .recharts-cartesian-axis-tick-value').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right}}));
     assert(tickRects.slice(1).every((r,i)=>r.left>=tickRects[i].right-1),'axis labels overlap');
     Object.assign(observation,{scoreColor,lineColors,periodValues,ticks,tickRects});
     const dash=await context.newPage();
     try{
      const response=await dash.goto(ORIGIN+'/',{waitUntil:'domcontentloaded',timeout:60000});
      assert.equal(response.status(),200);
      const card=dash.locator('article.zg-r55-card').filter({has:dash.locator('a[href="/economic-indicators/consumption/"]')});
      await card.waitFor({state:'visible',timeout:30000});
      await dash.waitForFunction(()=>{
       const card=[...document.querySelectorAll('article.zg-r55-card')].find(x=>x.querySelector('a[href="/economic-indicators/consumption/"]'));
       return card?.getAttribute('data-status')==='partial'&&!card.querySelector('.zg-r55-card-spark-empty')&&card.querySelector('.zg-r55-card-visual svg');
      },null,{timeout:40000});
      const intro=dash.locator('dialog[aria-labelledby="zg-about-popup-title"][open]');
      if(await intro.count()){
       await intro.getByRole('button',{name:'닫기',exact:true}).click();
       await intro.waitFor({state:'hidden',timeout:10000});
      }
      await dash.waitForFunction(expected=>{
       const card=[...document.querySelectorAll('article.zg-r55-card')].find(x=>x.querySelector('a[href="/economic-indicators/consumption/"]'));
       return [...(card?.querySelectorAll('[role="meter"]')??[])].some(m=>m.getAttribute('aria-label')==='소비 마지막 정상 저장 점수'&&Number(m.getAttribute('aria-valuenow'))===expected);
      },gap.lastAccepted.score,{timeout:20000});
      await dash.waitForFunction(expected=>{const card=[...document.querySelectorAll('article.zg-r55-card')].find(x=>x.querySelector('a[href="/economic-indicators/consumption/"]'));return card?.querySelector('.zg-r55-badge')?.textContent?.trim()===expected},expectedState,{timeout:30000});
      const badge=await card.locator('.zg-r55-card-number').evaluate(el=>{
       const badge=el.querySelector('.zg-r55-badge'),score=el.querySelector(':scope > strong');
       if(!badge||!score)throw Error('missing score or badge');
       const a=badge.getBoundingClientRect(),b=score.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(badge);const text=range.getBoundingClientRect();
       return {state:badge.textContent.trim(),score:score.textContent.trim(),badgeRight:a.right,textRight:text.right,scoreLeft:b.left,overlap:Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top),textFits:text.right<=a.right+1&&text.left>=a.left-1};
      });
      assert.equal(badge.state,expectedState);assert.equal(badge.score,String(Math.round(gap.lastAccepted.score)));assert(!badge.overlap&&badge.textFits&&badge.textRight<=badge.scoreLeft+1,'badge text must fit without score overlap');
      observation.restoredBadge=badge;
      const spark=card.locator('.zg-r55-card-visual svg path[fill="none"]');
      await spark.first().waitFor({state:'visible',timeout:30000});
      const sparkColors=await spark.evaluateAll(els=>els.map(el=>getComputedStyle(el).stroke));
      assert(sparkColors.length&&sparkColors.every(c=>c===expectedColor),'toolbox sparkline color');
      observation.sparkColors=sparkColors;
      if(await card.getAttribute('data-expanded')!=='true')await card.locator('.zg-r55-card-mid').click();
      await card.locator('.zg-r55-details').waitFor({state:'visible',timeout:10000});
      const actual=await card.locator('.zg-r55-detail').evaluateAll(items=>items.map(x=>({label:x.querySelector('span')?.textContent?.trim(),value:x.querySelector('b')?.textContent?.trim()})));
      assert.deepEqual(actual,expected.map(row=>({label:row.label,value:row.score===null?'—':String(Math.round(row.score))})));
      await dash.screenshot({path:'artifacts/production-assets-network/consumption-toolbox-'+viewport.width+'.png',fullPage:false});
      Object.assign(observation,{detailRows:rows,scoreCells,missingCells,toolboxRows:actual,toolboxSpark:true,renderedGuideCount:await dashed.count(),documentWidth:await page.evaluate(()=>document.documentElement.scrollWidth)});
      assert(observation.documentWidth<=viewport.width+2,'no horizontal overflow');
      observation.phase='BOUNDARY_AND_ACCEPTED_VERIFIED';
     }finally{await dash.close();}
    }else if(score===null||chart.length<2){
     observation.phase='NO_VERIFIED_PUBLIC_CHART';
    }else{
     await hero.locator('svg.recharts-surface').first().waitFor({state:'visible',timeout:40000});
     const displayed=(await hero.locator('.fg-score-slot').innerText()).replace(/\s+/g,'');
     assert(displayed.includes(score.toFixed(1)),'live consumption score equals stored verified score');
     // Existing renderer uses a ReferenceLine with the specific 4 5 dash and .65 opacity.
     const dashed=hero.locator('.recharts-reference-line line[stroke-dasharray="4 5"][stroke-opacity="0.65"]');
     if(guides.length)await page.waitForFunction(expected=>{
      const root=document.querySelector('[data-testid="economic-consumption-hero"]');
      return root?.querySelectorAll('.recharts-reference-line line[stroke-dasharray="4 5"][stroke-opacity="0.65"]').length===expected;
     },guides.length,{timeout:20000});
     const rendered=await dashed.evaluateAll(lines=>lines.map(line=>({x1:Number(line.getAttribute('x1')),x2:Number(line.getAttribute('x2')),y1:Number(line.getAttribute('y1')),y2:Number(line.getAttribute('y2')),dash:line.getAttribute('stroke-dasharray')})));
     Object.assign(observation,{renderedGuides:rendered,miniDashes:await page.locator('svg.inflation-mini-chart path[stroke-dasharray="4 5"]').count(),documentWidth:await page.evaluate(()=>document.documentElement.scrollWidth)});
     assert.equal(rendered.length,guides.length,'live dotted segment count equals bounded missing runs in real API');
     assert(rendered.every(l=>[l.x1,l.x2,l.y1,l.y2].every(Number.isFinite)&&l.x2>l.x1),'dotted guide must span real bounding points');
     assert(observation.documentWidth<=viewport.width+2,'no horizontal overflow');
     observation.phase=guides.length?'OBSERVED':'NO_BOUNDED_GAP';
    }
    await page.screenshot({path:'artifacts/production-assets-network/consumption-'+viewport.width+'.png',fullPage:false});
   }catch(e){observation.phase='FAIL';observation.failure=String(e?.message??e).slice(0,500);}
   consumptionReports.push(observation);
   console.log('CONSUMPTION_PRODUCTION_READONLY '+JSON.stringify(observation));
  }
  const report={route,viewport:viewport.width+'x'+viewport.height,
   documentStatus,mainCount,scriptCount,stylesheetCount,
   firstPartyJsRequested:requestedJS.length,retiredJsRequested:requestedRetired,
   firstPartyJs404:js404,firstPartyJsFailed:jsFailed,pageErrors,error};
  reports.push(report);
  console.log('PRODUCTION_JS_NETWORK '+JSON.stringify(report));
  await context.close();
 }
}finally{await browser.close();}
mkdirSync('artifacts/production-assets-network',{recursive:true});
writeFileSync('artifacts/production-assets-network/issue-1324-readonly.json',
 JSON.stringify({schema:'ZGMINI_ISSUE_1324_PRODUCTION_READONLY_R1',
  checkedAt:new Date().toISOString(),reports,consumptionReports},null,2)+'\n');
assert.equal(reports.length,ROUTES.length*VIEWPORTS.length,'all route/viewport checks executed');
for(const r of reports){
 assert.equal(r.documentStatus,200,r.route+' document HTTP status '+r.viewport);
 assert.equal(r.error,null,r.route+' browser navigation '+r.viewport);
 assert(r.mainCount>0,r.route+' missing main '+r.viewport);
 assert(r.scriptCount>0,r.route+' missing execution scripts '+r.viewport);
 assert(r.stylesheetCount>0,r.route+' missing stylesheets '+r.viewport);
 assert.deepEqual(r.retiredJsRequested,[],r.route+' obsolete JS requested '+r.viewport);
 assert.deepEqual(r.firstPartyJs404,[],r.route+' first-party JS 404 '+r.viewport);
 assert.deepEqual(r.firstPartyJsFailed,[],r.route+' first-party JS failed '+r.viewport);
 assert.deepEqual(r.pageErrors,[],r.route+' JavaScript exceptions '+r.viewport);
}
assert.equal(consumptionReports.length,2,'both live consumption viewports attempted');
assert(consumptionReports.every(r=>['BOUNDARY_AND_ACCEPTED_VERIFIED','OBSERVED','NO_BOUNDED_GAP'].includes(r.phase)),'consumption live DOM not verified; inspect explicit report');
console.log('PASS first-party JS Network: '+ROUTES.length+' routes x '+VIEWPORTS.length+' viewport, no retired JS requests or JS 404');
