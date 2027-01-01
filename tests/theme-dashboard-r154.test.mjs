import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {THEME_DASHBOARD_SEVEN,themeEtfDashboardSeries} from '../lib/theme-etf-dashboard.mjs';

const dates=Array.from({length:252},(_,i)=>new Date(Date.UTC(2025,9,16)+i*86400000).toISOString().slice(0,10));
function ready(){
 return {status:'READY',observationDate:dates.at(-1),themes:THEME_DASHBOARD_SEVEN.map((item,i)=>({
  theme:item.id,score:i===0?0:25+i,
  history:dates.map(date=>({date,score:i===0?0:25+i})),
 }))};
}
test('R154 dashboard retains seven published ETF-only 252-point histories',()=>{
 const actual=themeEtfDashboardSeries(ready());
 assert.equal(actual.series.length,7);
 assert.deepEqual(actual.series.map(x=>x.name),['로봇·자동화','클라우드·SaaS','자율주행','원전·SMR','방산','핀테크','사이버보안']);
 assert.equal(actual.data.length,252);
 assert.deepEqual(Object.keys(actual.data[0]),['date',...THEME_DASHBOARD_SEVEN.map(x=>x.id)]);
 assert.equal(actual.data.at(-1)['로봇·자동화'],0);
});
test('R155 hides scores when feed unavailable or observation mismatched',()=>{
 for(const body of [null,undefined,{status:'UNAVAILABLE',themes:[]},{...ready(),status:'PARTIAL'},
  {...ready(),observationDate:'2026-10-21'}]){
  assert.equal(themeEtfDashboardSeries(body).series.length,0);
  assert.equal(themeEtfDashboardSeries(body).data.length,0);
 }
});
test('R155 excludes only invalid or missing themes; never fabricates points',()=>{
 const cases=[ready(),ready(),ready(),ready(),ready()];
 cases[0].themes[0].history.pop();
 cases[1].themes[0].history[17].score=null;
 cases[2].themes[1].history[0].date='2025-10-14';
 cases[3].themes[0].score=50;
 cases[4].themes[0].history.reverse();
 for(const body of cases){
  const actual=themeEtfDashboardSeries(body);
  assert.equal(actual.series.length,6);
  assert.equal(actual.data.length,252);
 }
});
test('R155 automatically includes any newly published valid theme; no fixed count gate',()=>{
 const next=ready();
 const newTheme={theme:'신규 ETF 테마',score:33,history:dates.map(date=>({date,score:33}))};
 next.themes.push(newTheme);
 const actual=themeEtfDashboardSeries(next);
 assert.equal(actual.series.length,8);
 assert.equal(actual.data.length,252);
 assert.equal(actual.data.at(-1)['신규 ETF 테마'],33);
 const color=actual.series.at(-1).color;
 next.themes.reverse();
 assert.equal(themeEtfDashboardSeries(next).series[0].color,color);
});
test('R154 chart passes published API dataset, not the old 30-theme placeholder',()=>{
 const page=fs.readFileSync('app/page.tsx','utf8');
 const wrapper=fs.readFileSync('components/theme-sentiment-dashboard-chart.tsx','utf8');
 const deferred=fs.readFileSync('components/deferred-dashboard-charts.tsx','utf8');
 assert.match(page,/<DeferredDashboardCharts\/>/);
 assert.match(deferred,/lazy\(\(\)=>import\('\.\/theme-sentiment-dashboard-chart'\)\)/);
 assert.match(deferred,/<ThemeSentimentDashboardChart\/>/);
 assert.match(deferred,/new IntersectionObserver/);
 assert.doesNotMatch(page,/<SectorSentimentChart title="테마별 공포·탐욕" draggable series=/);
 assert.match(wrapper,/useStoredIndex<ThemeStoredPayload>\('\/api\/theme-fear-greed'\)/);
 assert.match(wrapper,/themeEtfDashboardSeries\(error\?null:payload\)/);
 assert.match(wrapper,/<SectorSentimentChart title="테마별 공포·탐욕" draggable themePicker dashboardThemeScores inspectionStore=\{inspectionStore\} series=\{series\} data=\{data\} provisionalBySeries=\{provisionalBySeries\} showProvisionalNotice=\{false\}\/>/);
 assert.doesNotMatch(wrapper,/\bfetch\s*\(/);
});
test('only the dashboard theme legend shows rounded live scores with tighter horizontal spacing',()=>{
 const shared=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 const css=fs.readFileSync('components/sector-sentiment-chart.css','utf8');
 assert.match(shared,/dashboardThemeScores=false/);
 assert.match(shared,/const showDashboardThemeScores=themePicker&&dashboardThemeScores;/);
 assert.match(shared,/const lastObserved=showDashboardThemeScores\?rows\.findLast\(row=>typeof row\[item\.id\]==='number'&&Number\.isFinite\(row\[item\.id\]\)\):undefined/);
 assert.match(shared,/const value=lastObserved\?\.\[item\.id\];\s*const score=typeof value==='number'&&Number\.isFinite\(value\)\?String\(Math\.round\(value\)\):'—'/);
 assert.match(shared,/title=\{lastObserved\?`\$\{item\.name\} · \$\{lastObserved\.date\} 관측`:item\.name\}/);
 assert.match(shared,/className="zg-theme-legend-name"/);
 assert.match(shared,/className="zg-theme-legend-color" style=\{\{backgroundColor:item\.color\}\}/);
 assert.match(shared,/<SectorLegendScore sector=\{item\} latestRow=\{lastObserved\}/);
 assert.match(shared,/themeLegendSeries\.map\(item=>\{/);
 assert.match(shared,/return showDashboardThemeScores\?<button key=\{item\.id\} type="button" className="zg-theme-selected-label has-score"/);
 assert.match(shared,/aria-pressed=\{!hidden\.has\(item\.id\)\} onClick=\{\(\)=>toggleThemePickerItem\(item\.id\)\}/);
 assert.match(shared,/!showDashboardThemeScores&&!shownSeries\.length&&<span className="zg-theme-picker-empty">/);
 assert.doesNotMatch(shared,/\.map\(item=><button[^\n]*zg-theme-legend-score/);
 assert.match(css,/\.zg-theme-picker-legend \.zg-sector-chart-legend button\.zg-theme-selected-label\.has-score\{height:42px;min-width:56px;padding:2px 4px;border:0;cursor:pointer\}/);
 assert.match(css,/button\.zg-theme-selected-label\.has-score\[aria-pressed=false\]/);
 assert.match(css,/\.zg-theme-selected-label\.has-score\{[^}]*height:42px;[^}]*padding:2px 4px;[^}]*border-bottom:0;/);
 assert.match(css,/\.zg-sector-chart\.zg-theme-score-card\{padding-top:11px\}/);
 assert.match(css,/\.zg-theme-legend-color\{width:calc\(100% - 4px\);height:4px;/);
 assert.match(css,/\.zg-sector-chart\{height:232px;/);
 assert.match(css,/\.zg-sector-chart-plot\{position:relative;height:120px;/);
});
test('dashboard theme heading links to theme detail without altering sector heading link',()=>{
 const shared=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 assert.match(shared,/\{showDashboardThemeScores\?<a href="\/theme-fear-greed\/">\{title\}<ArrowUpRight className="zg-sector-detail-arrow" size=\{14\} color="#fbbf24" aria-hidden="true"\/><\/a>:autoStored&&linkToDetail\?<a href="\/sector-fear-greed\/">\{title\}<ArrowUpRight className="zg-sector-detail-arrow" size=\{14\} color="#fbbf24" aria-hidden="true"\/><\/a>:title\}/);
});
test('dashboard-only theme legend uses left-to-right descending displayed scores with stable ties',()=>{
 const shared=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 assert.match(shared,/const rankedThemeEntries=showDashboardThemeScores\?series\.map\(\(item,index\)=>\{/);
 assert.match(shared,/rows\.findLast\(row=>typeof row\[item\.id\]==='number'&&Number\.isFinite\(row\[item\.id\]\)\)/);
 assert.match(shared,/\.sort\(\(a,b\)=>b\.score-a\.score\|\|a\.index-b\.index\):\[\];/);
 assert.match(shared,/const themeLegendSeries=showDashboardThemeScores\?dashboardThemeLegend\(rankedThemeSeries,hidden\):shownSeries;/);
 assert.match(shared,/\{themeLegendSeries\.map\(item=>\{/);
 assert.match(shared,/\{\(showDashboardThemeScores\?filterThemes\(rankedThemeSeries,themeQuery\):series\)\.map\(\(item:SentimentSeries\)=><button key=\{item\.id\}/);
 const sampled=[{item:'방산',index:0,score:46},{item:'AI·반도체',index:1,score:26},{item:'바이오·신약',index:2,score:23},{item:'원전·SMR',index:3,score:26}];
 assert.deepEqual(sampled.sort((a,b)=>b.score-a.score||a.index-b.index).map(({item})=>item),['방산','AI·반도체','원전·SMR','바이오·신약']);
});
test('dashboard theme initially selects the highest eight and opens its horizontal list at the left',()=>{
 const shared=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 assert.match(shared,/const dashboardThemeDefaultApplied=useRef\(false\);/);
 assert.match(shared,/!showDashboardThemeScores\|\|dashboardThemeDefaultApplied\.current\|\|!rankedThemeEntries\.some\(\(\{score\}\)=>score>=0\)/);
 assert.match(shared,/rankedThemeEntries\.filter\(\(\{score\}\)=>score>=0\)\.slice\(0,8\)\.map\(\(\{item\}\)=>item\.id\)/);
 assert.match(shared,/setHidden\(new Set\(series\.filter\(\(\{id\}\)=>!selected\.has\(id\)\)\.map\(\(\{id\}\)=>id\)\)\)/);
 assert.match(shared,/list\.scrollLeft=0/);
 assert.match(shared,/const toggleThemePickerItem=\(id:string\)=>\{[\s\S]*?setHidden\(previous=>\{/);
});
test('dashboard sector initially enables only the leftmost highest-score item and preserves later manual toggles',()=>{
 const shared=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 assert.match(shared,/const dashboardSectorDefaultApplied=useRef\(false\);/);
 assert.match(shared,/const highest=legendSeries\.at\(0\);/);
 assert.match(shared,/setHidden\(new Set\(series\.filter\(\(\{id\}\)=>id!==highest\.id\)\.map\(\(\{id\}\)=>id\)\)\)/);
 assert.match(shared,/if\(compactSectorScores\)dashboardSectorDefaultApplied\.current=true/);
 assert.match(shared,/dashboardThemeScores\?series\.map\(item=>item\.id\):\[\]/);
});
test('dashboard theme legend supports horizontal mouse dragging while preventing accidental toggle',()=>{
 const shared=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 const css=fs.readFileSync('components/sector-sentiment-chart.css','utf8');
 assert.match(shared,/ref=\{legendRef\} className="zg-sector-chart-legend is-draggable" aria-label="차트에 표시 중인 테마" onPointerDown=/);
 assert.match(shared,/event\.currentTarget\.setPointerCapture\(event\.pointerId\)/);
 assert.match(shared,/event\.currentTarget\.scrollLeft=drag\.current\.left-dx/);
 assert.match(shared,/onClickCapture=\{event=>\{if\(drag\.current\.moved\)\{event\.preventDefault\(\);event\.stopPropagation\(\);drag\.current\.moved=false\}\}\}/);
 assert.match(css,/\.zg-sector-chart-legend\.is-draggable\{[^}]*overflow-x:auto;[^}]*touch-action:pan-x pan-y;/);
});
test('R156 picker applies selections immediately without a chart-view button',()=>{
 const shared=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 const css=fs.readFileSync('components/sector-sentiment-chart.css','utf8');
 assert.match(shared,/themePicker=false/);
 assert.match(shared,/<Plus size=\{16\} aria-hidden="true"\/>/);
 assert.match(shared,/className=\{`zg-theme-picker-panel\$\{pickerOpen\?' is-open':''\}`\}/);
 assert.match(shared,/className="zg-theme-picker-options"/);
 assert.match(shared,/onClick=\{\(\)=>toggleThemePickerItem\(item.id\)\}/);
 assert.match(shared,/const toggleThemePickerItem=\(id:string\)=>\{[\s\S]*?setHidden\(previous=>\{/);
 assert.match(shared,/series.every\(item=>next.has\(item.id\)\)/);
 assert.doesNotMatch(shared,/draftHidden|applyThemePicker|zg-theme-picker-apply|차트 보기/);
 assert.doesNotMatch(css,/zg-theme-picker-apply/);
 assert.match(css,/\.zg-theme-picker-options\{display:grid;flex:1;/);
 assert.match(shared,/\(showDashboardThemeScores\?filterThemes\(rankedThemeSeries,themeQuery\):series\)\.map\(\(item:SentimentSeries\)=><button key=\{item.id\}/);
 assert.match(css,/\.zg-theme-picker-panel\{position:absolute/);
 assert.match(css,/overflow-y:auto/);
});
test('R157 picker slides upward to heading and downward on close, including on small screens',()=>{
 const shared=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 const css=fs.readFileSync('components/sector-sentiment-chart.css','utf8');
 assert.match(shared,/id="zg-theme-picker-options" className=\{`zg-theme-picker-panel\$\{pickerOpen\?' is-open':''\}`\}/);
 assert.doesNotMatch(shared,/pickerOpen&&<div id="zg-theme-picker-options"/);
 assert.match(shared,/aria-hidden=\{!pickerOpen\} inert=\{!pickerOpen\}/);
 assert.match(shared,/aria-expanded=\{pickerOpen\}/);
 // Only the sliding selector is clipped; chart tooltips must escape the card.
 assert.match(css,/\.zg-sector-chart\.zg-theme-picker-enabled\{position:relative;overflow:visible\}/);
 assert.match(shared,/<div className="zg-theme-picker-clip">\s*<div id="zg-theme-picker-options"/);
 assert.match(css,/\.zg-theme-picker-clip\{position:absolute;inset:0;z-index:25;overflow:hidden;border-radius:inherit;pointer-events:none\}/);
 assert.match(css,/\.zg-theme-picker-panel\{[^}]*top:8px;bottom:55px;[^}]*transform:translateY\(calc\(100% \+ 70px\)\)[^}]*visibility:hidden;pointer-events:none;transition:transform 300ms/);
 assert.match(css,/\.zg-theme-picker-panel\.is-open\{transform:translateY\(0\);opacity:1;visibility:visible;pointer-events:auto;/);
 assert.match(css,/@media\(max-width:600px\)\{\.zg-theme-picker-panel\{top:6px;bottom:51px;/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.zg-theme-picker-panel,\.zg-theme-picker-panel\.is-open\{transition:none\}/);
 assert.doesNotMatch(shared,/차트 보기|applyThemePicker/);
});
test('R155 leaves sector chart stored data and legend behavior intact',()=>{
 const shared=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 const page=fs.readFileSync('app/page.tsx','utf8');
 assert.match(shared,/useStoredIndex<SectorFearGreedStoredPayload>\('\/api\/sector-fear-greed',null,autoStored\)/);
 assert.match(page,/<DeferredDashboardCharts\/>/);
 const deferred=fs.readFileSync('components/deferred-dashboard-charts.tsx','utf8');
 assert.match(deferred,/lazy\(\(\)=>import\('\.\/sector-sentiment-chart'\)\)/);
 assert.match(deferred,/<SectorSentimentChart showProvisionalNotice=\{false\} inspectionStore=\{inspectionStore\}\/>/);
});
test('dashboard hides the two notices while detail page retains provisional dashed chart data',()=>{
 const shared=fs.readFileSync('components/sector-sentiment-chart.tsx','utf8');
 const theme=fs.readFileSync('components/theme-sentiment-dashboard-chart.tsx','utf8');
 const deferred=fs.readFileSync('components/deferred-dashboard-charts.tsx','utf8');
 const sectorDetail=fs.readFileSync('app/sector-fear-greed/sector-detail-charts.tsx','utf8');
 assert.match(deferred,/<SectorSentimentChart showProvisionalNotice=\{false\} inspectionStore=\{inspectionStore\}\/>/);
 assert.match(theme,/data=\{data\} provisionalBySeries=\{provisionalBySeries\} showProvisionalNotice=\{false\}\/>/);
 assert.doesNotMatch(theme,/자료 갱신 지연 · 해당 선은 마지막 관측일까지만 표시합니다/);
 assert.match(shared,/showProvisionalNotice&&hasProvisional&&<small className="zg-provisional-label"/);
 assert.match(shared,/strokeDasharray="4 5"/);
 assert.match(sectorDetail,/snapshot\?\.phase==='PROVISIONAL'/);
 assert.match(sectorDetail,/strokeDasharray="4 4"/);
 assert.doesNotMatch(sectorDetail,/className="zg-sfg-detail"/);
 assert.match(sectorDetail,/aria-label="11개 섹터 투자심리 순위"/);
 assert.match(sectorDetail,/onClick=\{\(\)=>toggle\(sector\.id\)\}/);
 assert.match(sectorDetail,/const \[compareDays,setCompareDays\]=useState\(90\)/);
});

test('sector comparison defaults to the highest-ranked sector and keeps rank rows and legend toggles in sync',()=>{
 const detail=fs.readFileSync('app/sector-fear-greed/sector-detail-charts.tsx','utf8');
 const css=fs.readFileSync('app/sector-fear-greed/sector-detail.css','utf8');
 assert.match(detail,/const rankedSectors=\(rows:SectorSentimentPoint\[\]\)=>/);
 assert.match(detail,/setVisible\(new Set\(rankedSectors\(history\)\.slice\(0,1\)\.map\(sector=>sector\.id\)\)\)/);
 assert.match(detail,/className="zg-sfg-rank-row" key=\{sector\.id\} aria-pressed=\{visible\.has\(sector\.id\)\}/);
 assert.match(detail,/onClick=\{\(\)=>toggle\(sector\.id\)\}/);
 assert.match(detail,/aria-pressed=\{visible\.has\(sector\.id\)\} onClick=\{\(\)=>toggle\(sector\.id\)\}/);
 assert.doesNotMatch(detail,/next\.size===1/);
 assert.match(css,/\.zg-sfg-rank-row\[aria-pressed=true\] \.zg-sfg-rank-number/);
 assert.match(css,/\.zg-sfg-rank-row\[aria-pressed=true\]\{background:#103b44;box-shadow:inset 3px 0 #2addc6\}/);
 assert.match(css,/\.zg-sfg-rank-row\[aria-pressed=false\] \.zg-sfg-rank-name/);
 assert.match(css,/\.zg-sfg-rank-row\[aria-pressed=false\] \.zg-sfg-meter/);
 assert.doesNotMatch(css,/\.zg-sfg-rank-row\[data-selected=true\]/);
 assert.match(css,/\.zg-sfg-rank-row\[aria-pressed=false\]:hover[^\n]*background:#102d3c/);
 assert.match(css,/\.zg-sfg-rank-row\[aria-pressed=true\]:hover[^\n]*background:#15505b/);
});

test('sector page removes the redundant per-sector detail chart while retaining the full-width comparison chart',()=>{
 const detail=fs.readFileSync('app/sector-fear-greed/sector-detail-charts.tsx','utf8');
 const css=fs.readFileSync('app/sector-fear-greed/sector-detail.css','utf8');
 assert.doesNotMatch(detail,/zg-sfg-detail|zg-sfg-changes|detailRows|detailDays/);
 assert.doesNotMatch(detail,/data-selected|setSelected/);
 assert.match(detail,/className="zg-sfg-comparison-plot"/);
 assert.match(css,/\.zg-sfg-lower\{display:block;margin-top:20px\}/);
 assert.doesNotMatch(css,/\.zg-sfg-detail/);
});

test('sector detail mini charts expose stored historical date and score on hover with collapsible related links',()=>{
 const detail=fs.readFileSync('app/sector-fear-greed/sector-detail-charts.tsx','utf8');
 const page=fs.readFileSync('app/sector-fear-greed/page.tsx','utf8');
 const css=fs.readFileSync('app/sector-fear-greed/sector-detail.css','utf8');
 assert.match(detail,/<XAxis dataKey="date" hide height=\{0\}\/>/);
 assert.match(detail,/<Tooltip cursor=\{false\} isAnimationActive=\{false\} allowEscapeViewBox=/);
 assert.match(detail,/typeof point\.value==='number'/);
 assert.match(detail,/point\.value\.toFixed\(1\)/);
 assert.match(detail,/provisional&&<Line dataKey="dash"/);
 assert.match(css,/\.zg-sfg-sparkline\{[^}]*pointer-events:auto/);
 assert.match(css,/\.zg-sfg-rank-row:hover,\.zg-sfg-rank-row:focus-visible\{z-index:2/);
 const guide=fs.readFileSync('components/investor-search-guide.tsx','utf8');
 const copy=fs.readFileSync('lib/investor-search-content.ts','utf8');
 assert.match(page,/<InvestorSearchGuide id="investor-search-sector-fear-greed" copy=\{SECTOR_INVESTOR_SEARCH\} collapsible wideLast\/>/);
 assert.match(guide,/<details className="group/);
 assert.match(guide,/grid-cols-2 gap-2 lg:grid-cols-4/);
 for(const href of ['/fear-greed/usa/','/theme-fear-greed/','/recession/','/asset-bubble/'])assert.ok(copy.includes(`href:"${href}"`),href);
});

test('sector comparison keeps score during mouse drag but releases it on mouse up or leave',()=>{
 const detail=fs.readFileSync('app/sector-fear-greed/sector-detail-charts.tsx','utf8');
 assert.match(detail,/const \[comparisonPinned,setComparisonPinned\]=useState\(false\)/);
 assert.match(detail,/onMouseDown=\{\(\)=>setComparisonPinned\(true\)\}/);
 assert.match(detail,/onMouseUp=\{\(\)=>setComparisonPinned\(false\)\}/);
 assert.match(detail,/onMouseLeave=\{\(\)=>setComparisonPinned\(false\)\}/);
 assert.match(detail,/<Tooltip active=\{comparisonPinned\|\|undefined\} isAnimationActive=\{false\}/);
 assert.match(detail,/wrapperStyle=\{\{pointerEvents:'none'\}\}/);
 assert.match(detail,/setCompareDays\(days\);setComparisonPinned\(false\)/);
 assert.doesNotMatch(detail,/<Tooltip active=\{comparisonPinned\|\|undefined\}[^\n]*allowEscapeViewBox=/);
});
