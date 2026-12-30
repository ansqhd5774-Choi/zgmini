import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const base=process.env.CHAT_PREVIEW_URL??'http://127.0.0.1:5173';
assert.equal(new URL(base).hostname,'127.0.0.1');
const out='artifacts/company-analysis-v4-browser';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[];
try {
 for(const width of [390,430,1280,1650]){
  const page=await browser.newPage({viewport:{width,height:900}});
  try {
   await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
   assert.equal((await page.goto(base,{waitUntil:'domcontentloaded'}))?.status(),200);
   const panel=page.locator('#market .zg-r55-component-panel');
   await panel.waitFor();
   const read=async locator=>locator.evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {border:s.borderTopWidth,style:s.borderTopStyle,color:s.borderTopColor,radius:s.borderTopLeftRadius,bg:s.backgroundColor,padding:s.paddingLeft,rightPadding:s.paddingRight,left:r.left,right:r.right,width:r.width,scroll:e.scrollWidth,client:e.clientWidth};});
   const economic=await read(panel),risk=await read(page.locator('#market .zg-r55-risk-panel'));
   results.push({width,economic,risk});
   await panel.screenshot({path:out+'/economic-frame-'+width+'.png'});
   assert(economic.scroll<=economic.client+1,'panel overflow');
   if(width<=540){
    for(const k of ['border','style','color','radius','bg','padding','rightPadding'])assert.equal(economic[k],risk[k],width+' '+k);
    assert.equal(economic.border,'1px');assert.equal(economic.style,'solid');
    assert.notEqual(economic.bg,'rgba(0, 0, 0, 0)');
    assert(Math.abs(economic.left-risk.left)<=1);assert(Math.abs(economic.right-risk.right)<=1);
   }else{
    assert.equal(economic.border,'0px');assert.equal(economic.radius,'0px');assert.equal(economic.padding,'0px');assert.equal(economic.bg,'rgba(0, 0, 0, 0)');
   }
  }finally{await page.close();}
 }
}finally{writeFileSync(out+'/economic-frame.json',JSON.stringify({sha:process.env.GITHUB_SHA,results},null,2));await browser.close();}
assert.equal(results.length,4);
