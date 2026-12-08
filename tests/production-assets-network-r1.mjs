import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {functionalConnectionDisplay} from '../lib/diagnostic-layer/functional-connection-display.mjs';

// Read-only Production acceptance for #1324. No page routing, POST, auth,
// browser storage sharing, provider collection, database or deployment writes.
const ORIGIN='https://zgmini.kr';
const ROUTES=['/debt-risk/','/supply-shock/','/inflation/','/economic-indicators/inflation/'];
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
const healthReports=[];
const safeLine=x=>x&&['normal','failed','unknown','total'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)&&x.normal+x.failed+x.unknown===x.total?{normal:x.normal,failed:x.failed,unknown:x.unknown,total:x.total}:null;
function healthLabel(x){return x?x.normal+'/'+x.total:'–/–';}
// Match the existing UI's functional-first projection, without hiding the
// independently observed transport aggregate or treating it as a UI failure.
function publicDisplay(v,now=Date.now()){
 const transport={api:safeLine(v?.api),http:safeLine(v?.http)};
 const functional=functionalConnectionDisplay(v?.functional,now);
 return {api:functional?.api??transport.api,http:functional?.http??transport.http,
  checkedAt:functional?.checkedAt??v?.checkedAt??null,transport,
  displaySource:functional?'FUNCTIONAL':'TRANSPORT'};
}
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
  // #1980: reuse the existing page load, observing only its existing public
  // aggregate request. No new provider calls, extra navigation or retry loop.
  const observeHealth=route===ROUTES[0];
  let healthResponse=null,healthRead=null;
  if(observeHealth)page.on('response',response=>{
   if(!isFirstParty(response.url())||pathname(response.url())!=='/api/api-connection-health')return;
   healthRead=(async()=>{try{const v=await response.json();healthResponse={httpStatus:response.status(),...publicDisplay(v)};}catch{healthResponse={httpStatus:response.status(),api:null,http:null,checkedAt:null};}})();
  });
  let documentStatus=null,mainCount=0,scriptCount=0,stylesheetCount=0,error=null;
  try{
   const response=await page.goto(ORIGIN+route,{waitUntil:'domcontentloaded',timeout:60000});
   documentStatus=response?.status()??null;
   try{await page.waitForLoadState('networkidle',{timeout:12000});}
   catch{await page.waitForTimeout(1500);}
   mainCount=await page.locator('main').count();
   scriptCount=await page.locator('script[src]').count();
   stylesheetCount=await page.locator('link[rel=stylesheet]').count();
   if(observeHealth){
    // The observation is not a new cross-feature gate; unavailable stays
    // unverified and never becomes zero or an invented successful count.
    const result={viewport:viewport.width+'x'+viewport.height,api:null,http:null,checkedAt:null,popup:[],status:'UNVERIFIED'};
    try{
     if(healthRead)await healthRead;
     if(healthResponse)Object.assign(result,healthResponse);
     const button=page.locator('.zg-collection-health>button').first();
     // Capture the API even if interaction is blocked on a detail route.
     // A fixed same-origin read is a public aggregate only, not a provider call.
     if(!healthResponse){
      const response=await context.request.get(ORIGIN+'/api/api-connection-health',{timeout:10000,maxRetries:0});
      const v=await response.json();
      Object.assign(result,{httpStatus:response.status(),...publicDisplay(v)});
     }
     result.buttonLabel=await button.getAttribute('aria-label',{timeout:5000});
     result.buttonVisible=await button.isVisible();
     const popup=page.locator('#zg-collection-health-popup');
     // Desktop pointer-enter already opens the popup; clicking immediately
     // afterwards may close it. Keyboard focus is the supported alternative.
     if(result.buttonVisible){
      // This component deliberately opens on hover and closes on mouseleave.
      // Reproduce that contract directly; only click when hover did not open
      // it, avoiding the prior focus+Enter double-toggle race.
      await button.scrollIntoViewIfNeeded({timeout:5000});
      const box=await button.boundingBox();
      if(!box||box.width<1||box.height<1)throw Error('HEALTH_BUTTON_NO_VISIBLE_BOUNDS');
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2,{steps:2});
      if(await button.getAttribute('aria-expanded')!=='true'){
       result.hitTarget=await page.evaluate(({x,y})=>{
        const node=document.elementFromPoint(x,y);
        const owner=node?.closest('.zg-collection-health>button');
        return {tag:node?.tagName??null,className:typeof node?.className==='string'?node.className.slice(0,100):'',
         buttonTarget:!!owner};
       },{x:box.x+box.width/2,y:box.y+box.height/2});
       await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
      }
      await popup.waitFor({state:'visible',timeout:5000});
      result.popup=await popup.locator('span,time').allTextContents();
      result.expanded=await button.getAttribute('aria-expanded');
      result.popupVisible=await popup.isVisible();
     }
     if(result.httpStatus===200&&result.api&&result.http&&result.popup.includes('API : '+healthLabel(result.api))&&result.popup.includes('HTTP : '+healthLabel(result.http)))result.status='MATCH';
     else if(result.httpStatus===200&&result.api&&result.http)result.status='API_ONLY';
    }catch(e){result.error=String(e.message).slice(0,180);if(result.httpStatus===200&&result.api&&result.http)result.status='API_ONLY';}
    healthReports.push(result);
    console.log('PRODUCTION_CONNECTION_HEALTH_1980 '+JSON.stringify(result));
   }
  }catch(e){error=String(e.message).slice(0,240);}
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
writeFileSync('artifacts/production-assets-network/issue-1980-connection-health-readonly.json',JSON.stringify({schema:'ZGMINI_1980_PUBLIC_CONNECTION_READBACK_V1',observedAt:new Date().toISOString(),reports:healthReports},null,2)+'\n');
mkdirSync('artifacts/production-assets-network',{recursive:true});
writeFileSync('artifacts/production-assets-network/issue-1324-readonly.json',
 JSON.stringify({schema:'ZGMINI_ISSUE_1324_PRODUCTION_READONLY_R1',
  checkedAt:new Date().toISOString(),reports},null,2)+'\n');
assert.equal(reports.length,ROUTES.length*VIEWPORTS.length,'all 8 route/viewport checks executed');
assert.equal(healthReports.length,VIEWPORTS.length,'both mobile and desktop health results must be captured');
for(const h of healthReports){
 assert.equal(h.httpStatus,200,'public health API must return HTTP 200');
 assert.equal(h.status,'MATCH','button and opened popup must match the same public API aggregate');
 assert.equal(h.buttonVisible,true,'existing health indicator must be visible');
 assert.equal(h.popupVisible,true,'existing detail popup must be visible');
 assert.equal(h.expanded,'true','existing indicator must report expanded while popup is visible');
 assert.ok(h.checkedAt&&Number.isFinite(Date.parse(h.checkedAt)),'public aggregate checkedAt must be a parseable timestamp');
 assert.ok(h.api&&h.http,'both API and HTTP aggregates must be present');
 assert.ok(h.popup.includes('API : '+healthLabel(h.api)),'popup API count must equal the public API aggregate');
 assert.ok(h.popup.includes('HTTP : '+healthLabel(h.http)),'popup HTTP count must equal the public HTTP aggregate');
}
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
console.log('PASS Issue #1324 first-party JS Network: 4 routes x 2 viewport, no retired JS requests or JS 404');
