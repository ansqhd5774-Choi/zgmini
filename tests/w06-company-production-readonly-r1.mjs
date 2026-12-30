import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const base='https://zgmini.kr';
const output='artifacts/w06-company-production';
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[], failures=[];
try{
 for(const width of [390,768,1280,1650,1920]){
  const context=await browser.newContext({viewport:{width,height:900},locale:'ko-KR',serviceWorkers:'block'});
  try{
   await context.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin&&['GET','HEAD'].includes(route.request().method())?route.continue():route.abort());
   let baseline;
   for(const [path,selector] of [['/','.zg-dashboard > .zg-container'],['/companies/','.zg-company-page > .zg-container'],['/companies/ionq/','.zg-company-page > .zg-container'],['/companies/nasdaq-aapl-0000320193/','.zg-company-page > .zg-container']]){
    const page=await context.newPage();
    try{
     const response=await page.goto(base+path,{waitUntil:'domcontentloaded',timeout:45000});
     assert.equal(response?.status(),200,path);
     assert.equal(new URL(page.url()).origin,base,'unexpected origin');
     const panel=page.locator(selector);await panel.waitFor();
     await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
     const geometry=await panel.evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth};});
     results.push({width,path,geometry});
     await page.screenshot({path:output+'/shared-layout-'+width+'-'+(path.replaceAll('/','-')||'home')+'.png'});
     if(path==='/')baseline=geometry;
     else{
      assert(baseline,'dashboard baseline missing');
      for(const key of ['left','right','width'])assert(Math.abs(geometry[key]-baseline[key])<=1,path+' '+key+' mismatch at '+width);
     }
     assert(geometry.documentWidth<=width+1,'document overflow '+path);
     assert(geometry.scrollWidth<=geometry.clientWidth+1,'container overflow '+path);
    }catch(e){failures.push({width,path,error:String(e)});}finally{await page.close();}
   }
  }finally{await context.close();}
 }
}finally{writeFileSync(output+'/shared-layout-geometry.json',JSON.stringify({workflowSha:process.env.GITHUB_SHA,observedAt:new Date().toISOString(),origin:base,results,failures},null,2));await browser.close();}
assert.equal(results.length,20,'incomplete geometry evidence');
assert.deepEqual(failures,[]);
