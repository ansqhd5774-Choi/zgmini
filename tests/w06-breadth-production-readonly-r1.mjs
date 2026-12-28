import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {breadthCalendarDisplayWindow} from '../lib/economic-breadth-calendar-display-r1.mjs';
import {economicBreadthSourceDate} from '../lib/economic-breadth-stored-display-r4.mjs';

// Fixed public production readback only; no mocked responses or operational writes.
const base='https://zgmini.kr', output='artifacts/w06-breadth-production';
const labels=['1주','1개월','3개월','6개월','1년'];
const keys=['week','month','threeMonth','sixMonth','year'];
const dateLabel=d=>d.replaceAll('-','. ')+'.';
const delta=v=>Number.isFinite(v)?(Math.abs(v)<.05?'0.0':(v>0?'+':'')+v.toFixed(1)):'—';
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[];
try {
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},locale:'ko-KR',timezoneId:'Asia/Seoul',reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   const responsePromise=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/market-score'&&r.request().method()==='GET',{timeout:45000});
   const doc=await page.goto(base+'/economic-indicators/breadth/',{waitUntil:'domcontentloaded',timeout:45000});
   assert.equal(doc?.status(),200);
   const response=await responsePromise;
   assert.equal(response.status(),200);
   const body=await response.json(),domain=body.domains?.find(d=>d.id==='breadth');
   assert.equal(body.status,'SUCCESS');assert.equal(domain?.status,'READY');
   const observed=economicBreadthSourceDate(domain,body.asOfDate);
   assert.ok(observed);
   const displayDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
   const window=breadthCalendarDisplayWindow(domain,body.asOfDate,displayDay,'1Y',false);
   assert.ok(window,'verified calendar window required');
   const intro=page.locator('#zg-about-intro-dialog');
   if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
   const header=page.locator('.fg-header-slot'),footer=page.locator('.fg-footer-slot');
   await header.getByText(dateLabel(body.asOfDate),{exact:true}).waitFor({timeout:30000});
   await footer.getByText('마지막 거래 관측일 '+dateLabel(observed),{exact:false}).waitFor({timeout:30000});
   const orb=page.locator('.fg-score-slot .cnn-score-orb');
   await page.waitForFunction(score=>document.querySelector('.fg-score-slot .cnn-score-orb')?.getAttribute('aria-label')?.includes(score+'점'),domain.score.toFixed(1));
   const expected=keys.map(k=>delta(window.periods[k]??domain.periods?.[k]??null));
   const cells=orb.locator('.cnn-score-comparison');
   assert.equal(await cells.count(),5);
   for(let i=0;i<5;i++){
    assert.equal((await cells.nth(i).locator('span').innerText()).trim(),labels[i]);
    assert.equal((await cells.nth(i).locator('strong').innerText()).trim(),expected[i]);
   }
   const chart=page.locator('.fg-chart-slot svg.recharts-surface').first();
   await chart.scrollIntoViewIfNeeded();await chart.waitFor({state:'visible',timeout:30000});
   const geometry=await chart.evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,paths:[...el.querySelectorAll('path.recharts-area-curve,path.recharts-line-curve')].map(p=>p.getAttribute('d'))}));
   assert.ok(geometry.width>0&&geometry.height>0);
   assert.ok(geometry.paths.some(p=>p&&/^M/.test(p)&&/[CLQ]/.test(p.slice(1))&&!/NaN|Infinity/.test(p)));
   const dimensions=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
   assert.ok(dimensions.scroll<=width+2);assert.deepEqual(errors,[]);
   const result={width,asOfDate:body.asOfDate,observed,score:domain.score,comparisons:expected,geometry,dimensions,header:await header.innerText(),footer:await footer.innerText()};
   results.push(result);console.log('BREADTH_PRODUCTION_READBACK '+JSON.stringify(result));
   await page.screenshot({path:output+'/'+width+'.png',fullPage:true});
  }finally{await context.close();}
 }
}finally{await browser.close();writeFileSync(output+'/results.json',JSON.stringify(results,null,2)+'\n');}
assert.equal(results.length,2);
