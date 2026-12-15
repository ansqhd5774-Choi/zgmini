import assert from 'node:assert/strict';
import {mkdirSync,readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const css=readFileSync('app/earnings-recession/earnings-inflation-layout.css','utf8');
const artifactDir='artifacts/earnings-viewport-readonly';
mkdirSync(artifactDir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const footerText='E1 저장 추이74.3점 · E1-R5 · 진단점수와 별도';
try{
 for(const width of [320,375,390,1280,1440]){
  const page=await browser.newPage({viewport:{width,height:900},locale:'ko-KR',deviceScaleFactor:1});
  const html='<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+
   '*{box-sizing:border-box}html,body{margin:0;padding:0;width:100%;min-width:0}'+
   'body{font-family:Arial,sans-serif}.fg-card{display:grid;width:100%;min-width:0}'+
   '.fg-footer-slot{min-width:0}.cnn-panel-note{display:flex;min-width:0;overflow:hidden}'+
   '</style><style>'+css+'</style></head><body><main style="width:100%;max-width:none;min-width:0">'+
   '<section class="cnn-reference-panel fg-card fg-shared-shell earnings-recession-target-card">'+
   '<div class="fg-header-slot"></div><div class="fg-content-slot"><div class="fg-score-slot"></div><div class="fg-analysis-slot"></div></div>'+
   '<div class="fg-footer-slot"><div class="cnn-panel-note earnings-r2-source-note"><span>E1 저장 추이</span><strong>74.3점 · E1-R5 · 진단점수와 별도</strong></div></div>'+
   '</section></main></body></html>';
  await page.setContent(html,{waitUntil:'load'});
  const m=await page.evaluate(()=>{
   const card=document.querySelector('.earnings-recession-target-card'),footer=document.querySelector('.fg-footer-slot');
   const note=document.querySelector('.cnn-panel-note'),strong=note.querySelector('strong');
   const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,width:r.width,height:r.height,right:r.right};};
   return {innerWidth:window.innerWidth,clientWidth:document.documentElement.clientWidth,
    documentScrollWidth:document.documentElement.scrollWidth,card:rect(card),footer:rect(footer),
    note:rect(note),strong:rect(strong),noteScrollWidth:note.scrollWidth,noteClientWidth:note.clientWidth,
    noteScrollHeight:note.scrollHeight,noteClientHeight:note.clientHeight,
    strongScrollWidth:strong.scrollWidth,strongClientWidth:strong.clientWidth,text:note.textContent};
  });
  assert.equal(m.innerWidth,width,String(width)+'px innerWidth');
  assert.equal(m.clientWidth,width,String(width)+'px document clientWidth');
  assert(m.documentScrollWidth<=width,String(width)+'px no horizontal overflow');
  assert.equal(m.text,footerText,String(width)+'px existing note text unchanged');
  if(width<=767){
   assert(m.footer.height>=32,String(width)+'px footer grows with content');
   assert(m.noteScrollWidth<=m.noteClientWidth+1,String(width)+'px note width');
   assert(m.noteScrollHeight<=m.noteClientHeight+1,String(width)+'px note height');
   assert(m.strongScrollWidth<=m.strongClientWidth+1,String(width)+'px source text width');
   assert(m.strong.height>14,String(width)+'px source note wraps');
  }
  await page.screenshot({path:artifactDir+'/footer-'+width+'.png',fullPage:false});
  console.log('PASS earnings footer fixture '+width+'px '+JSON.stringify({footerHeight:m.footer.height,noteHeight:m.note.height}));
  await page.close();
 }
 for(const [name,url,selector] of [
  ['earnings-detail','https://zgmini.kr/economic-indicators/earnings/','[data-testid="earnings-recession-detail-hero"]'],
  ['economic-summary','https://zgmini.kr/economic-indicators/','body']
 ]){
  const page=await browser.newPage({viewport:{width:1440,height:900},locale:'ko-KR',deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.locator(selector).waitFor({state:'visible',timeout:30000});
  await page.waitForTimeout(1000);
  const m=await page.evaluate(()=>{
   const target=document.querySelector('[data-testid="earnings-recession-detail-hero"]')||document.querySelector('main')||document.body;
   const r=target.getBoundingClientRect();
   return {innerWidth:window.innerWidth,clientWidth:document.documentElement.clientWidth,
    documentScrollWidth:document.documentElement.scrollWidth,target:{x:r.x,right:r.right},textLength:document.body.innerText.length};
  });
  assert.equal(m.innerWidth,1440,name+' innerWidth');
  assert.equal(m.clientWidth,1440,name+' clientWidth');
  assert(m.documentScrollWidth<=1441,name+' horizontal overflow');
  assert(m.target.x>=-1&&m.target.right<=1441,name+' content bounds');
  assert(m.textLength>0,name+' content loaded');
  assert.deepEqual(errors,[],name+' page errors');
  await page.screenshot({path:artifactDir+'/'+name+'-1440.png',fullPage:false});
  console.log('PASS public wide viewport '+name+' '+JSON.stringify(m));
  await page.close();
 }
}finally{await browser.close();}
