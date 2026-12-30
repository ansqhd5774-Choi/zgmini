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
  page.on('response',r=>{if(new URL(r.url()).hostname==='www.tradingview-widget.com')frameResponses.push({url:r.url(),status:r.status()});});
  page.on('requestfailed',r=>failures.push({url:r.url(),error:r.failure()?.errorText}));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   return u.origin===new URL(base).origin||(u.protocol==='https:'&&(u.hostname==='tradingview.com'||u.hostname.endsWith('.tradingview.com')||u.hostname==='www.tradingview-widget.com'))?route.continue():route.abort();
  });
  await page.goto(base+'/companies/ionq/',{waitUntil:'domcontentloaded'});
  await page.locator('.zg-v4-chart-body').waitFor();
  const intro=page.locator('#zg-about-intro-dialog');
  if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
  for(const phase of ['initial','settled','resized']){
   if(phase==='settled')await page.waitForTimeout(12000);
   if(phase==='resized'){await page.setViewportSize({width:width===390?1280:390,height:900});await page.waitForTimeout(3000);}
   const geometry=await page.evaluate(()=>({viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,widgets:[...document.querySelectorAll('.zg-v4-quote-body,.zg-v4-chart-body')].map(host=>({kind:host.className,nodes:[host,...host.querySelectorAll('.tradingview-widget-container,.tradingview-widget-container__widget,iframe')].map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,cls:e.className,width:r.width,height:r.height,scrollWidth:e.scrollWidth,cssWidth:s.width,cssHeight:s.height,overflow:s.overflow,src:e.getAttribute('src')};})}))}));
   results.push({width,phase,geometry,failures:[...failures],frameResponses:[...frameResponses]});
   await page.screenshot({path:output+'/tradingview-'+width+'-'+phase+'.png'});
  }
  await context.close();
 }
} finally {writeFileSync(output+'/tradingview-baseline.json',JSON.stringify({sha:process.env.GITHUB_SHA,mode:'diagnostic baseline; real external widget requests allowed only for TradingView; embed document host explicitly allowed; no assertion of visual success',results},null,2));await browser.close();}
