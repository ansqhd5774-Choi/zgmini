'use client';
import {useEffect,useRef,useState} from 'react';
import type {serializeCompanyV4,serializeTargetPriceV4} from '../../lib/company-analysis-v4/public-read.mjs';
export type V4Snapshot=ReturnType<typeof serializeCompanyV4>;
export type V4TargetPrice=ReturnType<typeof serializeTargetPriceV4>;
const tabs=['summary','earnings','cash','financial'] as const;
const titles=['종합 요약','실적·수익성','현금·자본배분','재무·공시'];
const labels:Record<string,string>={axis_g:'성장성',axis_p:'수익성',axis_c:'자본효율',axis_q:'이익품질',axis_s:'재무안정성',axis_v:'가치평가',axis_r:'시장위험',final_score:'종합 점수',raw_rank_pct:'백분위',survival_grade:'생존 등급',coverage_level:'자료 범위',peer_group_label:'비교 집단',revenue:'매출',gross_profit:'매출총이익',operating_income:'영업이익',net_income:'순이익',pretax_income:'세전이익',income_tax:'법인세',ocf:'영업현금흐름',capex:'자본적 지출',da:'감가상각',cash:'현금',short_term_investments:'단기투자자산',interest_expense:'이자비용',total_debt:'총차입금',current_assets:'유동자산',current_liabilities:'유동부채',total_assets:'총자산',stockholders_equity:'자기자본',shares_diluted:'희석주식수'};
function TradingView({symbol,chart=false}:{symbol:string;chart?:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{const host=ref.current;if(!host||! /^(NASDAQ|NYSE|AMEX):[A-Z0-9.\-]+$/.test(symbol))return;
 const widget=document.createElement('div');widget.className='tradingview-widget-container__widget';host.appendChild(widget);
 const script=document.createElement('script');script.async=true;script.src='https://s3.tradingview.com/external-embedding/embed-widget-'+(chart?'advanced-chart':'single-quote')+'.js';
 script.textContent=JSON.stringify(chart?{symbol,autosize:true,interval:'D',timezone:'Etc/UTC',theme:'dark',locale:'kr',allow_symbol_change:false}:{symbol,width:'100%',colorTheme:'dark',isTransparent:true,locale:'kr'});host.appendChild(script);
 return()=>{host.replaceChildren()};},[symbol,chart]);
 return <><div ref={ref} className={chart?'zg-v4-chart':'zg-v4-quote'}/><a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView 제공</a></>;
}
export default function CompanyV4({name,ticker,exchange,snapshot,targetPrice=null}:{name:string;ticker:string;exchange:string;snapshot:V4Snapshot;targetPrice?:V4TargetPrice}){
 const [tab,setTab]=useState<(typeof tabs)[number]>('summary');
 const symbol=(exchange==='NYSE AMERICAN'?'AMEX':exchange)+':'+ticker;
 const flags=snapshot?.tabs.financial.red_flag_summaries??[];
 const data=snapshot?.tabs[tab]??{};
 return <section className="zg-v4" aria-label="기업 분석"><header><strong>{ticker} · {name}</strong><span>{snapshot?.as_of_date??'분석 자료 준비 중'}</span></header>
 {flags.length>0&&<aside>{flags.join(' · ')}</aside>}
 <div className="zg-v4-prices"><section><h2>현재가</h2><TradingView symbol={symbol}/></section><section><h2>ZGMINI 목표가</h2><p>{targetPrice?.status==='READY'&&targetPrice.target_price!==null?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(targetPrice.target_price):'—'}</p><small>{targetPrice?.status==='READY'?targetPrice.as_of_date:'산출 자료 미제공'}</small></section></div>
 <section><h2>주가 차트</h2><TradingView symbol={symbol} chart/></section>
 <nav aria-label="분석 항목">{tabs.map((key,i)=><button key={key} type="button" aria-pressed={tab===key} onClick={()=>setTab(key)}>{titles[i]}</button>)}</nav>
 <section><h2>{titles[tabs.indexOf(tab)]}</h2><dl>{Object.entries(data).filter(([k])=>Object.hasOwn(labels,k)).map(([k,v])=><div key={k}><dt>{labels[k]}</dt><dd>{typeof v==='number'?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):typeof v==='string'?v:'—'}</dd></div>)}</dl>{!snapshot&&<p>공개 분석 자료가 없습니다.</p>}</section>
 </section>;
}
