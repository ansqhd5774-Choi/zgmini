import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';

// Isolated UI fixture only. No source collection, D1, PC state or Production writes.
const base=process.env.CHAT_PREVIEW_URL??'http://127.0.0.1:5173';
const input=[
 {observedAt:'2026-11-23T00:00:55.676Z',score:45.137344974152676,asOfDate:'2026-11-23'},
 {observedAt:'2026-11-23T00:37:20.887Z',score:45.137344974152676,asOfDate:'2026-11-23'},
];
const modules=['inflation','employment','rates','credit','growth','consumption','earnings','liquidity','fundFlows','breadth','dollarFx','commodities'];
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const output='artifacts/dashboard-mobile-density';
mkdirSync(output,{recursive:true});
const results=[], failures=[];
try {
 for(const width of [320,375,390,430,540,1280,1440]){
  const mobile=width<=540;
  const context=await browser.newContext({viewport:{width,height:900},locale:'ko-KR',timezoneId:'Asia/Seoul',hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try {
   await page.route('https://**',route=>route.abort());
   await page.route('**/api/**',route=>{
    const url=new URL(route.request().url());
    const body=url.pathname==='/api/market-score'?{
     status:'SUCCESS',updatedAt:'2026-11-23T00:37:20.887Z',
     overall:{status:'READY',score:input.at(-1).score,trend:[{label:'2026-11-22',value:45.137344974152676},{label:'2026-11-23',value:45.137344974152676}]},
     domains:modules.map(id=>({id,status:'READY',score:50,trend:[]})),
     dataQuality:{readyDomains:12,totalDomains:12,coverageWeight:1}
    }:url.pathname==='/api/market-score/observations'?{
     status:'READY',version:'COMPOSITE_CALCULATED_SCORES_R1',period:url.searchParams.get('period'),
     availableDays:1,totalObservedPoints:2,sampled:false,timeMeaning:'PC_CALCULATED_AT',points:input
    }:url.pathname==='/api/session'?{user:null}:
     url.pathname==='/api/market-data'?{status:'fallback',indicators:{},summary:[]}:
     {status:'UNAVAILABLE'};
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
   });
   const res=await page.goto(base,{waitUntil:'networkidle',timeout:45000});
   assert.equal(res?.status(),200);
   const intro=page.locator('#zg-about-intro-dialog');
   if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
   const panel=page.getByTestId('component-panel');
   const cards=panel.locator('.zg-r55-card');
   await cards.last().waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelectorAll('.zg-r55-card[data-status="ready"]').length===12);
   const toggle=page.locator('.zg-r55-expand');
   if(await toggle.getAttribute('aria-expanded')==='true')await toggle.click();
   const geometry=await page.evaluate(()=>{
    const rect=s=>Array.from(document.querySelectorAll(s),e=>{const r=e.getBoundingClientRect();return {height:r.height,x:r.x,y:r.y,width:r.width};});
    return {risk:rect('[data-testid="risk-panel"]'),economic:rect('[data-testid="component-panel"]'),riskRows:rect('.zg-r55-subscore'),economicRows:rect('.zg-r55-card'),scrollWidth:document.documentElement.scrollWidth,innerWidth:innerWidth};
   });
   const result={width,mobile,geometry,errors};results.push(result);
   await page.screenshot({path:output+'/'+width+'-collapsed.png',fullPage:true});
   assert.equal(geometry.riskRows.length,8);assert.equal(geometry.economicRows.length,12);
   assert(geometry.scrollWidth<=geometry.innerWidth,'horizontal overflow');
   if(mobile){
    for(const row of [...geometry.riskRows,...geometry.economicRows])assert(row.height>=26&&row.height<=27.5,'row height '+row.height);
    assert(geometry.risk[0].height+geometry.economic[0].height<=580,'combined height');
    assert(geometry.economicRows.every(r=>Math.abs(r.x-geometry.economicRows[0].x)<1),'single column');
   }else assert(new Set(geometry.economicRows.map(r=>Math.round(r.x))).size>1,'desktop columns');
   await cards.first().locator('.zg-r55-card-number').click();
   const states=()=>cards.evaluateAll(es=>es.map(e=>e.dataset.expanded));
   assert.deepEqual(await states(),Array.from({length:12},(_,i)=>mobile&&i!==0?'false':'true'));
   assert(await cards.first().locator('.zg-r55-details').isVisible());
   await page.screenshot({path:output+'/'+width+'-expanded.png',fullPage:true});
   await cards.first().locator('.zg-r55-card-number').click();
   assert.deepEqual(await states(),Array(12).fill('false'));
   assert.deepEqual(errors,[]);
  }catch(e){failures.push({width,message:String(e)});await page.screenshot({path:output+'/'+width+'-failure.png',fullPage:true}).catch(()=>{});}
  finally{await context.close();}
 }
}finally{await browser.close();writeFileSync(output+'/results.json',JSON.stringify({scope:'ISOLATED_FIXTURE',results,failures},null,2)+'\n');}
assert.deepEqual(failures,[]);
assert.equal(results.length,7);
