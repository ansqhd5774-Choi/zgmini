import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const base=process.env.CHAT_PREVIEW_URL??'http://127.0.0.1:5173';
assert.equal(new URL(base).hostname,'127.0.0.1');
const names=['반도체','양자컴퓨터','원전·SMR','로봇·자동화','사이버보안','핀테크','자율주행','반려동물 산업','우주·위성'];
const date='2026-12-29';
const feed={version:'ZGMINI_THEME_PAID_HOURLY_V1',status:'READY',observationDate:date,themes:names.map((theme,i)=>({theme,score:90-i,history:[{date,score:90-i}]}))};
const dir='artifacts/theme-picker-search';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[];
try{
 for(const width of [320,390,430,600,601,1280,1650]){
  const page=await browser.newPage({viewport:{width,height:900},locale:'ko-KR',serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.addInitScript(()=>sessionStorage.setItem('zgmini-about-intro-dismissed-r1','1'));
   await page.route('https://**',r=>r.abort());
   await page.route('**/api/**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(new URL(r.request().url()).pathname==='/api/theme-fear-greed'?feed:{status:'UNAVAILABLE',user:null})}));
   await page.goto(base+'/',{waitUntil:'domcontentloaded'});
   await page.locator('#strength').scrollIntoViewIfNeeded({timeout:30000});
   const card=page.locator('.zg-theme-score-card').first();
   await card.getByRole('button',{name:'테마 목록 펼치기'}).click({timeout:30000});
   const panel=card.locator('.zg-theme-picker-panel');
   const grid=panel.locator('.zg-theme-picker-options');
   const options=grid.locator('button');
   await options.first().waitFor({state:'visible'});
   await panel.evaluate(async node=>{await Promise.all(node.getAnimations().map(animation=>animation.finished));});
   assert.equal(await options.count(),names.length);
   await panel.getByRole('button',{name:'↑ 낮은순'}).click();
   assert.match(await options.first().innerText(),/우주·위성/);
   await options.first().click();
   const pressed=await options.first().getAttribute('aria-pressed');
   await panel.getByRole('button',{name:'↓ 높은순'}).click();
   assert.match(await options.first().innerText(),/반도체/);
   assert.equal(await options.last().getAttribute('aria-pressed'),pressed);
   const heights=await panel.locator('.zg-theme-picker-toolbar').evaluate(el=>Array.from(el.children).map(n=>n.getBoundingClientRect().height));
   assert.deepEqual(heights,Array(4).fill(width<=600?36:30));
   await panel.getByRole('textbox',{name:'테마 검색'}).fill('반');
   const touch=width<=600?await panel.locator('.zg-theme-picker-toolbar').evaluate(el=>{
    const targets=[...el.querySelectorAll('.zg-theme-picker-sort button'),el.querySelector(':scope > button'),el.querySelector('input'),el.querySelector('.zg-theme-picker-search button')];
    const regions=targets.map(node=>{const r=node.getBoundingClientRect();return {node,left:r.left,right:r.right,top:(r.top+r.bottom)/2-22,bottom:(r.top+r.bottom)/2+22};});
    for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++){const a=regions[i],b=regions[j];if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>0.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>0.5)throw Error('Touch target rectangle overlap: '+a.node.textContent+' / '+b.node.textContent);}
    return targets.map(node=>{const r=node.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;const hits=Array.from({length:44},(_,i)=>{const hit=document.elementFromPoint(x,y-21.5+i);return hit===node||node.contains(hit)});const missed=[];for(let dx=1;dx<r.width-1;dx+=1)for(let dy=0;dy<44;dy++){const hit=document.elementFromPoint(r.left+dx,y-21.5+dy);if(hit!==node&&!node.contains(hit))missed.push([dx,dy]);}return {label:node.getAttribute('aria-label')||node.textContent,height:r.height,hitPixels:hits.filter(Boolean).length,missedPixels:missed.length};});
   }):[];
   if(width<=600)for(const target of touch){assert.equal(target.hitPixels,44,JSON.stringify(target));assert.equal(target.missedPixels,0,JSON.stringify(target));}
   await panel.getByRole('button',{name:'검색어 지우기'}).click();
   const metrics=await grid.evaluate(el=>({columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,overflow:el.scrollWidth>el.clientWidth+1}));
   assert.equal(metrics.columns,width<=600?3:4);assert.equal(metrics.overflow,false);
   const toolbar=panel.locator('.zg-theme-picker-toolbar');
   const toolbarFits=await toolbar.evaluate(el=>el.scrollWidth<=el.clientWidth+1);
   assert.equal(toolbarFits,true,'Toolbar overflow at '+width+'px');
   await page.screenshot({path:dir+'/'+width+'-open.png'});
   const search=panel.getByRole('textbox',{name:'테마 검색'});
   await panel.getByRole('button',{name:/전체 해제/}).click();
   await search.fill('반도체');await options.first().click();
   for(const q of ['반도체','Semiconductor','semi','chip','ㅂㄷㅊ','QKSEHCP','qksehcp']){
    await search.fill(q);assert.equal(await options.count(),1,q);assert.equal(await options.first().getAttribute('aria-pressed'),'true',q);
   }
   for(const q of ['반','QKS']){await search.fill(q);assert.equal(await options.count(),2,q);}
   await search.fill('zzzzzz');assert.equal(await options.count(),0);assert.equal(await panel.getByRole('status').innerText(),'검색 결과 없음');
   await panel.getByRole('button',{name:'검색어 지우기'}).click();
   assert.equal(await options.count(),names.length);assert.equal(await options.filter({hasText:'반도체'}).getAttribute('aria-pressed'),'true');
   await panel.getByRole('button',{name:/전체 해제/}).click();assert.equal(await grid.locator('button[aria-pressed=true]').count(),0);
   assert.equal(await grid.locator('button[aria-pressed=true]').count(),0);
   assert.equal((await panel.locator('.zg-theme-picker-count').innerText()).replace(/\s+/g,' ').trim(),'0 / '+names.length);
   assert.deepEqual(errors,[]);
   await page.screenshot({path:dir+'/'+width+'.png'});
   results.push({width,...metrics,heights,toolbarFits,touch,status:'PASS'});
  }catch(e){await page.screenshot({path:dir+'/'+width+'-fail.png'}).catch(()=>{});throw e;}finally{await page.close();}
 }
}finally{await browser.close();writeFileSync(dir+'/results.json',JSON.stringify(results,null,2));}
