import test from 'node:test';
import assert from 'node:assert/strict';
import {themeEtfDashboardSeries} from '../lib/theme-etf-dashboard.mjs';
const dates=Array.from({length:252},(_,i)=>new Date(Date.UTC(2026,0,1)+i*86400000).toISOString().slice(0,10));
const theme=(name,n)=>({theme:name,score:51,history:dates.slice(-n).map(date=>({date,score:51}))});
const feed=themes=>({version:'ZGMINI_THEME_PAID_HOURLY_V1',status:'READY',observationDate:dates.at(-1),themes});
test('paid R32 short actual history shares the suffix calendar without backfilling',()=>{
 const body=feed([theme('반도체',252),theme('신규 테마',40)]),before=structuredClone(body);
 const actual=themeEtfDashboardSeries(body);
 assert.deepEqual(actual.series.map(x=>x.name),['반도체','신규 테마']);
 assert.equal(actual.data.length,252);
 assert.equal(actual.data[211]['신규 테마'],null);
 assert.equal(actual.data[212]['신규 테마'],51);
 assert.equal(actual.data.filter(p=>p['신규 테마']!==null).length,40);
 assert.deepEqual(body,before);
 assert.equal(themeEtfDashboardSeries(feed([...body.themes].reverse())).series.length,2);
});
test('paid single actual point is displayed without creating previous observations',()=>{
 const actual=themeEtfDashboardSeries(feed([theme('반도체',1)]));
 assert.equal(actual.data.length,1);assert.equal(actual.data[0]['반도체'],51);
});
test('short history remains prohibited for unknown legacy feed contracts',()=>{
 const body=feed([theme('반도체',40)]);delete body.version;
 assert.equal(themeEtfDashboardSeries(body).series.length,0);
});
test('paid history rejects invalid dates, duplicate dates, future end, mismatched values and out-of-calendar dates',()=>{
 const cases=Array.from({length:6},()=>feed([theme('기존',252),theme('신규',40)]));
 cases[0].themes[1].history[1].date=cases[0].themes[1].history[0].date;
 cases[1].themes[1].history[0].score=null;
 cases[2].themes[1].history.at(-1).date='2027-01-01';
 cases[3].themes[1].score=50;
 cases[4].themes[1].history[0].date='2026-02-30';
 cases[5].themes[1].history[0].date='2025-12-31';
 for(const body of cases)assert.deepEqual(themeEtfDashboardSeries(body).series.map(x=>x.name),['기존']);
});

test('paid internal missing sessions remain null while existing scores stay unchanged',()=>{
 const full=theme('기존',252),gapped=theme('신규',252);gapped.history.splice(100,31);
 const actual=themeEtfDashboardSeries(feed([full,gapped]));
 assert.equal(actual.series.length,2);
 assert.equal(actual.data[100]['신규'],null);
 assert.equal(actual.data[131]['신규'],51);
 assert.deepEqual(actual.data.map(p=>({date:p.date,score:p['기존']})),full.history);
});
