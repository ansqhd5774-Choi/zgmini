'use client';
import {companyHistoryPeriodLabel,companySecFilingUrl} from '../../lib/company-history-display.mjs';
import {useMemo,useState} from 'react';
import {buildIonqFinancialRatios,buildIonqBookValuePerShare} from '../../lib/ionq-financial-ratios.mjs';
import {buildSupplementalMetrics} from '../../lib/ionq-supplemental-public.mjs';
import {buildTtmFromCanonical} from '../../lib/ionq-ttm.mjs';
import {compareIonqHistoryPoint} from '../../lib/ionq-history-comparison.mjs';
type Source={accession:string;filed:string;form:string;start:string|null;end:string;value:number};
type Point={start:string|null;end:string;value:number|null;method:string;reason?:string;sources:Source[]};
type RatioPoint={start:string|null;end:string;value:number|null;reason:string|null;inputs:{sources:Source[]}[]};
const ratioPoint=(p:RatioPoint):Point=>({start:p.start,end:p.end,value:p.value,method:p.value===null?'MISSING':'CALCULATED_RATIO',reason:p.reason??undefined,sources:[...new Map(p.inputs.flatMap(i=>i.sources).map(s=>[s.accession,s] as const)).values()]});
export function historyWithRatios(history:HistoryData):HistorySeries[]{
 const ratios=[...buildIonqFinancialRatios(history).series,...buildIonqBookValuePerShare(history).series].map((s):HistorySeries=>({id:s.id,unit:s.unit,kind:s.points.length?'balance':'flow',quarterly:s.quarterly.map(ratioPoint),annual:s.annual.map(ratioPoint),cumulative:[],points:s.points.map(ratioPoint)})).filter(s=>[...s.quarterly,...s.annual,...s.points].some(p=>p.value!==null));
 const ttm=buildTtmFromCanonical(history).series;
 return [...history.series.map(s=>{const p=ttm.find(t=>t.id===s.id)?.points;return p?.some(x=>x.value!==null)?{...s,ttm:p.map((x):Point=>({...x,reason:x.reason??undefined}))}:s;}),...ratios];
}
type Mode='quarterly'|'annual'|'cumulative'|'points'|'ttm';
export type HistorySeries={id:string;unit:string;kind:string;quarterly:Point[];annual:Point[];cumulative:Point[];points:Point[];ttm?:Point[];supplemental?:boolean};
export type HistoryData={schema?:string;cik?:string;ticker?:string;fiscalYearEnd?:string;reportedPeriods?:{fiscalYear:number;quarter:number;fyStart:string;quarterStart:string|null;end:string}[]|null;anchor:{periodEnd:string;filed:string;accession?:string};series:HistorySeries[]};
type SupplementalPoint={start:string|null;end:string;value:number|null;method?:string;reason?:string|null;sources:Source[]};
export type SupplementalData={anchor:{periodEnd:string;filed:string;accession:string};series:{id:string;unit:string;kind:string;points:SupplementalPoint[]}[];inputs:{id:string;points:SupplementalPoint[]}[]};
// Reader validates the canonical body; this adapter only groups its observations.
// Never infer a quarter from a cumulative value or mix reporting anchors.
export function supplementalChartSeries(history:HistoryData,supplemental?:SupplementalData|null):HistorySeries[]{
 if(history.schema==='ZGMINI_COMPANY_PUBLIC_HISTORY_V1'||!supplemental||!history.anchor.accession||history.anchor.accession!==supplemental.anchor.accession||history.anchor.periodEnd!==supplemental.anchor.periodEnd||history.anchor.filed!==supplemental.anchor.filed)return [];
 const defs=[...supplemental.series.map(s=>({...s,calculated:false})),...buildSupplementalMetrics(supplemental).map(s=>({...s,kind:s.id==='researchIntensity'?'expense':s.id==='freeCashFlow'?'ytd':'balance',calculated:true}))];
 return defs.map((s):HistorySeries=>{
  const ps:Point[]=s.points.map((p:SupplementalPoint)=>({start:p.start,end:p.end,value:p.value,method:p.value===null?'MISSING':s.calculated?'CALCULATED_RATIO':'REPORTED',reason:p.reason??undefined,sources:[...new Map(p.sources.map(x=>[x.accession,x] as const)).values()]}));
  const annual=ps.filter(p=>p.start===p.end.slice(0,4)+'-01-01'&&p.end.endsWith('-12-31'));
  const quarterly=s.kind==='expense'?ps.filter(p=>p.start===p.end.slice(0,4)+'-'+['01-01','04-01','07-01','10-01'][Math.ceil(Number(p.end.slice(5,7))/3)-1]):[];
  const cumulative=s.kind==='ytd'||s.kind==='expense'&&!s.calculated?ps.filter(p=>p.start===p.end.slice(0,4)+'-01-01'&&!p.end.endsWith('-12-31')):[];
  return {id:s.id,unit:s.unit,kind:s.kind,quarterly,annual:s.kind==='balance'?[]:annual,cumulative,points:s.kind==='balance'?ps:[],supplemental:true};
 }).filter(s=>[...s.quarterly,...s.annual,...s.cumulative,...s.points].some(p=>p.value!==null));
}
const labels:Record<string,string>={revenue:'매출',operatingIncome:'영업손익',parentIncome:'지배기업 귀속 순이익',consolidatedIncome:'연결 순이익',basicEps:'기본 EPS',assets:'총자산',liabilities:'총부채',parentEquity:'지배기업 주주자본',cash:'현금 및 현금성 자산',operatingCashFlow:'영업현금흐름',coverShares:'발행주식 수(공시 표지)',balanceShares:'발행주식 수(결산일)',operatingMargin:'영업이익률',netMargin:'연결 순이익률',operatingCashFlowMargin:'영업현금흐름률',debtToEquity:'부채비율',equityRatio:'자기자본비율',bookValuePerShare:'주당순자산(BPS)',researchDevelopment:'연구개발비',capitalExpenditure:'유형자산 취득 지출',currentAssets:'유동자산',currentLiabilities:'유동부채',stockCompensation:'주식기준보상',researchIntensity:'연구개발 투자 비율',freeCashFlow:'잉여현금흐름(FCF)',currentRatio:'유동비율',netWorkingCapital:'순운전자본'};
const ratioFormula:Record<string,string>={operatingMargin:'영업손익 ÷ 매출',netMargin:'연결 순이익 ÷ 매출',operatingCashFlowMargin:'영업현금흐름 ÷ 매출',debtToEquity:'총부채 ÷ 연결 총자본(총자산 − 총부채)',equityRatio:'연결 총자본(총자산 − 총부채) ÷ 총자산',bookValuePerShare:'지배기업 주주자본 ÷ 결산일 발행주식 수',researchIntensity:'연구개발비 ÷ 매출',freeCashFlow:'영업현금흐름 − 유형자산 취득 지출',currentRatio:'유동자산 ÷ 유동부채',netWorkingCapital:'유동자산 − 유동부채'};
const ratioMissing:Record<string,string>={MISSING_INPUT:'입력 자료 없음',FILING_MISMATCH:'공시 출처 불일치',NONPOSITIVE_REVENUE:'매출이 0 이하',NONPOSITIVE_EQUITY:'연결 총자본이 0 이하',INVALID_BALANCE:'재무상태 자료 검증 불통과',NONFINITE_RATIO:'계산 불가',INVALID_SHARES:'발행주식 수 검증 불통과',NONPOSITIVE_DENOMINATOR:'분모가 0 이하',INVALID_RESULT:'계산 불가'};
const modeLabel:Record<Mode,string>={quarterly:'분기',annual:'연간',cumulative:'연초 누적',points:'기준일',ttm:'최근 12개월'};
const modes=(s:HistorySeries):Mode[]=>{if(s.supplemental)return (['quarterly','annual','cumulative','points'] as Mode[]).filter(m=>s[m]?.length);const base:Mode[]=s.kind==='balance'||s.kind==='cover'?['points']:s.kind==='cashflow'?['quarterly','annual','cumulative']:['quarterly','annual'];return s.ttm?.some(p=>p.value!==null)?[...base,'ttm']:base;};
const display=(v:number|null,unit:string)=>v===null?'—':new Intl.NumberFormat('ko-KR',{maximumFractionDigits:unit==='USD/shares'||unit==='percent'||unit==='multiple'?2:0}).format(v)+(unit==='percent'?'%':unit==='multiple'?'배':unit==='shares'?'주':unit==='USD/shares'?' USD/주':' USD');
const comparisonStatus:Record<string,string>={POSITIVE_TURNAROUND:'양수 전환',NEGATIVE_TURNAROUND:'음수 전환',NEGATIVE_NARROWED:'음수 규모 축소',NEGATIVE_WIDENED:'음수 규모 확대',UNCHANGED_NEGATIVE:'변화 없음',UNCHANGED_ZERO:'변화 없음',ZERO_OR_SIGN_BOUNDARY:'기준값 0 또는 부호 경계',MISSING:'비교 자료 없음'};
export default function CompanyFinancialHistory({history,supplemental}:{history:HistoryData;supplemental?:SupplementalData|null}){
 const sec=(a:string)=>companySecFilingUrl(history.cik??(history.schema==='ZGMINI_COMPANY_PUBLIC_HISTORY_V1'?'':'0001824920'),a)??undefined;
 const period=(p:Point,mode:Mode)=>companyHistoryPeriodLabel(history,p,mode);
 const [id,setId]=useState('revenue'),[selected,setSelected]=useState<Mode>('quarterly');
 const [active,setActive]=useState<string|null>(null);
 const allSeries=useMemo(()=>[...historyWithRatios(history),...supplementalChartSeries(history,supplemental)],[history,supplemental]);
 const series=allSeries.find(s=>s.id===id)??allSeries[0];
 if(!series)return null;
 const available=modes(series),mode=available.includes(selected)&&series[selected]?.length?selected:available.find(m=>series[m]?.length)??available[0],points=series[mode]??[];
 const focus=points.find(p=>p.end===active)??points.filter(p=>p.value!==null).at(-1)??points.at(-1);
 const comparison=mode==='ttm'||series.supplemental?null:compareIonqHistoryPoint(series,mode,focus,history);
 const valid=points.flatMap(p=>p.value===null?[]:[p.value]);
 const min=Math.min(0,...valid),max=Math.max(0,...valid),range=max-min||1;
 const width=720,height=220,left=72,right=12,top=12,bottom=40,plotW=width-left-right,plotH=height-top-bottom;
 const y=(v:number)=>top+(max-v)/range*plotH,zero=y(0),step=plotW/Math.max(1,points.length),bar=Math.min(30,step*.64);
 const scale=series.unit==='percent'||series.unit==='USD/shares'||series.unit==='multiple'?1:Math.max(Math.abs(min),Math.abs(max))>=1e9?1e9:Math.max(Math.abs(min),Math.abs(max))>=1e6?1e6:1;
 const axisUnit=series.unit==='percent'?'%':series.unit==='multiple'?'배':series.unit==='USD/shares'?'USD/주':(scale===1e9?'십억 ':scale===1e6?'백만 ':'')+(series.unit==='shares'?'주':'USD');
 const tick=(v:number)=>new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2}).format(v/scale);
 return <section className="zg-ionq-history" aria-labelledby="ionq-history-heading">
  <header><h2 id="ionq-history-heading">재무·실적 추이</h2><p>결산일 {history.anchor.periodEnd} · 공시일 {history.anchor.filed}</p></header>
  <div className="zg-ionq-history-controls"><label>항목 <select value={series.id} onChange={e=>{setId(e.target.value);setActive(null);}}>{allSeries.map(s=><option key={s.id} value={s.id}>{labels[s.id]}</option>)}</select></label>
   <div role="group" aria-label="기간">{available.map(m=><button type="button" key={m} aria-pressed={mode===m} onClick={()=>{setSelected(m);setActive(null);}}>{modeLabel[m]}</button>)}</div>
  </div>
  <p className="zg-ionq-history-unit">{axisUnit} · {mode==='ttm'?'최근 4개 분기 합계(사선)':ratioFormula[series.id]?ratioFormula[series.id]+(series.unit==='percent'?' × 100':'')+' · 계산값(사선)':'직접 공시값 / 파생 계산값(사선)'} · 누락(—)</p>
  {valid.length?<svg className="zg-ionq-history-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={labels[series.id]+' '+modeLabel[mode]+' 차트'}>
   <defs><pattern id="ionq-derived-bar" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#476f89"/><line x1="0" y1="0" x2="0" y2="5" stroke="#b9d0de" strokeWidth="2"/></pattern></defs>
   {[...new Set([min,0,max])].map(v=><g key={v}><line x1={left} x2={width-right} y1={y(v)} y2={y(v)} stroke="#345368"/><text x={left-7} y={y(v)+4} textAnchor="end" fill="#a9bfcd" fontSize="11">{tick(v)}</text></g>)}
   {points.map((p,i)=>{const x=left+step*(i+.5),v=p.value;return <g key={p.end}>
     {v===null?<text x={x} y={zero-5} textAnchor="middle" fill="#a9bfcd" fontSize="12">—</text>:<rect x={x-bar/2} y={Math.min(y(v),zero)} width={bar} height={Math.max(1,Math.abs(y(v)-zero))} fill={(p.method==='DERIVED_DIFFERENCE'||p.method==='CALCULATED_RATIO'||p.method==='TTM_QUARTER_SUM')?'url(#ionq-derived-bar)':'#6daed1'} stroke={focus?.end===p.end?'#e1f2ff':'none'}/>}
     {(points.length<=6||i%2===0||i===points.length-1)&&<text x={x} y={height-14} textAnchor="middle" fontSize="10" fill="#a9bfcd">{period(p,mode).replace(/^20/,'')}</text>}
     <title>{period(p,mode)+': '+display(v,series.unit)}</title>
    </g>;})}
  </svg>:<p>공시된 자료가 없습니다.</p>}
  <div className="zg-ionq-history-detail"><label>기준 기간 <select value={focus?.end??''} onChange={e=>setActive(e.target.value)}>{points.map(p=><option key={p.end} value={p.end}>{period(p,mode)}</option>)}</select></label>
   {focus&&<><strong>{display(focus.value,series.unit)}</strong><span>{focus.method==='MISSING'?(ratioFormula[series.id]?ratioMissing[focus.reason??'']??'계산 자료 없음':'직접 공시 또는 검증 자료 없음'):focus.method==='TTM_QUARTER_SUM'?'최근 4개 분기 합계':focus.method==='CALCULATED_RATIO'?'공시 자료 기반 계산':focus.method==='DERIVED_DIFFERENCE'?'누적자료 차분 계산':'직접 공시'}</span><div>{focus.sources.map((s,i)=><a key={i} href={sec(s.accession)}>SEC {s.form} ({s.filed})</a>)}</div></>}
  </div>
  {comparison&&<div className="zg-ionq-history-comparison">
   <span>{mode==='annual'?'전년 대비':'전년 동기 대비'} ({comparison.previous.end})</span>
   <span>전기 {display(comparison.previous.value,series.unit)}</span>
   <strong>{comparison.delta===null?'—':(comparison.delta>0?'+':'')+display(comparison.delta,series.unit)}</strong>
   <strong>{comparison.percent===null?(comparisonStatus[comparison.status]??'—'):(comparison.percent>0?'+':'')+comparison.percent.toFixed(2)+'%'}</strong>
   <div>{(comparison.previous.sources??[]).map((s:Source,i:number)=><a key={i} href={sec(s.accession)}>전기 SEC {s.form} ({s.filed})</a>)}</div>
  </div>}
 </section>;
}
