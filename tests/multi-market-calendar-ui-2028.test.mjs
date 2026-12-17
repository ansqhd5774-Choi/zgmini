import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('ETF-only multi-selection uses shared numeric calendar, while mixed CNN retains old categorical path',()=>{
 const panel=read('app/fear-greed/usa/cnn-panel.tsx');
 assert.match(panel,/const etfOnlyComparison=comparison&&activeMarkets\.every\(id=>id!=="usa"\)/);
 assert.match(panel,/etfMarketCalendarDisplayWindow\(current,displayDay\?\?current\.observationDate,dailyPeriod\)/);
 assert.match(panel,/validInputs\.length===activeMarkets\.length\?composeMarketCalendarWindows\(validInputs\):null/);
 assert.match(panel,/const overlayRows=etfOnlyComparison\?calendarComparison\?\.rows\?\?\[\]:\[\.\.\.comparisonRows\.values\(\)\]/);
 assert.match(panel,/calendarTimeAxis=\{calendarComparison\?\.timeAxis\}/);
});
test('sector and theme charts stay categorical; ETF-only numeric path never joins null gaps',()=>{
 const s=read('components/sector-sentiment-chart.tsx');
 assert.match(s,/const calendarMode=embeddedMarket&&calendarTimeAxis!==undefined/);
 assert.match(s,/type=\{calendarMode\?'number':'category'\}/);
 assert.match(s,/domain=\{calendarMode\?calendarTimeAxis\.domain:undefined\}/);
 assert.match(s,/connectNulls=\{embeddedMarket&&!calendarMode\}/);
 assert.match(s,/const start=calendarMode\?calendarTimeAxis\.domain\[0\]/);
 assert.match(s,/if\(!calendarMode&&embeddedMarket&&embeddedDays===7&&visibleRows\.length\)/);
 assert.match(s,/heldDate:heldRow\?\.date\?\?null,suppressHover:touchTooltip===false\|\|!mouseHover,numericAxis:calendarMode/);
});
test('no new UI copy, controls, or sector CSS added by date-only wiring',()=>{
 const panel=read('app/fear-greed/usa/cnn-panel.tsx');
 const start=panel.indexOf('const etfOnlyComparison=');
 const end=panel.indexOf('const etfPayload=',start);
 const inserted=panel.slice(start,end);
 assert.ok(start>0&&end>start);
 assert.doesNotMatch(inserted,/<(?:button|p|h[1-6]|small|label)\b/);
 assert.doesNotMatch(inserted,/(?:data-status=|role="alert")/);
});
