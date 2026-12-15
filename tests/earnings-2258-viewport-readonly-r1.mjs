import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';

const base=(process.env.EARNINGS_PUBLIC_BASE_URL??'https://zgmini.kr').replace(/\/$/,'');
const routes=[
 {name:'detail',path:'/economic-indicators/earnings/',checkNote:true},
 {name:'summary',path:'/economic-indicators/',checkNote:false},
];
const widths=[320,375,390,1280,1440];
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
mkdirSync('artifacts/earnings-2258-viewport',{recursive:true});
const records=[];
try{
 for(const route of routes){
  for(const width of widths){
   const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1,locale:'ko-KR',reducedMotion:'reduce'});
   const pageErrors=[];
   page.on('pageerror',e=>pageErrors.push(e.message));
   const response=await page.goto(base+route.path,{waitUntil:'domcontentloaded',timeout:60000});
   assert.equal(response?.status(),200,route.name+' '+width+'px: public page HTTP status');
   await page.waitForTimeout(1200);
   const snapshot=await page.evaluate(({width,checkNote})=>{
    const root=document.documentElement;
    const main=document.querySelector('main')??document.body;
    const notes=checkNote?[...document.querySelectorAll('.earnings-recession-target-card .cnn-panel-note')].map(el=>{
     const r=el.getBoundingClientRect(),s=getComputedStyle(el);
     return {text:el.innerText,clientWidth:el.clientWidth,scrollWidth:el.scrollWidth,
      clientHeight:el.clientHeight,scrollHeight:el.scrollHeight,
      whiteSpace:s.whiteSpace,flexWrap:s.flexWrap,
      rect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
    }):[];
    return {requestedViewport:width,innerWidth:window.innerWidth,
     documentClientWidth:root.clientWidth,documentScrollWidth:root.scrollWidth,
     bodyClientWidth:document.body.clientWidth,bodyScrollWidth:document.body.scrollWidth,
     mainWidth:main.getBoundingClientRect().width,
     horizontalOverflow:root.scrollWidth>root.clientWidth+1,
     noteCount:notes.length,notes};
   },{width,checkNote:route.checkNote});
   assert.equal(snapshot.innerWidth,width,route.name+' requested viewport must be the real innerWidth');
   assert.ok(Math.abs(snapshot.documentClientWidth-width)<=2,
    route.name+' document client width must match the real viewport: '+JSON.stringify(snapshot));
   assert.equal(snapshot.horizontalOverflow,false,route.name+' '+width+'px must not horizontally overflow');
   assert.deepEqual(pageErrors,[],route.name+' '+width+'px has no browser page errors');
   if(route.checkNote){
    assert(snapshot.noteCount>0,'detail page must render the earnings source note');
    for(const note of snapshot.notes){
     assert.match(note.text,/NOT PIT/i,'source note preserves the NOT PIT disclosure');
     assert.equal(note.whiteSpace,'normal','source note permits wrapping');
     assert(note.scrollWidth<=note.clientWidth+1,'source note has no horizontal clipping: '+JSON.stringify(note));
     assert(note.scrollHeight<=note.clientHeight+1,'source note has no vertical clipping: '+JSON.stringify(note));
     assert(note.rect.left>=0&&note.rect.right<=width+1,'source note fits viewport: '+JSON.stringify(note.rect));
    }
   }
   records.push({route:route.name,...snapshot});
   await page.screenshot({path:'artifacts/earnings-2258-viewport/'+route.name+'-'+width+'.png',fullPage:true});
   await page.close();
   console.log('PASS earnings '+route.name+' actual viewport '+width+'px');
  }
 }
}finally{await browser.close();}
console.log(JSON.stringify({schema:'EARNINGS_2258_VIEWPORT_READONLY_V1',records},null,2));
