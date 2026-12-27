import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const base=process.env.CHAT_PREVIEW_URL??'http://127.0.0.1:5173';
const output='artifacts/company-analysis-v4-browser';
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[];
try{
 for(const width of [1280,390]){
  const context=await browser.newContext({viewport:{width,height:900},locale:'ko-KR',serviceWorkers:'block'});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  for(const ticker of ['ionq','aapl']){
   const response=await page.goto(base+'/companies/'+(ticker==='aapl'?'nasdaq-aapl-0000320193':ticker)+'/',{waitUntil:'domcontentloaded',timeout:45000});
   assert.equal(response?.status(),200,ticker);
   const panel=page.locator('.zg-v4').first();await panel.waitFor();
   const intro=page.locator('#zg-about-intro-dialog');
   if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
   for(let tab=0;tab<4;tab++){
    await panel.locator('nav button').nth(tab).click();
    await page.screenshot({path:output+'/'+ticker+'-'+width+'-'+tab+'.png',fullPage:true});
    const geometry=await panel.evaluate(e=>({width:e.clientWidth,scrollWidth:e.scrollWidth,viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,grids:[...e.querySelectorAll('.zg-v4-summary-grid,.zg-v4-cost-grid,.zg-v4-health-grid,.zg-v4-filings-grid')].map(n=>({className:n.className,columns:getComputedStyle(n).gridTemplateColumns,width:n.clientWidth,scrollWidth:n.scrollWidth}))}));
    results.push({ticker,width,tab,geometry,errors:[...errors]});
    assert(geometry.scrollWidth<=geometry.width+1,'panel overflow');
    assert(geometry.documentWidth<=width+1,'document overflow');
    for(const grid of geometry.grids){assert(grid.scrollWidth<=grid.width+1,'grid overflow');assert.equal(grid.columns.split(' ').length,width===390?1:2);}
    assert.equal(errors.length,0,'page errors');
   }
  }
  await context.close();
 }
}finally{writeFileSync(output+'/geometry.json',JSON.stringify({sha:process.env.GITHUB_SHA,mode:'isolated local route; external widgets blocked; no live data proof',results},null,2));await browser.close();}
