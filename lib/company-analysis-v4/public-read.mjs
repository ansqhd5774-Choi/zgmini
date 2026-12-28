// Read-only D1 boundary. No provider requests, writes or private table access.
const axes=['axis_g','axis_p','axis_c','axis_q','axis_s','axis_v','axis_r'];
const fields=['as_of_date','cik','engine_version','status','coverage_level','peer_group_label','peer_fallback','final_score','raw_rank_pct','survival_grade',...axes,'red_flag_summaries_json','sec_public_facts_json'];
const groups={
 earnings:['revenue','gross_profit','operating_income','net_income','pretax_income','income_tax','research_and_development','selling_general_administrative','cost_of_revenue'],
 cash:['ocf','capex','da','cash','short_term_investments','long_term_marketable_securities','stock_based_compensation','dividends_paid','share_repurchases','debt_issued','debt_repaid'],
 financial:['interest_expense','total_debt','current_assets','current_liabilities','total_assets','stockholders_equity','shares_diluted']
};
const reasons=new Set(['산출 대상 제외','현금 소진 기간 조건 해당','연속 영업손실','이자보상 조건 해당','주식수 증가','자기자본 비양수','자기자본 비율 조건 해당','감사보고서 관련 사항','공시 지연']);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const identity=x=>typeof x==='string'&&/^\d{10}$/.test(x)&&Number(x)>0;
const score=x=>Number.isFinite(x)&&x>=0&&x<=100?x:null;
function parse(x){try{return JSON.parse(x)}catch{return null}}
/** @returns {Record<string, number>} */
function pick(o,keys){return Object.fromEntries(keys.filter(k=>Object.hasOwn(o??{},k)&&Number.isFinite(o[k])).map(k=>[k,o[k]]))}
export function serializeCompanyV4(row,asOf){
 if(!row||!identity(row.cik)||!day(asOf)||!day(row.as_of_date)||row.as_of_date>asOf||row.engine_version!=='v4.0.0')return null;
 if(!['READY','PARTIAL','MISSING','EXCLUDED'].includes(row.status)||!['HIGH','MEDIUM','LOW'].includes(row.coverage_level)||!['Normal','Caution','Danger','Severe','Excluded'].includes(row.survival_grade)||![0,1].includes(row.peer_fallback))return null;
 const raw=parse(row.sec_public_facts_json);
 const facts=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 const flags=parse(row.red_flag_summaries_json);
 const unavailable=['MISSING','EXCLUDED'].includes(row.status);
 return {cik:row.cik,as_of_date:row.as_of_date,engine_version:row.engine_version,status:row.status,
 tabs:{
 summary:{coverage_level:row.coverage_level,peer_group_label:row.peer_fallback?'전체 일반기업 비교':'동일 섹터 비교',peer_fallback:row.peer_fallback,final_score:unavailable?null:score(row.final_score),raw_rank_pct:unavailable?null:score(row.raw_rank_pct),survival_grade:row.survival_grade,axis_g:unavailable?null:score(row.axis_g),axis_p:unavailable?null:score(row.axis_p),axis_c:unavailable?null:score(row.axis_c),axis_q:unavailable?null:score(row.axis_q),axis_s:unavailable?null:score(row.axis_s),axis_v:unavailable?null:score(row.axis_v),axis_r:unavailable?null:score(row.axis_r)},
 earnings:pick(facts,groups.earnings),cash:pick(facts,groups.cash),
 financial:{...pick(facts,groups.financial),total_assets:pick(facts,['total_assets']).total_assets,total_debt:pick(facts,['total_debt']).total_debt,stockholders_equity:pick(facts,['stockholders_equity']).stockholders_equity,red_flag_summaries:Array.isArray(flags)?[...new Set(flags.filter(x=>reasons.has(x)))]:[]}
 }};
}
export async function readCompanyV4(db,cik,asOf){
 if(!db?.prepare||!identity(cik)||!day(asOf))return null;
 try{
 const row=await db.prepare('SELECT '+fields.join(',')+' FROM company_scores_v4 WHERE cik=? AND as_of_date<=? AND engine_version=? ORDER BY as_of_date DESC LIMIT 1').bind(cik,asOf,'v4.0.0').first();
 return row?.cik===cik?serializeCompanyV4(row,asOf):null;
 }catch{return null}
}

 // Independent publication; missing migration must not suppress existing score snapshots.
export function serializeTargetPriceV4(row,cik,asOf){
 if(!row||!identity(cik)||row.cik!==cik||!day(asOf)||!day(row.as_of_date)||row.as_of_date>asOf||row.engine_version!=='v4.0.0'||row.currency!=='USD')return null;
 if(row.status==='MISSING'&&row.target_price===null)return {target_price:null,currency:'USD',as_of_date:row.as_of_date,status:'MISSING'};
 if(row.status!=='READY'||!Number.isFinite(row.target_price)||row.target_price<=0)return null;
 return {target_price:row.target_price,currency:'USD',as_of_date:row.as_of_date,status:'READY'};
}
export async function readTargetPriceV4(db,cik,asOf){
 if(!db?.prepare||!identity(cik)||!day(asOf))return null;
 try{
 const row=await db.prepare('SELECT cik,as_of_date,engine_version,currency,status,target_price FROM company_target_prices_v4 WHERE cik=? AND as_of_date<=? AND engine_version=? ORDER BY as_of_date DESC LIMIT 1').bind(cik,asOf,'v4.0.0').first();
 return serializeTargetPriceV4(row,cik,asOf);
 }catch{return null}
}

export async function readTargetPriceSeriesV4(db,cik,asOf){
 if(!identity(cik)||!day(asOf))return [];
 const ends=quarterEndsV4(asOf);
 return Promise.all(ends.map(async quarter_end=>{
 const row=await readTargetPriceV4(db,cik,quarter_end);
 const start=new Date(quarter_end+'T00:00:00Z');
 start.setUTCDate(1);start.setUTCMonth(start.getUTCMonth()-2);
 const valid=row&&row.status==='READY'&&row.as_of_date>=start.toISOString().slice(0,10)&&Number.isFinite(row.target_price)&&row.target_price>0;
 return {quarter_end,as_of_date:valid?row.as_of_date:null,target_price:valid?row.target_price:null};
 }));
}

 // Calendar-quarter PIT series; current incomplete quarter is excluded.
export function quarterEndsV4(asOf){
 if(!day(asOf))return [];
 const d=new Date(asOf+'T00:00:00Z'), y=d.getUTCFullYear(), m=d.getUTCMonth();
 const end=new Date(Date.UTC(y,Math.floor(m/3)*3+3,0)).toISOString().slice(0,10);
 const offset=end<=asOf?0:1;
 return Array.from({length:8},(_,i)=>new Date(Date.UTC(y,Math.floor(m/3)*3+3-3*(7-i+offset),0)).toISOString().slice(0,10));
}
export async function readCompanyQuarterSeriesV4(db,cik,asOf){
 if(!identity(cik)||!day(asOf))return [];
 const ends=quarterEndsV4(asOf);
 return Promise.all(ends.map(async quarter_end=>{
 const row=await readCompanyV4(db,cik,quarter_end);
 // Do not carry an earlier quarter's score into a missing quarter.
 const start=new Date(quarter_end+'T00:00:00Z');
 start.setUTCDate(1);start.setUTCMonth(start.getUTCMonth()-2);
 const valid=row&&row.as_of_date>=start.toISOString().slice(0,10);
 return {quarter_end,as_of_date:valid?row.as_of_date:null,final_score:valid?row.tabs.summary.final_score:null};
 }));
}

export function serializeForm4V4(row,cik,asOf){
 if(!row||!identity(cik)||!day(asOf)||row.cik!==cik||!day(row.as_of_date)||row.as_of_date>asOf)return null;
 const {status,buy_count,sell_count,buy_shares,sell_shares}=row;
 if(status==='MISSING'&&[buy_count,sell_count,buy_shares,sell_shares].every(v=>v===null))return {as_of_date:row.as_of_date,status,buy_count,sell_count,buy_shares,sell_shares,buy_pct:null};
 if(status!=='READY'||![buy_count,sell_count].every(v=>Number.isSafeInteger(v)&&v>=0)||![buy_shares,sell_shares].every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0))return null;
 const total=buy_shares+sell_shares;if(!Number.isFinite(total))return null;
 return {as_of_date:row.as_of_date,status,buy_count,sell_count,buy_shares,sell_shares,buy_pct:total>0?100*(buy_shares/total):null};
}
export async function readForm4V4(db,cik,asOf){
 if(!db||!identity(cik)||!day(asOf))return null;
 try{return serializeForm4V4(await db.prepare('SELECT cik,as_of_date,status,buy_count,sell_count,buy_shares,sell_shares FROM company_form4_v4 WHERE cik=? AND as_of_date<=? ORDER BY as_of_date DESC LIMIT 1').bind(cik,asOf).first(),cik,asOf);}catch{return null;}
}

export function serializeFinancialPeriodV4(row,cik,asOf,kind){
 if(!row||!identity(cik)||row.cik!==cik||!day(asOf)||!['Q','Y'].includes(kind)||row.period_kind!==kind||!day(row.period_start)||!day(row.period_end)||!day(row.filed_date)||row.period_start>row.period_end||row.period_end>row.filed_date||row.filed_date>asOf||!/^\d{10}-\d{2}-\d{6}$/.test(row.accession))return null;
 const duration=(Date.parse(row.period_end)-Date.parse(row.period_start))/86400000+1;
 if(kind==='Q'?(duration<70||duration>110):(duration<350||duration>380))return null;
 return {period_start:row.period_start,period_end:row.period_end,filed_date:row.filed_date,facts:pick(parse(row.sec_public_facts_json),Object.values(groups).flat())};
}
export async function readFinancialPeriodsV4(db,cik,asOf,kind){
 if(!db?.prepare||!identity(cik)||!day(asOf)||!['Q','Y'].includes(kind))return [];
 try{
 const {results}=await db.prepare('SELECT cik,period_kind,period_start,period_end,filed_date,accession,sec_public_facts_json FROM company_financial_periods_v4 WHERE cik=? AND period_kind=? AND filed_date<=? ORDER BY period_end DESC,filed_date DESC,accession DESC').bind(cik,kind,asOf).all();
 const unique=new Map();
 for(const row of results??[]){const p=serializeFinancialPeriodV4(row,cik,asOf,kind);if(p&&!unique.has(p.period_end))unique.set(p.period_end,p);}
 return [...unique.values()].slice(0,kind==='Q'?8:4).reverse();
 }catch{return [];}
}
export async function readPeerAxesV4(db,cik,asOf){
 if(!db?.prepare||!identity(cik)||!day(asOf))return null;
 try{
 const row=await db.prepare('SELECT cik,as_of_date,engine_version,'+axes.join(',')+' FROM company_peer_axes_v4 WHERE cik=? AND as_of_date=? AND engine_version=?').bind(cik,asOf,'v4.0.0').first();
 if(!row||row.cik!==cik||row.as_of_date!==asOf||row.engine_version!=='v4.0.0')return null;
 return {as_of_date:asOf,axis_g:score(row.axis_g),axis_p:score(row.axis_p),axis_c:score(row.axis_c),axis_q:score(row.axis_q),axis_s:score(row.axis_s),axis_v:score(row.axis_v),axis_r:score(row.axis_r)};
 }catch{return null;}
}
