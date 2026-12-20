import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const ui=readFileSync(new URL('../app/dashboard-ui.tsx',import.meta.url),'utf8');
const responsive=readFileSync(new URL('../app/responsive.css',import.meta.url),'utf8');
const mobile=responsive.split('/* R55 mobile density:')[1]?.split('@media(min-width:541px)')[0];

test('all twenty mobile macro metrics render a shared center-axis layout',()=>{
 assert.ok(mobile,'mobile-specific density stylesheet exists');
 assert.match(mobile,/@media\(max-width:540px\)/);
 assert.match(mobile,/grid-template-columns:minmax\(0,1fr\);grid-auto-rows:auto;gap:0/);
 assert.match(mobile,/grid-template-rows:27px/);
 assert.match(ui,/function MobileAxis\(/);
 assert.match(ui,/function MobileAxisTicks\(/);
 assert.match(ui,/diagnosticSubscores\.map\(/);
 assert.match(ui,/r55Cards\.map\(/);
 assert.match(ui,/Math\.min\(50,value\),width=Math\.abs\(value-50\)/);
 for(const tick of ['0','25','50','75','100'])assert.ok(ui.includes('<span>'+tick+'</span>'));
});
test('risk history uses approved stored APIs with mobile-only request gating',()=>{
 for(const endpoint of ['/api/inflation-detail','/api/recession-detail','/api/stagflation-risk-detail','/api/credit-risk-detail','/api/earnings-recession-detail','/api/asset-bubble-detail','/api/debt-risk-detail','/api/supply-shock-detail'])
   assert.ok(ui.includes("useStoredIndex<RiskHistoryDetail>('"+endpoint+"',null,mobileViewport)"),endpoint);
 assert.match(ui,/detail\.trend\?\?detail\.riskTrend\?\?\[\]/);
 assert.match(ui,/Math\.abs\(score-detail\.score\)>=\.05/);
 assert.match(ui,/validPublicScore\(value\)/);
 assert.match(ui,/riskTrend\.length>=2\?<CardTrend/);
 assert.match(ui,/periodDays=\{periodDays\}/);
});
test('missing scores do not fabricate a center-axis value or history',()=>{
 assert.match(ui,/aria-valuenow=\{valid\?value:undefined\}/);
 assert.match(ui,/\{valid&&<>/);
 assert.match(ui,/if\(score===null\|\|detail\?\.status!=='READY'/);
 assert.match(ui,/if\(!end\)return \[\]/);
});
test('mobile individual expansion is isolated from desktop global expansion',()=>{
 assert.match(ui,/mobileViewport\?mobileAllExpanded\(r55DomainIds\[index\]\):expanded/);
 assert.match(ui,/if\(mobileViewport\)mobileToggle\(r55DomainIds\[index\]\);else toggle\(\)/);
 assert.match(ui,/setMobileExpanded\(\{\}\)/);
 assert.match(ui,/data-expanded=\{itemExpanded\?"true":"false"\}/);
 assert.match(ui,/aria-hidden=\{!itemExpanded\}/);
 assert.doesNotMatch(ui,/className="zg-r55-expand"/);
 assert.match(mobile,/\.zg-r55-card\[data-expanded="false"\] \.zg-r55-details\{display:none\}/);
});
test('desktop market layout and navigation have no global density override',()=>{
 assert.match(responsive,/@container marketShell \(min-width:960px\)/);
 assert.match(responsive,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(responsive,/@media\(min-width:541px\)/);
 assert.match(ui,/href=\{s\.href\}/);
 assert.match(ui,/className="zg-r55-card-title-link"/);
 assert.match(ui,/DashboardTip label=\{\x60\$\{m\.label\} 도움말\x60\}/);
});
