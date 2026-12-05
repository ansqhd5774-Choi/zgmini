// #1883: ratios derived only from already validated SEC public history.
// Consolidated total equity = assets minus total liabilities; not parent equity.
const definitions=[
 ['operatingMargin','operatingIncome'],['netMargin','consolidatedIncome'],['operatingCashFlowMargin','operatingCashFlow']
];
const valid=p=>p&&Number.isFinite(p.value)&&['REPORTED','DERIVED_DIFFERENCE'].includes(p.method)&&Array.isArray(p.sources)&&p.sources.length>0;
const identity=s=>s&&typeof s.accession==='string'&&typeof s.filed==='string'?s.accession+'|'+s.filed:null;
const sameAnchor=(a,b)=>!!identity(a.sources[0])&&identity(a.sources[0])===identity(b.sources[0])&&(!(a.method==='DERIVED_DIFFERENCE'&&b.method==='DERIVED_DIFFERENCE')||a.sources.length===b.sources.length&&a.sources.every((s,i)=>identity(s)===identity(b.sources[i])));
const match=(series,group,p)=>{
 const candidates=series?.[group]?.filter(q=>q.start===p.start&&q.end===p.end)??[];
 return candidates.length===1?candidates[0]:null;
};
const slot=(p,value,reason,inputs)=>({start:p.start,end:p.end,value,reason,inputs});
const input=(id,p)=>({id,value:p.value,method:p.method,sources:p.sources});
function margin(rev,num,id){
 if(!valid(rev)||!valid(num))return slot(rev,null,'MISSING_INPUT',[]);
 if(!sameAnchor(rev,num))return slot(rev,null,'FILING_MISMATCH',[]);
 if(rev.value<=0)return slot(rev,null,'NONPOSITIVE_REVENUE',[]);
 const value=num.value/rev.value*100;
 return slot(rev,Number.isFinite(value)?value:null,Number.isFinite(value)?null:'NONFINITE_RATIO',[input('revenue',rev),input(id,num)]);
}
function balance(a,l,id){
 if(!valid(a)||!valid(l))return slot(a,null,'MISSING_INPUT',[]);
 if(a.start!==null||l.start!==null||a.method!=='REPORTED'||l.method!=='REPORTED'||!sameAnchor(a,l))return slot(a,null,'FILING_MISMATCH',[]);
 if(a.value<=0||l.value<0)return slot(a,null,'INVALID_BALANCE',[]);
 const equity=a.value-l.value;
 if(id==='debtToEquity'&&equity<=0)return slot(a,null,'NONPOSITIVE_EQUITY',[]);
 const value=(id==='debtToEquity'?l.value/equity:equity/a.value)*100;
 return slot(a,Number.isFinite(value)?value:null,Number.isFinite(value)?null:'NONFINITE_RATIO',[input('assets',a),input('liabilities',l)]);
}
// Parent shareholders' equity per closing common share; never use the later
// cover-date count or treat the result as a market-price valuation.
function bookValue(equity,shares){
 if(!valid(equity)||!valid(shares))return slot(equity,null,'MISSING_INPUT',[]);
 if(equity.start!==null||shares.start!==null||equity.method!=='REPORTED'||shares.method!=='REPORTED'||!sameAnchor(equity,shares))return slot(equity,null,'FILING_MISMATCH',[]);
 if(!Number.isSafeInteger(shares.value)||shares.value<=0)return slot(equity,null,'INVALID_SHARES',[]);
 const value=equity.value/shares.value;
 return slot(equity,Number.isFinite(value)?value:null,Number.isFinite(value)?null:'NONFINITE_RATIO',[input('parentEquity',equity),input('balanceShares',shares)]);
}
export function buildIonqBookValuePerShare(history){
 if(!Array.isArray(history?.series))throw Error('IONQ_BOOK_VALUE_HISTORY_INVALID');
 const e=history.series.filter(s=>s.id==='parentEquity'),b=history.series.filter(s=>s.id==='balanceShares');
 if(e.length>1||b.length>1)throw Error('IONQ_RATIO_DUPLICATE_SERIES');
 const equity=e[0]?.unit==='USD'&&e[0]?.kind==='balance'?e[0]:null;
 const shares=b[0]?.unit==='shares'&&b[0]?.kind==='balance'?b[0]:null;
 const points=(equity?.points??[]).map(p=>bookValue(p,match(shares,'points',p)));
 return {status:'CANDIDATE',series:[{id:'bookValuePerShare',unit:'USD/shares',quarterly:[],annual:[],points}],count:{total:points.length,valid:points.filter(p=>p.value!==null).length,missing:points.filter(p=>p.value===null).length},providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
export function buildIonqFinancialRatios(history){
 if(!Array.isArray(history?.series))throw Error('IONQ_RATIO_HISTORY_INVALID');
 const map=new Map();
 for(const s of history.series){if(map.has(s.id))throw Error('IONQ_RATIO_DUPLICATE_SERIES');map.set(s.id,s);}
 const usd=id=>{const s=map.get(id);return s?.unit==='USD'?s:null;};
 const rev=usd('revenue'),assets=usd('assets'),liabilities=usd('liabilities');
 const series=[];
 for(const [id,numId] of definitions){
  const num=usd(numId);
  const s={id,unit:'percent',quarterly:[],annual:[],points:[]};
  for(const group of ['quarterly','annual'])s[group]=(rev?.[group]??[]).map(p=>margin(p,match(num,group,p),numId));
  series.push(s);
 }
 for(const id of ['debtToEquity','equityRatio']){
  series.push({id,unit:'percent',quarterly:[],annual:[],points:(assets?.points??[]).map(p=>balance(p,match(liabilities,'points',p),id))});
 }
 const all=series.flatMap(s=>[...s.quarterly,...s.annual,...s.points]);
 const count={total:all.length,valid:all.filter(p=>p.value!==null).length,missing:all.filter(p=>p.value===null).length};
 return {status:'CANDIDATE',series,count,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
