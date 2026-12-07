import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {chromium} from 'playwright';
// Real Production GET and pointer/touch interactions. No mocked responses,
// credentials, provider collection, operating configuration or database writes.
const output='artifacts/functional-provider-production-ui';fs.mkdirSync(output,{recursive:true});
const sourceSha256=createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex');
const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'chrome'}:{})}),results=[];let currentPage=null;
try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const mobile=viewport.width<600,context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,locale:'ko-KR',timezoneId:'Asia/Seoul'}),page=await context.newPage();currentPage=page;
 let receipt=null;page.on('response',async r=>{if(new URL(r.url()).pathname==='/api/api-connection-health')try{receipt={status:r.status(),value:await r.json()};}catch{}});
 await page.goto('https://zgmini.kr/',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>document.querySelector('.zg-collection-health button')?.getAttribute('aria-label')?.includes('API :'),null,{timeout:60000});
 const intro=page.locator('#zg-about-intro-dialog');if(await intro.isVisible())await intro.getByRole('button',{name:'닫기',exact:true}).click();
 const button=page.locator('.zg-collection-health button');assert.equal(await button.getAttribute('aria-expanded'),'false');
 if(mobile)await button.tap();else await button.hover();
 const popup=page.locator('#zg-collection-health-popup');await popup.waitFor({state:'visible',timeout:10000});
 assert.equal(await button.getAttribute('aria-expanded'),'true');assert.equal(receipt?.status,200);
 const f=receipt.value.functional;assert.equal(f?.inventoryComplete,true);assert.equal(f.source,'PC_FUNCTIONAL_PROVIDER_V1');
 const text=await popup.innerText();assert.match(text,new RegExp('API : '+f.api.normal+'/'+f.api.total));assert.match(text,new RegExp('HTTP : '+f.http.normal+'/'+f.http.total));
 assert.ok(text.includes('부분 정상'));assert.equal(await popup.locator('time').getAttribute('datetime'),f.observedAt);
 const status=[f.api,f.http].some(x=>x.failed||x.partial)?'partial':[f.api,f.http].some(x=>x.unknown)?'unknown':'healthy';
 assert.match(await page.locator('.zg-collection-health').getAttribute('class'),new RegExp('(?:^| )'+status+'(?: |$)'));
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),box=await popup.boundingBox();
 assert.equal(overflow,false);assert.ok(box&&box.x>=0&&box.x+box.width<=viewport.width+1);
 await page.screenshot({path:path.join(output,'production-'+viewport.width+'.png'),fullPage:false});
 if(mobile){await button.tap();assert.equal(await button.getAttribute('aria-expanded'),'false');assert.equal(await popup.isVisible(),false);}
 else{await button.focus();await page.keyboard.press('Escape');assert.equal(await button.getAttribute('aria-expanded'),'false');}
 results.push({viewport,interaction:mobile?'FIRST_TOUCH_OPEN_SECOND_TOUCH_CLOSE':'MOUSE_HOVER_OPEN_ESCAPE_CLOSE',checkedAt:new Date().toISOString(),status:'PASS',response:receipt.value,popup:text,overflow});
 console.log(JSON.stringify({viewport,status:'PASS',api:f.api,http:f.http}));await context.close();currentPage=null;
}}catch(error){if(currentPage)try{await currentPage.screenshot({path:path.join(output,'failure.png'),fullPage:false});}catch{}throw error;}
finally{await browser.close();fs.writeFileSync(path.join(output,'result.json'),JSON.stringify({sourceSha256,results},null,2)+'\n');}
