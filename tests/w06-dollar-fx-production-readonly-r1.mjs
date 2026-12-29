import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {economicDollarFxCalendarDisplayWindow,dollarFxExpectedObservation} from '../lib/economic-dollar-fx-calendar-display-r1.mjs';
import {verifiedEconomicDollarFxChart,isEconomicDollarFxChartCurrent} from '../lib/economic-dollar-fx-stored-display-r4.mjs';
import {liquidityStoredScoreComparisons} from '../worker/projection-builders/liquidity-stored-history.mjs';

// Fixed public production readback only; no mocked responses or operational writes.
const base='https://zgmini.kr', output='artifacts/w06-dollar-fx-production';
const labels=['1주','1개월','3개월','6개월','1년'];
const keys=['week','month','threeMonth','sixMonth','year'];
const dateLabel=d=>d.replaceAll('-','. ')+'.';
// Match the genuine visible date-axis readout; no synthetic responses or simulated data.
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
   const doc=await page.goto(base+'/economic-indicators/dollar-fx/',{waitUntil:'domcontentloaded',timeout:45000});
   assert.equal(doc?.status(),200);
   const response=await responsePromise;
   assert.equal(response.status(),200);
   const body=await response.json(),domain=body.domains?.find(d=>d.id==='dollarFx');
   assert.equal(body.status,'SUCCESS');assert.equal(domain?.status,'READY');
   const actual=verifiedEconomicDollarFxChart(domain,body.asOfDate,domain.score);
   const observed=actual.at(-1)?.date;
   assert.ok(observed);
   const evaluatedAt=Date.now();
   const displayDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date(evaluatedAt));
   const due=dollarFxExpectedObservation(displayDay,evaluatedAt);
   assert.equal(observed,due,'latest expected H10 observation');
   assert.equal(domain.observationDate,observed);
   const fed=await fetch('https://www.federalreserve.gov/releases/h10/current/',{redirect:'error',signal:AbortSignal.timeout(30000)});
   assert.equal(fed.status,200);
   const html=await fed.text();
   const rows=[...html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)].map(m=>[...m[0].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c=>c[1].replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()));
   const broad=rows.find(r=>r.some(c=>/^1\)\s*BROAD$/i.test(c)));
   assert.ok(broad,'official broad index row');
   const values=broad.slice(2).filter(v=>/^\d+\.\d+$/.test(v));
   assert.ok(values.length);
   assert.equal(Number(values.at(-1)),domain.indicators[0].value,'official latest index value');
   console.log('DOLLAR_FX_SOURCE_GUARD_READBACK '+JSON.stringify({width,observed,due,broad,score:domain.score}));
   const window=economicDollarFxCalendarDisplayWindow(domain,body.asOfDate,displayDay,false,evaluatedAt);
   assert.ok(window,'verified calendar window required');
   const intro=page.locator('#zg-about-intro-dialog');
   if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
   const header=page.locator('.fg-header-slot'),footer=page.locator('.fg-footer-slot');
   await header.getByText(dateLabel(body.asOfDate),{exact:true}).waitFor({timeout:30000});
   await footer.getByText('실제 관측일 '+dateLabel(observed),{exact:false}).waitFor({timeout:30000});
   const orb=page.locator('.fg-score-slot .cnn-score-orb');
   await page.waitForFunction(score=>document.querySelector('.fg-score-slot .cnn-score-orb')?.getAttribute('aria-label')?.includes(score+'점'),domain.score.toFixed(1));
   const history=(Array.isArray(domain.trend)?domain.trend:[]).map(p=>({label:p.label??p.date,value:p.value??p.score})).sort((a,b)=>a.label.localeCompare(b.label));
   const derived=liquidityStoredScoreComparisons(history,history.at(-1)?.label??'',domain.score);
   const usable=isEconomicDollarFxChartCurrent(actual,domain,body.asOfDate,domain.score);
   const expected=keys.map(k=>usable?delta(domain.scoreComparisons?.[k]??derived[k]):'—');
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
   // Inspect the actual SVG endpoint and the browser's pointer-driven hover date.
   const endpoint=await chart.evaluate(svg=>{
    const marker=svg.querySelector('.cnn-latest-point');
    const circle=marker?.tagName.toLowerCase()==='circle'?marker:marker?.querySelector('circle');
    const path=svg.querySelector('path.recharts-area-curve');
    const clip=svg.querySelector('defs clipPath rect');
    const surface=svg.getBoundingClientRect();
    const rect=circle?.getBoundingClientRect();
    const scale=surface.width/(svg.viewBox.baseVal.width||surface.width);
    const left=clip?Number(clip.getAttribute('x'))*scale:0;
    const plotWidth=clip?Number(clip.getAttribute('width'))*scale:surface.width;
    return {markerCount:svg.querySelectorAll('.cnn-latest-point').length,
      marker:rect?{x:rect.left+rect.width/2,y:rect.top+rect.height/2}:null,
      path:path?.getAttribute('d')??null,plotRight:surface.left+left+plotWidth,plotLeft:surface.left+left};
   });
   assert.equal(endpoint.markerCount,1,'one visible latest marker');
   assert.ok(endpoint.marker&&Number.isFinite(endpoint.marker.x)&&Number.isFinite(endpoint.marker.y),'latest marker geometry');
   assert.ok(Math.abs(endpoint.marker.x-endpoint.plotRight)<5,'latest marker must end at the current display day');
   assert.equal(window.displayPoints.at(-1)?.date,displayDay,'verified projected display endpoint');
   assert.equal(window.displayPoints.at(-1)?.score,domain.score,'display endpoint preserves measured score');
   assert.equal(window.points.at(-1)?.date,observed,'underlying observation remains unchanged');
   assert.ok(endpoint.path&&!/NaN|Infinity/.test(endpoint.path),'valid chart geometry');
   // Hover the actual projected end pixel, with browser mouse (not a mocked event).
   // On a one-year axis at 390px, two pixels span several sessions.
   // Inspect the actual endpoint pixel; offsetting by 2px reads an older day.
   await page.mouse.move(endpoint.marker.x,endpoint.marker.y);
   // This economic detail chart does not opt into axisDateOnly. Recharts therefore
   // exposes its real pointer inspection in .cnn-history-tooltip (not the date-axis hook).
   const tooltip=page.locator('.fg-chart-slot .cnn-history-tooltip').first();
   await tooltip.waitFor({state:'visible',timeout:10000});
   const renderedHover=(await tooltip.locator('span').first().innerText()).trim();
   const renderedScore=(await tooltip.locator('strong').first().innerText()).trim();
   console.log('DOLLAR_FX_ENDPOINT_HOVER '+JSON.stringify({width,displayDay,observed,marker:endpoint.marker,plotRight:endpoint.plotRight,renderedHover,renderedScore}));
   assert.equal(renderedHover,dateLabel(displayDay),'hover must refer to display end date');
   assert.equal(renderedScore,domain.score.toFixed(1),'hover must show unchanged stored score');
   const hover={date:renderedHover,score:renderedScore,marker:endpoint.marker,plotRight:endpoint.plotRight};
   const dimensions=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
   assert.ok(dimensions.scroll<=width+2);assert.deepEqual(errors,[]);
   const result={width,asOfDate:body.asOfDate,observed,score:domain.score,comparisons:expected,geometry,hover,dimensions,header:await header.innerText(),footer:await footer.innerText()};
   results.push(result);console.log('DOLLAR_FX_PRODUCTION_READBACK '+JSON.stringify(result));
   await page.screenshot({path:output+'/'+width+'.png',fullPage:true});
  }finally{await context.close();}
 }
}finally{await browser.close();writeFileSync(output+'/results.json',JSON.stringify(results,null,2)+'\n');}
assert.equal(results.length,2);
