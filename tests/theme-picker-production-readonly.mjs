import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const base='https://zgmini.kr';
const dir='artifacts/theme-picker-production';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[];
try{
 for(const width of [320,390,430,600,601,1280,1650]){
  const page=await browser.newPage({viewport:{width,height:900},locale:'ko-KR',serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.addInitScript(()=>sessionStorage.setItem('zgmini-about-intro-dismissed-r1','1'));
   await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===base&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort();});
   const response=await page.goto(base+'/',{waitUntil:'domcontentloaded'});
   assert.equal(response.status(),200);assert.equal(new URL(page.url()).origin,base);
   await page.locator('#strength').scrollIntoViewIfNeeded({timeout:30000});
   const card=page.locator('.zg-theme-score-card').first();
   await card.getByRole('button',{name:'테마 목록 펼치기'}).click({timeout:30000});
   const panel=card.locator('.zg-theme-picker-panel');
   const grid=panel.locator('.zg-theme-picker-options');
   const options=grid.locator('button');
   await options.first().waitFor({state:'visible'});
   await panel.evaluate(async node=>{await Promise.all(node.getAnimations().map(animation=>animation.finished));});
   const names=await options.evaluateAll(nodes=>nodes.map(n=>n.title));
   assert.ok(names.length>1);assert.equal(new Set(names).size,names.length);
   const snapshot=()=>options.evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.title,n.getAttribute('aria-pressed')])));
   const scores=()=>options.evaluateAll(nodes=>nodes.map(n=>({name:n.title,score:n.querySelector('.zg-sector-legend-score')?.textContent?.trim()})));
   const verifyOrder=(rows,asc)=>{let previous=null,missing=false,valid=0;for(const row of rows){if(row.score==='—'){missing=true;continue;}assert.match(row.score??'',/^\d+$/);const value=Number(row.score);assert.equal(missing,false,'Missing scores must be last');if(previous!==null)assert.ok(asc?value>=previous:value<=previous,JSON.stringify(row));previous=value;valid++;}assert.ok(valid>1);};
   const before=await snapshot();
   const descending=await scores();verifyOrder(descending,false);
   await panel.getByRole('button',{name:'↑ 낮은순'}).click();
   assert.equal(await panel.getByRole('button',{name:'↑ 낮은순'}).getAttribute('aria-pressed'),'true');
   assert.deepEqual(await snapshot(),before);
   const ascending=await scores();verifyOrder(ascending,true);
   assert.deepEqual(Object.fromEntries(ascending.map(x=>[x.name,x.score])),Object.fromEntries(descending.map(x=>[x.name,x.score])));
   await panel.getByRole('button',{name:'↓ 높은순'}).click();
   assert.deepEqual(await snapshot(),before);
   assert.deepEqual(await options.evaluateAll(nodes=>nodes.map(n=>n.title)),names);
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
   const target=names.find(n=>n==='반도체');assert.ok(target);
   await search.fill(target);await options.filter({has:page.locator('.zg-theme-picker-name',{hasText:target})}).first().click();
   for(const q of ['반도체','Semiconductor','semi','chip','ㅂㄷㅊ','QKSEHCP','qksehcp']){
    await search.fill(q);assert.equal(await options.filter({hasText:target}).count(),1,q);assert.equal(await options.filter({hasText:target}).getAttribute('aria-pressed'),'true',q);
   }
   await search.fill('zzzzzz');assert.equal(await options.count(),0);assert.equal(await panel.getByRole('status').innerText(),'검색 결과 없음');
   await panel.getByRole('button',{name:'검색어 지우기'}).click();
   assert.equal(await options.count(),names.length);assert.equal(await options.filter({hasText:'반도체'}).getAttribute('aria-pressed'),'true');
   await panel.getByRole('button',{name:/전체 해제/}).click();assert.equal(await grid.locator('button[aria-pressed=true]').count(),0);
   assert.equal(await grid.locator('button[aria-pressed=true]').count(),0);
   assert.equal((await panel.locator('.zg-theme-picker-count').innerText()).replace(/\s+/g,' ').trim(),'0 / '+names.length);
   assert.deepEqual(errors,[]);
   await page.screenshot({path:dir+'/'+width+'.png'});
   results.push({width,themeCount:names.length,ascending,descending,...metrics,heights,toolbarFits,touch,status:'PASS'});
  }catch(e){await page.screenshot({path:dir+'/'+width+'-fail.png'}).catch(()=>{});throw e;}finally{await page.close();}
 }
}finally{await browser.close();writeFileSync(dir+'/results.json',JSON.stringify(results,null,2));}
