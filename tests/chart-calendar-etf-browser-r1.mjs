// #2028 candidate-only ETF browser fixture, existing dashboard harness.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {isMarketSession} from '../lib/market-score/breadth-b1-r3-calendar.mjs';
import {etfMarketCalendarDisplayWindow} from '../lib/etf-market-calendar-display-r1.mjs';
export async function verifyEtfCalendar(browser,base){
 const revisions={nasdaq:['NASDAQ_ETF_FG_R2','NASDAQ_ETF_FG_GF_R1'],dow:['DOW_ETF_FG_R1','DOW_ETF_FG_GF_R1'],russell:['RUSSELL_ETF_FG_R1','RUSSELL_ETF_FG_GF_R1']};
 const names={nasdaq:'나스닥',dow:'다우',russell:'러셀'};
 const history=Array.from({length:365},(_,i)=>new Date(Date.UTC(2026,11,4-i)).toISOString().slice(0,10)).filter(isMarketSession).reverse().slice(-250).map((date,i)=>({date,score:30+i%30}));
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},locale:'ko-KR',hasTouch:width===390,isMobile:width===390,serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  page.on('console',message=>{if(message.type()==='error')errors.push('console: '+message.text());});
  try{
   await page.clock.setFixedTime(new Date('2026-12-06T07:00:00Z'));
   await page.addInitScript(()=>sessionStorage.setItem('zgmini-about-intro-dismissed-r1','1'));
   await page.route('https://**',route=>route.abort());
   // Place the explicit gap inside the default 3M visible window; an older gap outside the viewport cannot split the rendered path.
   const gapIndex=Math.max(0,history.length-8);
   const histories={nasdaq:history,dow:history,russell:history.map((point,index)=>index===gapIndex?{...point,score:null}:point)};
   const payloads=Object.fromEntries(Object.entries(revisions).map(([market,rev])=>[market,{status:'READY',market,revision:rev[width===390?0:1],observationDate:'2026-12-04',updatedAt:'2026-12-05T00:00:00Z',score:histories[market].at(-1).score,history:histories[market]}]));
   await page.route('**/api/**',route=>{const path=new URL(route.request().url()).pathname;const market=path.split('/').at(-1);const body=path.startsWith('/api/fear-greed/')&&payloads[market]?payloads[market]:path==='/api/fear-greed'?{status:'verified',score:40,rating:'공포',observedAt:'2026-12-04T20:00:00Z',history}:path==='/api/session'?{user:null}:{status:'UNAVAILABLE'};return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});});
   await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:60000});
   const intro=page.locator('#zg-about-intro-dialog');if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
   const selector=page.getByRole('group',{name:'시장 선택',exact:true});
   await selector.waitFor({state:'visible',timeout:30000});
   // Re-resolve each market button from the document after every state transition:
   // selecting the first ETF swaps USA's card for the ETF card and remounts the selector.
   const marketButton=(id)=>page.locator('[data-us-market="'+id+'"]');
   const selectAndWait=async(id,pressed,also=[])=>{
    await marketButton(id).click({timeout:20000});
    try{
     await page.waitForFunction(({id,pressed,also})=>{
      const groups=[...document.querySelectorAll('[role="group"][aria-label="시장 선택"]')].filter(group=>{
       const rect=group.getBoundingClientRect();
       return rect.width>0&&rect.height>0&&getComputedStyle(group).visibility!=='hidden';
      });
      if(groups.length!==1)return false;
      const nodes=[...groups[0].querySelectorAll('[data-us-market]')];
      if(nodes.length!==4)return false;
      const state=new Map(nodes.map(node=>[node.getAttribute('data-us-market'),node.getAttribute('aria-pressed')]));
      return state.get(id)===pressed&&also.every(([key,value])=>state.get(key)===value);
     },{id,pressed,also},{timeout:15000});
    }catch(error){
     const diagnostic=await page.evaluate(()=>({
      url:location.href,title:document.title,bodyText:document.body.innerText.slice(0,1600),
      panels:[...document.querySelectorAll('[data-testid]')].map(node=>node.getAttribute('data-testid')).filter(value=>value?.includes('fear-greed')),
      groups:[...document.querySelectorAll('[role="group"][aria-label="시장 선택"]')].map(group=>({
       visible:group.getBoundingClientRect().width>0&&group.getBoundingClientRect().height>0,
       visibility:getComputedStyle(group).visibility,
       buttons:[...group.querySelectorAll('[data-us-market]')].map(node=>({market:node.getAttribute('data-us-market'),pressed:node.getAttribute('aria-pressed'),disabled:node.disabled}))
      })),
      panels:[...document.querySelectorAll('[data-testid]')].map(node=>node.getAttribute('data-testid')).filter(value=>value?.includes('fear-greed')),
      pageText:document.body.innerText.slice(0,500)
     }));
     mkdirSync('artifacts/dashboard-history',{recursive:true});
     await page.screenshot({path:'artifacts/dashboard-history/etf-multimarket-selector-failure-'+width+'.png',fullPage:true});
     const failure={width,phase:id,diagnostic,errors};
     writeFileSync('artifacts/dashboard-history/etf-multimarket-selector-failure-'+width+'.json',JSON.stringify(failure,null,2)+'\n');
     console.log('ETF_MULTI_MARKET_SELECTOR_DIAGNOSTIC '+JSON.stringify(failure));
     throw error;
    }
   };
   // Wait for the selector to remount after each card switch. A successful click
   // can trigger the USA/ETF card replacement; reading the transient empty DOM
   // immediately after the final click would otherwise report an empty selection.
   const selectorState=async()=>page.evaluate(()=>({
    url:location.href,title:document.title,bodyText:document.body.innerText.slice(0,1200),
    panels:[...document.querySelectorAll('[data-testid]')].map(node=>node.getAttribute('data-testid')).filter(value=>value?.includes('fear-greed')),
    groups:[...document.querySelectorAll('[role="group"][aria-label="시장 선택"]')].map(group=>({
     visible:group.getBoundingClientRect().width>0&&group.getBoundingClientRect().height>0,
     buttons:[...group.querySelectorAll('[data-us-market]')].map(node=>({market:node.getAttribute('data-us-market'),pressed:node.getAttribute('aria-pressed'),disabled:node.disabled}))
    }))
   }));
   await selectAndWait('nasdaq','true',[['usa','true']]);
   console.log('ETF_SELECTOR_AFTER_NASDAQ '+JSON.stringify(await selectorState()));
   await selectAndWait('usa','false',[['nasdaq','true']]);
   console.log('ETF_SELECTOR_AFTER_USA_OFF '+JSON.stringify(await selectorState()));
   await selectAndWait('russell','true',[['nasdaq','true']]);
   console.log('ETF_SELECTOR_AFTER_RUSSELL '+JSON.stringify(await selectorState()));
   const selected=await page.locator('[role="group"][aria-label="시장 선택"]:visible [data-us-market]').evaluateAll(nodes=>nodes.map(node=>({market:node.getAttribute('data-us-market'),pressed:node.getAttribute('aria-pressed')})));
   console.log('ETF_MULTI_MARKET_SELECTION '+JSON.stringify(selected));
   assert.ok(selected.some(item=>item.market==='nasdaq'&&item.pressed==='true'),'NASDAQ remains selected in ETF-only overlay');
   assert.ok(selected.some(item=>item.market==='russell'&&item.pressed==='true'),'Russell remains selected in ETF-only overlay');
   const multiRoot=page.getByTestId('nasdaq-fear-greed-panel').locator('.zg-sector-chart-plot');
   await multiRoot.locator('svg.recharts-surface').first().waitFor({state:'visible',timeout:20000});
   try{await page.waitForFunction(()=>{
    const root=document.querySelector('[data-testid="nasdaq-fear-greed-panel"] .zg-sector-chart-plot');
    return root?.querySelector('g[data-market-calendar-geometry="true"]')!==null;
   },undefined,{timeout:20000});}catch(error){
    console.log('ETF_MULTI_MARKET_DIAGNOSTIC '+JSON.stringify(await page.evaluate(()=>{
     const panel=document.querySelector('[data-testid="nasdaq-fear-greed-panel"]');
     const root=panel?.querySelector('.zg-sector-chart-plot');
     const geometry=root?.querySelector('g[data-market-calendar-geometry="true"]');
     return {selected:[...document.querySelectorAll('[data-us-market]')].map(n=>({market:n.getAttribute('data-us-market'),pressed:n.getAttribute('aria-pressed')})),panel:!!panel,plot:!!root,calendarMode:root?.getAttribute('data-market-calendar-mode'),text:root?.textContent?.slice(0,500),svg:!!root?.querySelector('svg.recharts-surface'),geometry:geometry?{xScale:geometry.getAttribute('data-x-scale'),yScale:geometry.getAttribute('data-y-scale'),observedSeries:geometry.getAttribute('data-observed-series'),retentionSeries:geometry.getAttribute('data-retention-series'),scaleRange:geometry.getAttribute('data-scale-range')}:null,observed:root?.querySelectorAll('path[data-market-calendar-observed]').length??-1,retained:root?.querySelectorAll('path[data-market-calendar-retention]').length??-1};
    })));
    throw error;
   }
   const overlay=await multiRoot.evaluate(root=>({
    observed:[...root.querySelectorAll('path[data-market-calendar-observed]')].map(path=>({market:path.getAttribute('data-market-calendar-observed'),d:path.getAttribute('d')??''})),
    retained:[...root.querySelectorAll('path[data-market-calendar-retention]')].map(path=>({market:path.getAttribute('data-market-calendar-retention'),d:path.getAttribute('d')??''})),
   }));
   const geometry=await multiRoot.locator('g[data-market-calendar-geometry="true"]').evaluate(node=>({xScale:node.getAttribute('data-x-scale'),yScale:node.getAttribute('data-y-scale'),observedSeries:Number(node.getAttribute('data-observed-series')),retentionSeries:Number(node.getAttribute('data-retention-series')),scaleRange:node.getAttribute('data-scale-range')}));
   const plotClip=await multiRoot.locator('[data-market-calendar-plot-clip] rect').evaluate(node=>({x:Number(node.getAttribute('x')),y:Number(node.getAttribute('y')),width:Number(node.getAttribute('width')),height:Number(node.getAttribute('height'))}));
   assert.ok([plotClip.x,plotClip.y,plotClip.width,plotClip.height].every(Number.isFinite)&&plotClip.width>0&&plotClip.height>0,'custom market paths use finite Recharts plot-area clipping bounds');
   assert.equal(geometry.xScale,'true','numeric X scale is available');
   assert.equal(geometry.yScale,'true','Y scale is available');
   assert.equal(geometry.observedSeries,2,'each selected ETF has observed geometry');
   assert.equal(geometry.retentionSeries,2,'each selected ETF has retained geometry');
   assert.deepEqual(overlay.observed.map(item=>item.market).sort(),['nasdaq','russell']);
   for(const item of overlay.observed){
    assert.ok(item.d.startsWith('M')&&item.d.includes('L')&&!/NaN|Infinity/.test(item.d),item.market+' observed SVG path has finite line geometry');
   }
   const russell=overlay.observed.find(item=>item.market==='russell');
   const nasdaq=overlay.observed.find(item=>item.market==='nasdaq');
   assert.equal((nasdaq.d.match(/M/g)??[]).length,1,'Nasdaq continuous observations remain one path segment');
   assert.equal((russell.d.match(/M/g)??[]).length,2,'explicit Russell null breaks its line instead of bridging');
   assert.deepEqual([...new Set(overlay.retained.map(item=>item.market))].sort(),['nasdaq','russell']);
   for(const item of overlay.retained)assert.ok(item.d.startsWith('M')&&item.d.includes('L')&&!/NaN|Infinity/.test(item.d),item.market+' retained SVG path has finite geometry');
   const plot=multiRoot;
   const bounds=await plot.boundingBox();
   assert.ok(bounds&&bounds.width>0&&bounds.height>0,'multi-market plot has pointer surface');
   await page.mouse.move(bounds.x+bounds.width*.58,bounds.y+bounds.height*.52);
   await multiRoot.locator('[data-testid="market-hover-axis-date"]').waitFor({state:'visible',timeout:5000});
   console.log('ETF_MULTI_MARKET_CALENDAR_BROWSER '+JSON.stringify({width,markets:overlay.observed.map(item=>item.market),observedPaths:overlay.observed.map(item=>({market:item.market,subpaths:(item.d.match(/M/g)??[]).length})),retentionMarkets:[...new Set(overlay.retained.map(item=>item.market))],hoverDate:true}));
   // Restore the USA-only selector state for the original single-market loop.
   await selector.locator('[data-us-market="russell"]').click({timeout:20000});
   await selector.locator('[data-us-market="usa"]').click({timeout:20000});
   await selector.locator('[data-us-market="nasdaq"]').click({timeout:20000});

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
