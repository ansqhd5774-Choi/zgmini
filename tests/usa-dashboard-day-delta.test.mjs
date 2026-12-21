import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const orb=readFileSync(new URL('../app/market-score-orb.tsx',import.meta.url),'utf8');
const panel=readFileSync(new URL('../app/fear-greed/usa/cnn-panel.tsx',import.meta.url),'utf8');
const shell=readFileSync(new URL('../app/fear-greed-card-shell.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/responsive.css',import.meta.url),'utf8');
const ctx=vm.createContext({});
for(const name of ['formatDelta','deltaDirection']){
 const body=orb.match(new RegExp('function '+name+'\\([^\\n]+\\) \\{[\\s\\S]*?\\n\\}'))[0].replace('value?: number | null','value');
 vm.runInContext(body,ctx);
}
test('USA badge formats positive negative flat and unavailable values',()=>{
 for(const [v,f,d] of [[1.5,'+1.5','up'],[-1.5,'-1.5','down'],[0,'0.0','flat'],[-0.01,'0.0','flat'],[null,'—','flat'],[NaN,'—','flat']]){
 assert.equal(ctx.formatDelta(v),f);assert.equal(ctx.deltaDirection(v),d);
 }
});
test('USA dashboard only, verified previous close and missing baseline',()=>{
 assert.match(panel,/dashboardDayBadge: showBreadth && !showEducation && !loading/);
 assert.match(panel,/score - dayBaseline : null/);
 assert.match(shell,/dashboardDayBadge=\{score.dashboardDayBadge\}/);
 assert.match(orb,/dashboardDayBadge = false/);
 assert.match(orb,/Number.isFinite\(dayDelta\) \? formatDelta\(dayDelta\) : null/);
});
test('badge update guard and reduced motion',()=>{
 assert.match(orb,/previous === null \|\| badgeValue === null \|\| previous === badgeValue/);
 assert.match(orb,/setTimeout\(\(\) => element.classList.remove\('is-updated'\), 450\)/);
 assert.match(css,/prefers-reduced-motion:reduce[^\n]+usa-score-delta/);
});
