import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const base=process.env.CHAT_PREVIEW_URL??'http://127.0.0.1:5173';
const output='artifacts/company-analysis-v4-browser';
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[];
try {
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  const page=await context.newPage();
  const failures=[]; const frameResponses=[];
  page.on('response',r=>{if(r.request().resourceType()==='document'&&new URL(r.url()).hostname.endsWith('.tradingview-widget.com'))frameResponses.push({url:r.url(),status:r.status()});});
  page.on('requestfailed',r=>failures.push({url:r.url(),error:r.failure()?.errorText}));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   return u.origin===new URL(base).origin||(u.protocol==='https:'&&(u.hostname==='tradingview.com'||u.hostname.endsWith('.tradingview.com')||u.hostname==='tradingview-widget.com'||u.hostname.endsWith('.tradingview-widget.com')))?route.continue():route.abort();
  });
  await page.goto(base+'/companies/ionq/',{waitUntil:'domcontentloaded'});
  await page.locator('.zg-v4-chart-body').waitFor();
  const intro=page.locator('#zg-about-intro-dialog');
  if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
  for(const phase of ['initial','settled','resized']){
   if(phase==='settled')await page.waitForTimeout(12000);
   if(phase==='resized'){await page.setViewportSize({width:width===390?1280:390,height:900});await page.waitForTimeout(3000);}
   const geometry=await page.evaluate(()=>({viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,widgets:[...document.querySelectorAll('.zg-v4-quote-body,.zg-v4-chart-body')].map(host=>({kind:host.className,nodes:[host,...host.querySelectorAll('.tradingview-widget-container,.tradingview-widget-container__widget,iframe')].map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,cls:e.className,width:r.width,height:r.height,scrollWidth:e.scrollWidth,cssWidth:s.width,cssHeight:s.height,overflow:s.overflow,src:e.getAttribute('src')};})}))}));
   const frameContents=[];
   for(const frame of page.frames().filter(f=>f.url().includes('/embed-widget/'))){
    try{const state=await frame.evaluate(()=>({readyState:document.readyState,bodyWidth:document.body?.scrollWidth??0,canvasCount:document.querySelectorAll('canvas').length,bodyText:(document.body?.innerText??'').slice(0,150)}));frameContents.push({url:frame.url().split('#')[0],...state});}
    catch(e){frameContents.push({url:frame.url().split('#')[0],error:String(e).slice(0,200)});}
   }
   results.push({width,phase,geometry,failures:[...failures],frameResponses:[...frameResponses],frameContents});
   if(phase!=='initial'){
    const quote=geometry.widgets[0],chart=geometry.widgets[1];
    const qFrame=quote.nodes.find(n=>n.tag==='IFRAME'),cFrame=chart.nodes.find(n=>n.tag==='IFRAME');
    if(!qFrame||!cFrame)throw Error('TradingView embed iframes missing after settlement');
    if(quote.nodes[0].height<qFrame.height+8)throw Error('Single-quote iframe taller than padded parent: clipped');
    if(cFrame.width<chart.nodes[0].width-2)throw Error('Advanced chart iframe narrower than chart parent');
    if(cFrame.height<180)throw Error('Advanced chart iframe too short');
    const chartContent=frameContents.find(f=>f.url.includes('/advanced-chart/'));
    if(!chartContent||chartContent.readyState!=='complete'||chartContent.canvasCount<1)throw Error('TradingView chart content was not painted');
    const failedEmbeds=failures.filter(f=>['/embed-widget/','/ws/','/w/'].some(p=>f.url.includes('tradingview-widget.com'+p)));
    if(failedEmbeds.length)throw Error('Required TradingView widget resource failed: '+JSON.stringify(failedEmbeds.slice(0,3)));
    if(frameResponses.filter(r=>r.url.includes('/embed-widget/')&&r.status===200).length<2)throw Error('Embed document HTTP 200 missing');
   }
   await page.screenshot({path:output+'/tradingview-'+width+'-'+phase+'.png'});
  }
  await context.close();
 }
} finally {writeFileSync(output+'/tradingview-baseline.json',JSON.stringify({sha:process.env.GITHUB_SHA,mode:'diagnostic baseline; real external widget requests allowed only for TradingView; embed document host explicitly allowed; no assertion of visual success',results},null,2));await browser.close();}
