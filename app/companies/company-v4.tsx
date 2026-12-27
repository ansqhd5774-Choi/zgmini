'use client';
import {displayFinancialFacts} from '../../lib/company-analysis-v4/public-financial-ratios.mjs';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import type {serializeCompanyV4,serializeTargetPriceV4,readTargetPriceSeriesV4,readCompanyQuarterSeriesV4,serializeForm4V4,readFinancialPeriodsV4,readPeerAxesV4} from '../../lib/company-analysis-v4/public-read.mjs';
export type V4Periods=Awaited<ReturnType<typeof readFinancialPeriodsV4>>;
export type V4PeerAxes=Awaited<ReturnType<typeof readPeerAxesV4>>;
export type V4Snapshot=ReturnType<typeof serializeCompanyV4>;
export type V4Form4=ReturnType<typeof serializeForm4V4>;
export type V4QuarterSeries=Awaited<ReturnType<typeof readCompanyQuarterSeriesV4>>;
export type V4TargetPrice=ReturnType<typeof serializeTargetPriceV4>;
export type V4TargetPriceSeries=Awaited<ReturnType<typeof readTargetPriceSeriesV4>>;
const subscribeHydration=()=>()=>{};
const clientHydration=()=>true;
const serverHydration=()=>false;
const tabs=['summary','earnings','cash','financial'] as const;
const titles=['종합 요약','실적·수익성','현금·자본배분','재무·공시'];
const labels:Record<string,string>={axis_g:'성장성',axis_p:'수익성',axis_c:'자본효율',axis_q:'이익품질',axis_s:'재무안정성',axis_v:'가치평가',axis_r:'시장위험',final_score:'종합 점수',raw_rank_pct:'백분위',survival_grade:'생존 등급',coverage_level:'자료 범위',peer_group_label:'비교 집단',revenue:'매출',gross_profit:'매출총이익',operating_income:'영업이익',net_income:'순이익',pretax_income:'세전이익',income_tax:'법인세',ocf:'영업현금흐름',capex:'자본적 지출',da:'감가상각',cash:'현금',short_term_investments:'단기투자자산',interest_expense:'이자비용',total_debt:'총차입금',current_assets:'유동자산',current_liabilities:'유동부채',total_assets:'총자산',stockholders_equity:'자기자본',shares_diluted:'희석주식수',cost_of_revenue:'매출원가',selling_general_administrative:'판매관리비',research_and_development:'연구개발비',dividends_paid:'배당금',share_repurchases:'자사주 매입',stock_based_compensation:'주식보상비용',debt_repaid:'차입금 상환',debt_issued:'차입금 조달',fcf:'잉여현금흐름',gross_margin:'매출총이익률 (%)',operating_margin:'영업이익률 (%)',net_margin:'순이익률 (%)',cost_ratio:'매출원가율 (%)',rd_ratio:'연구개발비율 (%)',sga_ratio:'판매관리비율 (%)',current_ratio:'유동비율 (배)',equity_ratio:'자기자본비율 (%)',debt_asset_ratio:'차입금/자산 (%)',interest_coverage:'이자보상배율 (배)'};
function TradingView({symbol,chart=false}:{symbol:string;chart?:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{const host=ref.current;if(!host||! /^(NASDAQ|NYSE|AMEX):[A-Z0-9.\-]+$/.test(symbol))return;
 const widget=document.createElement('div');widget.className='tradingview-widget-container__widget';host.appendChild(widget);
 const script=document.createElement('script');script.async=true;script.src='https://s3.tradingview.com/external-embedding/embed-widget-'+(chart?'advanced-chart':'single-quote')+'.js';
 script.textContent=JSON.stringify(chart?{symbol,autosize:true,interval:'D',timezone:'Etc/UTC',theme:'dark',locale:'kr',allow_symbol_change:false}:{symbol,width:'100%',colorTheme:'dark',isTransparent:true,locale:'kr'});host.appendChild(script);
 return()=>{host.replaceChildren()};},[symbol,chart]);
 return <><div ref={ref} className={chart?'zg-v4-chart':'zg-v4-quote'}/><a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView 제공</a></>;
}
function FinancialTrend({rows,keys,title}:{rows:V4Periods;keys:string[];title:string}){
 const colors=['#38bdf8','#22c55e','#f59e0b','#c084fc'];
 const values=rows.flatMap(r=>keys.map(k=>r.facts[k])).filter((v):v is number=>typeof v==='number'&&Number.isFinite(v));
 const lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1;
 const x=(i:number)=>30+i*560/Math.max(1,rows.length-1),y=(v:number)=>15+120*(hi-v)/span;
 return <section><h3>{title}</h3>{!values.length?<p>공개 자료 미제공</p>:<><svg viewBox="0 0 620 165" role="img" aria-label={title} style={{width:'100%'}}><line x1={30} x2={590} y1={y(0)} y2={y(0)} stroke="currentColor" opacity={0.3}/>{keys.map((k,j)=><g key={k}>{rows.map((r,i)=>{const v=r.facts[k],prev=rows[i-1]?.facts[k];return typeof v==='number'&&Number.isFinite(v)?<g key={r.period_end}>{typeof prev==='number'&&Number.isFinite(prev)&&<line x1={x(i-1)} y1={y(prev)} x2={x(i)} y2={y(v)} stroke={colors[j%4]} strokeWidth={2}/>}<circle cx={x(i)} cy={y(v)} r={3} fill={colors[j%4]}><title>{r.period_end} {labels[k]??k}: {v.toLocaleString('ko-KR')}</title></circle></g>:null})}</g>)}{rows.map((r,i)=><text key={r.period_end} x={x(i)} y={155} fontSize={10} textAnchor="middle" fill="currentColor">{r.period_end.slice(0,7)}</text>)}</svg><div>{keys.map((k,j)=><span key={k} style={{color:colors[j%4],marginRight:10}}>{labels[k]??k}</span>)}</div></>}</section>;
}
function Radar({summary,peerAxes}:{summary:NonNullable<V4Snapshot>['tabs']['summary'];peerAxes:V4PeerAxes}){
 const keys=['axis_g','axis_p','axis_c','axis_q','axis_s','axis_v','axis_r'] as const;
 const values=keys.map(k=>summary[k]);
 const point=(i:number,v:number)=>{const a=i*2*Math.PI/7-Math.PI/2;return [140+82*v/100*Math.cos(a),125+82*v/100*Math.sin(a)]};
 const polygon=(vs:number[])=>vs.map((v,i)=>point(i,v).join(',')).join(' ');
 const peer=keys.map(k=>peerAxes?.[k]??null);
 const isScore=(v:number|null):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
 const complete=values.every(isScore);
 const companyPts=values.map((v,i)=>isScore(v)?point(i,v):null).filter((p):p is number[]=>p!==null);
 const peerPts=peer.map((v,i)=>isScore(v)?point(i,v):null).filter((p):p is number[]=>p!==null);
 const polyPts=(pts:number[][])=>pts.map(p=>p.join(',')).join(' ');
 return <figure style={{margin:0}}><svg viewBox="0 0 280 250" role="img" aria-label="7축 분석 점수" style={{width:'100%',maxWidth:420}}>
 {[25,50,75,100].map(v=><polygon key={v} points={polygon(keys.map(()=>v))} fill="none" stroke="currentColor" opacity={0.2}/>)}
 {keys.map((k,i)=>{const [x,y]=point(i,100),[lx,ly]=point(i,125);return <g key={k}><line x1={140} y1={125} x2={x} y2={y} stroke="currentColor" opacity={0.25}/><text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize={10} fill="currentColor">{labels[k]}</text></g>})}
 {peerPts.length>=3&&<polygon points={polyPts(peerPts)} fill="none" stroke="#f59e0b" strokeDasharray="5 4" strokeWidth={2}/>}
 {peerPts.map((p,idx)=><circle key={'p'+idx} cx={p[0]} cy={p[1]} r={2.2} fill="#f59e0b"/>)}
 {companyPts.length>=3&&<polygon points={polyPts(companyPts)} data-testid="v4-radar-company" fill="#38bdf8" fillOpacity={0.18} stroke="#38bdf8" strokeWidth={2}/>}
 {companyPts.map((p,idx)=><circle key={'c'+idx} cx={p[0]} cy={p[1]} r={2.8} fill="#38bdf8"/>)}
 </svg><figcaption>종목 · 업종 평균 {peerAxes?'':'미제공'}</figcaption>{!complete&&<figcaption>일부 축 점수 미제공</figcaption>}</figure>;
}
function TargetPriceTrend({rows}:{rows:V4TargetPriceSeries}){
 const vals=rows.map(r=>r.target_price).filter((v):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>0);
 if(!vals.length)return <figure style={{margin:0}}><figcaption>목표가 8분기 추이</figcaption><p>목표가 이력 미제공</p></figure>;
 const lo=Math.min(0,...vals),hi=Math.max(...vals)*1.15||1,span=hi-lo||1;
 const x=(i:number)=>24+i*(276/Math.max(1,rows.length-1)),y=(v:number)=>18+92*(hi-v)/span;
 return <figure style={{margin:0}}><figcaption>목표가 8분기 추이</figcaption><svg viewBox="0 0 320 130" role="img" aria-label="8분기 목표가 추이" style={{width:'100%'}}>{[0,0.5,1].map(f=>{const v=lo+span*f;return <line key={f} x1={24} x2={300} y1={y(v)} y2={y(v)} stroke="currentColor" opacity={0.15}/>})}{rows.map((r,i)=>{const prev=rows[i-1];const valid=typeof r.target_price==='number'&&Number.isFinite(r.target_price)&&r.target_price>0;const pValid=prev&&typeof prev.target_price==='number'&&Number.isFinite(prev.target_price)&&prev.target_price>0;return <g key={r.quarter_end}>{valid&&pValid&&<line x1={x(i-1)} x2={x(i)} y1={y(prev.target_price as number)} y2={y(r.target_price as number)} stroke="#22c55e" strokeWidth={2}/>}{valid&&<><circle cx={x(i)} cy={y(r.target_price as number)} r={3} fill="#22c55e"><title>{r.quarter_end} ${Number(r.target_price).toFixed(2)}</title></circle><text x={x(i)} y={Math.max(10,y(r.target_price as number)-6)} fontSize={7.5} textAnchor="middle" fill="#22c55e">${Number(r.target_price).toFixed(2)}</text></>}<text x={x(i)} y={125} fontSize={8} textAnchor="middle" fill="currentColor">{r.quarter_end.slice(2,7)}</text></g>})}</svg></figure>;
}
export default function CompanyV4({name,ticker,exchange,snapshot,targetPrice=null,targetPriceSeries=[],quarterSeries=[],form4=null,quarters=[],years=[],peerAxes=null,filings=[]}:{name:string;ticker:string;exchange:string;snapshot:V4Snapshot;targetPrice?:V4TargetPrice;targetPriceSeries?:V4TargetPriceSeries;quarterSeries?:V4QuarterSeries;form4?:V4Form4;quarters?:V4Periods;years?:V4Periods;peerAxes?:V4PeerAxes;filings?:readonly {accession:string;filed:string;form:string;url:string}[]}){
 const [period,setPeriod]=useState<'Q'|'Y'>('Q');
 const [tab,setTab]=useState<(typeof tabs)[number]>('summary');
 const hydrated=useSyncExternalStore(subscribeHydration,clientHydration,serverHydration);
 const symbol=(exchange==='NYSE AMERICAN'?'AMEX':exchange)+':'+ticker;
 const flags=snapshot?.tabs.financial.red_flag_summaries??[];
 const enrich=(rows:V4Periods)=>rows.map(r=>({...r,facts:{...r.facts,...Object.fromEntries(Object.entries(displayFinancialFacts(r.facts)).filter(([,v])=>v!==null))}}));
 const earningsRows=enrich(period==='Q'?quarters:years), annualRows=enrich(years);
 const ratios=displayFinancialFacts({...snapshot?.tabs.earnings,...snapshot?.tabs.cash,...snapshot?.tabs.financial});
 const data=snapshot?.tabs[tab]??{};
 return <section className="zg-v4" aria-label="기업 분석"><header><strong>{ticker} · {name}</strong><span>{snapshot?.as_of_date??'분석 자료 준비 중'}</span></header>
 {flags.length>0&&<aside>{flags.join(' · ')}</aside>}
 <div className="zg-v4-prices"><section><h2>현재가</h2><TradingView symbol={symbol}/></section><section><h2>ZGMINI 목표가</h2><p data-testid="v4-target-price">{targetPrice?.status==='READY'&&targetPrice.target_price!==null?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(targetPrice.target_price):'—'}</p><small>{targetPrice?.status==='READY'?targetPrice.as_of_date:'산출 자료 미제공'}</small></section></div>
 <div className="zg-v4-kpis"><section><h2>종합 점수</h2><p className="zg-v4-kpi-val" data-testid="v4-top-score">{snapshot?.tabs.summary.final_score!==null&&snapshot?.tabs.summary.final_score!==undefined?snapshot.tabs.summary.final_score.toFixed(1)+'점':'—'}</p></section><section><h2>백분위</h2><p className="zg-v4-kpi-val">{snapshot?.tabs.summary.raw_rank_pct!==null&&snapshot?.tabs.summary.raw_rank_pct!==undefined?snapshot.tabs.summary.raw_rank_pct.toFixed(1)+'%':'—'}</p></section><section><h2>생존 등급</h2><p className="zg-v4-kpi-val">{snapshot?.tabs.summary.survival_grade??'—'}</p></section></div>
 <section><h2>주가 차트</h2><TradingView symbol={symbol} chart/></section>
 <nav role="tablist" aria-label="분석 항목">{tabs.map((key,i)=><button key={key} type="button" role="tab" id={`v4-tab-${key}`} aria-controls="v4-tab-panel" disabled={!hydrated} aria-selected={tab===key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{titles[i]}</button>)}</nav>
 <section role="tabpanel" id="v4-tab-panel" aria-labelledby={`v4-tab-${tab}`} data-active-tab={tab}><h2>{titles[tabs.indexOf(tab)]}</h2>{tab==='summary'&&snapshot&&<div className="zg-v4-summary-grid"><Radar summary={snapshot.tabs.summary} peerAxes={peerAxes}/><table><thead><tr><th>영역</th><th>종목</th><th>업종 평균</th></tr></thead><tbody>{(['axis_g','axis_p','axis_c','axis_q','axis_s','axis_v','axis_r'] as const).map(k=><tr key={k}><td>{labels[k]}</td><td>{snapshot.tabs.summary[k]?.toFixed(1)??'—'}</td><td>{peerAxes?.[k]?.toFixed(1)??'—'}</td></tr>)}</tbody></table></div>}{tab==='summary'&&<div className="zg-v4-trend-grid"><figure style={{margin:0}}><figcaption>종합 점수 8분기 추이</figcaption><svg viewBox="0 0 320 130" role="img" aria-label="8분기 종합 점수" style={{width:'100%'}}>{[0,25,50,75,100].map(v=><line key={v} x1={20} x2={300} y1={110-v} y2={110-v} stroke="currentColor" opacity={0.15}/>)}{quarterSeries.map((q,i)=>{const prev=quarterSeries[i-1];const x=20+i*40;return <g key={q.quarter_end}>{q.final_score!==null&&prev&&prev.final_score!==null&&<line x1={x-40} x2={x} y1={110-prev.final_score} y2={110-q.final_score} stroke="#38bdf8" strokeWidth={2}/>}{q.final_score!==null&&<circle cx={x} cy={110-q.final_score} r={3} fill="#38bdf8"/>}<text x={x} y={125} fontSize={8} textAnchor="middle" fill="currentColor">{q.quarter_end.slice(2,7)}</text></g>})}</svg></figure><TargetPriceTrend rows={targetPriceSeries}/></div>}{tab==='earnings'&&<><div><button type="button" aria-pressed={period==='Q'} onClick={()=>setPeriod('Q')}>분기별 8Q</button><button type="button" aria-pressed={period==='Y'} onClick={()=>setPeriod('Y')}>연간 4Y</button></div><FinancialTrend rows={earningsRows} keys={['revenue','operating_income','net_income']} title="실적 추이"/><FinancialTrend rows={earningsRows} keys={['gross_margin','operating_margin','net_margin']} title="3대 이익률 추이 (%)"/><div className="zg-v4-cost-grid"><FinancialTrend rows={earningsRows} keys={['cost_ratio','rd_ratio','sga_ratio']} title="매출 대비 비용 구성비 (%)"/><FinancialTrend rows={earningsRows} keys={['cost_of_revenue','selling_general_administrative','research_and_development']} title="비용 및 연구개발비 추이"/></div></>}{tab==='cash'&&<><FinancialTrend rows={annualRows} keys={['net_income','ocf','fcf']} title="순이익·영업현금흐름·잉여현금흐름"/><div className="zg-v4-cost-grid"><FinancialTrend rows={years} keys={['dividends_paid','share_repurchases','stock_based_compensation','debt_repaid']} title="자본 배분 및 주식보상"/><FinancialTrend rows={years} keys={['shares_diluted']} title="희석주식수 추이"/></div></>}{tab==='financial'&&<section><h3>재무 건전성 및 핵심 재무비율</h3><div className="zg-v4-health-grid"><dl>{(['total_assets','total_debt','stockholders_equity','cash'] as const).map(k=><div key={k}><dt>{labels[k]}</dt><dd>{(k==='cash'?snapshot?.tabs.cash.cash:snapshot?.tabs.financial[k])?.toLocaleString('ko-KR')??'—'}</dd></div>)}</dl><dl>{(['current_ratio','equity_ratio','debt_asset_ratio','interest_coverage'] as const).map(k=><div key={k}><dt>{labels[k]}</dt><dd>{ratios[k]?.toFixed(2)??'—'}</dd></div>)}</dl></div></section>}{tab==='financial'&&<div className="zg-v4-filings-grid"><section><h3>최근 SEC 공시</h3>{filings.length?<table><thead><tr><th>접수일</th><th>유형</th><th>원문</th></tr></thead><tbody>{filings.filter(f=>/^(10-K|10-Q|8-K)(\/A)?$/.test(f.form)).slice(0,12).map(f=><tr key={f.accession}><td>{f.filed}</td><td>{f.form}</td><td><a href={f.url} target="_blank" rel="noopener noreferrer">SEC 원문</a></td></tr>)}</tbody></table>:<p>공시 자료 미제공</p>}</section><section><h3>Form 4 내부자 거래 집계 (최근 90일)</h3>{form4?.status==='READY'?<><small>기준일 {form4.as_of_date}</small><dl><dt>매수</dt><dd>{form4.buy_count}건 / {form4.buy_shares?.toLocaleString('en-US')}주</dd><dt>매도</dt><dd>{form4.sell_count}건 / {form4.sell_shares?.toLocaleString('en-US')}주</dd><dt>매수 비중</dt><dd>{form4.buy_pct===null?'—':form4.buy_pct.toFixed(1)+'%'}</dd><dt>매도 비중</dt><dd>{form4.buy_pct===null?'—':(100-form4.buy_pct).toFixed(1)+'%'}</dd></dl></>:<p>집계 자료 미제공</p>}</section></div>}<dl>{Object.entries(data).filter(([k])=>Object.hasOwn(labels,k)).map(([k,v])=><div key={k}><dt>{labels[k]}</dt><dd>{typeof v==='number'?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):typeof v==='string'?v:'—'}</dd></div>)}</dl>{!snapshot&&<p>공개 분석 자료가 없습니다.</p>}</section>
 </section>;
}
