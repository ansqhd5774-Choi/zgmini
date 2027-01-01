import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {dismissIntro} from './calendar-production-readonly-r1.mjs';
const base=process.env.CHAT_PREVIEW_URL;
assert.equal(new URL(base).hostname,'127.0.0.1');
const dir='artifacts/earningsapi-retirement';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[];
try{
 const response=await fetch(base+'/api/earnings-calendar-display?start=2026-12-01&end=2027-01-31');
 assert.equal(response.status,204);assert.equal(await response.text(),'');assert.equal(response.headers.get('cache-control'),'no-store');
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900},locale:'ko-KR',timezoneId:'Asia/Seoul',serviceWorkers:'block'});
  const item={width,status:'FAIL'};results.push(item);
  try{
   await page.addInitScript(()=>sessionStorage.setItem('zgmini-about-intro-dismissed-r1','1'));
   await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!==base)return r.abort();
    if(!['GET','HEAD'].includes(r.request().method()))return r.abort();
    if(u.pathname==='/api/earnings-calendar-display')return r.continue();
    if(u.pathname==='/api/release-calendar')return r.fulfill({json:{status:'READY',events:[{id:'cb-consumer-confidence',date:'2026-12-22',title:'Consumer Confidence',source:'nyfed',sourceUrl:'https://www.newyorkfed.org/',releaseAt:'2026-12-22T15:00:00Z'}]}});
    if(u.pathname.startsWith('/api/'))return r.fulfill({status:204});
    return r.continue();
   });
   const pending=page.waitForResponse(r=>r.url().includes('/api/earnings-calendar-display'));
   await page.goto(base+'/market-calendar/',{waitUntil:'domcontentloaded'});
   assert.equal((await pending).status(),204);
   await dismissIntro(page);
   const toggle=page.getByRole('button',{name:'일정 필터 펼치기'});
   if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
   await page.getByRole('button',{name:'기업 실적',exact:true}).click();
   await page.locator('.mc-empty').waitFor({state:'visible'});
   assert.equal(await page.locator('.mc-earnings-display').count(),0);
   await page.getByRole('button',{name:'경제지표',exact:true}).click();
   await page.getByRole('button',{name:'월간',exact:true}).click();
   const day=page.getByRole('button',{name:'2026년 12월 23일',exact:true});
   for(let i=0;i<24&&!(await day.count());i++){
    const m=(await page.locator('.mc-period').getAttribute('aria-label'))?.match(/(\d{4})년 (\d+)월/);
    assert.ok(m);
    await page.getByRole('button',{name:Number(m[1])*12+Number(m[2])>2026*12+12?'이전 기간':'다음 기간'}).click();
   }
   await day.click();
   await page.getByRole('link',{name:'미국 소비자신뢰지수',exact:true}).waitFor({state:'visible'});
   item.status='PASS';
  }finally{await page.screenshot({path:dir+'/'+width+'.png',fullPage:true}).catch(()=>{});await page.close();}
 }
}finally{await browser.close();writeFileSync(dir+'/results.json',JSON.stringify({sha:process.env.GITHUB_SHA,results},null,2));}
