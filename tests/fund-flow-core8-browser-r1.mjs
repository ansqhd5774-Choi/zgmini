import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {buildCore8} from '../lib/market-score/fund-flow-core8-r1.mjs';
const base=process.env.CHAT_PREVIEW_URL??'http://127.0.0.1:5173';
const input={raw_value:0,previous_raw:-1,unit:'USD_B',frequency:'weekly',observation_date:'2026-12-16',samples:Array(52).fill(0)};
const core8=buildCore8({C1_NET_LIQ:input,C2_RETAIL_MMF:{...input,samples:[]}},{asOf:'2026-12-22',mode:'phase1'});
const dir='artifacts/fund-flow-core8-browser';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const width of [320,375,390,430,540,1280,1440]){
  const page=await browser.newPage({viewport:{width,height:900},locale:'ko-KR',serviceWorkers:'block'});
  try{
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://**',r=>r.abort());
   await page.route('**/api/**',r=>r.fulfill({json:new URL(r.request().url()).pathname==='/api/market-score'?{status:'SUCCESS',asOfDate:'2026-12-22',domains:[],fundFlowCore8:core8}:{status:'UNAVAILABLE'}}));
   const res=await page.goto(base+'/economic-indicators/fund-flows/',{waitUntil:'domcontentloaded'});
   assert.equal(res?.status(),200);
   const panel=page.locator('.economic-indicators[aria-labelledby="economic-fundFlows-indicators"]');
   await panel.waitFor({state:'visible'});
   const intro=page.locator('#zg-about-intro-dialog');
   if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
   await intro.waitFor({state:'hidden'});
   await page.waitForFunction(()=>document.querySelectorAll('.economic-indicators .economic-table tbody tr').length===8,{},{timeout:15000});
   assert.match(await panel.locator('#economic-fundFlows-indicators').textContent(),/8개/);
   assert.equal(await panel.locator('.economic-table tbody tr').count(),8,'eight Core8 desktop table rows');
   assert.equal(await panel.locator('.inflation-r2-mobile-card').count(),8,'eight Core8 mobile cards');
   const m=await panel.evaluate(e=>{
    const table=e.querySelector('.inflation-table-wrap'),mobile=e.querySelector('.inflation-r2-mobile-list');
    const mobileVisible=getComputedStyle(mobile).display!=='none';
    const active=mobileVisible?mobile:table;
    const rows=[...active.querySelectorAll(mobileVisible?'.inflation-r2-mobile-card':'tbody tr')];
    return {scroll:document.documentElement.scrollWidth,viewport:innerWidth,mobileVisible,visibleRows:rows.length,
      panelWidth:e.getBoundingClientRect().width,clipped:rows.some(n=>n.scrollWidth>n.clientWidth+1)};
   });
   assert(m.scroll<=width+1,JSON.stringify(m));assert.equal(m.visibleRows,8);assert.equal(m.clipped,false);
   assert.deepEqual(errors,[]);
   await panel.screenshot({path:dir+'/panel-'+width+'.png'});
   await page.screenshot({path:dir+'/core8-'+width+'.png',fullPage:true});
   console.log('PASS Core8 '+width+'px '+JSON.stringify(m));
  }finally{await page.close();}
 }
}finally{await browser.close();}
