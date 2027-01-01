import {compactMarketState} from '../lib/compact-market-state.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';

// Isolated UI fixture only. No source collection, D1, PC state or Production writes.
const base=process.env.CHAT_PREVIEW_URL??'http://127.0.0.1:5173';
const input=[
 {observedAt:'2026-11-23T00:00:55.676Z',score:35,asOfDate:'2026-11-23'},
 {observedAt:'2026-11-23T00:37:20.887Z',score:45.137344974152676,asOfDate:'2026-11-23'},
];
const rotationFixture=[35,36,37,38,39,...[63,65,71,81,65].flatMap((h,i)=>[h,45,44,43,42,41,[20,25,30,22,28][i],40,41,42,43,44])].map((score,i)=>({date:new Date(Date.UTC(2026,8,i+1)).toISOString().slice(0,10),score,status:'READY'}));
const collisionRotationFixture=[35,36,37,38,39,...[48,49,50,51,52].flatMap((h,i)=>[h,39,38,37,36,35,[20,25,30,22,28][i],34,35,36,37,38])].map((score,i)=>({date:new Date(Date.UTC(2026,8,i+1)).toISOString().slice(0,10),score,status:'READY'}));
const countryHistory=Array.from({length:100},(_,i)=>({date:new Date(Date.UTC(2026,10,23-99+i)).toISOString().slice(0,10),score:i===99?40:35+i%19}));
const modules=['inflation','employment','rates','credit','growth','consumption','earnings','liquidity','fundFlows','breadth','dollarFx','commodities'];
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const mode=process.env.ZG_VIEWPORT_MODE??'all';
const widths=mode==='economic-detail'?[539,540,543,570,599,600,1280]:mode==='mobile'?[320,375,390,430,540]:mode==='desktop'?[1280,1440]:[320,375,390,430,540,1280,1440];
const output='artifacts/dashboard-mobile-density'+(mode==='all'?'':'-'+mode);
mkdirSync(output,{recursive:true});
const results=[], failures=[];
try {
 for(const width of widths){
  const mobile=width<=540;
  const context=await browser.newContext({viewport:{width,height:900},locale:'ko-KR',timezoneId:'Asia/Seoul',hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  const page=await context.newPage();
  let activeRotationFixture=rotationFixture;
  let usaPreviousClose=38.5;
  await page.clock.setFixedTime(new Date('2026-11-23T01:00:00Z'));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try {
   await page.route('https://**',route=>route.abort());
   await page.route('**/api/**',route=>{
    const url=new URL(route.request().url());
    const body=url.pathname==='/api/sector-rotation'?{status:'READY',version:'SECTOR-ROTATION-R2-ACTIVITY-7-85-15',history:activeRotationFixture}:url.pathname==='/api/sector-fear-greed'?{status:'READY',history:rotationFixture.map(p=>({date:p.date,communication:50}))}:url.pathname==='/api/market-score'?{
     status:'SUCCESS',asOfDate:'2026-11-23',updatedAt:'2026-11-23T00:37:20.887Z',
     marketRegime:{status:'READY',current:{date:'2026-11-23',displayState:10,provisional:false},points:[21,22,23].map((d,i)=>({date:'2026-11-'+d,leading:30+i*5,lagging:65-i*5,q1:20+i,q3:75-i,displayState:[4,12,10][i],provisional:false,sourceMode:i===0?'REFERENCE_NOT_PIT':'ACTUAL'}))},
     overall:{status:'READY',score:input.at(-1).score,trend:[{label:'2026-11-21',value:35},{label:'2026-11-22',value:65},{label:'2026-11-23',value:45.137344974152676}]},
     domains:modules.map(id=>({id,status:'READY',score:50,trend:[]})),
     diagnostics8:{recessionDefense:{status:'READY',score:29},creditRiskDefense:{status:'READY',score:69},earningsRecessionDefense:{status:'READY',score:86},debtRiskSafety:{status:'READY',score:13}},
     dataQuality:{readyDomains:12,totalDomains:12,coverageWeight:1}
    }:url.pathname==='/api/market-score/observations'?{
     status:'READY',version:'COMPOSITE_CALCULATED_SCORES_R1',period:url.searchParams.get('period'),
     availableDays:1,totalObservedPoints:2,sampled:false,timeMeaning:'PC_CALCULATED_AT',points:input
    }:url.pathname==='/api/fear-greed'?{status:'READY',score:40,previous:{close:usaPreviousClose},rating:'공포',observedAt:'2026-11-23T00:00:00Z',history:countryHistory}:
    url.pathname==='/api/fear-greed/observations'?{status:'READY',period:url.searchParams.get('period'),points:countryHistory.map(p=>({observedAt:p.date+'T00:00:00Z',score:p.score})),checkedPoints:[]}:
    /^\/api\/fear-greed\/(nasdaq|dow|russell)$/.test(url.pathname)?(()=>{const market=url.pathname.split('/').at(-1),revision={nasdaq:'NASDAQ_ETF_FG_R2',dow:'DOW_ETF_FG_R1',russell:'RUSSELL_ETF_FG_R1'}[market],score={nasdaq:46,dow:41,russell:53}[market];return {status:'READY',market,revision,score,observationDate:'2026-11-20',updatedAt:'2026-11-23T00:00:00Z',history:[{date:'2026-11-19',score:score-5},{date:'2026-11-20',score}]};})():
    url.pathname==='/api/indicators/korea-funds'?{indicators:[],composite:{id:'korea',name:'한국 시장',status:'READY',methodologyVersion:'kr-fg-cnn-r7-1.0.0',score:45.3,displayScore:45.3,stageCode:'NEUTRAL',stageLabel:'중립',observationDate:'20261123',previousObservationDate:'20261122',changePoints:1.2,history:Array.from({length:30},(_,i)=>({date:new Date(Date.UTC(2026,10,i-6)).toISOString().slice(0,10).replaceAll('-',''),score:i===28?44.1:i===29?45.3:35+i%15})),components:[],sourceAttribution:'UI 테스트 Fixture'}}:
    url.pathname==='/api/session'?{user:null}:
     url.pathname==='/api/market-data'?{status:'fallback',indicators:{},summary:[]}:
     {status:'UNAVAILABLE'};
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
   });
   const res=await page.goto(base,{waitUntil:'networkidle',timeout:45000});
   assert.equal(res?.status(),200);
   const intro=page.locator('#zg-about-intro-dialog');
   if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
   if(mode==='economic-detail'){
    const panel=page.getByTestId('component-panel'), cards=panel.locator('.zg-r55-card');
    await cards.last().waitFor({state:'visible'});
    await page.waitForFunction(()=>document.querySelectorAll('.zg-r55-card[data-status="ready"]').length===12);
    for(const card of await cards.all()){
     if(await card.getAttribute('data-expanded')!=='true') await card.locator('.zg-r55-card-number').click();
    }
    const rows=await panel.locator('.zg-r55-detail:visible').evaluateAll(es=>es.map(e=>{
     const label=e.querySelector(':scope > span'),bar=e.querySelector(':scope > .zg-scale'),score=e.querySelector(':scope > b');
     const rect=n=>{if(!n)return null;const r=n.getBoundingClientRect();return {left:r.left,right:r.right,center:r.top+r.height/2,width:r.width,top:r.top,bottom:r.bottom}};
     return {label:label?.textContent??'',a:rect(label),b:rect(bar),c:rect(score),row:rect(e),clipped:label?label.scrollWidth>label.clientWidth+1:false};
    }));
    assert(rows.length>=12,'nonempty economic detail rows');
    const scored=rows.filter(x=>x.b&&x.c&&x.a);
    assert(scored.length>=12,'at least twelve scored detail rows');
    if(width>=540)for(const {label,a,b,c,row,clipped} of scored){
     assert(Math.abs(a.center-b.center)<=1&&Math.abs(b.center-c.center)<=1,'single row '+label);
     assert(a.right<=b.left+1&&b.right<=c.left+1&&c.right<=row.right+1&&a.left>=row.left-1&&b.width>0,'bounds '+label);
     assert(!clipped,'label clipped '+label);
    }
    assert.equal(await page.evaluate(()=>matchMedia('(540px <= width <= 600px)').matches),width>=540&&width<=600);
    assert.deepEqual(errors,[]);
    results.push({width,rows});
    await panel.screenshot({path:output+'/'+width+'-economic-detail.png'});
    continue;
   }
   const heading=page.locator('.zg-country-section>.zg-section-heading');
   await heading.waitFor({state:'visible'});
   const headingGeometry=await heading.evaluate(e=>{
    const h=e.querySelector('#global-title'),a=e.querySelector('a[href="/guides/fear-greed-buying/"]'),s=a.querySelector('span');
    const rect=n=>{const r=n.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height,lineHeight:getComputedStyle(n).lineHeight}};
    return {row:rect(e),title:rect(h),guide:rect(a),text:rect(s),paddingTop:getComputedStyle(e).paddingTop,paddingBottom:getComputedStyle(e).paddingBottom};
   });
   console.log('FG_HEADING_GEOMETRY',width,JSON.stringify(headingGeometry));
   if(mobile){
    const g=headingGeometry;
    assert.equal(g.row.height,27,'heading row height');
    for(const item of [g.title,g.guide,g.text]){
     assert.equal(item.height,25,'heading item height');
     assert.equal(item.lineHeight,'25px','heading line height');
     assert.equal(item.top-g.row.top,1,'top gap');
     assert.equal(g.row.bottom-item.bottom,1,'bottom gap');
    }
    assert.equal(g.paddingTop,'1px');assert.equal(g.paddingBottom,'1px');
    assert(g.title.right<=g.guide.left,'heading labels do not overlap');
   }else{
    assert.notEqual(headingGeometry.row.height,27,'desktop compact rule not applied');
   }
   await heading.screenshot({path:output+'/'+width+'-fg-heading.png'});
   for(const market of ['korea','usa']){
    const card=page.locator('.'+market+'-target-card').first();
    const dial=card.locator('.kr-desktop-dial').first();
    assert.equal(await dial.isVisible(),!mobile,market+' desktop dial visibility');
    if(!mobile){
     const selector=card.locator(market==='korea'?'.kr-desktop-market-selector':'.fg-us-selector-slot');
     assert.equal(await selector.isVisible(),true);
     const d=await dial.boundingBox(),m=await selector.boundingBox();
     assert(d&&m&&d.width<=189&&Math.abs(d.height-142)<1,market+' gauge size');
     assert.equal(m.height,24,market+' selector height');
     const bounds=await dial.evaluate(e=>{const r=n=>{const b=n.getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right}};return {dial:r(e),score:r(e.querySelector('strong')),badges:[...e.querySelectorAll('.kr-dial-center>div>span')].map(r),colors:[...e.querySelectorAll('svg>path')].map(p=>p.getAttribute('stroke')),ticks:[...e.querySelectorAll('svg text')].map(t=>t.textContent)}});
     console.log('DESKTOP_DIAL_GEOMETRY',JSON.stringify({width,market,d,m,bounds}));
     assert.deepEqual(bounds.colors,['#9f2233','#f2555a','#9aa8b6','#58c88a','#15865e']);
     assert.deepEqual(bounds.ticks,['0','25','45','55','75','100']);
     const typography=await dial.locator('.kr-dial-center>strong').evaluate(e=>[...e.children].map(n=>({size:getComputedStyle(n).fontSize,color:getComputedStyle(n).color})));
     console.log('DESKTOP_DIAL_TYPOGRAPHY',JSON.stringify({width,market,typography}));
     assert.deepEqual(typography,[{size:'34px',color:'rgb(245, 248, 250)'},{size:'20px',color:'rgb(148, 163, 184)'}]);
     assert.equal(await dial.locator('svg circle').count(),3,market+' layered pointer');
     assert.equal(await dial.locator('svg line[stroke-width="1.4"]').count(),6,market+' major ticks');
     assert.equal(await card.locator('.kr-desktop-dial+.cnn-spectrum-gauge').isVisible(),false,market+' legacy gauge hidden');
     if(market==='usa'){
      assert.equal(await selector.locator('[data-us-market="usa"]').isVisible(),false);
      for(const id of ['nasdaq','dow','russell'])assert.equal(await selector.locator('[data-us-market="'+id+'"]').isVisible(),true,id+' preserved');
      const selectorGeometry=await selector.evaluate(e=>{const r=n=>{const b=n.getBoundingClientRect();return {left:b.left,right:b.right,width:b.width}};return {slot:r(e),card:r(e.closest('.usa-target-card')),tabs:[...e.querySelectorAll('[data-us-market]')].filter(n=>n.getClientRects().length).map(n=>({id:n.dataset.usMarket,box:r(n),score:r(n.querySelector('[data-market-score-text]')),toggle:getComputedStyle(n,'::after').width}))}});
      console.log('DESKTOP_US_SELECTOR_GEOMETRY',JSON.stringify({width,selectorGeometry}));
      for(const tab of selectorGeometry.tabs){assert(tab.box.right<=Math.min(selectorGeometry.slot.right,selectorGeometry.card.right)+1,tab.id+' full button inside card');assert(tab.score.right<=tab.box.right+1,tab.id+' full score inside button');}
     }
     assert(bounds.score.bottom<=bounds.badges[0].top+1&&bounds.badges[0].bottom<=bounds.badges[1].top+1&&bounds.badges[1].bottom<=bounds.dial.bottom+1,market+' badge clearance');

     await card.scrollIntoViewIfNeeded();
     await page.waitForFunction(m=>{const slot=document.querySelector('.'+m+'-target-card .fg-chart-slot');return slot&&[...slot.querySelectorAll('svg path,svg polyline')].some(p=>{try{return p.getTotalLength()>20}catch{return false}})&&!slot.querySelector('.cnn-chart-empty');},market,{timeout:15000});
     console.log('DESKTOP_COUNTRY_CHART_READY',width,market);
     if(market==='usa'){
      const clearance=await card.evaluate(e=>{const rect=n=>{const b=n.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom}};const button=e.querySelector('[data-us-market="nasdaq"]');const labels=[...e.querySelectorAll('.fg-chart-slot svg text')].filter(n=>/^(0|25|50|75|100)$/.test(n.textContent.trim())&&n.getBoundingClientRect().width>0).map(n=>({label:n.textContent,...rect(n)}));return {button:rect(button),labels};});
      console.log('DESKTOP_NASDAQ_AXIS_CLEARANCE',width,JSON.stringify(clearance));
      assert(clearance.labels.length>0,'chart axis labels present');
      for(const t of clearance.labels){const b=clearance.button;assert(b.right<=t.left||b.left>=t.right||b.bottom<=t.top||b.top>=t.bottom,'NASDAQ overlaps chart axis '+JSON.stringify(t));}
     }
     await page.waitForTimeout(1400);
     await card.screenshot({path:output+'/'+width+'-'+market+'-desktop-dial.png'});
     const approved=await card.evaluate(e=>{
      const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height,width:r.width}};
      const selector=e.querySelector('.kr-desktop-market-selector,.fg-us-selector-slot'),chart=e.querySelector('.fg-chart-slot .cnn-history-chart-hitbox'),center=e.querySelector('.kr-dial-center');
      const tabs=[...selector.querySelectorAll('button')].filter(n=>n.getClientRects().length);
      const svg=chart.querySelector('svg.recharts-surface'),clip=svg?.querySelector('clipPath rect');
      const surface=svg?rect(svg):null;
      const clipX=Number(clip?.getAttribute('x')),clipWidth=Number(clip?.getAttribute('width'));
      const plot=surface&&clip&&clipWidth>0?{left:surface.left+clipX,right:surface.left+clipX+clipWidth,width:clipWidth}:null;
      const renderer=e.querySelector('.fg-chart-slot .fg-renderer'),hitbox=e.querySelector('.fg-chart-slot .cnn-history-chart-hitbox');
      const curve=hitbox?.querySelector('path.recharts-area-curve'),visiblePath=curve?{length:curve.getTotalLength(),stroke:getComputedStyle(curve).stroke,bounds:rect(curve)}:null;
      const rendererStyle=getComputedStyle(renderer);
      const render={renderer:rect(renderer),hitbox:hitbox?rect(hitbox):null,surface,visiblePath,clipPath:rendererStyle.clipPath,opacity:rendererStyle.opacity,animation:rendererStyle.animationName};
      return {selector:rect(selector),chart:rect(chart),plot,render,centerTop:getComputedStyle(center).top,gap:getComputedStyle(center.querySelector('div')).gap,badges:[...center.querySelectorAll('div>span')].map(n=>({height:rect(n).height,padding:getComputedStyle(n).padding})),tabs:tabs.map(n=>{const t=getComputedStyle(n.querySelector('.fg-desktop-toggle')??n,n.querySelector('.fg-desktop-toggle')?null:'::after');return {box:rect(n),font:getComputedStyle(n).fontSize,line:getComputedStyle(n).lineHeight,toggle:[t.width,t.height],knobPaint:t.backgroundImage}})};
     });
     console.log('APPROVED_SIX_GEOMETRY',width,market,JSON.stringify(approved));
     assert.equal(approved.centerTop,'46px');assert.equal(approved.gap,'5px');
     for(const badge of approved.badges){assert.equal(badge.height,20);assert.equal(badge.padding,'3px 6px');}
     const frame=await card.boundingBox();
     assert(frame&&Math.abs(frame.width-(width===1280?603:683))<=1&&Math.abs(frame.height-273)<=1,market+' baseline card dimensions');
     assert(Math.abs(approved.chart.bottom-bounds.dial.bottom)<=1,market+' chart bottom unchanged');
     assert(approved.selector.bottom<=approved.chart.top+1,market+' selector/chart separation');
     assert(approved.plot&&approved.plot.width>0,market+' actual plot bounds');
     assert(approved.render.surface&&approved.render.surface.height>=50,market+' chart SVG visible height');
     assert(approved.render.visiblePath&&approved.render.visiblePath.length>20&&approved.render.visiblePath.bounds.height>1,market+' chart curve painted');
     if(market==='korea'){
      assert.equal(approved.tabs.length,3,'KOSPI KOSDAQ KONEX desktop buttons');
      for(const tab of approved.tabs)assert(tab.box.left>=approved.selector.left-1&&tab.box.right<=approved.selector.right+1,'Korea buttons inside selector');
      assert(approved.tabs.at(-1).box.right<=approved.plot.right+1,'Korea last button within chart plot right edge');
     }else assert(Math.abs(approved.tabs.at(-1).box.right-approved.plot.right)<=1,'USA last toggle plot alignment');
     for(const tab of approved.tabs){
      assert.equal(tab.font,'12px');assert.equal(tab.line,'16px');
      assert.deepEqual(tab.toggle,market==='korea'?['24px','12px']:['24px','14px']);
      const [knob,edge]=market==='korea'?[' 4px,',' 4.5px']:[' 5px,',' 5.5px'];
      assert(tab.knobPaint.includes(knob)&&tab.knobPaint.includes(edge),market+' painted knob');
     }
     await card.screenshot({path:output+'/'+width+'-'+market+'-desktop-dial.png'});
    }
   }
   if(!mobile){
    const badge=page.locator('.usa-target-card .kr-dial-delta').first();
    await page.waitForTimeout(1100);
    assert.equal(await page.locator('.usa-target-card .kr-dial-center>div>span').first().textContent(),'공포');
    await page.evaluate(()=>{window.__dialAnimationNames=[];document.addEventListener('animationstart',e=>{if(e.target.closest('.usa-target-card .kr-dial-delta'))window.__dialAnimationNames.push(e.animationName);});});
    usaPreviousClose=41.5;
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(()=>window.__dialAnimationNames.includes('fg-dial-pop')&&window.__dialAnimationNames.includes('fg-dial-down'),{},{timeout:10000});
    await page.waitForFunction(()=>{const e=document.querySelector('.usa-target-card .kr-dial-delta');return e?.textContent.includes('-1.5')&&e.textContent.includes('▼')&&!e.classList.contains('is-updated');});
    console.log('DESKTOP_DIAL_ANIMATION_PASS',width,await page.evaluate(()=>window.__dialAnimationNames));
    await page.evaluate(()=>{window.__dialAnimationNames=[];});
    usaPreviousClose=38.5;
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(()=>window.__dialAnimationNames.includes('fg-dial-pop')&&window.__dialAnimationNames.includes('fg-dial-up'),{},{timeout:10000});
    await page.waitForFunction(()=>{const e=document.querySelector('.usa-target-card .kr-dial-delta');return e?.textContent.includes('+1.5')&&e.textContent.includes('▲')&&!e.classList.contains('is-updated');});
    console.log('DESKTOP_DIAL_UP_PASS',width,await page.evaluate(()=>window.__dialAnimationNames));
   }
   if(mobile){
   const usaBadgeCard=page.locator('.usa-target-card').first();
   const badge=usaBadgeCard.locator('.usa-score-delta');
   await badge.waitFor({state:'visible'});
   await page.waitForTimeout(1100);
   assert.equal(await badge.textContent(),'+1.5▲');
   assert.equal(await badge.evaluate(e=>e.classList.contains('is-updated')),false);
   assert.equal(await page.locator('.korea-target-card .usa-score-delta').count(),0);
   const deltaGeometry=await usaBadgeCard.evaluate(e=>{
    const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,height:r.height,width:r.width}};
    const b=e.querySelector('.usa-score-delta'),row=b.parentElement,score=row.querySelector('.cnn-score-value'),chart=e.querySelector('.fg-chart-slot'),slot=e.querySelector('.fg-score-slot');
    const before=rect(e);const result={badge:rect(b),score:rect(score),row:rect(row),slot:rect(slot),chart:rect(chart),card:before,color:getComputedStyle(b).color,arrowColor:getComputedStyle(b.querySelector('.delta-arrow')).color};
    b.style.display='none';result.withoutBadgeHeight=rect(e).height;b.style.removeProperty('display');return result;
   });
   console.log('USA_DELTA_GEOMETRY',width,JSON.stringify(deltaGeometry));
   assert(deltaGeometry.badge.x>=deltaGeometry.score.right-1,'score and badge do not overlap');
   assert(deltaGeometry.badge.right<=deltaGeometry.chart.x+1,'badge does not overlap chart');
   assert(deltaGeometry.badge.x>=deltaGeometry.card.x&&deltaGeometry.badge.bottom<=deltaGeometry.card.bottom,'badge inside card');
   assert(Math.abs(deltaGeometry.card.height-deltaGeometry.withoutBadgeHeight)<=1,'badge preserves card height');
   assert.equal(deltaGeometry.color,'rgb(52, 211, 153)');
   assert.equal(deltaGeometry.arrowColor,deltaGeometry.color,'arrow inherits badge color in fear state');
   await usaBadgeCard.screenshot({path:output+'/'+width+'-usa-delta.png'});
   if(width===390){
    const refresh=async(previous,expected,direction)=>{
     usaPreviousClose=previous;
     await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
     if(expected===null){await badge.waitFor({state:'detached'});return;}
     await page.waitForFunction(({expected,direction})=>{const e=document.querySelector('.usa-target-card .usa-score-delta');return e?.textContent===expected&&e.classList.contains(direction);},{expected,direction});
     await page.waitForFunction(({direction})=>{const e=document.querySelector('.usa-target-card .usa-score-delta');const expected={up:'rgb(52, 211, 153)',down:'rgb(248, 113, 113)',flat:'rgb(148, 163, 184)'}[direction];return e&&getComputedStyle(e).color===expected&&getComputedStyle(e.querySelector('.delta-arrow')).color===expected;},{direction},{timeout:3000});
     const colors=await badge.evaluate(e=>({badge:getComputedStyle(e).color,arrow:getComputedStyle(e.querySelector('.delta-arrow')).color}));
     assert.equal(colors.badge,{up:'rgb(52, 211, 153)',down:'rgb(248, 113, 113)',flat:'rgb(148, 163, 184)'}[direction]);
     assert.equal(colors.arrow,colors.badge);
     console.log('USA_DELTA_ARROW_COLOR',direction,JSON.stringify(colors));
    };
    await refresh(41.5,'-1.5▼','down');
    assert.equal(await badge.evaluate(e=>e.classList.contains('is-updated')),true);
    await page.waitForFunction(()=>!document.querySelector('.usa-target-card .usa-score-delta')?.classList.contains('is-updated'));
    await refresh(40,'0.0—','flat');
    await refresh(null,null,null);
    await refresh(38.5,'+1.5▲','up');
    assert.equal(await badge.evaluate(e=>e.classList.contains('is-updated')),false);
    console.log('USA_DELTA_REFRESH_PASS',width);
   }
   }
   // Sector charts are intentionally lazy-mounted by IntersectionObserver.
   await page.locator('#strength').scrollIntoViewIfNeeded();
   const rotation=page.locator('.zg-sector-rotation-tab').first();
   await rotation.waitFor({state:'visible'});
   await page.waitForFunction(()=>!document.querySelector('.zg-sector-rotation-tab')?.disabled);
   const assertBorderless=async()=>{
    const style=await rotation.evaluate(e=>{const s=getComputedStyle(e),d=getComputedStyle(e.querySelector('[data-market-score]'));return {border:s.borderTopWidth,background:s.backgroundColor,divider:d.borderLeftWidth};});
    console.log('ROTATION_BORDERLESS',width,JSON.stringify(style));
    assert.equal(style.border,'0px','outer border removed');
    assert.equal(style.background,'rgba(0, 0, 0, 0)','outer background transparent');
    assert.equal(style.divider,'1px','score divider retained');
   };
   await assertBorderless();
   const sector=rotation.locator('xpath=ancestor::section[1]');
   await rotation.click();
   await page.waitForTimeout(1600);
   await assertBorderless();
   const layers=await sector.evaluate(e=>({bars:[...e.querySelectorAll('.zg-rotation-animated-bar rect[fill-opacity="0.45"]')].length,overlap:e.querySelectorAll('.zg-rotation-animated-bar rect[fill-opacity="0.3"]').length,bands:e.querySelectorAll('.recharts-reference-area [fill-opacity="0.2"]').length,labels:[...e.querySelectorAll('svg text')].map(t=>t.textContent)}));
   assert(layers.bars>0&&layers.overlap>0,'rotation bars and overlap');
   assert.equal(layers.bands,2,'high and low bands');
   assert(layers.labels.includes('69.0')&&layers.labels.includes('25.0'),'average labels');
   const axisGeometry=await sector.evaluate(e=>{
    const sample=t=>{const r=t.getBoundingClientRect();return {text:t.textContent?.trim(),top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height}};
    const averages=[...e.querySelectorAll('svg text')].filter(t=>['69.0','25.0'].includes(t.textContent?.trim()??'')).map(sample);
    const ticks=[...e.querySelectorAll('svg text[data-rotation-axis-tick]')].map(sample);
    return {averages,ticks};
   });
   assert.equal(axisGeometry.averages.length,2,'both average line labels rendered');
   for(const a of axisGeometry.averages)for(const tick of axisGeometry.ticks){
    assert(a.bottom<=tick.top||tick.bottom<=a.top,'mean and fixed axis labels must not overlap vertically');
   }
   const arrows=await sector.evaluate(e=>{const rect=n=>{const b=n.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom}};const svg=e.querySelector('.zg-sector-chart-plot svg.recharts-surface')??e.querySelector('svg.recharts-surface');const clip=svg?.querySelector('clipPath rect');const plotRight=clip?new DOMPoint(Number(clip.getAttribute('x'))+Number(clip.getAttribute('width')),0).matrixTransform(svg.getScreenCTM()).x:null;return {plotRight,svg:rect(svg),headerColor:getComputedStyle(e.querySelector('[data-market-score]>span')).color,labels:[...e.querySelectorAll('[data-rotation-current-arrow],[data-rotation-band-arrow]')].map(n=>({kind:n.hasAttribute('data-rotation-current-arrow')?'current':'band',box:rect(n),text:rect(n.querySelector('text')),color:getComputedStyle(n.querySelector('text')).fill,background:getComputedStyle(n.querySelector('path')).fill}))}});
   console.log('ROTATION_ARROW_GEOMETRY',width,JSON.stringify(arrows));
   assert.equal(arrows.labels.filter(a=>a.kind==='current').length,1,'current arrow');
   assert.equal(arrows.labels.filter(a=>a.kind==='band').length,mobile?0:2,'desktop band arrows');
   for(const a of arrows.labels){assert(a.box.right<=arrows.svg.right+1&&a.box.top>=arrows.svg.top-1&&a.box.bottom<=arrows.svg.bottom+1,'arrow clipping');assert(arrows.plotRight!==null&&a.box.left>=arrows.plotRight-1,'arrow outside plot');assert(a.text.left>=a.box.left&&a.text.right<=a.box.right,'arrow text inside box');}
   const current=arrows.labels.find(a=>a.kind==='current');assert.equal(current.color,arrows.headerColor,'existing score color retained');
   for(let i=0;i<arrows.labels.length;i++)for(let j=i+1;j<arrows.labels.length;j++){const a=arrows.labels[i].box,b=arrows.labels[j].box;assert(a.bottom<=b.top||b.bottom<=a.top||a.right<=b.left||b.right<=a.left,'arrow overlap');}
   console.log('ROTATION_AXIS_GEOMETRY',width,JSON.stringify(axisGeometry));
   await sector.screenshot({path:output+'/'+width+'-rotation.png'});
   await rotation.click();
   assert.equal(await sector.locator('.recharts-reference-area').count(),0,'bands hidden on toggle off');
   if(width===390){
    activeRotationFixture=collisionRotationFixture;
    await page.reload({waitUntil:'networkidle',timeout:45000});
    await page.locator('#strength').scrollIntoViewIfNeeded();
    const collisionButton=page.locator('.zg-sector-rotation-tab').first();
    await page.waitForFunction(()=>!document.querySelector('.zg-sector-rotation-tab')?.disabled);
    await collisionButton.click();
    await page.waitForTimeout(1600);
    const collision=await page.locator('.zg-sector-chart').first().evaluate(e=>({
     hasAverage:[...e.querySelectorAll('svg text')].some(t=>t.textContent?.trim()==='50.0'),
     fixedTicks:[...e.querySelectorAll('svg text[data-rotation-axis-tick]')].map(t=>t.textContent?.trim()),
    }));
    console.log('ROTATION_AXIS_COLLISION_DETAILS',width,JSON.stringify(collision));
    assert(collision.hasAverage,'collision fixture produces average 50.0');
    assert(!collision.fixedTicks.includes('50')&&collision.fixedTicks.includes('0')&&collision.fixedTicks.includes('100'),'overlapping 50 axis text suppressed but grid endpoints retained');
    await collisionButton.click();
    await page.waitForFunction(()=>[...document.querySelectorAll('.zg-sector-chart svg text[data-rotation-axis-tick]')].some(t=>t.textContent?.trim()==='50'));
    console.log('ROTATION_AXIS_COLLISION',width,JSON.stringify(collision));
   }
   const panel=page.getByTestId('component-panel');
   const cards=panel.locator('.zg-r55-card');
   await cards.last().waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelectorAll('.zg-r55-card[data-status="ready"]').length===12);
   assert.equal(await page.locator('.zg-r55-expand').count(),0);
   if(mobile){
    const separators=await page.evaluate(()=>['.zg-r55-subscore','.zg-r55-card'].map(selector=>{
     const rows=[...document.querySelectorAll('#market '+selector)];
     return rows.map(e=>({shadow:getComputedStyle(e).boxShadow,height:e.getBoundingClientRect().height,parent:e.parentElement.className}));
    }));
    console.log('MOBILE_FINAL_ROW_SEPARATORS',width,JSON.stringify(separators));
    assert.equal(separators[0].length,8);assert.equal(separators[1].length,12);
    for(const rows of separators){
     assert.equal(rows.at(-1).shadow,'none','final row separator');
     for(const row of rows.slice(0,-1))assert.notEqual(row.shadow,'none','intermediate separator');
     for(const row of rows)assert(Math.abs(row.height-27)<=1,'preserved row height');
    }
   }
   if(mobile){
    const title=await page.locator('#market .zg-r55-heading h2').first().boundingBox();
    const rail=await page.locator('#market .zg-r55-period').boundingBox();
    assert(title&&rail,'market header visible');
    assert(Math.abs(title.y+title.height/2-rail.y-rail.height/2)<=2,'market header single row');
    assert(title.x+title.width<=rail.x+1,'market header overlap');
   }
   const geometry=await page.evaluate(()=>{
    const rect=s=>Array.from(document.querySelectorAll(s),e=>{const r=e.getBoundingClientRect();return {height:r.height,x:r.x,y:r.y,width:r.width};});
    return {risk:rect('[data-testid="risk-panel"]'),economic:rect('[data-testid="component-panel"]'),riskRows:rect('.zg-r55-subscore'),economicRows:rect('.zg-r55-card'),scrollWidth:document.documentElement.scrollWidth,innerWidth:innerWidth};
   });
   const result={width,mobile,geometry,errors};results.push(result);
   if(mobile){
    const railStyles=await page.locator('.fg-card.fg-shared-shell .cnn-period-toolbar').evaluateAll(rails=>rails.map(rail=>({background:getComputedStyle(rail).backgroundColor,border:getComputedStyle(rail).borderTopColor,inactive:[...rail.querySelectorAll('[aria-pressed=false]')].map(b=>getComputedStyle(b).backgroundColor),active:[...rail.querySelectorAll('[aria-pressed=true]')].map(b=>{const s=getComputedStyle(b,'::before'),r=b.getBoundingClientRect(),other=rail.querySelector('[aria-pressed=false]').getBoundingClientRect();return {background:getComputedStyle(b).backgroundColor,paint:s.backgroundColor,width:s.width,height:s.height,radius:s.borderRadius,pointer:s.pointerEvents,hitWidth:r.width,hitHeight:r.height,otherWidth:other.width,otherHeight:other.height}})})));
    assert(railStyles.length>=2,'market period rails present');
    for(const s of railStyles){assert.equal(s.background,'rgba(0, 0, 0, 0)');assert.equal(s.border,'rgba(0, 0, 0, 0)');assert(s.inactive.every(c=>c==='rgba(0, 0, 0, 0)'),'inactive period backgrounds transparent');assert(s.active.length>0,'selected period exists');for(const a of s.active){assert.equal(a.background,'rgba(0, 0, 0, 0)');assert.equal(a.paint,'rgb(250, 188, 66)');assert.equal(a.width,'22px');assert.equal(a.height,'16px');assert.equal(a.radius,'3px');assert.equal(a.pointer,'none');assert.equal(a.hitWidth,a.otherWidth);assert.equal(a.hitHeight,a.otherHeight);assert.equal(a.hitHeight,28);assert.equal(a.hitWidth,width<=359?25:28);}}
    result.marketHeaders=await page.locator('.fg-card.fg-shared-shell').evaluateAll(cards=>cards.map(card=>{
     const rect=s=>{const e=card.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height}};
     return {flag:rect('.cnn-market-title img'),title:rect('.cnn-market-title h2'),name:rect('.fg-market-name-link'),arrow:rect('.fg-market-detail-link'),help:rect('.zg-market-title-help .zg-help-trigger'),rail:rect('.cnn-period-toolbar')};
    }).filter(x=>x.rail&&x.title));
    assert(result.marketHeaders.length>=2,'market headers present');
    for(const h of result.marketHeaders){
     assert.equal(h.flag.height,20);assert(Math.abs((h.flag.top+h.flag.bottom-h.rail.top-h.rail.bottom)/2)<=1,'flag center alignment');
     for(const part of [h.title,h.name,h.arrow,h.help]){
      assert(part,'market header part present');
      assert(Math.abs(part.top-h.rail.top)<=1&&Math.abs(part.bottom-h.rail.bottom)<=1,'market header vertical alignment '+JSON.stringify(h));
     }
     assert(h.help.right<=h.rail.left+1,'market header overlap '+JSON.stringify(h));
    }
   }

   await page.screenshot({path:output+'/'+width+'-collapsed.png',fullPage:true});
   assert.equal(geometry.riskRows.length,8);assert.equal(geometry.economicRows.length,12);
   assert(geometry.scrollWidth<=geometry.innerWidth,'horizontal overflow');
   if(mobile){
    const heading=panel.locator('.zg-r55-economic-heading a');
    assert(await heading.isVisible());
    assert.equal(await heading.getAttribute('href'),'/economic-indicators/');
    assert.equal((await heading.innerText()).trim(),'12대 경제 지표');
    assert.equal(await page.locator('.zg-subscore-name-link[href="/stagflation-risk/"]').innerText(),'스태그플레이션');
    const alignment=await page.evaluate(()=>{
     const x=e=>e.getBoundingClientRect().x;
     const risk=[...document.querySelectorAll('.zg-r55-subscore-head .zg-help-trigger')].map(x);
     const economic=[...document.querySelectorAll('.zg-r55-card-head .zg-help-trigger')].map(x);
     const colors=[1,3,4,6].map(i=>getComputedStyle(document.querySelector('.zg-r55-subscore[data-index="'+i+'"] .zg-r55-subscore-value')).color);
     return {risk,economic,colors,border:getComputedStyle(document.querySelector('[data-testid="component-panel"]')).borderTopWidth};
    });
    result.alignment=alignment;
    result.helpGeometry=await page.evaluate(()=>{
     const snapshot=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,className:e.getAttribute('class'),x:r.x,right:r.right,width:r.width,position:s.position,left:s.left,paddingLeft:s.paddingLeft,marginLeft:s.marginLeft,borderLeft:s.borderLeftWidth,display:s.display,transform:s.transform,gridTemplateColumns:s.gridTemplateColumns}};
     return [...document.querySelectorAll('.zg-r55-subscore-head .zg-help-trigger,.zg-r55-card-head .zg-help-trigger')].map(e=>{
      const ancestors=[];let p=e;while(p){ancestors.push(snapshot(p));if(p.matches('[data-testid="risk-panel"],[data-testid="component-panel"]'))break;p=p.parentElement}
      return {panel:e.closest('[data-testid="risk-panel"]')?'risk':'economic',ancestors,icon:e.querySelector('svg')?snapshot(e.querySelector('svg')):null};
     });
    });

    const glyphs=result.helpGeometry.map(e=>e.icon);
    assert.equal(glyphs.length,20);
    assert(glyphs.every(e=>e&&e.width>0),'visible help glyphs');
    assert(Math.max(...glyphs.map(e=>e.x))-Math.min(...glyphs.map(e=>e.x))<=1,'cross-panel help SVG alignment');
    assert.equal(alignment.risk.length,8);assert.equal(alignment.economic.length,12);
    for(const group of [alignment.risk,alignment.economic])assert(Math.max(...group)-Math.min(...group)<=1,'help alignment');
    assert.deepEqual(alignment.colors,['rgb(245, 158, 11)','rgb(34, 197, 94)','rgb(16, 185, 129)','rgb(239, 68, 68)']);
    assert.equal(alignment.border,'1px');
    const style=await page.evaluate(()=>{
     const rect=e=>e.getBoundingClientRect();
     const center=e=>{const r=rect(e);return r.x+r.width/2};
     const labels=[...document.querySelectorAll('.zg-r55-subscore-head,.zg-r55-card-head')].map(head=>{
      const help=head.querySelector('.zg-help-trigger');
      const label=head.querySelector('.zg-subscore-name-link,.zg-r55-card-title-link');
      const arrow=head.querySelector('.zg-r55-subscore-info svg,.zg-r55-title-arrow');
      const h=rect(head), l=rect(label), a=rect(arrow), i=rect(help);
      return {helpOffset:i.x-h.x,centerError:Math.abs((l.x+Math.max(l.right,a.right))/2-(h.x+16+(h.width-16)/2)),overlap:i.right>l.x+1};
     });
     const arrows=[...document.querySelectorAll('.zg-r55-risk-heading-inline a svg:last-child,.zg-r55-economic-heading a svg:last-child,.zg-r55-subscore-info svg,.zg-r55-card-title-link .zg-r55-title-arrow')].map(e=>{const s=getComputedStyle(e),r=rect(e);return {stroke:s.stroke,weight:s.strokeWidth,width:r.width,height:r.height,isTitle:e.matches('.zg-r55-risk-heading-inline a svg:last-child,.zg-r55-economic-heading a svg:last-child')}});
     const headings=['.zg-r55-risk-heading-inline h2','.zg-r55-economic-heading h2'].map(s=>getComputedStyle(document.querySelector(s)).fontWeight);
     const padding=['risk-panel','component-panel'].map(id=>getComputedStyle(document.querySelector('[data-testid="'+id+'"]')).paddingTop);
     return {labels,arrows,headings,padding};
    });
    result.style=style;
    assert.equal(style.labels.length,20);
    for(const l of style.labels){assert(Math.abs(l.helpOffset)<=2,'help left edge');assert(l.centerError<=3,'label center');assert(!l.overlap,'help label overlap')}
    assert.equal(style.arrows.length,22);
    for(const a of style.arrows){assert.equal(a.stroke,'rgb(250, 188, 66)');assert.equal(a.weight,'3px');assert(Math.abs(a.width-(a.isTitle?14:11))<=.5&&Math.abs(a.height-(a.isTitle?14:11))<=.5,'arrow size')}
    assert.deepEqual(style.headings,['800','800']);
    assert.deepEqual(style.padding,['0px','0px']);

    for(const row of [...geometry.riskRows,...geometry.economicRows])assert(row.height>=26&&row.height<=27.5,'row height '+row.height);
    assert(geometry.risk[0].height+geometry.economic[0].height<=620,'combined height with 30px title rows');
    assert(geometry.economicRows.every(r=>Math.abs(r.x-geometry.economicRows[0].x)<1),'single column');
   }else assert(new Set(geometry.economicRows.map(r=>Math.round(r.x))).size>1,'desktop columns');
   await cards.first().locator('.zg-r55-card-number').click();
   const states=()=>cards.evaluateAll(es=>es.map(e=>e.dataset.expanded));
   assert.deepEqual(await states(),Array.from({length:12},(_,i)=>mobile&&i!==0?'false':'true'));
   assert(await cards.first().locator('.zg-r55-details').isVisible());
   await page.screenshot({path:output+'/'+width+'-expanded.png',fullPage:true});
   await cards.first().locator('.zg-r55-card-number').click();
   assert.deepEqual(await states(),Array(12).fill('false'));
   const chart=page.locator('.zg-r55-summary-mini-chart').first();
   await chart.scrollIntoViewIfNeeded();
   await chart.locator('svg.recharts-surface .recharts-area-curve[stroke-width="2.1"]').waitFor({state:'attached',timeout:30000});
   for(const name of ['선행','후행']){
    const curve=chart.locator('svg.recharts-surface .recharts-area-curve[name="'+name+'"]');
    await curve.waitFor({state:'attached',timeout:30000});
    assert(await curve.evaluate(e=>e.getTotalLength()>0),name+' curve rendered');
   }
   const band=chart.locator('svg.recharts-surface .recharts-area-area[fill="#94a3b8"]');
   await band.waitFor({state:'attached',timeout:30000});
   assert(await band.evaluate(e=>e.getTotalLength()>0),'Q1–Q3 range rendered');
   result.summaryChart=await chart.evaluate(e=>{
    const svg=e.querySelector('svg.recharts-surface'), bounds=svg.getBoundingClientRect();
    const plot=svg.querySelector('clipPath rect');
    const measure=n=>{const r=n.getBoundingClientRect();return {text:n.textContent,x:r.left-bounds.left,y:r.top-bounds.top,right:r.right-bounds.left,bottom:r.bottom-bounds.top}};
    return {width:bounds.width,height:bounds.height,plotWidth:Number(plot.getAttribute('width')),plotHeight:Number(plot.getAttribute('height')),ticks:[...svg.querySelectorAll('.recharts-cartesian-axis-tick-value')].map(measure),extrema:[...svg.querySelectorAll('.zg-chart-extremum text')].map(measure)};
   });
   const c=result.summaryChart;
   assert(Math.abs(c.height-(mobile?120:149))<=1,'summary surface height');
   assert(Math.abs(c.plotHeight-(mobile?96:120))<=1,'summary plot height');
   assert(Math.abs(c.plotWidth-(c.width-(mobile?28:46)))<=1,'summary plot width');
   assert(c.ticks.length>=3,'axis ticks present');
   assert(c.extrema.length>=2,'extrema labels present');
   for(const t of [...c.ticks,...c.extrema])assert(t.x>=-1&&t.y>=-1&&t.right<=c.width+1&&t.bottom<=c.height+1,'summary label clipping '+JSON.stringify(t));
   if(mobile){
    const dot=chart.locator('.recharts-reference-dot circle').last();
    const b=await dot.boundingBox();assert(b,'latest touch target');
    // The W06 tooltip is intentionally visible only while the finger is held.
    // touchscreen.tap sends touchEnd immediately and cannot observe that state.
    const cdp=await context.newCDPSession(page),tx=b.x+b.width/2,ty=b.y+b.height/2;
    try {
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tx,y:ty}]});
     const tip=chart.getByTestId('w06-touch-tooltip');
     await tip.waitFor({state:'visible',timeout:5000});
     const tb=await tip.boundingBox(),cb=await chart.boundingBox();
     assert(tb&&cb&&tb.x>=cb.x-1&&tb.y>=cb.y-1&&tb.x+tb.width<=cb.x+cb.width+1&&tb.y+tb.height<=cb.y+cb.height+1,'touch tooltip clipping');
     assert(tb.x+tb.width<=cb.x+cb.width-22,'touch tooltip clear of right axis');
     result.summaryChart.touchTooltip=true;
    } finally {
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     await cdp.detach();
    }
   }
   await chart.screenshot({path:output+'/'+width+'-summary-chart.png'});
   const week=page.locator('#market .zg-r55-period').getByRole('button',{name:'1W',exact:true});
   await week.click();
   assert.equal(await week.getAttribute('aria-pressed'),'true');
   const regimeGeometry=()=>chart.evaluate(e=>{
    const svg=e.querySelector('svg.recharts-surface'),plot=svg.querySelector('clipPath rect');
    const measure=n=>{if(!n)return null;const b=n.getBBox();return {width:b.width,height:b.height,length:n.getTotalLength()};};
    return {plotWidth:Number(plot.getAttribute('width')),leading:measure(svg.querySelector('.recharts-area-curve[name="선행"]')),lagging:measure(svg.querySelector('.recharts-area-curve[name="후행"]')),band:measure(svg.querySelector('.recharts-area-area[fill="#94a3b8"]'))};
   });
   let rg=await regimeGeometry();
   for(let attempt=0;attempt<40&&(!rg.leading||!rg.lagging||!rg.band||rg.leading.width<rg.plotWidth*.2||rg.lagging.width<rg.plotWidth*.2||rg.band.width<rg.plotWidth*.2);attempt++){await page.waitForTimeout(100);rg=await regimeGeometry();}
   for(const key of ['leading','lagging','band'])assert(rg[key]&&rg[key].width>=rg.plotWidth*.2&&rg[key].height>0&&rg[key].length>0,'weekly regime geometry '+key+' '+JSON.stringify(rg));
   assert(rg.band.width*rg.band.height>=rg.plotWidth*2,'weekly regime band bounding area');
   result.weeklyRegime=rg;
   console.log('WEEKLY_REGIME_GEOMETRY',width,JSON.stringify(rg));
   await chart.screenshot({path:output+'/'+width+'-weekly-regime.png'});
   const year=page.locator('#market .zg-r55-period').getByRole('button',{name:'1Y',exact:true});
   await year.click();
   assert.equal(await year.getAttribute('aria-pressed'),'true');
   const summary=page.locator('.zg-r55-summary').first();
   const gauge=summary.locator('.zg-composite-gauge');
   const controls=summary.locator('.zg-composite-overlay-controls');
   await gauge.waitFor({state:'visible'});
   await controls.waitFor({state:'visible'});
   const bounds=await summary.evaluate(e=>{
    const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
    return {panel:rect(e),gauge:rect(e.querySelector('.zg-composite-gauge')),score:rect(e.querySelector('.zg-composite-gauge-value')),status:rect(e.querySelector('.zg-composite-gauge-status')),chart:rect(e.querySelector('.zg-r55-summary-mini-chart')),controls:rect(e.querySelector('.zg-composite-overlay-controls'))};
   });
   for(const key of ['gauge','score','status','chart','controls']){
    const b=bounds[key];assert(b.width>0&&b.height>0&&b.left>=bounds.panel.left-1&&b.right<=bounds.panel.right+1&&b.top>=bounds.panel.top-1&&b.bottom<=bounds.panel.bottom+1,key+' panel clipping');
   }
   assert(bounds.score.bottom+2<=bounds.status.top,'score/status overlap');
   assert(bounds.gauge.right<=bounds.chart.left+1,'gauge/chart overlap');
   assert(bounds.gauge.right<=bounds.controls.left+1,'controls beside gauge');
   assert(bounds.controls.right<=bounds.chart.left+1,'controls left of chart');
   if(!mobile){const risk=await page.getByTestId('risk-panel').boundingBox();assert(risk&&Math.abs(risk.height-bounds.panel.height)<=1,'equal panel heights');console.log('DESKTOP_COMPOSITE_BOX',width,JSON.stringify({bounds,risk,styles:await summary.evaluate(e=>[e,e.querySelector('.zg-r55-summary-top'),e.querySelector('.zg-composite-overlay-controls'),document.querySelector('.zg-r55-risk-panel'),document.querySelector('.zg-r55-risk-panel .zg-r55-subscore-grid'),document.querySelector('.zg-r55-risk-panel .zg-r55-subscore')].map(n=>{const s=getComputedStyle(n);return {class:n.className,height:n.getBoundingClientRect().height,padding:s.padding,border:s.borderWidth,rows:s.gridTemplateRows,gap:s.gap,minHeight:s.minHeight,boxSizing:s.boxSizing}}))}));assert(bounds.panel.height<=164,'compact desktop panel');}
   assert(bounds.gauge.height>= (mobile?119:145),'gauge full height');
   for(const id of ['usa','korea','sp500','kospi']){
    const button=controls.locator('[data-series="'+id+'"]');
    assert.equal(await button.getAttribute('aria-pressed'),'false');
    await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');
   }
   assert.equal(await controls.locator('[aria-pressed="true"]').count(),4);
   for(const button of await controls.locator('button').all())await button.click();
   assert.equal(await controls.locator('[aria-pressed="true"]').count(),0);
   assert.equal(await gauge.locator('svg path[stroke-width="4"]').count(),16,'sixteen outer segments');
   const regimeLabel=gauge.locator('.zg-composite-gauge-regime').filter({hasText:'회복 조짐'});
   assert.equal(await regimeLabel.count(),1,'independent regime label');
   assert.equal(await regimeLabel.evaluate(e=>getComputedStyle(e).fontSize),await gauge.locator('.zg-composite-gauge-status').evaluate(e=>getComputedStyle(e).fontSize),'regime and neutral font size match');
   const labelBox=await regimeLabel.boundingBox();assert(labelBox&&labelBox.y+labelBox.height<=bounds.gauge.bottom+1,'regime label inside gauge');
   await week.click();
   await chart.scrollIntoViewIfNeeded();
   await page.mouse.move(1,1);
   const scoreLabel=summary.locator('.zg-r55-summary-top');
   const currentLabel='종합 시장 점수 '+Math.max(0,Math.min(100,50+(45.137344974152676-50)*3.5)).toFixed(1)+'점';
    await page.waitForFunction(current=>document.querySelector('.zg-r55-summary-top')?.getAttribute('aria-label')===current,currentLabel);
   const plot=chart.locator('svg.recharts-surface clipPath rect').first();
   const plotBox=await plot.evaluate(e=>{const m=e.getScreenCTM();const x=Number(e.getAttribute('x')),y=Number(e.getAttribute('y'));const a=new DOMPoint(x,y).matrixTransform(m),b=new DOMPoint(x+Number(e.getAttribute('width')),y+Number(e.getAttribute('height'))).matrixTransform(m);return {x:a.x,y:a.y,width:b.x-a.x,height:b.y-a.y};});
   assert(plotBox.width>0&&plotBox.height>0,'inspection plot geometry');
   const x=plotBox.x+plotBox.width*.68,y=plotBox.y+plotBox.height*.5;
   if(mobile){
    const cdp=await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-3,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});
    await page.waitForFunction(({current})=>{const label=document.querySelector('.zg-r55-summary-top')?.getAttribute('aria-label');return !!label&&label!==current;},{current:currentLabel});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.detach();
   }else{
    await page.mouse.move(x,y,{steps:8});
    await page.waitForFunction(({current})=>{const label=document.querySelector('.zg-r55-summary-top')?.getAttribute('aria-label');return !!label&&label!==current;},{current:currentLabel});
    const tooltip=chart.locator('.cnn-history-tooltip strong').first();
    const inspected=await tooltip.textContent();
    assert.equal(await scoreLabel.getAttribute('aria-label'),'종합 시장 점수 '+inspected+'점','gauge matches inspected tooltip');
    await page.mouse.move(1,1);
   }
   await page.waitForFunction(({current})=>document.querySelector('.zg-r55-summary-top').getAttribute('aria-label')===current,{current:currentLabel});
   assert.equal(await gauge.locator('.zg-composite-gauge-regime').textContent(),'회복 조짐','current regime restored after inspection');
   assert.equal(await gauge.locator('svg circle[stroke-width="1.5"]').count(),1,'current outer marker restored');
   result.gaugeInspection=mobile?'touch':'mouse';
   console.log('COMPOSITE_GAUGE_INSPECTION',width,result.gaugeInspection,'PASS');
   await year.click();
   result.compositeGauge=bounds;
   console.log('COMPOSITE_GAUGE_GEOMETRY',width,JSON.stringify(bounds));
   await summary.screenshot({path:output+'/'+width+'-composite-gauge.png'});

   const sectorCards=page.locator('.zg-sector-chart.zg-sector-score-card,.zg-sector-chart.zg-theme-score-card');
   await sectorCards.last().waitFor({state:'visible'});
   assert.equal(await sectorCards.count(),2);
   result.periodRails=[];
   for(let i=0;i<2;i++){
    const card=sectorCards.nth(i), rail=card.locator('.zg-sector-period'), plot=card.locator('.zg-sector-chart-plot');
    await card.scrollIntoViewIfNeeded();
    const g=await card.evaluate(e=>{
     const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};
     const rail=e.querySelector('.zg-sector-period'),plot=e.querySelector('.zg-sector-chart-plot'),head=e.querySelector('.zg-sector-heading-main'),rotation=e.querySelector('.zg-sector-rotation-row');
     return {card:rect(e),rail:rect(rail),plot:rect(plot),head:rect(head),rotation:rotation?rect(rotation):null,buttons:[...rail.querySelectorAll('button')].map(rect)};
    });
    result.periodRails.push(g);
    assert.equal(g.buttons.length,5);
    if(mobile){assert(g.card.height<232&&g.card.height>=g.plot.height+30+42,'compact card height '+g.card.height);}else assert(Math.abs(g.card.height-232)<=1,'desktop card height');
    assert(Math.abs(g.plot.height-120)<=1,'plot height');
    assert(g.rail.right<=g.card.right+1,'period overflow');
    if(mobile){
     assert(Math.abs(g.rail.height-g.plot.height)<=1,'rail height');
     assert(Math.abs(g.rail.y-g.plot.y)<=1,'rail top');
     assert(Math.abs(g.rail.x-g.plot.right-6)<=1,'rail gap');
     assert(Math.abs(g.rail.width-30)<=1,'rail width');
     assert(g.buttons.every(b=>Math.abs(b.height-(g.rail.height-2)/5)<=1),'equal button heights');
     if(g.rotation)assert(g.rotation.right<=g.card.right+1,'rotation overflow');
    }else{
     assert(Math.abs(g.rail.height-30)<=1,'desktop horizontal rail');
     assert(g.buttons.every(b=>Math.abs(b.y-g.buttons[0].y)<=1),'desktop button row');
    }
    await rail.getByRole('button',{name:'1W',exact:true}).click();
    assert.equal(await rail.getByRole('button',{name:'1W',exact:true}).getAttribute('aria-pressed'),'true');
    await rail.getByRole('button',{name:'1Y',exact:true}).click();
    assert.equal(await rail.getByRole('button',{name:'1Y',exact:true}).getAttribute('aria-pressed'),'true');
    await card.screenshot({path:output+'/'+width+'-period-'+i+'.png'});
   }
   if(mobile){
    const paints=await page.locator('#market .zg-r55-period,.zg-sector-chart .zg-sector-period').evaluateAll(rails=>rails.map(rail=>{
     const b=rail.querySelector('button[aria-pressed=true]:enabled'),s=getComputedStyle(rail),p=b?getComputedStyle(b,'::before'):null,r=b?.getBoundingClientRect();
     return {border:s.borderTopColor,background:s.backgroundColor,paint:p?.backgroundColor,height:p?.height,width:p?.width,radius:p?.borderRadius,pointer:p?.pointerEvents,hitWidth:r?.width,hitHeight:r?.height};
    }));
    assert.equal(paints.length,3);
    for(const p of paints){assert.equal(p.border,'rgba(0, 0, 0, 0)');assert.equal(p.background,'rgba(0, 0, 0, 0)');assert.equal(p.paint,'rgb(250, 188, 66)');assert.equal(p.height,'16px');assert.equal(p.radius,'3px');assert.equal(p.pointer,'none');assert(Math.abs(parseFloat(p.width)-Math.min(22,p.hitWidth))<=1);assert(p.hitHeight>=16);}
    result.compactPeriodPaints=paints;
   }
   const countryComparisons=page.locator('.fg-card.fg-shared-shell .cnn-score-comparisons:is([aria-label="CNN 공포탐욕 변화량"],[aria-label="한국 공포탐욕 변화량"])');
   assert.equal(await countryComparisons.count(),2);
   for(const c of await countryComparisons.all())assert.equal(await c.isVisible(),false,'country comparison block removed from dashboard');
   if(mobile){
    const tabs=page.locator('.usa-target-card [data-us-market]:visible');assert.equal(await tabs.count(),3);assert.equal(await page.locator('.usa-target-card [data-us-market="usa"]').isVisible(),false);
    const geometry=await tabs.evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect(),l=b.querySelector('[data-market-label]').getBoundingClientRect(),s=b.querySelector('[data-market-score]').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,labelCenter:l.x+l.width/2,scoreCenter:s.x+s.width/2,align:getComputedStyle(b.querySelector('[data-market-label]')).textAlign}}));
    for(let i=0;i<geometry.length;i++){const g=geometry[i];assert.equal(g.align,'center');assert(Math.abs(g.labelCenter-geometry[0].labelCenter)<=1);assert(Math.abs(g.scoreCenter-geometry[0].scoreCenter)<=1);if(i)assert(g.y>=geometry[i-1].y+geometry[i-1].h-1);}
    const solid=await tabs.evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect(),l=b.querySelector('[data-market-label]').getBoundingClientRect(),s=b.querySelector('[data-market-score]').getBoundingClientRect(),p=getComputedStyle(b,'::after'),g=getComputedStyle(b);return {columns:g.gridTemplateColumns.split(' ').map(parseFloat),width:p.width,height:p.height,border:p.borderTopWidth,align:p.justifySelf,background:p.backgroundColor,pressed:b.getAttribute('aria-pressed'),rowHeight:r.height,font:g.fontSize,labelFits:l.width>=b.querySelector('[data-market-label]').scrollWidth-1,scoreFits:s.width>=b.querySelector('[data-market-score]').scrollWidth-1}}));
    for(const g of solid){assert.equal(g.width,'26px');assert.equal(g.height,'14px');assert.equal(g.border,'0px');assert.equal(g.align,'end');assert.equal(g.columns[0],8);assert.equal(g.columns[3],26);assert(Math.abs(g.columns[1]/g.columns[2]-1.5)<.03);assert.equal(g.background,g.pressed==='true'?'rgb(156, 184, 203)':'rgb(48, 70, 85)');assert.equal(g.rowHeight,22);assert.equal(g.font,'12px');assert(g.labelFits&&g.scoreFits,'market text fits proportional columns');}
    result.usaSolidToggle=solid;
    result.usaVerticalMarkets=geometry;
    const usa=page.locator('.usa-target-card');
    const baseline=await usa.boundingBox();assert(baseline);
    const kr=page.locator('.korea-target-card').first();
    for(const [state,short] of [['극단적 공포','극공'],['극도 공포','극공'],['공포','공포'],['중립','중립'],['탐욕','탐욕'],['극단적 탐욕','극탐'],['극도 탐욕','극탐'],['확인 불가','확인 불가']])assert.equal(compactMarketState(state),short);
    for(const badge of [usa.locator('.usa-mobile-state'),kr.locator('.korea-mobile-state')]){assert(await badge.isVisible());assert.equal(await badge.textContent(),compactMarketState(await badge.getAttribute('title')));assert.equal(await badge.getAttribute('aria-label'),await badge.getAttribute('title'));}
    const brandPanels=await page.locator('.zg-country-panel-grid .fg-card.fg-shared-shell:is(.usa-target-card,.korea-target-card),#market :is(.zg-r55-summary,.zg-r55-risk-panel,.zg-r55-component-panel),.zg-sector-score-card,.zg-theme-score-card').evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e),w=getComputedStyle(e,'::before');return {background:s.backgroundColor,border:s.borderLeftColor,shadow:s.boxShadow,opacity:w.opacity,height:w.height,transform:w.transform,mask:w.maskImage,pointer:w.pointerEvents,z:w.zIndex};}));assert.equal(brandPanels.length,7);for(const p of brandPanels){assert.equal(p.background,'rgb(8, 29, 44)');assert.equal(p.border,'rgb(29, 59, 81)');assert.equal(p.shadow,'none');assert.equal(p.opacity,'0.1');assert.equal(p.height,'60px');assert(p.transform.startsWith('matrix(0.965926, -0.258819'));assert(p.mask.includes('/zgmini-name.png'));assert.equal(p.pointer,'none');assert.equal(p.z,'-1');}console.log('SEVEN_BRAND_BACKGROUNDS',width,JSON.stringify(brandPanels));const polish=await page.evaluate(()=>({cards:['.zg-sector-score-card','.zg-theme-score-card'].map(sel=>{const e=document.querySelector(sel),l=e.querySelector('.zg-legend-row'),a=e.querySelector('.zg-sector-detail-arrow'),r=e.getBoundingClientRect(),lr=l.getBoundingClientRect(),ar=a.getBoundingClientRect();return {sel,bottom:r.bottom-lr.bottom,arrowWidth:ar.width,arrowHeight:ar.height,color:getComputedStyle(a).color};}),ticks:['.zg-r55-risk-panel','.zg-r55-component-panel'].map(sel=>{const e=document.querySelector(sel),t=e.querySelector('.zg-r55-mobile-ticks').getBoundingClientRect(),g=e.querySelector('.zg-r55-mobile-axis').getBoundingClientRect();return {sel,gap:g.top-t.bottom};})}));console.log('PANEL_POLISH',width,JSON.stringify(polish));for(const c of polish.cards){assert(c.bottom>=0&&c.bottom<=10,'legend bottom '+c.sel);assert.equal(c.arrowWidth,14);assert.equal(c.arrowHeight,14);assert.equal(c.color,'rgb(251, 191, 36)');}for(const t of polish.ticks)assert(t.gap>=0&&t.gap<=16,'tick gap '+t.sel);
    const panels=await page.locator('.zg-country-panel-grid .fg-card.fg-shared-shell:is(.usa-target-card,.korea-target-card),#market :is(.zg-r55-summary,.zg-r55-risk-panel,.zg-r55-component-panel)').evaluateAll(es=>es.map(e=>({border:getComputedStyle(e).borderLeftWidth})));assert.equal(panels.length,5);for(const s of panels)assert.equal(s.border,'1px');
    const outer=await page.locator('.zg-country-section,#market').evaluateAll(es=>es.map(e=>({border:getComputedStyle(e).borderTopWidth,background:getComputedStyle(e).backgroundColor})));assert.equal(outer.length,2);for(const s of outer){assert.equal(s.border,'0px');assert.equal(s.background,'rgba(0, 0, 0, 0)');}
    const titles=await page.locator('.usa-target-card .cnn-market-title h2,.korea-target-card .cnn-market-title h2,#market .zg-r55-heading,#market .zg-r55-risk-heading-inline,#market .zg-r55-economic-heading').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().height));assert.equal(titles.length,5);for(const h of titles)assert(Math.abs(h-30)<=1,'title height '+h);console.log('FIVE_PANEL_TITLE_HEIGHTS',width,titles);
    const headingMetrics=await page.locator('.usa-target-card .cnn-market-title h2,.korea-target-card .cnn-market-title h2,#market .zg-r55-heading>div:first-child>h2,#market .zg-r55-risk-heading-inline h2,#market .zg-r55-economic-heading h2,.zg-sector-score-card .zg-sector-heading-main h2,.zg-theme-score-card .zg-sector-heading-main h2').evaluateAll(es=>es.map(e=>{
      const s=getComputedStyle(e),r=e.getBoundingClientRect(),panel=e.closest('.fg-card,.zg-r55-heading,.zg-r55-risk-panel,.zg-r55-component-panel,.zg-sector-chart'),p=panel.getBoundingClientRect(),ps=getComputedStyle(panel);
      const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let node;const texts=[];while(node=walker.nextNode()){if(!node.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(node);const t=range.getBoundingClientRect();if(t.width)texts.push({text:node.textContent,height:t.height,top:t.top-p.top,left:t.left-p.left});}
      return {title:e.textContent,height:r.height,font:s.fontSize,weight:s.fontWeight,line:s.lineHeight,spacing:s.letterSpacing,family:s.fontFamily,top:r.top-p.top,left:r.left-p.left,radii:[ps.borderTopLeftRadius,ps.borderTopRightRadius,ps.borderBottomRightRadius,ps.borderBottomLeftRadius],border:ps.borderLeftWidth,innerTop:r.top-p.top-parseFloat(ps.borderTopWidth),innerLeft:(e.closest('.cnn-market-title')||e).getBoundingClientRect().left-p.left-parseFloat(ps.borderLeftWidth),right:r.right,periodLeft:panel.querySelector('.fg-period-slot,.zg-r55-header-controls')?.getBoundingClientRect().left??null,texts,icons:[...e.querySelectorAll('svg')].map(i=>({width:i.getBoundingClientRect().width,height:i.getBoundingClientRect().height}))};
    }));console.log('SEVEN_HEADING_METRICS',width,JSON.stringify(headingMetrics));const panelGeometry=await page.evaluate(()=>{const selectors=['.usa-target-card','.korea-target-card','#market .zg-r55-heading','#market .zg-r55-summary','#market .zg-r55-risk-panel','#market .zg-r55-component-panel','.zg-sector-score-card','.zg-theme-score-card'];return selectors.map(selector=>{const e=document.querySelector(selector),r=e.getBoundingClientRect(),s=getComputedStyle(e);return {selector,top:r.top,bottom:r.bottom,left:r.left,right:r.right,radii:[s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomRightRadius,s.borderBottomLeftRadius]};});});console.log('PANEL_GEOMETRY',width,JSON.stringify(panelGeometry));const cascade=await page.evaluate(()=>{const sels=['.usa-target-card','.korea-target-card','#market','.zg-sector-score-card','.zg-theme-score-card','.usa-target-card .cnn-market-title'];const props=['margin-top','margin-bottom','padding-top','padding-bottom','gap','row-gap','column-gap','letter-spacing'];const inspect=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),rules=[];const scan=rs=>{for(const rule of rs){if(rule instanceof CSSMediaRule&&!matchMedia(rule.conditionText).matches)continue;if(rule.selectorText){try{if(e.matches(rule.selectorText)){const values=Object.fromEntries(props.filter(p=>rule.style.getPropertyValue(p)).map(p=>[p,rule.style.getPropertyValue(p)+(rule.style.getPropertyPriority(p)?' !important':'')]));if(Object.keys(values).length)rules.push({selector:rule.selectorText,values});}}catch{}}else if(rule.cssRules)scan(rule.cssRules);}};for(const sheet of document.styleSheets){try{scan(sheet.cssRules)}catch{}}return {className:e.className,top:r.top,bottom:r.bottom,computed:Object.fromEntries(props.map(p=>[p,s.getPropertyValue(p)])),rules};};return sels.map(sel=>{let e=document.querySelector(sel);const chain=[];for(let i=0;e&&i<4;i++,e=e.parentElement)chain.push(inspect(e));return {sel,chain};});});console.log('PANEL_CASCADE',width,JSON.stringify(cascade));result.panelCascade=cascade;result.headingMetrics=headingMetrics;result.panelGeometry=panelGeometry;assert.deepEqual(panelGeometry[3].radii,['0px','0px','7px','7px']);for(const [a,b] of [[0,1],[1,2],[3,4],[4,5],[5,6],[6,7]])assert(Math.abs(panelGeometry[b].top-panelGeometry[a].bottom-8)<=1,'panel gap '+panelGeometry[b].selector);assert.equal(headingMetrics.length,7);for(const m of headingMetrics){assert.equal(m.height,30);assert.equal(m.font,'16px');assert.equal(m.weight,'800');assert.equal(m.line,'20px');assert(['normal','0px'].includes(m.spacing),'zero additional letter spacing '+m.title);assert.equal(m.border,'1px');assert.deepEqual(m.radii,m.title.includes('종합 시장 점수')?['7px','7px','0px','0px']:['7px','7px','7px','7px']);assert(Math.abs(m.innerTop)<=1,'title top '+m.title);assert(Math.abs(m.innerLeft-8)<=1,'title left '+m.title);if(m.periodLeft!==null)assert(m.right<=m.periodLeft+1,'title overlaps period '+m.title);assert(m.texts.length>0);assert.equal(m.family,headingMetrics[0].family);for(const t of m.texts){assert(Math.abs(t.height-headingMetrics[0].texts[0].height)<=.5,'text height '+m.title);assert(Math.abs(t.left-34)<=.5,'text left '+m.title);assert(Math.abs(t.top-headingMetrics[0].texts[0].top)<=.5,'text top '+m.title);}}

    const krRows=kr.locator('.kr-mobile-selector [data-kr-market]:visible');assert.equal(await krRows.count(),3);assert.equal(await kr.locator('[data-kr-market]:visible').count(),3,'no duplicate visible Korea market rows');
    assert.deepEqual(await krRows.evaluateAll(es=>es.map(e=>e.dataset.krMarket)),['kospi','kosdaq','konex'],'Korea mobile markets include KONEX');
    for(const row of await krRows.all()){const box=await row.boundingBox();assert(box&&Math.abs(box.height-22)<=1,'Korea equal row height');assert(await row.isDisabled());}
    const krRail=await kr.locator('.kr-mobile-selector').boundingBox();assert(krRail&&Math.abs(krRail.height-68)<=1);
    const krFooter=await kr.locator('.cnn-panel-note').boundingBox();assert(krFooter&&Math.abs(krFooter.height-20)<=1);
    assert.equal(await kr.locator('.cnn-footer-date').evaluate(el=>getComputedStyle(el).fontSize),'8px');
    const source=usa.locator('.fg-footer-slot .cnn-panel-note');const sourceBox=await source.boundingBox();assert(sourceBox&&Math.abs(sourceBox.height-20)<=1,'source footer 20px');
    const sourceIcon=await source.locator(':scope > svg').boundingBox();assert(sourceIcon&&Math.abs(sourceIcon.width-12)<=1&&Math.abs(sourceIcon.height-12)<=1,'source icon 12px');
    assert.equal(await source.locator(':scope > span > a').getAttribute('href'),'https://www.cnn.com/markets/fear-and-greed');assert(await source.locator('.cnn-footer-date').isVisible());
    for(const item of [source.locator(':scope > span > a'),source.locator('.cnn-footer-date')])assert.equal(await item.evaluate(el=>getComputedStyle(el).fontSize),'8px','source metadata font size');
    const checkBounds=async()=>{const g=await usa.evaluate(e=>{const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};const slot=e.querySelector('.fg-chart-slot'),score=e.querySelector('.fg-score-slot'),rail=e.querySelector('[aria-label="시장 선택"]'),svg=slot.querySelector('svg.recharts-surface');const clip=svg?.querySelector('clipPath[id*="recharts"] rect')??svg?.querySelector('clipPath rect');const grid=svg?.querySelector('.recharts-cartesian-grid-horizontal line');const matrix=svg?.getScreenCTM();const localX=grid?Math.min(Number(grid.getAttribute('x1')),Number(grid.getAttribute('x2'))):clip?Number(clip.getAttribute('x')):null;const plotX=matrix&&localX!==null?new DOMPoint(localX,0).matrixTransform(matrix).x:null;const button=rail.querySelector('[data-us-market="nasdaq"]');return {card:rect(e),slot:rect(slot),score:rect(score),rail:rect(rail),svg:svg?rect(svg):null,plotX,toggleRight:rect(button).right,ticks:[...svg.querySelectorAll('text')].filter(t=>/^(0|25|50|75|100)$/.test(t.textContent.trim())&&rect(t).x>=rect(svg).right-40).map(t=>({...rect(t),label:t.textContent.trim()}))}});assert(Math.abs(g.card.height-baseline.height)<=1,'USA card height stable');assert(g.rail.x>=g.card.x-1&&g.rail.right<=g.slot.x-1&&g.rail.bottom<=g.card.bottom+1,'market selector bounds');assert(g.svg&&g.svg.width>0&&g.svg.height>0,'chart rendered');assert(g.svg.x>=g.slot.x-1&&g.svg.right<=g.slot.right+1&&g.svg.y>=g.slot.y-1&&g.svg.bottom<=g.slot.bottom+1,'chart bounds');console.log('USA_PLOT_GEOMETRY',JSON.stringify({width,plotX:g.plotX,toggleRight:g.toggleRight,gap:g.plotX-g.toggleRight,slotX:g.slot.x,svgX:g.svg.x,svgGap:g.svg.x-g.toggleRight,svgWidth:g.svg.width,svgRight:g.svg.right,cardRight:g.card.right,ticks:g.ticks}));assert(g.svg.x-g.toggleRight>=4&&g.svg.x-g.toggleRight<=6,'SVG clearance');assert(g.svg.right<=g.card.right-1,'SVG inside card');assert([0,25,50,75,100].every(v=>g.ticks.some(t=>t.label===String(v)))&&g.ticks.every(t=>t.right<=g.card.right-1&&t.right<=g.svg.right+1),'Y axis labels inside chart');assert(g.plotX!==null&&g.plotX-g.toggleRight>=12&&g.plotX-g.toggleRight<=14,`plot gap ${g.plotX-g.toggleRight} width=${width}`);return g;};
    const tap=async(id,pressed)=>{const t=usa.locator('[data-us-market="'+id+'"]');await t.tap();await page.waitForFunction(({id,pressed})=>document.querySelector('.usa-target-card [data-us-market="'+id+'"]')?.getAttribute('aria-pressed')===String(pressed),{id,pressed});};
    for(const id of ['nasdaq','dow','russell'])await usa.locator('[data-us-market="'+id+'"]:enabled').waitFor();
    await usa.locator('.fg-chart-slot svg.recharts-surface').waitFor({state:'visible'});
    const initial=await checkBounds();
    const chartStyle=()=>usa.locator('.fg-chart-slot svg.recharts-surface').evaluate(svg=>({axes:[...svg.querySelectorAll('.recharts-cartesian-axis text')].map(t=>t.textContent),main:[...svg.querySelectorAll('.recharts-area-curve')].filter(p=>!p.closest('[class*="cnn-comparison-"]')).map(p=>({stroke:p.getAttribute('stroke'),width:p.getAttribute('stroke-width'),path:p.getAttribute('d')})),marker:!!svg.querySelector('.cnn-latest-point'),bands:[...svg.querySelectorAll('line.recharts-reference-line-line,.recharts-reference-line line')].map(l=>({stroke:l.getAttribute('stroke'),y:l.getAttribute('y1'),dash:l.getAttribute('stroke-dasharray')}))}));
    const offStyle=await chartStyle();
    const extremaCount=await usa.locator('.fg-chart-slot .zg-chart-extremum').count();assert(extremaCount>0,'OFF extrema present');
    const dowDot=await usa.locator('[data-us-market="dow"] span[aria-hidden="true"]').first().evaluate(el=>getComputedStyle(el).getPropertyValue('--market-dot').trim());assert.equal(dowDot,'#ec4899');
    for(const id of ['nasdaq','dow','russell']){await tap(id,true);await usa.locator('.cnn-comparison-'+id+' .recharts-area-curve').waitFor({state:'visible'});await checkBounds();}
    assert.equal(await usa.locator('[data-us-market][aria-pressed=true]').count(),4);
    for(const id of ['russell','dow','nasdaq'])await tap(id,false);
    assert.equal(await usa.locator('[data-us-market][aria-pressed=true]').count(),1);
    await usa.locator('.fg-chart-slot svg.recharts-surface').waitFor({state:'visible'});
    result.usaTouchAndBounds={initial,final:await checkBounds()};
    const ids=['nasdaq','dow','russell'], combinations=[];
    for(let mask=0;mask<8;mask++){
     const wanted=ids.filter((_,i)=>mask&(1<<i));
     for(const id of wanted)if(await usa.locator('[data-us-market="'+id+'"]').getAttribute('aria-pressed')!=='true')await tap(id,true);
     for(const id of ids.filter(id=>!wanted.includes(id)))if(await usa.locator('[data-us-market="'+id+'"]').getAttribute('aria-pressed')==='true')await tap(id,false);
     assert.deepEqual(await usa.locator('[data-us-market][aria-pressed=true]').evaluateAll(bs=>bs.map(b=>b.dataset.usMarket)),['usa',...wanted]);
     for(const c of await usa.locator('.cnn-score-comparisons').all())assert.equal(await c.isVisible(),false,`comparison hidden mask=${mask} width=${width}`);
     assert.equal(Math.round((await usa.locator('.cnn-score-value').boundingBox()).height),26);
     assert(await usa.locator('.usa-mobile-state').isVisible());
     await usa.locator('.fg-chart-slot svg.recharts-surface').waitFor({state:'visible'});
     assert.equal(await usa.locator('[class*="cnn-comparison-"] .recharts-area-curve').count(),wanted.length);
     assert.deepEqual(await chartStyle(),offStyle,'USA chart style preserved');
     assert.equal(await usa.locator('.fg-chart-slot .zg-chart-extremum').count(),mask?0:extremaCount,'extrema visibility contract');
     for(const line of await usa.locator('.cnn-comparison-dow .recharts-area-curve').all())assert.equal(await line.getAttribute('stroke'),'#ec4899');
     const mainFill=await usa.locator('.fg-chart-slot svg.recharts-surface').evaluate(svg=>[...svg.querySelectorAll('.recharts-area-area')].filter(p=>!p.closest('[class*="cnn-comparison-"]')).map(p=>p.getAttribute('fill')));assert(mainFill.length>0);assert(mainFill.every(fill=>mask?fill==='none':fill?.includes('cnn-fill')),'USA gradient contract');
     combinations.push({mask,markets:wanted,bounds:await checkBounds()});
    }
    assert.equal(combinations.length,8);
    result.usaSelectionCombinations=combinations;
    await usa.screenshot({path:output+'/'+width+'-usa-market.png'});

   }
   assert.deepEqual(errors,[]);
  }catch(e){failures.push({width,message:e.stack??String(e)});await page.screenshot({path:output+'/'+width+'-failure.png',fullPage:true}).catch(()=>{});}
  finally{await context.close();}
 }
}finally{await browser.close();writeFileSync(output+'/results.json',JSON.stringify({scope:'ISOLATED_FIXTURE',results,failures},null,2)+'\n');}
assert.deepEqual(failures,[]);
assert.equal(results.length,widths.length);
