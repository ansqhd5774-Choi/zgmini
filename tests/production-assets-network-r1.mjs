import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {verifiedEconomicInflationScore,verifiedEconomicInflationChart,verifiedInflationBackcast,inflationChartDisplay} from '../lib/economic-inflation-stored-display-r4.mjs';
import {INFLATION30_BACKCAST_POLICY} from '../lib/market-score/inflation30-v1.mjs';
import {liquidityStoredScoreComparisons} from '../worker/projection-builders/liquidity-stored-history.mjs';

// Read-only Production acceptance for #1324. No page routing, POST, auth,
// browser storage sharing, provider collection, database or deployment writes.
const ORIGIN='https://zgmini.kr';
const ROUTES=['/','/economic-indicators/inflation/'];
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
const reports=[],w01Reports=[];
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
  const observed={route,viewport:viewport.width,status:'UNVERIFIED'};
  try{
   assert.equal(error,null);
   const response=await context.request.get(ORIGIN+'/api/market-score',{timeout:35000,headers:{accept:'application/json','cache-control':'no-cache'}});
   assert.equal(response.status(),200);
   const body=await response.json(),domain=body.domains?.find(d=>d.id==='inflation');
   const score=verifiedEconomicInflationScore(domain,body.asOfDate);
   assert.equal(typeof score,'number');
   const b=verifiedInflationBackcast(domain,body.asOfDate),actual=verifiedEconomicInflationChart(domain,body.asOfDate,score);
   assert.equal(b?.policy,INFLATION30_BACKCAST_POLICY);
   assert.equal(b.lookAheadSafe,false);
   const display=inflationChartDisplay(domain,body.asOfDate,score),points=display.points;
   const start=new Date(domain.asOfDate+'T00:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-1);
   const slots=1+(Date.parse(domain.asOfDate+'T00:00:00Z')-start.getTime())/86400000;
   assert.equal(points.length,slots);assert.equal(points[0].date,start.toISOString().slice(0,10));assert.equal(points.at(-1).date,domain.asOfDate);assert.equal(points.at(-1).score,score);
   assert(points.every((p,i)=>Number.isFinite(p.score)&&(i===0||Date.parse(p.date)-Date.parse(points[i-1].date)===86400000)),'full daily coverage without interpolation');
   const coverage={};for(const p of b.points)coverage[p.coverage]=(coverage[p.coverage]??0)+1;
   const periods=liquidityStoredScoreComparisons(points.map(p=>({label:p.date,value:p.score})),domain.asOfDate,score);
   assert(Object.values(periods).every(Number.isFinite),'five comparisons from displayed series');
   Object.assign(observed,{asOf:domain.asOfDate,score,slots,coverage,pitCount:actual.filter(p=>Number.isFinite(p.score)).length,periods,calculatedAt:b.calculatedAt});
   if(route==='/'){
    const card=page.locator('article.zg-r55-card').filter({has:page.locator('a[href="/economic-indicators/inflation/"]')});
    await card.waitFor({state:'visible',timeout:40000});
    await page.waitForFunction(expected=>{
     const card=document.querySelector('article.zg-r55-card a[href="/economic-indicators/inflation/"]')?.closest('article');
     return card?.getAttribute('data-status')==='ready'&&Array.from(card.querySelectorAll('.zg-r55-card-number span,.zg-r55-card-number strong')).some(e=>e.textContent.trim()===expected);
    },String(Math.round(score)),{timeout:40000});
    assert.equal(await card.getByTestId('inflation-backcast-label').count(),0);
    observed.pathCount=await card.locator('.zg-r55-card-visual svg path[d]').count();
    assert(observed.pathCount>0);
   }else{
    const hero=page.getByTestId('economic-inflation-hero');
    await hero.waitFor({state:'visible',timeout:40000});
    await page.waitForFunction(expected=>{
     const el=document.querySelector('[data-testid="economic-inflation-hero"]');
     return el?.getAttribute('data-market-state')==='ready'&&el.getAttribute('data-history-alignment')==='matched'&&el.querySelector('.fg-score-slot')?.textContent.includes(expected)&&!!el.querySelector('svg.recharts-surface');
    },score.toFixed(1),{timeout:40000});
    const expected=Object.values(periods).map(v=>((v>0?'+':'')+v.toFixed(1)));
    await page.waitForFunction(expected=>Array.from(document.querySelectorAll('[data-testid="economic-inflation-hero"] .cnn-score-comparison strong')).map(e=>e.textContent.trim()).join('|')===expected.join('|'),expected,{timeout:15000});
    observed.visiblePeriods=await hero.locator('.cnn-score-comparison strong').allTextContents();
    assert.deepEqual(observed.visiblePeriods,expected);
    assert.equal(await hero.locator('.fg-footer-slot').count(),0);
    observed.latestMarkerCount=await hero.locator('.cnn-latest-point circle, circle.cnn-latest-point').count();
    assert(observed.latestMarkerCount>0);
   }
   observed.documentWidth=await page.evaluate(()=>document.documentElement.scrollWidth);
   assert(observed.documentWidth<=viewport.width+2);
   observed.status='PASS';
   await page.screenshot({path:'artifacts/production-assets-network/w01-'+(route==='/'?'home':'detail')+'-'+viewport.width+'.png'});
  }catch(e){observed.status='FAIL';observed.failure=String(e?.message??e).slice(0,500);}
  w01Reports.push(observed);console.log('W01_PARTIAL_PRODUCTION_UI '+JSON.stringify(observed));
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
  checkedAt:new Date().toISOString(),reports,w01Reports},null,2)+'\n');
assert.equal(reports.length,ROUTES.length*VIEWPORTS.length,'all requested route/viewport checks executed');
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
assert.equal(w01Reports.length,4);
assert(w01Reports.every(r=>r.status==='PASS'),'W01 actual home/detail desktop/mobile readback');
console.log('PASS W01 actual API and browser readback');
