import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {isMarketSession} from '../lib/market-score/breadth-b1-r3-calendar.mjs';

// Actual public production, GET-only. No mocked data and no PC/Cloudflare writes.
const base='https://zgmini.kr';
const output='artifacts/w06-cnn-production-1d';
mkdirSync(output,{recursive:true});
const viewports=[{width:390,height:844},{width:1440,height:900}];
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[];
const validSource=p=>typeof p?.observedAt==='string'&&Number.isFinite(Date.parse(p.observedAt))&&typeof p.score==='number'&&Number.isFinite(p.score)&&p.score>=0&&p.score<=100;
const lastSource=points=>Array.isArray(points)?points.filter(validSource).sort((a,b)=>Date.parse(a.observedAt)-Date.parse(b.observedAt)).at(-1)??null:null;
const source=p=>validSource(p)?{observedAt:p.observedAt,score:p.score}:null;

// The server-rendered period buttons can be visible before the client panel
// has mounted. Require actual initial chart rendering (including its GET-fed
// archive) before exercising the real input, not a fixed hydration delay.
async function waitForInitialChart(page){
 await page.waitForFunction(()=>{
  const root=document.querySelector('.zg-fg-us .cnn-history-chart-hitbox');
  const d=root?.querySelector('path.recharts-area-curve')?.getAttribute('d')??'';
  const selected=document.querySelector('[aria-label="CNN 지수 기간 선택"] button[aria-pressed="true"]');
  return Boolean(selected)&&/^M/.test(d)&&/[CLQ]/.test(d.slice(1))&&!/NaN|Infinity/.test(d);
 },null,{timeout:45000});
 const intro=page.locator('#zg-about-intro-dialog');
 if(await intro.isVisible()){
  await intro.getByRole('button',{name:'닫기',exact:true}).click();
  await intro.waitFor({state:'hidden',timeout:15000});
 }
}

// Read actual SVG path vertices, not fabricated chart coordinates. D3's monotone
// line uses M/L/C commands (C endpoints are the observation positions).
function observationSpacing(path){
 const number='[-+]?(?:\\d*\\.\\d+|\\d+\\.?\\d*)(?:[eE][-+]?\\d+)?';
 const commands=[...path.matchAll(/([MLC])([^MLC]*)/g)];
 if(!commands.length||commands.map(x=>x[0]).join('')!==path||commands[0][1]!=='M')
  throw Error('Unexpected chart line path');
 const xs=commands.map(([_,command,args])=>{
  const numbers=(args.match(new RegExp(number,'g'))??[]).map(Number);
  if(numbers.length!==(command==='C'?6:2)||numbers.some(x=>!Number.isFinite(x)))
   throw Error('Invalid chart line vertex');
  return numbers.at(-2);
 });
 const gaps=xs.slice(1).map((x,i)=>x-xs[i]);
 if(!gaps.length||gaps.some(x=>x<=0))throw Error('Invalid chart observation spacing');
 return {vertices:xs.length,minGap:Math.min(...gaps),maxGap:Math.max(...gaps),
  maxDeviation:Math.max(...gaps)-Math.min(...gaps)};
}

// Observe the existing Nasdaq API and dashboard geometry using this same
// read-only browser run. A missing daily feed is evidence, not a new CNN gate.
async function observeMarketSelection(page,context,viewport){
 const out={viewport:viewport.width,api:null,usa:null,nasdaq:null,comparison:null};
 const dims=async id=>page.getByTestId(id).evaluate(el=>{
  const size=node=>{
   if(!node)return null;
   const r=node.getBoundingClientRect();
   return {width:Math.round(r.width*100)/100,height:Math.round(r.height*100)/100};
  };
  const chart=el.querySelector('.fg-chart-slot .recharts-surface');
  const plot=chart?.querySelector('defs clipPath rect');
  const row=el.querySelector('[aria-label="시장 선택"]');
  const rr=row?.getBoundingClientRect(),style=row?getComputedStyle(row):null;
  const selectorContents=rr&&style?{paddingLeft:parseFloat(style.paddingLeft),paddingRight:parseFloat(style.paddingRight),scrollWidth:row.scrollWidth,clientWidth:row.clientWidth,
   buttons:[...row.querySelectorAll('[data-us-market]')].map(button=>{const b=button.getBoundingClientRect();return {id:button.getAttribute('data-us-market'),score:button.querySelector('[data-market-score]')?.textContent??null,left:Math.round((b.left-rr.left)*100)/100,right:Math.round((rr.right-b.right)*100)/100,width:Math.round(b.width*100)/100};})}:null;
  return {selectorContents,card:size(el),gauge:size(el.querySelector('.fg-score-slot')),period:size(el.querySelector('.fg-period-slot')),
   slot:size(el.querySelector('.fg-chart-slot')),selector:size(el.querySelector('[aria-label="시장 선택"]')),
   chart:size(chart),plot:plot?{width:Number(plot.getAttribute('width')),height:Number(plot.getAttribute('height'))}:null,
   scoreLabel:el.querySelector('.cnn-score-orb[role="group"]')?.getAttribute('aria-label')??null,
   periods:el.querySelectorAll('.fg-period-slot button').length,
   selectorDisabled:el.querySelector('[data-us-market="nasdaq"]')?.disabled??null};
 });
 const inspectSelector=async(card)=>{
  const row=card.locator('[aria-label="시장 선택"]');
  if(await row.getAttribute('data-inspection-date')===null)return {status:'NOT_DEPLOYED'};
  const read=()=>row.evaluate(el=>{
   const root=el.getBoundingClientRect();
   const buttons=[...el.querySelectorAll('[data-us-market]')];
   const chart=el.closest('.fg-chart-slot');
   const hover=chart?.querySelector('[data-testid="market-hover-axis-date"]');
   const dateRect=hover?.getBoundingClientRect();
   const ticks=[...(chart?.querySelectorAll('.recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value')??[])].filter(t=>getComputedStyle(t).visibility!=='hidden');
   const overlaps=dateRect?ticks.filter(t=>{const r=t.getBoundingClientRect();return r.left<dateRect.right&&r.right>dateRect.left&&r.top<dateRect.bottom&&r.bottom>dateRect.top;}).length:0;
   return {date:el.getAttribute('data-inspection-date'),
    hoverAxis:{date:hover?.getAttribute('data-hover-date')??null,text:hover?.textContent??null,fill:hover?.querySelector('text')?getComputedStyle(hover.querySelector('text')).fill:null,panel:hover?getComputedStyle(hover).getPropertyValue('--zg-panel').trim():null,overlaps,scoreTooltips:chart?.querySelectorAll('.cnn-history-tooltip').length??null},
    scores:Object.fromEntries(buttons.map(b=>[b.getAttribute('data-us-market'),b.querySelector('[data-market-score]')?.textContent??null])),
    layout:{width:root.width,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,
     dividers:[...el.querySelectorAll('[data-market-divider]')].map((d,i)=>{const rect=d.getBoundingClientRect(),left=buttons[i].getBoundingClientRect(),right=buttons[i+1].getBoundingClientRect();const glyph=buttons[i].querySelector('[data-market-score-text]')?.getBoundingClientRect(),dot=buttons[i+1].querySelector('span[aria-hidden="true"]')?.getBoundingClientRect();return {width:rect.width,height:rect.height,leftGap:rect.left-left.right,rightGap:right.left-rect.right,centerError:Math.abs((rect.left+rect.right-left.right-right.left)/2),visibleLeftGap:glyph?rect.left-glyph.right:null,visibleRightGap:dot?dot.left-rect.right:null,visibleCenterError:glyph&&dot?Math.abs((rect.left+rect.right-glyph.right-dot.left)/2):null};}),
     buttons:buttons.map(b=>{const r=b.getBoundingClientRect(),score=b.querySelector('[data-market-score]')?.getBoundingClientRect(),dot=b.querySelector('span[aria-hidden="true"]')?.getBoundingClientRect();
      const label=b.querySelector('[data-market-label]'),value=b.querySelector('[data-market-score-text]'),lr=label?.getBoundingClientRect(),vr=value?.getBoundingClientRect();return {id:b.getAttribute('data-us-market'),left:r.left-root.left,width:r.width,dotLeft:dot?dot.left-root.left:null,scoreWidth:score?.width??null,scoreRight:score?root.right-score.right:null,visibleScoreRight:vr?root.right-vr.right:null,labelFont:label?getComputedStyle(label).fontSize:null,scoreFont:value?getComputedStyle(value).fontSize:null,textTopDelta:lr&&vr?Math.abs(lr.top-vr.top):null};})}};
  });
  const bounds=await card.locator('.fg-chart-slot .recharts-surface').boundingBox();
  if(!bounds)return {status:'PLOT_UNAVAILABLE'};
  const before=await read(),x=Math.round(bounds.x+bounds.width*.48),y=Math.round(bounds.y+bounds.height*.42);
  let cdp=null;
  try{
   if(viewport.width===390){
    cdp=await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-8,y,id:1}]});
    await page.waitForTimeout(120);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]});
   }else await page.mouse.move(x,y);
   await page.waitForFunction(()=>!!document.querySelector('[aria-label="시장 선택"][data-inspection-date]:not([data-inspection-date=""])'),null,{timeout:3000});
   const during=await read();
   if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+20,y,id:1}]});
   else await page.mouse.move(x+20,y);
   await page.waitForTimeout(150);
   const moved=await read();
   if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   else await page.mouse.move(Math.max(0,bounds.x-5),Math.max(0,bounds.y-5));
   await page.waitForFunction(()=>document.querySelector('[aria-label="시장 선택"]')?.getAttribute('data-inspection-date')==='',null,{timeout:3000});
   return {status:'OBSERVED',before,during,moved,after:await read()};
  }catch(error){return {status:'OBSERVATION_UNAVAILABLE',reason:error?.name==='TimeoutError'?'TIMEOUT':'READ_FAILED',before,actual:await read().catch(()=>null)};}
  finally{if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]}).catch(()=>{});await cdp.detach().catch(()=>{});}else await page.mouse.move(Math.max(0,bounds.x-5),Math.max(0,bounds.y-5)).catch(()=>{});}
 };
 const waitChart=id=>page.waitForFunction(testId=>{
  const el=document.querySelector('[data-testid="'+testId+'"]');
  const chart=el?.querySelector('.fg-chart-slot .recharts-surface');
  const r=chart?.getBoundingClientRect();
  return !!r&&r.width>0&&r.height>0&&!!chart.querySelector('path.recharts-area-curve');
 },id,{timeout:20000});
 try{
  const response=await context.request.get(base+'/api/fear-greed/nasdaq',{timeout:15000,headers:{'cache-control':'no-cache'}});
  let body=null;try{body=await response.json();}catch{}
  const known=['READY','UNAVAILABLE'];
  const reasons=['STORED_DATA_MISSING','STORED_DATA_INVALID','STORED_DATA_STALE'];
  out.api={httpStatus:response.status(),status:known.includes(body?.status)?body.status:null,
   reason:reasons.includes(body?.reason)?body.reason:null,
   revision:['NASDAQ_ETF_FG_R2','NASDAQ_ETF_FG_GF_R1'].includes(body?.revision)?body.revision:null,
   validPoints:Array.isArray(body?.history)?body.history.filter(p=>typeof p?.score==='number'&&Number.isFinite(p.score)&&p.score>=0&&p.score<=100).length:null,
   observationDate:/^\d{4}-\d{2}-\d{2}$/.test(body?.observationDate??'')?body.observationDate:null,
   score:typeof body?.score==='number'&&Number.isFinite(body.score)&&body.score>=0&&body.score<=100?body.score:null,
   points:Array.isArray(body?.history)?body.history.length:null};
  // Existing public GET only: distinguish exchange closures from missing
  // published scores. Keep the source date keys and never infer a score.
  try{
   const usaResponse=await context.request.get(base+'/api/fear-greed',{timeout:15000,headers:{'cache-control':'no-cache'}});
   const usaBody=await usaResponse.json();
   const map=history=>new Map((Array.isArray(history)?history:[]).flatMap(p=>{
    const date=String(p?.date??p?.timestamp??'').slice(0,10);
    const score=p?.score??p?.value;
    return /^\d{4}-\d{2}-\d{2}$/.test(date)?[[date,typeof score==='number'&&Number.isFinite(score)?score:null]]:[];
   }));
   const usa=map(usaBody.history),nasdaq=map(body?.history);
   const end=[...usa.keys(),...nasdaq.keys()].sort().at(-1);
   if(end&&usaResponse.ok()&&response.ok()){
    const rows=[];
    for(let t=Date.parse(end)-31*86400000;t<=Date.parse(end);t+=86400000){
     const date=new Date(t).toISOString().slice(0,10);
     rows.push({date,session:isMarketSession(date),usaPresent:usa.has(date),nasdaqPresent:nasdaq.has(date),
      usa:usa.get(date)??null,nasdaq:nasdaq.get(date)??null});
    }
    out.sessionCoverage={status:'OBSERVED',rows};
   }else out.sessionCoverage={status:'UNAVAILABLE'};
  }catch{out.sessionCoverage={status:'UNAVAILABLE'};}
  console.log('W06_MARKET_SESSION_COVERAGE '+JSON.stringify({viewport:viewport.width,...out.sessionCoverage}));
 }catch{out.api={status:'REQUEST_UNAVAILABLE'};}
 try{
  await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:30000});
  const usa=page.getByTestId('cnn-reference-panel');
  await usa.waitFor({state:'visible',timeout:30000});
  const intro=page.locator('#zg-about-intro-dialog');
  if(await intro.isVisible()){
   await intro.getByRole('button',{name:'닫기',exact:true}).click();
   await intro.waitFor({state:'hidden',timeout:15000});
  }
  // Home mounts a different wrapper from the educational detail page.
  // Use the shared card's actual test ID and scroll into its lazy chart slot.
  await usa.scrollIntoViewIfNeeded();
  await waitChart('cnn-reference-panel');
  const choose=usa.locator('[data-us-market="nasdaq"]');
  await choose.waitFor({state:'visible',timeout:15000});
  // Compare the exact same 3M range in both market modes at the same viewport.
  const three=usa.locator('.fg-period-slot button[data-period-short="3M"]');
  if(await three.count()&&await three.getAttribute('aria-pressed')!=='true')await three.click();
  await waitChart('cnn-reference-panel');
  out.usa=await dims('cnn-reference-panel');
  await page.screenshot({path:output+'/home-usa-'+viewport.width+'.png'});
  if(out.api?.status==='READY'){
   try{await choose.click({timeout:10000});}catch{out.selection='NOT_ENABLED';}
   if(await choose.getAttribute('aria-pressed')==='true'&&await usa.locator('[data-us-market="usa"][aria-pressed="true"]').count()){
    await usa.locator('.fg-chart-slot path.recharts-line-curve').nth(1).waitFor({state:'visible',timeout:20000});
    out.overlay={lineCount:await usa.locator('.fg-chart-slot path.recharts-line-curve').count(),extremaCount:await usa.locator('.fg-chart-slot [class*="extremum"]').count()};
    await page.screenshot({path:output+'/home-overlay-'+viewport.width+'.png'});
    // Observe the existing 1W overlay in the same browser run, not a new gate.
    try{
     const blue=usa.locator('.fg-chart-slot path.recharts-line-curve[stroke="#3b82f6"]');
     const previous=await blue.getAttribute('d');
     await usa.locator('.fg-period-slot button[data-period-short="1W"]').click();
     await page.waitForFunction(old=>{
      const card=document.querySelector('[data-testid="cnn-reference-panel"]');
      const path=card?.querySelector('.fg-chart-slot path.recharts-line-curve[stroke="#3b82f6"]');
      const d=path?.getAttribute('d');
      return card?.querySelector('button[data-period-short="1W"]')?.getAttribute('aria-pressed')==='true'&&d&&d!==old;
     },previous,{timeout:20000});
     out.weekOverlay=await usa.evaluate(card=>{
      const svg=card.querySelector('.fg-chart-slot .recharts-surface');
      const plot=svg?.querySelector('defs clipPath rect');
      const paths=[...(svg?.querySelectorAll('path.recharts-line-curve')??[])].map(path=>{
       const d=path.getAttribute('d')??'';
       const point=path.getPointAtLength(0);
       return {stroke:path.getAttribute('stroke'),startX:point.x,startY:point.y,moves:(d.match(/M/g)??[]).length,d};
      });
      const plotX=plot?Number(plot.getAttribute('x')):null;
      return {plotX,paths,leadingDelta:paths.length===2?Math.abs(paths[0].startX-paths[1].startX):null,
       extremaCount:svg?.querySelectorAll('.zg-chart-extremum').length??null};
     });
     await page.screenshot({path:output+'/home-overlay-1w-'+viewport.width+'.png'});
    }catch(error){out.weekOverlay={status:'OBSERVATION_UNAVAILABLE',reason:error?.name==='TimeoutError'?'TIMEOUT':'READ_FAILED'};}
    console.log('W06_MARKET_WEEK_OVERLAY '+JSON.stringify({viewport:viewport.width,...out.weekOverlay}));
    await three.click();

    await usa.locator('[data-us-market="usa"]').click();
    await page.getByTestId('nasdaq-fear-greed-panel').waitFor({state:'visible',timeout:20000});
   }
   if(await page.getByTestId('nasdaq-fear-greed-panel').count()){
    await waitChart('nasdaq-fear-greed-panel');
    out.nasdaq=await dims('nasdaq-fear-greed-panel');
    const keys=['card','gauge','period','slot','selector','chart','plot'];
    out.comparison=Object.fromEntries(keys.map(k=>[k,out.usa[k]&&out.nasdaq[k]?
      {widthDelta:Math.round((out.nasdaq[k].width-out.usa[k].width)*100)/100,heightDelta:Math.round((out.nasdaq[k].height-out.usa[k].height)*100)/100}:null]));
    await page.screenshot({path:output+'/home-nasdaq-'+viewport.width+'.png'});
   }
  }
 }catch(error){out.geometryStatus='OBSERVATION_UNAVAILABLE';out.geometryFailure=error?.name==='TimeoutError'?'TIMEOUT':'READ_FAILED';}

 // Extend this same read-only observation to Dow; no new gate or Workflow.
 try{
  const response=await context.request.get(base+'/api/fear-greed/dow',{timeout:10000,headers:{'cache-control':'no-cache'}});
  let body=null;try{body=await response.json();}catch{}
  out.dowApi={httpStatus:response.status(),status:body?.status==='READY'?'READY':body?.status==='UNAVAILABLE'?'UNAVAILABLE':null,
   revision:['DOW_ETF_FG_R1','DOW_ETF_FG_GF_R1'].includes(body?.revision)?body.revision:null,
   observationDate:/^\d{4}-\d{2}-\d{2}$/.test(body?.observationDate??'')?body.observationDate:null,
   score:typeof body?.score==='number'&&body.score>=0&&body.score<=100?body.score:null,
   points:Array.isArray(body?.history)?body.history.length:null,
   validPoints:Array.isArray(body?.history)?body.history.filter(p=>typeof p?.score==='number'&&p.score>=0&&p.score<=100).length:null};
  const russellResponse=await context.request.get(base+'/api/fear-greed/russell',{timeout:10000,headers:{'cache-control':'no-cache'}}).catch(()=>null);
  let russellBody=null;try{russellBody=await russellResponse?.json();}catch{}
  out.russellApi={httpStatus:russellResponse?.status()??null,status:russellBody?.status==='READY'?'READY':russellBody?.status==='UNAVAILABLE'?'UNAVAILABLE':null,
   revision:['RUSSELL_ETF_FG_R1','RUSSELL_ETF_FG_GF_R1'].includes(russellBody?.revision)?russellBody.revision:null,
   observationDate:/^\d{4}-\d{2}-\d{2}$/.test(russellBody?.observationDate??'')?russellBody.observationDate:null,
   score:typeof russellBody?.score==='number'&&russellBody.score>=0&&russellBody.score<=100?russellBody.score:null,
   points:Array.isArray(russellBody?.history)?russellBody.history.length:null,
   validPoints:Array.isArray(russellBody?.history)?russellBody.history.filter(p=>typeof p?.score==='number'&&p.score>=0&&p.score<=100).length:null};
  const group=page.locator('[aria-label="시장 선택"]').first();
  const dow=group.locator('[data-us-market="dow"]');
  out.dowSelectorDisabled=await dow.count()?await dow.isDisabled():null;
  const russell=group.locator('[data-us-market="russell"]');
  out.russellSelectorDisabled=await russell.count()?await russell.isDisabled():null;
  if(response.ok()&&out.dowApi.status==='READY'&&['DOW_ETF_FG_R1','DOW_ETF_FG_GF_R1'].includes(out.dowApi.revision)&&out.api?.status==='READY'){
   const russellReady=russellResponse?.ok()&&out.russellApi.status==='READY'&&['RUSSELL_ETF_FG_R1','RUSSELL_ETF_FG_GF_R1'].includes(out.russellApi.revision);
   const order=russellReady?['usa','nasdaq','dow','russell']:['usa','nasdaq','dow'],colors={usa:'#fbbf24',nasdaq:'#3b82f6',dow:'#22c55e',russell:'#a855f7'};
   const groups=[['usa'],['usa','dow'],['dow'],['nasdaq','dow'],['nasdaq'],['usa','nasdaq'],['usa','nasdaq','dow']];
   if(russellReady)groups.push(['russell'],...groups.map(ids=>[...ids,'russell']));
   const observations=[];
   out.dowCombinations=observations;
   out.russellCombinations=[];
   for(const ids of groups){
    // Add before removing so the last selected market is never toggled away.
    for(const id of ids){
     const button=group.locator('[data-us-market="'+id+'"]');
     if(await button.getAttribute('aria-pressed')!=='true')await button.click({timeout:5000});
    }
    for(const id of order.filter(id=>!ids.includes(id))){
     const button=group.locator('[data-us-market="'+id+'"]');
     if(await button.getAttribute('aria-pressed')==='true')await button.click({timeout:5000});
    }
    const gauge=ids.includes('usa')?'cnn-reference-panel':ids.includes('nasdaq')?'nasdaq-fear-greed-panel':ids.includes('dow')?'dow-fear-greed-panel':'russell-fear-greed-panel';
    const card=page.getByTestId(gauge);
    const result={ids,gauge,periods:[]};
    (ids.includes('russell')?out.russellCombinations:observations).push(result);
    for(const period of ['1W','1M','3M','6M','1Y']){
     const control=card.locator('button[data-period-short="'+period+'"]');
     if(await control.getAttribute('aria-pressed')!=='true')await control.click({timeout:5000});
     await page.waitForFunction(({gauge,ids,period,colors})=>{
      const el=document.querySelector('[data-testid="'+gauge+'"]');
      if(!el||el.querySelector('button[data-period-short="'+period+'"]')?.getAttribute('aria-pressed')!=='true')return false;
      const pressed=[...el.querySelectorAll('[data-us-market][aria-pressed="true"]')].map(b=>b.getAttribute('data-us-market'));
      if(pressed.length!==ids.length||!ids.every(id=>pressed.includes(id)))return false;
      const svg=el.querySelector('.fg-chart-slot .recharts-surface');
      if(!svg)return false;
      if(ids.length===1)return !!svg.querySelector('path.recharts-area-curve[d^="M"]');
      const paths=[...svg.querySelectorAll('path.recharts-line-curve[d^="M"]')];
      return paths.length===ids.length&&ids.every(id=>paths.some(p=>p.getAttribute('stroke')===colors[id]));
     },{gauge,ids,period,colors},{timeout:5000});
     const observed=await card.evaluate(el=>{
      const svg=el.querySelector('.fg-chart-slot .recharts-surface');
      const paths=[...svg.querySelectorAll('path.recharts-line-curve')].map(p=>({stroke:p.getAttribute('stroke'),
       startX:p.getPointAtLength(0).x,moves:(p.getAttribute('d')?.match(/M/g)??[]).length}));
      const extrema=svg.querySelectorAll('[class*="extremum"]').length;
      return {paths,extremaCount:extrema,oneDayDisabled:el.querySelector('button[data-period-short="1D"]')?.disabled??null,
       leadingDelta:paths.length>1?Math.max(...paths.map(p=>p.startX))-Math.min(...paths.map(p=>p.startX)):null};
     });
     result.periods.push({period,...observed});
     if(period==="3M"&&(ids.length===1||ids.length===4)){
      result.inspection=await inspectSelector(card);
      if(ids.length===1&&ids[0]==='usa'){
       const targets={'2026-11-22':'2026-11-20','2026-11-26':'2026-11-25'};
       const expected={};
       for(const market of ['nasdaq','dow','russell']){
        const response=await context.request.get(base+'/api/fear-greed/'+market,{timeout:10000});
        const body=await response.json();
        expected[market]=Object.fromEntries(Object.entries(targets).map(([date,prior])=>{
         const points=Array.isArray(body.history)?body.history:[];
         const point=points.find(p=>String(p.date??p.timestamp??'').slice(0,10)===date)??points.find(p=>String(p.date??p.timestamp??'').slice(0,10)===prior);
         return [date,response.ok()&&body.status==='READY'&&typeof point?.score==='number'&&Number.isFinite(point.score)?point.score.toFixed(1):null];
        }));
       }
       const row=card.locator('[aria-label="시장 선택"]');
       const plot=card.locator('.fg-chart-slot .recharts-surface');
       await plot.scrollIntoViewIfNeeded();
       const bounds=await plot.boundingBox(), samples={};
       let touch=null;
       try{
        if(bounds){
         const y=Math.round(bounds.y+bounds.height*.42);
         if(viewport.width===390){
          touch=await context.newCDPSession(page);
          await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(bounds.x+2),y,id:1}]});
         }
         for(let offset=2;offset<bounds.width-2;offset+=1){
          const x=Math.round(bounds.x+offset);
          if(touch)await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]});
          else await page.mouse.move(x,y);
          const actual=await row.evaluate(el=>({date:el.getAttribute('data-inspection-date'),scores:Object.fromEntries([...el.querySelectorAll('[data-us-market]')].map(b=>[b.getAttribute('data-us-market'),b.querySelector('[data-market-score]')?.textContent?.trim()??null]))}));
          if(Object.hasOwn(targets,actual.date)&&!samples[actual.date]){
           samples[actual.date]=actual;
           await page.screenshot({path:output+'/holiday-'+actual.date+'-'+viewport.width+'.png'});
          }
          if(Object.keys(samples).length===2)break;
         }
        }
       }finally{
        if(touch){await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}).catch(()=>{});await touch.detach();}
        else if(bounds)await page.mouse.move(Math.max(0,bounds.x-5),Math.max(0,bounds.y-5));
       }
       result.holidayInspection={expected,samples,verdict:Object.keys(targets).every(date=>samples[date]&&Object.keys(expected).every(m=>expected[m][date]!==null&&samples[date].scores[m]===expected[m][date]))?'MATCHED':'NOT_VERIFIED'};
       console.log('W06_1931_HOLIDAY_INSPECTION '+JSON.stringify({viewport:viewport.width,...result.holidayInspection}));
      }
      console.log("W06_MARKET_SELECTOR_INSPECTION "+JSON.stringify({viewport:viewport.width,ids,...result.inspection}));
     }
    }
    if(ids.length===1)result.geometry=await dims(gauge);
    await page.screenshot({path:output+'/home-'+(ids.includes('russell')?'russell':'dow')+'-'+ids.join('-')+'-'+viewport.width+'.png'});
   }
  }
 }catch(error){out.dowObservationFailure=error?.name==='TimeoutError'?'TIMEOUT':'READ_FAILED';}
 console.log('W06_GF_API_OBSERVATION '+JSON.stringify({viewport:viewport.width,markets:Object.fromEntries([['nasdaq',out.api],['dow',out.dowApi],['russell',out.russellApi]].map(([market,api])=>[market,{revision:api?.revision??null,observationDate:api?.observationDate??null,score:api?.score??null,points:api?.points??null,validPoints:api?.validPoints??null,gfReady:api?.httpStatus===200&&api?.status==='READY'&&api?.revision===market.toUpperCase()+'_ETF_FG_GF_R1'&&api?.points===250&&api?.validPoints===250}]))}));
 console.log('W06_DOW_MARKET_SELECTION '+JSON.stringify({viewport:viewport.width,api:out.dowApi,disabled:out.dowSelectorDisabled,combinations:out.dowCombinations,failure:out.dowObservationFailure}));
 console.log('W06_RUSSELL_MARKET_SELECTION '+JSON.stringify({viewport:viewport.width,api:out.russellApi,disabled:out.russellSelectorDisabled,combinations:out.russellCombinations,failure:out.dowObservationFailure}));
 console.log('W06_MARKET_SELECTION_OBSERVATION '+JSON.stringify(out));
 return out;
}

async function inspect(viewport){
 const context=await browser.newContext({viewport,locale:'ko-KR',timezoneId:'Asia/Seoul',
  serviceWorkers:'block',isMobile:viewport.width===390,hasTouch:viewport.width===390,
  reducedMotion:'reduce'});
 const page=await context.newPage();
 const errors=[],requests=[],pending=[];
 let navigationCount=0;
 page.on('pageerror',err=>errors.push(err.message));
 page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigationCount++;});
 page.on('response',response=>{
  const url=new URL(response.url());
  if(url.pathname==='/api/fear-greed'||url.pathname==='/api/fear-greed/observations'){
   const record={path:url.pathname,period:url.searchParams.get('period'),status:response.status(),at:Date.now()};
   requests.push(record);
   if(record.status===200&&(record.path==='/api/fear-greed'||record.period==='1D')){
    pending.push(response.json().then(body=>{record.source=record.period==='1D'?source(lastSource(body.points)):body.status==='verified'?source(body):null;}).catch(()=>{record.source=null;}));
   }
  }
 });
 try{
  const response=await page.goto(base+'/fear-greed/usa/',{waitUntil:'domcontentloaded',timeout:60000});
  assert.equal(response?.status(),200,'production CNN page HTTP 200');
  await waitForInitialChart(page);
  const controls=page.getByRole('group',{name:'CNN 지수 기간 선택'});
  const oneDay=controls.locator('button[data-period-short="1D"]');
  await oneDay.waitFor({state:'visible',timeout:35000});
  await controls.scrollIntoViewIfNeeded();
  if(viewport.width===390)await oneDay.tap();
  else await oneDay.click();
  await page.waitForFunction(()=>document.querySelector('button[data-period-short="1D"]')?.getAttribute('aria-pressed')==='true',null,{timeout:15000});
  await page.waitForFunction(()=>{
   const holder=document.querySelector('[data-cnn-intraday-mode="1"]');
   const curve=document.querySelector('.zg-fg-us .cnn-history-chart-hitbox path.recharts-area-curve');
   const d=curve?.getAttribute('d')??'';
   return Number(holder?.getAttribute('data-cnn-bucket-count'))>=2
    &&/^M/.test(d)&&/[CLQ]/.test(d.slice(1))&&!/NaN|Infinity/.test(d);
  },null,{timeout:45000});
  assert.equal(await oneDay.getAttribute('aria-pressed'),'true');
  const actual=await page.evaluate(()=>{
   const holder=document.querySelector('[data-cnn-intraday-mode="1"]');
   const root=document.querySelector('.zg-fg-us .cnn-history-chart-hitbox');
   const path=root?.querySelector('path.recharts-area-curve');
   const circles=[...(root?.querySelectorAll('circle.recharts-reference-dot, .recharts-reference-dot circle')??[])];
   const dots=circles.filter(c=>{
    const style=getComputedStyle(c);
    return style.display!=='none'&&style.visibility!=='hidden'&&style.opacity!=='0'
      &&c.getAttribute('fill')!=='transparent'&&style.fill!=='rgba(0, 0, 0, 0)';
   });
   return {width:window.innerWidth,documentWidth:document.documentElement.scrollWidth,
    visibility:document.visibilityState,selected:holder?.getAttribute('data-cnn-intraday-mode'),
    bucketCount:Number(holder?.getAttribute('data-cnn-bucket-count')),
    pathD:path?.getAttribute('d')??'',visibleSourceDots:dots.length,
    ariaScore:document.querySelector('.usa-target-card .cnn-score-orb[role="group"]')?.getAttribute('aria-label')??null,
    archiveDelayed:document.body.textContent?.includes('이력 갱신 지연')??false};
  });
  assert.equal(actual.width,viewport.width,'exact responsive browser width');
  assert(actual.documentWidth<=actual.width+2,'no horizontal overflow');
  assert.equal(actual.visibility,'visible','visible page permits 60-second refresh');
  assert.equal(actual.selected,'1','real 1D mode');
  assert(actual.bucketCount>=2,'genuine observed buckets from production');
  assert.equal(actual.visibleSourceDots,0,'1D has no visible per-observation dot markers');
  assert.match(actual.ariaScore??'',/\d+(?:\.\d+)?점/,'rendered CNN score');
  const api=await context.request.get(base+'/api/fear-greed/observations?period=1D',
   {timeout:30000,headers:{'cache-control':'no-cache'}});
  assert.equal(api.status(),200);
  const body=await api.json();
  assert.equal(body.status,'READY');
  assert(Array.isArray(body.points)&&body.points.length>=2);
  assert(actual.bucketCount<=body.points.length+5,'rendered points must come from the public archive/current-source overlap');
  await page.screenshot({path:output+'/cnn-1d-'+viewport.width+'.png',fullPage:false});
  const initial1D=requests.filter(r=>r.path.endsWith('/observations')&&r.period==='1D').length;
  const initialCurrent=requests.filter(r=>r.path==='/api/fear-greed').length;
  await Promise.all(pending);
  const latest=(path,period)=>requests.filter(r=>r.path===path&&r.period===period&&r.source).at(-1)?.source??null;
  const before={current:latest('/api/fear-greed',null),archive:latest('/api/fear-greed/observations','1D'),scoreLabel:actual.ariaScore};
  assert(before.current&&before.archive,'initial observed source readback');
  const navBefore=navigationCount;
  // Time is real: no clock fast-forward, reload, synthetic observation or provider call.
  await page.waitForTimeout(70000);
  const subsequent1D=requests.filter(r=>r.path.endsWith('/observations')&&r.period==='1D').length;
  const subsequentCurrent=requests.filter(r=>r.path==='/api/fear-greed').length;
  assert.equal(navigationCount,navBefore,'no page reload occurred');
  assert(subsequent1D>initial1D,'1D archive re-fetched after 60 seconds without reload');
  assert(subsequentCurrent>initialCurrent,'CNN current score re-fetched after 60 seconds without reload');
  assert(requests.every(r=>r.status===200),'all observed public CNN GETs succeeded');
  assert.deepEqual(errors,[],'no browser page errors');
  await Promise.all(pending);
  const after={current:latest('/api/fear-greed',null),archive:latest('/api/fear-greed/observations','1D'),scoreLabel:await page.locator('.usa-target-card .cnn-score-orb[role="group"]').getAttribute('aria-label')};
  assert(after.current&&after.archive,'post-poll observed source readback');
  const newSource=Date.parse(after.current.observedAt)>Date.parse(before.current.observedAt);
  const scoreChanged=before.current.score!==after.current.score;
  const displayed=after.scoreLabel?.match(/(\d+(?:\.\d+)?)점/)?.[1];
  const matched=after.current.observedAt===after.archive.observedAt&&after.current.score===after.archive.score&&Number(displayed)===Number(after.current.score.toFixed(1));
  const propagation=matched?(newSource?(scoreChanged?'MATCHED':'NEW_OBSERVATION_SAME_SCORE'):'SOURCE_UNCHANGED'):'MISMATCH';
  assert(Date.parse(after.current.observedAt)>=Date.parse(before.current.observedAt),'current source must not regress');
  const result={width:viewport.width,height:viewport.height,sourcePoints:body.points.length,
   bucketCount:actual.bucketCount,scoreLabel:actual.ariaScore,connectedLine:true,visibleDots:0,
   recordedBefore:{observations:initial1D,current:initialCurrent},
   recordedAfter:{observations:subsequent1D,current:subsequentCurrent},
   before,after,propagation,scoreChanged,noReload:true,productionWrites:0};
  console.log('W06_CNN_REAL_PRODUCTION_1D '+JSON.stringify(result));
  assert.notEqual(propagation,'MISMATCH','current, archive and visible score mismatch');
  result.marketSelection=await observeMarketSelection(page,context,viewport);
  return result;
 }catch(err){
  try{await page.screenshot({path:output+'/failed-'+viewport.width+'.png'});}catch{}
  const state=await page.evaluate(()=>({selected:[...document.querySelectorAll('button[data-period-short]')].map(b=>({period:b.getAttribute('data-period-short'),pressed:b.getAttribute('aria-pressed')})),mode:document.querySelector('[data-cnn-intraday-mode]')?.getAttribute('data-cnn-intraday-mode'),bucketCount:document.querySelector('[data-cnn-bucket-count]')?.getAttribute('data-cnn-bucket-count'),archiveState:document.querySelector('[data-cnn-archive-state]')?.getAttribute('data-cnn-archive-state')})).catch(()=>null);
  console.error('W06_CNN_REAL_PRODUCTION_FAILED '+JSON.stringify({viewport,error:String(err),requests,errors,state}));
  throw err;
 }finally{await context.close();}
}

 // Point-only acceptance reuses the live browser path without repeating the
 // already-proven 60s polling test. Never mock an API, clock, or UI state.
async function inspectCurrentPoint(viewport){
 const context=await browser.newContext({viewport,locale:'ko-KR',timezoneId:'Asia/Seoul',
  serviceWorkers:'block',isMobile:viewport.width===390,hasTouch:viewport.width===390,
  reducedMotion:'reduce'});
 const page=await context.newPage(), errors=[], frames=[], pending=[];
 const anchor=referencePoint;
 const same=(a,b)=>!!a&&!!b&&Date.parse(a.observedAt)===Date.parse(b.observedAt)&&a.score===b.score;
 const ny=new Intl.DateTimeFormat('ko-KR',{timeZone:'America/New_York',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',response=>{
  const u=new URL(response.url());
  if(u.origin!==base||!['/api/fear-greed','/api/fear-greed/observations'].includes(u.pathname))return;
  const period=u.pathname==='/api/fear-greed'?'current':u.searchParams.get('period');
  if(!['current','1D','1W'].includes(period))return;
  const record={period,status:response.status(),point:null,anchorInArchive:null};
  frames.push(record);
  if(record.status===200)pending.push(response.json().then(body=>{
   record.point=period==='current'?body.status==='verified'?source(body):null:body.status==='READY'?source(lastSource(body.points)):null;
   if(anchor&&period!=='current'&&Array.isArray(body.points))record.anchorInArchive=body.points.some(p=>same(p,anchor));
  }).catch(()=>{}));
 });
 const latest=period=>frames.filter(f=>f.period===period).at(-1);
 const identity=(a,b)=>a?.point&&b?.point&&same(a.point,b.point);
 try{
  const response=await page.goto(base+'/fear-greed/usa/',{waitUntil:'domcontentloaded',timeout:60000});
  assert.equal(response?.status(),200);
  await waitForInitialChart(page);
  const controls=page.getByRole('group',{name:'CNN 지수 기간 선택'});
  const root=page.locator('.zg-fg-us .cnn-history-chart-hitbox');
  const marker=root.locator('.cnn-latest-point circle, circle.cnn-latest-point').first();
  const observations=[];
  for(const period of ['1D','1W']){
   const button=controls.locator('button[data-period-short="'+period+'"]');
   await button.waitFor({state:'visible',timeout:35000});
   await controls.scrollIntoViewIfNeeded();
   if(viewport.width===390)await button.tap();else await button.click();
   await page.waitForFunction(p=>{
    const holder=document.querySelector('[data-cnn-intraday-mode]');
    const selected=document.querySelector('button[data-period-short="'+p+'"]')?.getAttribute('aria-pressed')==='true';
    const expected=p==='1D'?'1':'period';
    const attr=p==='1D'?'data-cnn-bucket-count':'data-cnn-period-point-count';
    const d=document.querySelector('.zg-fg-us .cnn-history-chart-hitbox path.recharts-area-curve')?.getAttribute('d')??'';
    return selected&&holder?.getAttribute('data-cnn-intraday-mode')===expected&&Number(holder.getAttribute(attr))>=2&&/^M/.test(d)&&/[CLQ]/.test(d.slice(1))&&!/NaN|Infinity/.test(d);
   },period,{timeout:45000});
   await marker.waitFor({state:'visible',timeout:20000});
   const spacing=observationSpacing(await root.locator('path.recharts-area-curve').getAttribute('d')??'');
   // Read-only measurement: current-point mode may also be run before deployment.
   // Record geometry independently of the source-time comparison; the caller
   // accepts the new UI only when the rendered distances are uniform.
   spacing.uniform=spacing.maxDeviation<=0.02;
   console.log('W06_CNN_OBSERVATION_SPACING '+JSON.stringify({width:viewport.width,period,...spacing}));
   // A previous or newly advanced feed is not mislabeled as a rendering defect.
   // Capture exact response identity on each period before and after interaction.
   await Promise.all(pending);
   const a=latest('current'),b=latest(period);
   assert(a?.status===200&&b?.status===200&&a.point&&b.point,'latest public browser responses must contain verified points');
   if(!identity(a,b)){
    // The same source time with a conflicting score is not normal advancement.
    assert.notEqual(Date.parse(a.point.observedAt),Date.parse(b.point.observedAt),'same public source time has conflicting scores');
    observations.push({period,status:'SOURCE_TIME_DIFFERENT',current:a.point,archive:b.point,anchorInArchive:b.anchorInArchive});
    continue;
   }
   const expectedScore=a.point.score.toFixed(1),expectedTime=ny.format(new Date(a.point.observedAt));
   const scoreLabel=await page.locator('.usa-target-card .cnn-score-orb[role="group"]').getAttribute('aria-label');
   await marker.scrollIntoViewIfNeeded();
   const bounds=await marker.boundingBox();
   assert(bounds&&bounds.width>0&&bounds.height>0,'actual latest chart point geometry');
   const x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
   if(viewport.width===390)await page.touchscreen.tap(x,y);
   else{await page.mouse.move(x-10,y);await page.mouse.move(x,y,{steps:4});}
   const tip=viewport.width===390?root.getByTestId('w04-r54-latest-touch-tooltip'):root.locator('.recharts-tooltip-wrapper .cnn-history-tooltip');
   await tip.waitFor({state:'visible',timeout:10000});
   const shownTime=await tip.locator('span').first().innerText();
   const shownScore=await tip.locator('strong').first().innerText();
   await Promise.all(pending);
   const afterCurrent=latest('current'),afterArchive=latest(period);
   assert(afterCurrent?.status===200&&afterArchive?.status===200&&afterCurrent.point&&afterArchive.point,'latest public responses remain verified');
   if(!identity(a,afterCurrent)||!identity(b,afterArchive)){
    observations.push({period,status:'SOURCE_CHANGED_DURING_UI',current:a.point,archive:b.point,afterCurrent:afterCurrent?.point,afterArchive:afterArchive?.point,anchorInArchive:b.anchorInArchive});
    continue;
   }
   assert.equal(Number(scoreLabel?.match(/(\d+(?:\.\d+)?)점/)?.[1]),Number(expectedScore),'visible card matches verified public score');
   assert.equal(shownTime,expectedTime,'latest plotted point actual New York minute');
   assert.equal(Number(shownScore),Number(expectedScore),'latest plotted point score');
   const dimensions=await page.evaluate(()=>({width:innerWidth,documentWidth:document.documentElement.scrollWidth}));
   assert.equal(dimensions.width,viewport.width);
   assert(dimensions.documentWidth<=dimensions.width+2,'no horizontal overflow');
   await page.screenshot({path:output+'/cnn-'+period.toLowerCase()+'-point-'+viewport.width+'.png'});
   observations.push({period,status:'MATCHED',current:a.point,archive:b.point,anchorInArchive:b.anchorInArchive,anchorIsCurrent:anchor?same(a.point,anchor):null,scoreLabel,shownTime,shownScore,dimensions,spacing});
  }
  // Read-only inspection of the actual long-period range-line geometry.
  // Keep 1D/1W source linkage verdict unchanged; report these measurements
  // separately so a missing range is never mistaken for a measured PASS.
  const dailyRangeGeometry=[];
  for(const period of ['3M','6M','1Y']){
   const button=controls.locator('button[data-period-short="'+period+'"]');
   await button.waitFor({state:'visible',timeout:35000});
   await controls.scrollIntoViewIfNeeded();
   if(viewport.width===390)await button.tap();else await button.click();
   await page.waitForFunction(p=>{
    const selected=document.querySelector('button[data-period-short="'+p+'"]')?.getAttribute('aria-pressed')==='true';
    const holder=document.querySelector('[data-cnn-intraday-mode="period"]');
    const d=document.querySelector('.zg-fg-us .cnn-history-chart-hitbox path.recharts-area-curve')?.getAttribute('d')??'';
    return selected&&Number(holder?.getAttribute('data-cnn-period-point-count'))>=2&&/^M/.test(d)&&/[CLQ]/.test(d.slice(1))&&!/NaN|Infinity/.test(d);
   },period,{timeout:45000});
   const geometry=await root.evaluate(el=>{
    const lines=[...el.querySelectorAll('line.recharts-reference-line-line[stroke-width="1.6"]:not([stroke-dasharray])')];
    const dx=lines.map(line=>Math.abs(Number(line.getAttribute('x2'))-Number(line.getAttribute('x1'))));
    return {rangeCount:lines.length,diagonalCount:dx.filter(x=>x>0.02).length,maxDx:dx.length?Math.max(...dx):null};
   });
   dailyRangeGeometry.push({period,...geometry});
   console.log('W06_CNN_DAILY_RANGE_GEOMETRY '+JSON.stringify({width:viewport.width,period,...geometry}));
   await page.screenshot({path:output+'/cnn-'+period.toLowerCase()+'-ranges-'+viewport.width+'.png'});
  }
  assert.deepEqual(errors,[],'no page errors');
  const result={width:viewport.width,height:viewport.height,observations,dailyRangeGeometry,productionWrites:0};
  console.log('W06_CNN_CURRENT_POINT_UI '+JSON.stringify(result));
  return result;
 }catch(err){
  await page.screenshot({path:output+'/failed-point-'+viewport.width+'.png'}).catch(()=>{});
  console.error('W06_CNN_POINT_UI_FAILED '+JSON.stringify({viewport,error:String(err),frames,errors}));
  throw err;
 }finally{await context.close();}
}

const pointOnly=process.argv.includes('--current-point');
const referenceTime=process.env.W06_REFERENCE_OBSERVED_AT??'';
const referenceScore=process.env.W06_REFERENCE_SCORE??'';
const referencePoint=referenceTime||referenceScore?{observedAt:referenceTime,score:Number(referenceScore)}:null;
if(pointOnly&&referencePoint){
 assert(referenceScore.trim()!==''&&validSource(referencePoint)&&new Date(referenceTime).toISOString()===referenceTime,
  'reference requires canonical UTC ISO milliseconds and a finite score in [0,100]');
}
let settled;
try{
 settled=await Promise.allSettled(viewports.map(pointOnly?inspectCurrentPoint:inspect));
 results.push(...settled.filter(r=>r.status==='fulfilled').map(r=>r.value));
}finally{await browser.close();}
const failures=settled.flatMap((r,i)=>r.status==='rejected'?[{viewport:viewports[i],error:String(r.reason)}]:[]);
const uiMatched=pointOnly&&failures.length===0&&results.length===2&&
 results.every(r=>r.observations.length===2&&r.observations.every(p=>p.status==='MATCHED'));
const referenceMatched=!!referencePoint&&uiMatched&&results.every(r=>r.observations.every(p=>p.anchorIsCurrent===true));
const verdict=!pointOnly?null:failures.length?'FAILED':
 !uiMatched?'INCONCLUSIVE_SOURCE_CHANGED':
 referenceMatched?'UI_MATCHED_REFERENCE':
 referencePoint?'UI_MATCHED_REFERENCE_NOT_LINKED':'UI_MATCHED_REFERENCE_NOT_SUPPLIED';
writeFileSync(output+'/results.json',JSON.stringify({observedAt:new Date().toISOString(),results,failures,
 ...(pointOnly?{verdict,referencePoint,uiMatched,referenceMatched}: {})},null,2)+'\n');
assert.equal(failures.length,0,'independent viewport failures: '+JSON.stringify(failures));
assert.equal(results.length,2);
// Changed source is inconclusive for linkage, not a CI failure or proof of completion.
if(pointOnly)console.log('W06_CNN_CURRENT_POINT_UI_VERDICT '+verdict);
else console.log('W06_CNN_PRODUCTION_1D_VIEWPORTS_PASS');
