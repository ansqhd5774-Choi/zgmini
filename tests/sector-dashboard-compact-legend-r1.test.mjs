import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const chart=readFileSync('components/sector-sentiment-chart.tsx','utf8');
const css=readFileSync('components/sector-sentiment-chart.css','utf8');

test('dashboard sector card and historical chart keep their original heights',()=>{
 assert.match(css,/\.zg-sector-chart\{height:232px;/);
 assert.match(css,/\.zg-sector-chart-plot\{position:relative;height:120px;/);
 assert.match(css,/\.zg-sector-chart\.zg-sector-score-card\{padding-block:11px\}/);
 assert.match(css,/\.zg-sector-chart-legend\.zg-sector-compact-legend button\{height:42px;/);
 assert.match(css,/@media\(max-width:600px\)\{\.zg-sector-chart\.zg-sector-score-card\{padding:10px 12px\}/);
});

test('illustrative divider bars are removed, labels and color swatches remain readable',()=>{
 assert.match(chart,/zg-sector-score-card/);
 assert.match(css,/\.zg-sector-legend-name\{max-width:100%;font-size:11px;line-height:13px;/);
 assert.match(css,/\.zg-sector-legend-color\{width:calc\(100% - 6px\);height:4px;/);
 assert.match(css,/\.zg-sector-legend-score\{font-size:14px;/);
 assert.doesNotMatch(css,/\.zg-sector-chart-legend\.zg-sector-compact-legend button\{[^}]*border-top:/);
 assert.doesNotMatch(css,/\.zg-sector-chart-legend\.zg-sector-compact-legend button\{[^}]*border-bottom:/);
 assert.match(css,/\.zg-sector-chart-legend\.zg-sector-compact-legend button\[aria-pressed=false\] \.zg-sector-legend-color\{opacity:\.9\}/);
});

test('sector score is a rounded display of the latest stored observation, with honest missing values',()=>{
 assert.match(chart,/const latestSectorRow=rows\.at\(-1\);/);
 assert.match(chart,/const compactSectorScores=!themePicker&&series===SECTORS;/);
 assert.match(chart,/const value=latestSectorRow\?\.\[sector\.id\]/);
 assert.match(chart,/const score=valid\?String\(Math\.round\(value\)\):'—'/);
 assert.match(chart,/const selected=point\?visibleRows\.find\(row=>row\.date===point\.date\):null/);
 assert.match(chart,/const row=selected\?\?latestRow/);
 assert.match(chart,/\.map\(\(row,i\)=>\(\{/);
 assert.match(chart,/v=typeof value==='number'&&Number\.isFinite\(value\)&&value>=0&&value<=100\?value:null/);
});

test('all eleven sector toggles keep their existing controls, while theme picker remains separate',()=>{
 assert.match(chart,/export const SECTORS=\[/);
 assert.match(chart,/aria-pressed=\{!hidden\.has\(sector\.id\)\} onClick=\{\(\)=>toggle\(sector\.id\)\}/);
 assert.match(chart,/className="zg-sector-legend-color" style=\{\{backgroundColor:sector\.color\}\}/);
 assert.match(chart,/className="zg-sector-legend-score"/);
 assert.match(chart,/themePicker\?<>/);
 assert.match(css,/\.zg-theme-picker-legend \.zg-sector-chart-legend/);
});

test('sector legend dynamically ranks displayed integer scores high to low without changing chart line order',()=>{
 assert.match(chart,/const legendSeries=compactSectorScores\?series\.map\(\(sector,index\)=>\{/);
 assert.match(chart,/score:typeof value==='number'&&Number\.isFinite\(value\)\?Math\.round\(value\):-1/);
 assert.match(chart,/\.sort\(\(a,b\)=>b\.score-a\.score\|\|a\.index-b\.index\)/);
 assert.match(chart,/\.map\(\(\{sector\}\)=>sector\):series;/);
 assert.match(chart,/\{legendSeries\.map\(sector=><button/);
 assert.match(chart,/const latestSectorRow=rows\.at\(-1\);/);
 assert.match(chart,/\{series\.map\(sector=>hasProvisional\?\[/);
});

test('dashboard sector selects the highest latest score once, without overriding manual selection',()=>{
 assert.match(chart,/const legendSeries=compactSectorScores\?series\.map/);
 assert.match(chart,/\.sort\(\(a,b\)=>b\.score-a\.score\|\|a\.index-b\.index\)/);
 assert.match(chart,/const highest=legendSeries\.at\(0\);/);
 assert.match(chart,/if\(!highest\|\|typeof latestSectorRow\[highest\.id\]!=='number'\|\|!Number\.isFinite\(latestSectorRow\[highest\.id\]\)\)return;/);
 assert.match(chart,/setHidden\(new Set\(series\.filter\(\(\{id\}\)=>id!==highest\.id\)\.map\(\(\{id\}\)=>id\)\)\);/);
 assert.match(chart,/if\(!compactSectorScores\|\|dashboardSectorDefaultApplied\.current\|\|!latestSectorRow\)return;/);
 assert.match(chart,/const toggle=\(id:string\)=>\{if\(compactSectorScores\)dashboardSectorDefaultApplied\.current=true;/);
 assert.doesNotMatch(chart,/const rightmost=legendSeries\.at\(-1\)/);
});

test('theme and sector OFF legends share the same readable contrast without changing ON styling',()=>{
 assert.match(css,/\.zg-sector-chart-legend\.zg-sector-compact-legend button\[aria-pressed=false\]\{opacity:1\}/);
 assert.match(css,/\.zg-sector-legend-score\{opacity:\.55\}/);
 assert.match(css,/\.zg-sector-legend-color\{opacity:\.9\}/);
 assert.match(css,/button\.zg-theme-selected-label\.has-score\[aria-pressed=false\]\{opacity:1;background:transparent\}/);
 assert.match(css,/\.zg-theme-legend-score\{opacity:\.55\}/);
 assert.match(css,/\.zg-theme-legend-color\{opacity:\.9\}/);
 assert.match(css,/\.zg-theme-selected-label\{[^}]*background:#102b3b;color:#e2e8f0;/);
});

test('sector and theme hover share the Korea 92px tooltip and expand only for multiple visible series',()=>{
 assert.match(css,/\.zg-sector-tooltip\{min-width:92px;max-width:min\(320px,calc\(100vw - 24px\)\)/);
 assert.match(css,/\.zg-sector-tooltip\.is-multi\{width:min\(320px,calc\(100vw - 24px\)\)/);
 assert.match(css,/\.zg-sector-tooltip \.zg-sector-tooltip-values\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.zg-sector-tooltip \.zg-sector-tooltip-values li::before\{[^}]*background:currentColor\}/);
 assert.match(css,/\.zg-sector-tooltip \.zg-sector-tooltip-values li strong\{[^}]*font-size:11px;/);
 assert.match(chart,/function SectorTooltipCard\(/);
 assert.match(chart,/cnn-history-tooltip zg-sector-tooltip/);
 assert.match(chart,/className="zg-sector-held-tooltip"/);
 assert.match(chart,/offset=\{12\} allowEscapeViewBox=\{\{x:false,y:false\}\}/);
 assert.doesNotMatch(chart,/position=\{\{x:0,y:0\}\}/);
});

test('chart keeps full plotting width while single-series extremes remain available',()=>{
 // Keep the existing sector dimensions contract while verifying the opt-in US layout.
 const margin=chart.match(/const plotMargin=(.*);/);
 const axis=chart.match(/const axisWidth=(.*);/);
 assert.ok(margin&&axis,'chart geometry expressions must exist');
 const geometry=new Function('embeddedMarket','mobileAxisRight','autoStored','themePicker','return {margin:'+margin[1]+',axisWidth:'+axis[1]+'}');
 assert.deepEqual(geometry(false,false),{margin:{top:6,right:12,bottom:0,left:0},axisWidth:32});
 assert.deepEqual(geometry(false,true),geometry(false,false));
 assert.deepEqual(geometry(true,false),{margin:{top:6,right:14,bottom:4,left:0},axisWidth:28});
 assert.deepEqual(geometry(false,false,true,false),{margin:{top:6,right:44,bottom:0,left:0},axisWidth:32});
 assert.deepEqual(geometry(true,true),{margin:{top:10,right:6,bottom:0,left:8},axisWidth:28});
 assert.match(chart,/<ComposedChart[^>]*margin=\{plotMargin\}/);
 assert.match(chart,/<YAxis[^\n]*fontSize=\{embeddedMarket\?9:11\}[^\n]*\{tickMargin:5\}[^\n]*width=\{axisWidth\}/);
 assert.match(chart,/const extrema=shownSeries\.length===1\?/);
 assert.match(chart,/ReferenceDot key=\{'extreme-'/);
 assert.doesNotMatch(chart,/ChartCurrentPoint|currentPoint|zg-chart-current|usePlotArea/);
});

test('numeric labels keep all five fear-greed bands without recoloring series identity',()=>{
 const match=chart.match(/function scoreBand\(value:number\|null\|undefined\)\{([\s\S]*?)\n\}/);
 assert.ok(match,'fear-greed score-band helper missing');
 const scoreBand=new Function('value',match[1]);
 const cases=[[-1,undefined],[0,'extreme-fear'],[24.99,'extreme-fear'],[25,'fear'],[44.99,'fear'],[45,'neutral'],[55,'neutral'],[55.01,'greed'],[75,'greed'],[75.01,'extreme-greed'],[100,'extreme-greed'],[101,undefined],[Number.NaN,undefined],[undefined,undefined]];
 for(const [value,expected] of cases)assert.equal(scoreBand(value),expected,String(value));
 for(const band of ['extreme-fear','fear','neutral','greed','extreme-greed'])assert.match(css,new RegExp('data-score-band="'+band+'"\\]\\{color:var\\(--zg-score-'+band+'\\)'));
 assert.match(chart,/className="zg-theme-legend-score" data-score-band=\{scoreBand\(/);
 assert.match(chart,/className="zg-sector-legend-score" data-score-band=\{scoreBand\(/);
 assert.match(chart,/className="zg-sector-tooltip-score" data-score-band=\{scoreBand\(entries\[0\]\.score\)\}/);
 assert.match(chart,/data-score-band=\{scoreBand\(entry\.score\)\}/);
 assert.match(chart,/uniqueChartTooltipEntries\(payload\)/);
 assert.match(chart,/shownSeries\.flatMap\(item=>/);
 assert.doesNotMatch(chart,/zg-chart-current/);
 assert.match(css,/\.zg-sector-tooltip \.zg-sector-tooltip-values li::before\{[^}]*background:currentColor\}/);
});

test('eleven compact legends fit full energy and real-estate names without reducing score font',()=>{
 assert.match(css,/\.zg-sector-chart-legend\.zg-sector-compact-legend\{gap:0\}/);
 assert.match(chart,/id:'energy',name:'에너지'/);
 assert.match(chart,/id:'realEstate',name:'부동산'/);
 assert.match(css,/\.zg-sector-legend-score\{font-size:14px/);
 assert.doesNotMatch(css,/\.zg-sector-chart-legend\.zg-sector-compact-legend\{[^}]*overflow-x:auto/);
});

test('compact sector labels do not clip their outermost glyphs in 1060px cards',()=>{
 const guard=css.split('/* DASHBOARD LEGEND R2: prevent three-syllable names')[1]?.split('/* Keep desktop heading intact; mobile period rail')[0];
 assert.ok(guard,'sector label clip guard missing');
 assert.match(guard,/\.zg-sector-chart-legend\.zg-sector-compact-legend button\{overflow:visible\}/);
 assert.match(guard,/\.zg-sector-chart-legend\.zg-sector-compact-legend \.zg-sector-legend-name\{letter-spacing:-\.85px\}/);
 assert.doesNotMatch(guard,/grid-template-columns|height:|\.zg-sector-chart-plot\{/);
});


test('dashboard hover opts in without changing other chart rendering or latest ordering',()=>{
 const deferred=readFileSync('components/deferred-dashboard-charts.tsx','utf8');
 assert.match(deferred,/<SectorSentimentChart showProvisionalNotice=\{false\} inspectionStore=\{inspectionStore\}\/>/);
 assert.match(chart,/const dateAxis=Boolean\(reportInspection\)&&\(embeddedMarket\|\|Boolean\(inspectionStore\)\)/);
 assert.match(chart,/useSyncExternalStore\(inspectionStore\?\.subscribe/);
 assert.match(chart,/selected\?\?latestRow/);
 assert.match(chart,/visibleDatesKey=visibleRows\.map\(row=>row\.date\)\.join/);
 assert.match(chart,/\[inspectionStore,period,hidden,visibleDatesKey\]/);
 assert.match(chart,/const legendSeries=compactSectorScores\?series\.map/);
 assert.match(chart,/const extrema=shownSeries\.length===1\?/);
});
