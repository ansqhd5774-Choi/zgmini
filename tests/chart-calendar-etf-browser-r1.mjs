// #2028 candidate-only ETF browser fixture, existing dashboard harness.
import assert from 'node:assert/strict';
import {isMarketSession} from '../lib/market-score/breadth-b1-r3-calendar.mjs';
import {etfMarketCalendarDisplayWindow} from '../lib/etf-market-calendar-display-r1.mjs';
export async function verifyEtfCalendar(browser,base){
 const revisions={nasdaq:['NASDAQ_ETF_FG_R2','NASDAQ_ETF_FG_GF_R1'],dow:['DOW_ETF_FG_R1','DOW_ETF_FG_GF_R1'],russell:['RUSSELL_ETF_FG_R1','RUSSELL_ETF_FG_GF_R1']};
 const names={nasdaq:'나스닥',dow:'다우',russell:'러셀'};
 const history=Array.from({length:365},(_,i)=>new Date(Date.UTC(2026,11,4-i)).toISOString().slice(0,10)).filter(isMarketSession).reverse().slice(-250).map((date,i)=>({date,score:30+i%30}));
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},locale:'ko-KR',hasTouch:width===390,isMobile:width===390,serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.clock.setFixedTime(new Date('2026-12-06T07:00:00Z'));
   await page.addInitScript(()=>sessionStorage.setItem('zgmini-about-intro-dismissed-r1','1'));
   await page.route('https://**',route=>route.abort());
   const payloads=Object.fromEntries(Object.entries(revisions).map(([market,rev])=>[market,{status:'READY',market,revision:rev[width===390?0:1],observationDate:'2026-12-04',updatedAt:'2026-12-05T00:00:00Z',score:history.at(-1).score,history}]));
   await page.route('**/api/**',route=>{const path=new URL(route.request().url()).pathname;const market=path.split('/').at(-1);const body=path.startsWith('/api/fear-greed/')&&payloads[market]?payloads[market]:path==='/api/fear-greed'?{status:'verified',score:40,rating:'공포',observedAt:'2026-12-04T20:00:00Z',history}:path==='/api/session'?{user:null}:{status:'UNAVAILABLE'};return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});});
   await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:60000});
   const intro=page.locator('#zg-about-intro-dialog');if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
   const selector=page.getByRole('group',{name:'시장 선택',exact:true});
   await selector.waitFor({state:'visible',timeout:30000});
   let previous='usa';
   for(const market of Object.keys(revisions)){
    await selector.locator('[data-us-market="'+market+'"]').click({timeout:20000});
    await selector.locator('[data-us-market="'+previous+'"]').click();
    previous=market;
    const controls=page.getByRole('group',{name:names[market]+' 지수 기간 선택'});
    for(const period of ['1W','1M','3M','6M','1Y']){
     const button=controls.locator('button[data-period-short="'+period+'"]');
     await button.click();
     assert.equal(await button.getAttribute('aria-pressed'),'true');
     const expected=etfMarketCalendarDisplayWindow(payloads[market],'2026-12-06',period);
     assert.ok(expected);
     const root=page.getByTestId(market+'-fear-greed-panel').locator('.cnn-history-chart-hitbox');
     await root.locator('svg.recharts-surface').first().waitFor({state:'visible',timeout:20000});
     const labels=[...expected.timeAxis.labels.values()];
     try{await page.waitForFunction(({labels,market})=>{const root=document.querySelector('[data-testid="'+market+'-fear-greed-panel"] .cnn-history-chart-hitbox');const ticks=[...root?.querySelectorAll('.recharts-cartesian-axis-tick-value')??[]].map(n=>n.textContent?.trim()).filter(text=>labels.includes(text));return ticks.length>1&&ticks.at(-1)===labels.at(-1)&&!!root?.querySelector('line.recharts-reference-line-line');},{labels,market},{timeout:15000});}catch(error){
      console.log('ETF_CALENDAR_DIAGNOSTIC '+JSON.stringify({width,market,period,expected:[...expected.timeAxis.labels.values()],actual:await root.evaluate(el=>({text:el.textContent,ticks:[...el.querySelectorAll('.recharts-cartesian-axis-tick-value')].map(n=>({text:n.textContent,x:n.getAttribute('x'),visibility:n.getAttribute('visibility')})),lines:[...el.querySelectorAll('line')].map(n=>({class:n.getAttribute('class'),x1:n.getAttribute('x1'),x2:n.getAttribute('x2'),y1:n.getAttribute('y1'),y2:n.getAttribute('y2')})),html:el.outerHTML.slice(0,2500)})),errors}));
      await page.screenshot({path:'artifacts/dashboard-history/etf-calendar-failure-'+width+'.png'}).catch(()=>{});
      throw error;
     }
     const geometry=await root.evaluate((el,labels)=>({ticks:[...el.querySelectorAll('.recharts-cartesian-axis-tick-value')].filter(n=>labels.includes(n.textContent?.trim())).map(n=>({x:Number(n.getAttribute('x')),text:n.textContent?.trim()})),lines:[...el.querySelectorAll('line.recharts-reference-line-line')].map(n=>({x1:Number(n.getAttribute('x1')),x2:Number(n.getAttribute('x2')),y1:Number(n.getAttribute('y1')),y2:Number(n.getAttribute('y2'))}))}),labels);
     const end=geometry.ticks.find(tick=>tick.text===labels.at(-1))?.x;
     assert.ok(Number.isFinite(end),'final calendar label has finite SVG x coordinate');
     assert.ok(geometry.lines.some(l=>Math.abs(l.x2-end)<2&&l.x2>l.x1&&Math.abs(l.y1-l.y2)<1),'flat retained line reaches current date');
     console.log('ETF_CALENDAR_BROWSER '+JSON.stringify({width,market,period,geometry}));
    }
   }
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
}
