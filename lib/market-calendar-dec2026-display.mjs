// Additive December 2026 HTML-only calendar; retains the live 14-day output.
export const DEC2026_EARNINGS_HTML_KEY='market-calendar:earnings-dec2026-display-html';
// Separate derived ER1 cohort: its revenue percentile denominator is the
// observed December companies, not the existing October rolling cohort.
export const DEC2026_ER1_PUBLIC_KEY='market-calendar:earnings-dec2026-er1-score-public';
const days=Array.from({length:31},(_,i)=>'2026-12-'+String(i+1).padStart(2,'0'));
const ticker=html=>/^<article class="mc-row mc-vendor-row" data-search="([a-z0-9.\-]{1,12}) /.exec(html)?.[1]??null;
export function validDec2026Display(v){
 if(v?.status!=='READY_DISPLAY'||v.mode!=='OWN_SITE_HTML_ONLY'||
   v.rawVendorJsonExposed!==false||v.publicJsonFeed!==false||v.redistribution!==false||
   !Array.isArray(v.coveredDays)||JSON.stringify(v.coveredDays)!==JSON.stringify(days)||
   !v.byDay||typeof v.byDay!=='object'||Array.isArray(v.byDay)||
   Object.keys(v.byDay).length!==31||
   !Number.isInteger(v.recordCount)||v.recordCount<1||v.recordCount>1000||
   !Number.isFinite(Date.parse(v.checkedAt)))return false;
 let count=0;
 for(const day of days){
  const rows=v.byDay[day];
  if(!Array.isArray(rows))return false;
  for(const html of rows){
   if(typeof html!=='string'||html.length>1600||!ticker(html)||
     !html.endsWith('</article>'))return false;
   count++;
  }
 }
 return count===v.recordCount;
}
// A fresh rolling row wins for its ticker; retained December rows fill gaps.
// No calendar score is calculated here. The existing ER1 Reader grades every row.
// Only the original complete rolling snapshot can establish authoritative days.
// A composed monthly view must never acquire rolling coverage by inheritance.
export function authoritativeRollingDays(snapshot,monthly){
 const days=snapshot?.coveredDays;
 const at=Date.parse(snapshot?.checkedAt),oldAt=Date.parse(monthly?.checkedAt);
 if(snapshot?.status!=='READY_DISPLAY'||snapshot.mode!=='OWN_SITE_HTML_ONLY'||
  snapshot.rawVendorJsonExposed!==false||snapshot.publicJsonFeed!==false||
  snapshot.redistribution!==false||!Array.isArray(days)||days.length!==14||
  new Set(days).size!==14||!Number.isFinite(at)||!Number.isFinite(oldAt)||at<oldAt||
  !snapshot.byDay||Object.keys(snapshot.byDay).length!==14||
  !Number.isSafeInteger(snapshot.recordCount)||snapshot.recordCount<0)return new Set();
 let count=0;
 for(let i=0;i<days.length;i++){
  const day=days[i],t=Date.parse(day+'T00:00:00Z');
  if(!/^20\d\d-\d\d-\d\d$/.test(day)||!Number.isFinite(t)||
   new Date(t).toISOString().slice(0,10)!==day||
   (i>0&&t-Date.parse(days[i-1]+'T00:00:00Z')!==86400000)||
   !Object.hasOwn(snapshot.byDay,day)||!Array.isArray(snapshot.byDay[day]))return new Set();
  for(const html of snapshot.byDay[day]){
   if(typeof html!=='string'||html.length>1600||!ticker(html)||!html.endsWith('</article>'))return new Set();
   count++;
  }
 }
 return count===snapshot.recordCount?new Set(days):new Set();
}
export function withDec2026Display(rolling,december,originalRolling=rolling){
 if(!validDec2026Display(december))return rolling;
 if(rolling?.status!=='READY_DISPLAY'||!Array.isArray(rolling.coveredDays))return december;
 const coveredDays=[...new Set([...rolling.coveredDays,...days])].sort();
 const byDay={};
 const authoritative=authoritativeRollingDays(originalRolling,december);
 for(const day of coveredDays){
  if(authoritative.has(day)){
   byDay[day]=[...originalRolling.byDay[day]];
   continue;
  }
  const month=Array.isArray(december.byDay[day])?december.byDay[day]:[];
  const current=Array.isArray(rolling.byDay?.[day])?rolling.byDay[day]:[];
  const chosen=new Map();
  for(const html of [...month,...current]){
   const symbol=ticker(html);
   if(symbol)chosen.set(symbol,html);
  }
  byDay[day]=[...chosen.values()];
 }
 return {...rolling,coveredDays,byDay,recordCount:Object.values(byDay).reduce((n,rows)=>n+rows.length,0)};
}

