import assert from 'node:assert/strict';
import {mkdirSync,readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const root='../';
const globalCss=readFileSync(root+'app/globals.css','utf8');
const detailCss=readFileSync(root+'app/economic-indicators/economic-detail.css','utf8');
const artifactDir=root+'artifacts/economic-earnings-footer-readonly';
mkdirSync(artifactDir,{recursive:true});
const disclosure='실제 저장 E1-R5 점수 우선 · 과거 참조 이력은 현재 빈티지 관측기간 재구성(NOT PIT)';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const width of [320,375,390,1280,1440]){
  const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1});
  const html='<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+
   globalCss+'\n'+detailCss+
   '</style><style>html,body{width:100%;min-width:0;margin:0;padding:0}'+
   '.economic-detail-page{width:100%;min-width:0;padding:0}'+
   '.economic-target-card{width:100%;min-width:0;container-type:inline-size}'+
   '</style></head><body><main class="economic-detail-page" data-economic-domain="earnings">'+
   '<section class="cnn-reference-panel fg-card fg-shared-shell economic-target-card" data-testid="economic-earnings-hero">'+
   '<div class="fg-footer-slot"><div class="cnn-panel-note"><span>차트 원칙</span><strong>'+disclosure+'</strong></div></div>'+
   '</section></main></body></html>';
  await page.setContent(html,{waitUntil:'load'});
  const m=await page.evaluate(()=>{ 
   const note=document.querySelector('.economic-target-card .cnn-panel-note');
   const strong=note.querySelector('strong'),footer=document.querySelector('.economic-target-card .fg-footer-slot');
   const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height};};
   return {innerWidth:window.innerWidth,clientWidth:document.documentElement.clientWidth,
    scrollWidth:document.documentElement.scrollWidth,footer:rect(footer),note:rect(note),strong:rect(strong),
    noteText:note.innerText,noteClientWidth:note.clientWidth,noteScrollWidth:note.scrollWidth,
    noteClientHeight:note.clientHeight,noteScrollHeight:note.scrollHeight,
    strongClientWidth:strong.clientWidth,strongScrollWidth:strong.scrollWidth,
    whiteSpace:getComputedStyle(strong).whiteSpace,flexWrap:getComputedStyle(note).flexWrap};
  });
  assert.equal(m.innerWidth,width,String(width)+'px viewport width');
  assert.equal(m.clientWidth,width,String(width)+'px document width');
  assert(m.scrollWidth<=width,String(width)+'px document horizontal overflow');
  assert.equal(m.noteText.replace(/\s+/g,' ').trim(),'차트 원칙 '+disclosure,String(width)+'px complete E1-R5 disclosure');
  if(width<=767){
   assert(m.footer.height>=40,String(width)+'px footer auto height');
   assert.equal(m.whiteSpace,'normal',String(width)+'px disclosure wrapping');
   assert.equal(m.flexWrap,'wrap',String(width)+'px note flex wrap');
   assert(m.noteScrollWidth<=m.noteClientWidth+1,String(width)+'px note horizontal clipping');
   assert(m.noteScrollHeight<=m.noteClientHeight+1,String(width)+'px note vertical clipping');
   assert(m.strongScrollWidth<=m.strongClientWidth+1,String(width)+'px strong horizontal clipping');
  }
  await page.screenshot({path:artifactDir+'/earnings-footer-'+width+'.png',fullPage:false});
  console.log('PASS economic earnings footer '+width+'px '+JSON.stringify({footerHeight:m.footer.height,noteHeight:m.note.height}));
  await page.close();
 }

 // Verify the deployed public pages at the same real browser viewport widths.
 const publicBase='https://zgmini.kr';
 for(const route of [
  {name:'earnings-detail',path:'/economic-indicators/earnings/',detail:true},
  {name:'economic-summary',path:'/economic-indicators/',detail:false},
 ]){
  for(const width of [320,375,390,1280,1440]){
   const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1,locale:'ko-KR',reducedMotion:'reduce'});
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   const response=await page.goto(publicBase+route.path,{waitUntil:'domcontentloaded',timeout:60000});
   assert.equal(response?.status(),200,route.name+' '+width+'px HTTP');
   if(route.detail){
    await page.locator('[data-testid="economic-earnings-hero"]').waitFor({state:'visible',timeout:30000});
    await page.waitForFunction(()=>document.querySelector('[data-testid="economic-earnings-hero"] .cnn-panel-note strong')?.innerText.includes('NOT PIT')===true,null,{timeout:20000});
   }else{
    await page.locator('main').first().waitFor({state:'visible',timeout:30000});
    await page.waitForTimeout(500);
   }
   const metrics=await page.evaluate(({width,detail})=>{
    const root=document.documentElement;
    const card=document.querySelector('[data-testid="economic-earnings-hero"]');
    const note=detail?card?.querySelector('.cnn-panel-note'):null;
    const strong=note?.querySelector('strong');
    const rect=element=>{if(!element)return null;const r=element.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height};};
    return {innerWidth:window.innerWidth,clientWidth:root.clientWidth,scrollWidth:root.scrollWidth,
     mainWidth:document.querySelector('main')?.getBoundingClientRect().width??0,
     card:rect(card),note:rect(note),strong:rect(strong),
     noteText:note?.innerText??null,noteClientWidth:note?.clientWidth??null,noteScrollWidth:note?.scrollWidth??null,
     noteClientHeight:note?.clientHeight??null,noteScrollHeight:note?.scrollHeight??null,
     strongClientWidth:strong?.clientWidth??null,strongScrollWidth:strong?.scrollWidth??null,
     strongWhiteSpace:strong?getComputedStyle(strong).whiteSpace:null,
     noteFlexWrap:note?getComputedStyle(note).flexWrap:null};
   },{width,detail:route.detail});
   assert.equal(metrics.innerWidth,width,route.name+' actual innerWidth');
   assert(Math.abs(metrics.clientWidth-width)<=1,route.name+' actual document width '+JSON.stringify(metrics));
   assert(metrics.scrollWidth<=width+1,route.name+' horizontal overflow '+JSON.stringify(metrics));
   assert(metrics.mainWidth>0,route.name+' main content loaded');
   if(route.detail){
    assert(metrics.noteText?.includes('NOT PIT'),'complete NOT PIT disclosure present');
    if(width<=767){
     assert.equal(metrics.strongWhiteSpace,'normal','mobile source notice wraps');
     assert.equal(metrics.noteFlexWrap,'wrap','mobile footer uses wrapping');
     assert(metrics.noteScrollWidth<=metrics.noteClientWidth+1,'mobile note horizontal clipping '+JSON.stringify(metrics));
     assert(metrics.noteScrollHeight<=metrics.noteClientHeight+1,'mobile note vertical clipping '+JSON.stringify(metrics));
     assert(metrics.strongScrollWidth<=metrics.strongClientWidth+1,'mobile source text clipping '+JSON.stringify(metrics));
     assert(metrics.note.left>=0&&metrics.note.right<=width+1,'mobile note remains within viewport');
    }
   }
   assert.deepEqual(errors,[],route.name+' browser page errors');
   await page.screenshot({path:artifactDir+'/live-'+route.name+'-'+width+'.png',fullPage:true});
   console.log('PASS live production '+route.name+' '+width+'px '+JSON.stringify(metrics));
   await page.close();
  }
 }

}finally{await browser.close();}
