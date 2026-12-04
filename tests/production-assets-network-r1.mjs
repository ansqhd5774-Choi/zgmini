import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {verifiedEconomicInflationScore,verifiedEconomicInflationChart} from '../lib/economic-inflation-stored-display-r4.mjs';

// Read-only Production acceptance for #1324. No page routing, POST, auth,
// browser storage sharing, provider collection, database or deployment writes.
const ORIGIN='https://zgmini.kr';
const ROUTES=['/','/debt-risk/','/supply-shock/','/inflation/','/economic-indicators/inflation/'];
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
const w01Reports=[];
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
  if((route==='/'||route==='/economic-indicators/inflation/')&&error===null){
   const observed={route,viewport:viewport.width+'x'+viewport.height,status:'UNVERIFIED'};
   try{
    const response=await context.request.get(ORIGIN+'/api/market-score',{timeout:35000,headers:{accept:'application/json','cache-control':'no-cache'}});
    assert.equal(response.status(),200);
    const body=await response.json();
    const domain=body.domains?.find(d=>d.id==='inflation');
    assert.equal(domain?.methodologyVersion,'CM_INFLATION_30_V2');
    const score=verifiedEconomicInflationScore(domain,body.asOfDate);
    assert.equal(typeof score,'number');
    const chart=verifiedEconomicInflationChart(domain,body.asOfDate,score);
    assert.equal(chart.at(-1)?.score,score);
    const valid=chart.filter(p=>typeof p.score==='number'&&Number.isFinite(p.score));
    const backcast=domain.inflationBackcast;
    const validBackcast=(backcast?.points??[]).filter(p=>typeof p.value==='number'&&Number.isFinite(p.value));
    Object.assign(observed,{backcastMode:backcast?.historyMode??null,backcastValidPoints:validBackcast.length,backcastCalculatedAt:backcast?.calculatedAt??null});
    assert.equal(backcast?.historyMode,'CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT');
    assert.equal(backcast.lookAheadSafe,false);
    assert.equal(backcast.asOfDate,domain.asOfDate);
    assert.equal(backcast.methodologyVersion,domain.methodologyVersion);
    assert(validBackcast.some(p=>p.label<domain.asOfDate&&!valid.some(v=>v.date===p.label)),'new finite reconstructed history');
    Object.assign(observed,{asOf:domain.asOfDate,score,factors:domain.indicators.length,chartPoints:chart.length,validPoints:valid.length,nullPoints:chart.length-valid.length,last:chart.at(-1),comparisons:domain.scoreComparisons??null});
    if(route==='/'){
     const card=page.locator('article.zg-r55-card').filter({has:page.locator('a[href="/economic-indicators/inflation/"]')});
     await card.waitFor({state:'visible',timeout:40000});
     await page.waitForFunction(expected=>{
      const link=document.querySelector('article.zg-r55-card a[href="/economic-indicators/inflation/"]');
      const card=link?.closest('article');
      return card?.getAttribute('data-status')==='ready'&&Array.from(card.querySelectorAll('.zg-r55-card-number span,.zg-r55-card-number strong')).some(e=>e.textContent.trim()===expected);
     },String(Math.round(score)),{timeout:40000});
     observed.visibleScore=(await card.locator('.zg-r55-card-number').innerText()).slice(0,140);
     const backcastLabel=card.getByTestId('inflation-backcast-label');
     await backcastLabel.waitFor({state:'visible',timeout:40000});
     assert((await backcastLabel.innerText()).includes('PIT 아님'));
     observed.miniChartPathCount=await card.locator('.zg-r55-card-visual svg path[d]').count();
     assert(observed.miniChartPathCount>0,'reconstructed mini chart rendered');
    }else{
     const hero=page.getByTestId('economic-inflation-hero');
     await hero.waitFor({state:'visible',timeout:40000});
     await page.waitForFunction(expected=>{
      const el=document.querySelector('[data-testid="economic-inflation-hero"]');
      return el?.getAttribute('data-market-state')==='ready'&&el.getAttribute('data-history-alignment')==='matched'&&el.querySelector('.fg-score-slot')?.textContent.includes(expected)&&!!el.querySelector('svg.recharts-surface');
     },score.toFixed(1),{timeout:40000});
     observed.visibleScore=(await hero.locator('.fg-score-slot').innerText()).slice(0,300);
     observed.header=(await hero.locator('.fg-header-slot').innerText()).slice(0,400);
     const [y,m,d]=domain.asOfDate.split('-');
     assert(observed.header.includes(y)&&observed.header.includes(String(Number(m)))&&observed.header.includes(String(Number(d))));
     // The methodology is verified in the API, not displayed in the header.
     observed.footer=(await hero.locator('.fg-footer-slot').innerText()).slice(0,400);
     assert(observed.footer.includes('과거 재계산')&&observed.footer.includes('PIT 아님'));
     observed.svgCount=await hero.locator('svg.recharts-surface').count();
     observed.latestMarkerCount=await hero.locator('.cnn-latest-point circle, circle.cnn-latest-point').count();
     assert(observed.latestMarkerCount>0,'latest verified point rendered');
    }
    observed.documentWidth=await page.evaluate(()=>document.documentElement.scrollWidth);
    assert(observed.documentWidth<=viewport.width+2);
    observed.status='PASS';
    await page.screenshot({path:'artifacts/production-assets-network/w01-'+(route==='/'?'home':'detail')+'-'+viewport.width+'.png'});
   }catch(e){observed.status='FAIL';observed.failure=String(e?.message??e).slice(0,500);}
   w01Reports.push(observed);
   console.log('W01_PRODUCTION_UI '+JSON.stringify(observed));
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
  checkedAt:new Date().toISOString(),reports,w01Reports},null,2)+'\n');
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
assert.equal(w01Reports.length,4);
assert(w01Reports.every(r=>r.status==='PASS'),'W01 actual home/detail desktop/mobile readback');
console.log('PASS first-party JS Network: '+ROUTES.length+' routes x '+VIEWPORTS.length+' viewport');
