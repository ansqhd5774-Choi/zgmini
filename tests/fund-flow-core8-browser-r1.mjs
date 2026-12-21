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
   const panel=page.getByTestId('fund-flow-core8');
   await panel.waitFor({state:'visible'});
   const intro=page.locator('#zg-about-intro-dialog');
   if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
   await intro.waitFor({state:'hidden'});
   await panel.screenshot({path:dir+'/panel-'+width+'.png'});
   assert.equal(await panel.locator('.core8-row').count(),8);
   assert.equal(await panel.getByText('표본 부족',{exact:true}).count(),1);
   const m=await panel.evaluate(e=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth,wrap:getComputedStyle(e).wordBreak,columns:getComputedStyle(e.querySelector('.core8-grid')).gridTemplateColumns.split(' ').length,clipped:[...e.querySelectorAll('.core8-row,dd')].some(n=>n.scrollWidth>n.clientWidth+1)}));
   assert(m.scroll<=width+1,JSON.stringify(m));assert.equal(m.wrap,'keep-all');assert.equal(m.columns,width<=640?1:2);assert.equal(m.clipped,false);assert.deepEqual(errors,[]);
   await page.screenshot({path:dir+'/core8-'+width+'.png',fullPage:true});
   console.log('PASS Core8 '+width+'px '+JSON.stringify(m));
  }finally{await page.close();}
 }
}finally{await browser.close();}
