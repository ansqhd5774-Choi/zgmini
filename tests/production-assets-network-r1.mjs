import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';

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
const w01=[];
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
  if(route==='/'&&error===null){
   // Use the same real first-visit dismissal as the existing W05/W04 production checks.
   const intro=page.locator('#zg-about-intro-dialog');
   if(await intro.isVisible()){
    await intro.getByRole('button',{name:'닫기',exact:true}).click();
    await intro.waitFor({state:'hidden',timeout:10000});
   }
   const card=page.locator('article.zg-r55-card').filter({has:page.locator('a[href="/economic-indicators/inflation/"]')});
   const response=await context.request.get(ORIGIN+'/api/market-score',{timeout:35000,headers:{accept:'application/json','cache-control':'no-cache'}});
   assert.equal(response.status(),200);
   const domain=(await response.json()).domains?.find(d=>d.id==='inflation');
   assert.equal(domain?.methodologyVersion,'CM_INFLATION_30_V2');
   assert(Number.isFinite(domain.score));
   await card.waitFor({state:'visible',timeout:40000});
   await page.waitForFunction(expected=>{
    const el=document.querySelector('article.zg-r55-card a[href="/economic-indicators/inflation/"]')?.closest('article');
    return el?.dataset.status==='ready'&&Array.from(el.querySelectorAll('.zg-r55-card-number span,.zg-r55-card-number strong')).some(n=>n.textContent.trim()===expected);
   },String(Math.round(domain.score)),{timeout:40000});
   for(const expanded of ['false','true']){
    if(await card.getAttribute('data-expanded')!==expanded)await card.locator('.zg-r55-card-number').click();
    await page.waitForFunction(wanted=>document.querySelector('article.zg-r55-card a[href="/economic-indicators/inflation/"]')?.closest('article')?.dataset.expanded===wanted,expanded);
    assert.equal(await card.getByTestId('inflation-backcast-label').count(),0);
    assert(!/과거 재계산|PIT 아님/.test(await card.innerText()),'no added visible caption');
    const metrics=await card.evaluate(el=>{
     const box=el.getBoundingClientRect(),chart=el.querySelector('.zg-r55-card-visual'),compact=el.querySelector('.zg-r55-card-compact-scale'),wide=el.querySelector('.zg-r55-card-wide-scale');
     const visible=e=>e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility!=='hidden';
     const scales=[compact,wide].filter(visible).map(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right};});
     return {width:box.width,height:box.height,top:box.top,bottom:box.bottom,left:box.left,right:box.right,scales,chartPaths:chart?.querySelectorAll('svg path[d]').length??0,overflow:el.scrollWidth-el.clientWidth};
    });
    assert(metrics.chartPaths>0,'chart still rendered');
    // Existing responsive contract hides both score scales on narrow cards.
    if(viewport.width>=960)assert(metrics.scales.length>0,'desktop score scale visible');
    else assert.equal(metrics.scales.length,0,'mobile score scales intentionally hidden');
    assert(metrics.scales.every(s=>s.top>=metrics.top-2&&s.bottom<=metrics.bottom+2&&s.left>=metrics.left-2&&s.right<=metrics.right+2),'scale within card');
    assert(metrics.overflow<=2,'no horizontal card overflow');
    const record={viewport:viewport.width,expanded,score:domain.score,captionAbsent:true,...metrics};
    w01.push(record);console.log('W01_CARD_LAYOUT '+JSON.stringify(record));
    await card.screenshot({path:'artifacts/production-assets-network/w01-card-'+viewport.width+'-'+expanded+'.png'});
   }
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
  checkedAt:new Date().toISOString(),reports,w01},null,2)+'\n');
assert.equal(reports.length,ROUTES.length*VIEWPORTS.length,'all 8 route/viewport checks executed');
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
assert.equal(w01.length,4,'W01 expanded/collapsed mobile/desktop');
console.log('PASS first-party JS network and W01 card layout');
