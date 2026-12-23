import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {amplifyCompositeDisplayScore} from '../lib/market-score/composite-display-sensitivity-r1.mjs';
import {inspectMarketScore,parseMarketScoreResponse,REGIME_LABELS} from '../lib/market-score/market-regime-2525-production-contract.mjs';

export const base='https://zgmini.kr';
const origin=new URL(base).origin;
const viewports=[320,375,390,430,540,1280,1440].map(width=>({
 width,height:900,isMobile:width<=540,hasTouch:width<=540
}));
const artifactDirectory='artifacts/market-regime-2525-production-readonly';

export async function run(){
 await mkdir(artifactDirectory,{recursive:true});
 const result={
  checkedAt:new Date().toISOString(),
  sha:process.env.GITHUB_SHA??null,
  runId:process.env.GITHUB_RUN_ID??null,
  pass:false,
  api:null,
  viewports:[]
 };
 let browser;
 try{
  const response=await fetch(base+'/api/market-score',{
   method:'GET',
   headers:{accept:'application/json','cache-control':'no-cache'},
   cache:'no-store',
   redirect:'error',
   signal:AbortSignal.timeout(60000)
  });
  const text=await response.text();
  assert(Buffer.byteLength(text)<=2_000_000,'market-score response exceeded 2MB');
  const body=parseMarketScoreResponse(text,response.headers.get('content-type')??'');
  const contract=inspectMarketScore(body);
  const regimeDates=[...new Set((body.marketRegime?.points??[]).map(p=>p.date))].sort();
  const overallDates=[...new Set((body.overall?.trend??[]).map(p=>String(p.date??p.label??'').slice(0,10)).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  const regimeSet=new Set(regimeDates);
  result.api={httpStatus:response.status,...contract,historyDates:{regimeDates,overallDates,missingRegimeDates:overallDates.filter(d=>!regimeSet.has(d))}};
  const domainIds=['rates','credit','liquidity','fundFlows','breadth','dollarFx','inflation','employment','growth','consumption','earnings','commodities'];
  const domainDates=Object.fromEntries(domainIds.map(id=>{
   const domain=(body.domains??[]).find(d=>d.id===id);
   const dates=[...new Set((domain?.trend??[]).filter(p=>Number.isFinite(p.score??p.value)).map(p=>String(p.date??p.label??'').slice(0,10)).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
   return [id,dates];
  }));
  const sets=domainIds.map(id=>new Set(domainDates[id]));
  result.api.domainHistory={coverage:Object.fromEntries(domainIds.map(id=>[id,{count:domainDates[id].length,first:domainDates[id][0]??null,last:domainDates[id].at(-1)??null}])),commonDates:overallDates.filter(d=>sets.every(set=>set.has(d))),missingByDate:Object.fromEntries(result.api.historyDates.missingRegimeDates.map(d=>[d,domainIds.filter((id,i)=>!sets[i].has(d))]))};
  console.log('MARKET_REGIME_DOMAIN_COVERAGE '+JSON.stringify(result.api.domainHistory));
  console.log('MARKET_REGIME_HISTORY_DATES '+JSON.stringify(result.api.historyDates));
  assert.equal(response.status,200,'Production market-score API HTTP 200');
  assert.equal(contract.ok,true,'Production market-score contract: '+contract.errors.join(','));

  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});

  for(const viewport of viewports){
   const context=await browser.newContext({
    viewport:{width:viewport.width,height:viewport.height},
    locale:'ko-KR',
    timezoneId:'Asia/Seoul',
    serviceWorkers:'block',
    hasTouch:viewport.hasTouch,
    isMobile:viewport.isMobile
   });
   try{
    const page=await context.newPage();
    const pageErrors=[];
    page.on('pageerror',error=>pageErrors.push(error.message));
    await page.route('**/*',route=>{
     const request=route.request();
     if(!['GET','HEAD'].includes(request.method()))return route.abort();
     return new URL(request.url()).origin===origin?route.continue():route.abort();
    });
    const marketResponse=page.waitForResponse(response=>
     new URL(response.url()).origin===origin&&
     new URL(response.url()).pathname==='/api/market-score'&&
     response.request().method()==='GET',
     {timeout:60000}
    );
    const [document,feed]=await Promise.all([
     page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:60000}),
     marketResponse
    ]);
    assert.equal(document?.status(),200,'Production homepage HTTP 200');
    assert.equal(feed.status(),200,'dashboard market-score API HTTP 200');
    const dashboardBody=parseMarketScoreResponse(await feed.text(),feed.headers()['content-type']??'');
    const dashboardContract=inspectMarketScore(dashboardBody);
    assert.equal(dashboardContract.ok,true,'dashboard API contract: '+JSON.stringify({
     errors:dashboardContract.errors,diagnostics:dashboardContract.diagnostics
    }));
    assert.deepEqual(dashboardContract.summary,contract.summary,'API and dashboard render the same regime payload');

    const intro=page.locator('#zg-about-intro-dialog');
    if(await intro.isVisible()){
     await intro.getByRole('button',{name:'닫기',exact:true}).click();
     await intro.waitFor({state:'hidden',timeout:10000});
    }
    const gauge=page.locator('.zg-composite-gauge');
    await gauge.waitFor({state:'visible',timeout:30000});
    const label=REGIME_LABELS[dashboardBody.marketRegime.current.displayState-1]+
     (dashboardBody.marketRegime.current.provisional?' (잠정)':'');
    const refinedLabel=gauge.locator('.zg-composite-gauge-regime');
    const stateLabel=await refinedLabel.count()?refinedLabel:gauge.locator('svg text').filter({hasText:label});
    await stateLabel.waitFor({state:'visible',timeout:30000});
    assert.equal((await stateLabel.textContent())?.trim(),label,'Production gauge displays API market regime');
    assert.equal(await gauge.locator('svg path[stroke-width="4"]').count(),16,'all 16 regime segments render');
    assert.equal(await gauge.locator('svg circle[r="4.5"]').count(),1,'current regime marker renders');

    const chart=page.locator('.zg-r55-summary-chart');
    await chart.locator('svg.recharts-surface').waitFor({state:'visible',timeout:30000});
    await chart.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>{
     const chart=document.querySelector('.zg-r55-summary-chart');
     const paths=['선행','후행'].map(name=>
      chart?.querySelector(`.recharts-area-curve[name="${name}"]`)
     );
     return paths.every(path=>{
      if(!path)return false;
      try{return path.getTotalLength()>0;}catch{return false;}
     })&&Boolean(chart?.querySelector('.recharts-area-area[fill="#94a3b8"]'));
    },null,{timeout:20000});

    const metrics=await page.evaluate(()=>{
     const gauge=document.querySelector('.zg-composite-gauge');
     const svg=gauge?.querySelector('svg');
     const label=gauge?.querySelector('.zg-composite-gauge-regime')??svg?.querySelector('text');
     const neutral=gauge?.querySelector('.zg-composite-gauge-status');
     const chart=document.querySelector('.zg-r55-summary-chart');
     const rect=node=>{
      const box=node.getBoundingClientRect();
      return {left:box.left,right:box.right,top:box.top,bottom:box.bottom,width:box.width,height:box.height};
     };
     return {
      viewportWidth:innerWidth,
      documentWidth:document.documentElement.scrollWidth,
      gauge:gauge?rect(gauge):null,
      svg:svg?rect(svg):null,
      label:label?rect(label):null,
      chart:chart?.querySelector('svg.recharts-surface')?rect(chart.querySelector('svg.recharts-surface')):null,
      regimeFont:label?getComputedStyle(label).fontSize:null,
      neutralFont:neutral?getComputedStyle(neutral).fontSize:null,
      refined:label?.classList.contains('zg-composite-gauge-regime')??false
     };
    });
    assert.equal(metrics.viewportWidth,viewport.width,'tested viewport width');
    assert(metrics.documentWidth<=viewport.width+2,viewport.width+'px viewport has no horizontal overflow');
    assert(metrics.gauge&&metrics.svg&&metrics.label&&metrics.chart,'gauge and chart have layout boxes');
    assert(metrics.chart.width>0&&metrics.chart.height>0,'chart has nonzero dimensions');
    if(metrics.refined)assert.equal(metrics.regimeFont,metrics.neutralFont,'regime and neutral typography match');
    assert(metrics.label.width>0&&metrics.label.height>0,viewport.width+'px regime label is visible');
    assert(metrics.label.left>=metrics.svg.left-1&&metrics.label.right<=metrics.svg.right+1,
     viewport.width+'px regime label fits within gauge SVG');
    assert(metrics.label.bottom<=metrics.svg.bottom+1,viewport.width+'px regime label is not clipped');

    assert.equal(metrics.refined,true,'refined production gauge required');
    const summary=page.locator('.zg-r55-summary');
    const scoreLabel=summary.locator('.zg-r55-summary-top');
    const currentLabel='종합 시장 점수 '+amplifyCompositeDisplayScore(dashboardBody.overall.score).toFixed(1)+'점';
    // Intro dismissal and scrolling may leave the emulated mouse over the plot.
    // Establish an uninspected baseline using a real pointer exit.
    await page.mouse.move(1,1);
    // Explicitly cross the chart boundary, including on touch-emulated contexts.
    const boundary=await chart.locator('svg.recharts-surface').boundingBox();
    assert(boundary,'chart boundary available');
    await page.mouse.move(boundary.x+boundary.width/2,boundary.y+boundary.height/2);
    await page.mouse.move(1,1);
    try{
     await page.waitForFunction(expected=>document.querySelector('.zg-r55-summary-top')?.getAttribute('aria-label')===expected,currentLabel,{timeout:20000});
    }catch(error){
     console.log('LIVE_INSPECTION_BASELINE_FAILED',viewport.width,JSON.stringify({expected:currentLabel,actual:await scoreLabel.getAttribute('aria-label'),boundary,tooltip:await chart.locator('.cnn-history-tooltip').count()}));
     throw error;
    }
    console.log('LIVE_INSPECTION_START',viewport.width,currentLabel);
    const plot=chart.locator('svg.recharts-surface clipPath rect').first();
    const box=await plot.evaluate(e=>{const m=e.getScreenCTM();const x=Number(e.getAttribute('x')),y=Number(e.getAttribute('y'));const a=new DOMPoint(x,y).matrixTransform(m),b=new DOMPoint(x+Number(e.getAttribute('width')),y+Number(e.getAttribute('height'))).matrixTransform(m);return {x:a.x,y:a.y,width:b.x-a.x,height:b.y-a.y};});
    assert(box.width>0&&box.height>0,'inspection plot geometry');
    const x=box.x+box.width*.68,y=box.y+box.height*.5;
    if(viewport.hasTouch){
     const cdp=await context.newCDPSession(page);
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-3,y}]});
     await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});
     await page.waitForFunction(current=>document.querySelector('.zg-r55-summary-top').getAttribute('aria-label')!==current,currentLabel);
     console.log('LIVE_INSPECTION_HELD',viewport.width,await scoreLabel.getAttribute('aria-label'));
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     await cdp.detach();
    }else{
     await page.mouse.move(x,y);
     await page.waitForFunction(current=>document.querySelector('.zg-r55-summary-top').getAttribute('aria-label')!==current,currentLabel);
     const inspected=await chart.locator('.cnn-history-tooltip strong').first().textContent();
     assert.equal(await scoreLabel.getAttribute('aria-label'),'종합 시장 점수 '+inspected+'점','live gauge matches tooltip');
     await page.mouse.move(1,1);
    }
    try{await page.waitForFunction(current=>document.querySelector('.zg-r55-summary-top').getAttribute('aria-label')===current,currentLabel);}
    catch(error){console.log('LIVE_INSPECTION_RESTORE_FAILED',viewport.width,JSON.stringify({expected:currentLabel,actual:await scoreLabel.getAttribute('aria-label')}));throw error;}
    metrics.inspection=viewport.hasTouch?'touch':'mouse';
    console.log('LIVE_COMPOSITE_GAUGE_INSPECTION',viewport.width,metrics.inspection,'PASS');

    await page.locator('.zg-r55-summary').screenshot({
     path:artifactDirectory+'/'+viewport.width+'.png',
     timeout:20000
    });
    assert.deepEqual(pageErrors,[],'Production page has no uncaught JavaScript errors');
    result.viewports.push({...metrics,screenshot:viewport.width+'.png'});
   }finally{
    await context.close();
   }
  }
  result.pass=true;
 }finally{
  if(browser)await browser.close();
  result.completedAt=new Date().toISOString();
  await writeFile(artifactDirectory+'/result.json',JSON.stringify(result,null,2));
  console.log('MARKET_REGIME_2525_PRODUCTION_READONLY '+JSON.stringify(result));
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run();
