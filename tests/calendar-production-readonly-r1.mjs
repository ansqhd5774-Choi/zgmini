import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export const base='https://zgmini.kr';
export const targets={'cb-consumer-confidence':'미국 소비자신뢰지수','richmond-manufacturing':'미국 리치먼드 연은 제조업지수'};
export const date='2026-12-22';
export function inspect(status,body){
 assert.equal(status,200,'API_HTTP');
 const data=JSON.parse(body);
 assert.ok(Array.isArray(data.events),'API_EVENTS');
 return Object.keys(targets).map(id=>{
  const rows=data.events.filter(e=>e.id===id&&e.date===date);
  assert.equal(rows.length,1,'API_COUNT '+id);
  const e=rows[0];assert.equal(e.source,'nyfed','API_SOURCE');
  assert.ok(Number.isFinite(Date.parse(e.releaseAt)),'API_TIME');
  assert.equal(new Date(e.releaseAt).toISOString(),'2026-12-22T15:00:00.000Z','API_EXPECTED_TIME');
  return {id,date:e.date,source:e.source,releaseAt:e.releaseAt};
 });
}
export function verifyRow(actual,expected){
 assert.equal(actual.count,1,'UI_COUNT');
 assert.equal(actual.visible,true,'UI_VISIBLE');
 assert.equal(Date.parse(actual.datetime),Date.parse(expected.releaseAt),'UI_TIME');
 assert.equal(actual.time,'00:00','UI_KST_TIME');
 assert.match(actual.date,/12[.월\s]+23/,'UI_DATE');
}
export async function run(){
 const out='artifacts/calendar-production-readonly';
 await mkdir(out,{recursive:true});
 const result={observedAt:new Date().toISOString(),sha:process.env.GITHUB_SHA??null,runId:process.env.GITHUB_RUN_ID??null,api:null,ui:[]};
 let browser;
 try{
  const response=await fetch(base+'/api/release-calendar',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000)});
  const body=await response.text();
  result.api={status:response.status,sha256:createHash('sha256').update(body).digest('hex')};
  try{result.api.rows=inspect(response.status,body);}catch(e){result.api.error=String(e);}
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [390,1440]){
   const item={width,rows:[]};result.ui.push(item);
   const page=await browser.newPage({viewport:{width,height:900},timezoneId:'Asia/Seoul',locale:'ko-KR',serviceWorkers:'block'});
   try{
    await page.route('**/*',route=>['GET','HEAD'].includes(route.request().method())?route.continue():route.abort());
    const pending=page.waitForResponse(r=>r.url()===base+'/api/release-calendar',{timeout:30000});
    const [,feed]=await Promise.all([page.goto(base+'/market-calendar/',{waitUntil:'domcontentloaded',timeout:60000}),pending]);
    const feedBody=await feed.text();
    item.api={status:feed.status(),sha256:createHash('sha256').update(feedBody).digest('hex')};
    let rows;try{rows=inspect(feed.status(),feedBody);item.api.rows=rows;}catch(e){item.api.error=String(e);rows=Object.keys(targets).map(id=>({id,releaseAt:'2026-12-22T15:00:00Z'}));}
    const toggle=page.getByRole('button',{name:'일정 필터 펼치기'});
    if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
    await page.getByRole('button',{name:'경제지표',exact:true}).click();
    await page.getByRole('button',{name:'월간',exact:true}).click();
    const day=page.getByRole('button',{name:'2026년 12월 23일',exact:true});
    for(let i=0;i<24&&!(await day.count());i++){
     const period=await page.locator('.mc-period').getAttribute('aria-label');
     const m=period?.match(/(\d{4})년 (\d+)월/);
     assert.ok(m,'UI_PERIOD');
     await page.getByRole('button',{name:Number(m[1])*12+Number(m[2])>2026*12+12?'이전 기간':'다음 기간'}).click();
    }
    if(await day.getAttribute('aria-pressed')!=='true')await day.click();
    for(const expected of rows){
     const row=page.locator('article.mc-row').filter({has:page.getByRole('link',{name:targets[expected.id],exact:true})});
     await row.first().waitFor({state:'visible',timeout:15000});
     const actual={id:expected.id,count:await row.count(),visible:await row.first().isVisible(),datetime:await row.first().locator('.mc-time').getAttribute('datetime'),time:await row.first().locator('.mc-time').innerText(),date:await row.first().locator('.mc-date').innerText()};
     item.rows.push(actual);verifyRow(actual,expected);
    }
    item.pass=true;
   }catch(e){item.error=String(e);item.pass=false;}
   finally{try{await page.screenshot({path:out+'/calendar-'+width+'.png',fullPage:true});item.screenshot=true;}catch(e){item.screenshot=false;item.screenshotError=String(e);}await page.close();}
  }
 }catch(e){result.error=String(e);}
 finally{if(browser)await browser.close();result.pass=Boolean(result.api?.rows&&!result.api.error&&result.ui.length===2&&result.ui.every(x=>x.pass&&x.screenshot&&!x.api?.error));await writeFile(out+'/result.json',JSON.stringify(result,null,2));console.log('CALENDAR_PRODUCTION_RESULT '+JSON.stringify(result));}
 if(!result.pass)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run();
