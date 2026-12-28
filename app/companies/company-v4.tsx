'use client';
import {displayFinancialFacts} from '../../lib/company-analysis-v4/public-financial-ratios.mjs';
import {targetPriceBandV4} from '../../lib/company-analysis-v4/target-price.mjs';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import Link from 'next/link';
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
const axisKeys=['axis_g','axis_p','axis_c','axis_q','axis_s','axis_v','axis_r'] as const;
const labels:Record<string,string>={
 axis_g:'성장성',axis_p:'수익성',axis_c:'자본효율',axis_q:'이익품질',axis_s:'재무안정성',axis_v:'가치평가',axis_r:'시장위험',
 final_score:'종합 점수',raw_rank_pct:'백분위',survival_grade:'생존 등급',coverage_level:'자료 범위',peer_group_label:'비교 집단',
 revenue:'매출',gross_profit:'매출총이익',operating_income:'영업이익',net_income:'순이익',pretax_income:'세전이익',income_tax:'법인세',
 ocf:'영업현금흐름',capex:'자본적 지출',da:'감가상각',cash:'현금',short_term_investments:'단기투자자산',interest_expense:'이자비용',
 total_debt:'총차입금',current_assets:'유동자산',current_liabilities:'유동부채',total_assets:'총자산',stockholders_equity:'자기자본',
 shares_diluted:'희석주식수',cost_of_revenue:'매출원가',selling_general_administrative:'판매관리비',research_and_development:'연구개발비',
 dividends_paid:'배당금',share_repurchases:'자사주 매입',stock_based_compensation:'주식보상비용',debt_repaid:'차입금 상환',debt_issued:'차입금 조달',
 fcf:'잉여현금흐름',gross_margin:'매출총이익률 (%)',operating_margin:'영업이익률 (%)',net_margin:'순이익률 (%)',
 cost_ratio:'매출원가율 (%)',rd_ratio:'연구개발비율 (%)',sga_ratio:'판매관리비율 (%)',
 current_ratio:'유동비율 (배)',equity_ratio:'자기자본비율 (%)',debt_asset_ratio:'차입금/자산 (%)',interest_coverage:'이자보상배율 (배)'
};

const isScore=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;

function axisColor(v:number|null):string{
 if(v===null)return '#475569';
 if(v>=70)return '#22c55e';
 if(v>=45)return '#38bdf8';
 if(v>=25)return '#f59e0b';
 return '#ef4444';
}

function fmtUsdCompact(v:number|null|undefined,signed=false):string{
 if(typeof v!=='number'||!Number.isFinite(v))return '—';
 const abs=Math.abs(v);
 const sign=v<0?'-':signed&&v>0?'+':'';
 if(abs>=1e9)return `${sign}$${(abs/1e9).toFixed(2)}B`;
 if(abs>=1e6)return `${sign}$${(abs/1e6).toFixed(1)}M`;
 if(abs>=1e3)return `${sign}$${(abs/1e3).toFixed(1)}K`;
 return `${sign}$${abs.toFixed(0)}`;
}

function TradingView({symbol,chart=false}:{symbol:string;chart?:boolean}){
 const hostRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const host=hostRef.current;
  if(!host||!/^(NASDAQ|NYSE|AMEX):[A-Z0-9.-]+$/.test(symbol))return;
  host.replaceChildren();
  const wrap=document.createElement('div');
  wrap.className='tradingview-widget-container';
  const widget=document.createElement('div');
  widget.className='tradingview-widget-container__widget';
  wrap.appendChild(widget);
  const copyright=document.createElement('div');
  copyright.className='tradingview-widget-copyright';
  const link=document.createElement('a');
  link.href=`https://www.tradingview.com/symbols/${symbol.replace(':','-')}/`;
  link.rel='noopener nofollow';
  link.target='_blank';
  link.textContent=chart?`Track ${symbol} on TradingView`:`${symbol} by TradingView`;
  copyright.appendChild(link);
  wrap.appendChild(copyright);
  const script=document.createElement('script');
  script.type='text/javascript';
  script.async=true;
  script.src='https://s3.tradingview.com/external-embedding/embed-widget-'+(chart?'advanced-chart':'single-quote')+'.js';
  script.textContent=JSON.stringify(
   chart
    ? {
       autosize:true,symbol,interval:'D',timezone:'America/New_York',
       theme:'dark',style:'1',locale:'kr',backgroundColor:'#081d2c',
       gridColor:'rgba(29, 59, 81, 0.45)',allow_symbol_change:false,
       calendar:false,hide_side_toolbar:true,hide_top_toolbar:false,
       support_host:'https://www.tradingview.com'
      }
    : {symbol,width:'100%',isTransparent:true,colorTheme:'dark',locale:'kr'}
  );
  wrap.appendChild(script);
  host.appendChild(wrap);
  return()=>{host.replaceChildren();};
 },[symbol,chart]);
 return <div ref={hostRef} className={chart?'zg-v4-chart':'zg-v4-quote'}/>;
}

function FinancialTrend({rows,keys,title}:{rows:V4Periods;keys:string[];title:string}){
 const colors=['#38bdf8','#22c55e','#f59e0b','#c084fc'];
 const values=rows.flatMap(r=>keys.map(k=>r.facts[k])).filter((v):v is number=>typeof v==='number'&&Number.isFinite(v));
 const lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1;
 const x=(i:number)=>30+i*560/Math.max(1,rows.length-1),y=(v:number)=>16+116*(hi-v)/span;
 return <section className="zg-v4-panel">
  <div className="zg-v4-panel-head">
   <h3>{title}</h3>
   <div className="zg-v4-legend-row">{keys.map((k,j)=><span key={k} className="zg-v4-legend-item"><i className="zg-v4-l-sq" style={{background:colors[j%4]}}/>{labels[k]??k}</span>)}</div>
  </div>
  <div className="zg-v4-panel-body">
   {!values.length?<p className="zg-v4-empty">공개 자료 미제공</p>:<svg viewBox="0 0 620 165" role="img" aria-label={title} style={{width:'100%'}}>
    <line x1={30} x2={590} y1={y(0)} y2={y(0)} stroke="#1d3b51" strokeWidth={1}/>
    {[0.25,0.5,0.75,1].map(f=>{const gy=16+116*(1-f);return <line key={f} x1={30} x2={590} y1={gy} y2={gy} stroke="#132a3b" strokeDasharray="3 3"/>;})}
    {keys.map((k,j)=><g key={k}>{rows.map((r,i)=>{const v=r.facts[k],prev=rows[i-1]?.facts[k];return typeof v==='number'&&Number.isFinite(v)?<g key={r.period_end}>{typeof prev==='number'&&Number.isFinite(prev)&&<line x1={x(i-1)} y1={y(prev)} x2={x(i)} y2={y(v)} stroke={colors[j%4]} strokeWidth={2}/>}<circle cx={x(i)} cy={y(v)} r={3} fill={colors[j%4]}><title>{r.period_end} {labels[k]??k}: {v.toLocaleString('ko-KR')}</title></circle></g>:null;})}</g>)}
    {rows.map((r,i)=><text key={r.period_end} x={x(i)} y={154} fontSize={10} textAnchor="middle" fill="#6e8699">{r.period_end.slice(0,7)}</text>)}
   </svg>}
  </div>
 </section>;
}

function Radar({summary,peerAxes}:{summary:NonNullable<V4Snapshot>['tabs']['summary'];peerAxes:V4PeerAxes}){
 const values=axisKeys.map(k=>summary[k]);
 const point=(i:number,v:number)=>{const a=i*2*Math.PI/7-Math.PI/2;return [140+80*v/100*Math.cos(a),125+80*v/100*Math.sin(a)];};
 const polygon=(vs:number[])=>vs.map((v,i)=>point(i,v).join(',')).join(' ');
 const peer=axisKeys.map(k=>peerAxes?.[k]??null);
 const complete=values.every(isScore);
 const companyPts=values.map((v,i)=>isScore(v)?point(i,v):null).filter((p):p is number[]=>p!==null);
 const peerPts=peer.map((v,i)=>isScore(v)?point(i,v):null).filter((p):p is number[]=>p!==null);
 const polyPts=(pts:number[][])=>pts.map(p=>p.join(',')).join(' ');
 return <figure className="zg-v4-radar-box">
  <svg viewBox="0 0 280 250" role="img" aria-label="7축 분석 점수" className="zg-v4-radar-svg">
   {[25,50,75,100].map(v=><polygon key={v} points={polygon(axisKeys.map(()=>v))} fill="none" stroke="#1d3b51" strokeWidth={1}/>)}
   {axisKeys.map((k,i)=>{const [x,y]=point(i,100),[lx,ly]=point(i,124);return <g key={k}><line x1={140} y1={125} x2={x} y2={y} stroke="#1d3b51" strokeWidth={1}/><text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize={10} fill="#a5b6c5" fontWeight={600}>{labels[k]}</text></g>;})}
   {peerPts.length>=3&&<polygon points={polyPts(peerPts)} fill="none" stroke="#6e8699" strokeDasharray="4 3" strokeWidth={1.6}/>}
   {peerPts.map((p,idx)=><circle key={'p'+idx} cx={p[0]} cy={p[1]} r={2} fill="#94a3b8"/>)}
   {companyPts.length>=3&&<polygon points={polyPts(companyPts)} data-testid="v4-radar-company" fill="#38bdf8" fillOpacity={0.2} stroke="#38bdf8" strokeWidth={2}/>}
   {companyPts.map((p,idx)=><circle key={'c'+idx} cx={p[0]} cy={p[1]} r={2.8} fill="#38bdf8"/>)}
  </svg>
  <figcaption className="zg-v4-radar-cap">종목 · 업종 평균 {peerAxes?'':'미제공'}</figcaption>
  {!complete&&<figcaption className="zg-v4-radar-cap is-muted">일부 축 점수 미제공</figcaption>}
 </figure>;
}

function ScoreTrend({rows}:{rows:V4QuarterSeries}){
 const vals=rows.map(r=>r.final_score).filter(isScore);
 const lo=vals.length?Math.max(0,Math.floor((Math.min(...vals)-8)/5)*5):0;
 const hi=vals.length?Math.min(100,Math.ceil((Math.max(...vals)+8)/5)*5):100;
 const span=hi-lo||1;
 const x=(i:number)=>26+i*(270/Math.max(1,rows.length-1)),y=(v:number)=>20+84*(hi-v)/span;
 const validPts=rows.map((r,i)=>isScore(r.final_score)?{x:x(i),y:y(r.final_score),v:r.final_score}:null).filter((p):p is {x:number;y:number;v:number}=>p!==null);
 const last=vals.at(-1),prev=vals.length>=2?vals.at(-2):undefined;
 const qoq=last!==undefined&&prev!==undefined?last-prev:null;
 const areaPath=validPts.length>=2?`M ${validPts[0].x} 104 L ${validPts.map(p=>`${p.x} ${p.y}`).join(' L ')} L ${validPts.at(-1)!.x} 104 Z`:'';
 return <section className="zg-v4-panel">
  <div className="zg-v4-panel-head">
   <h3>종합 점수 분기별 추이 (8Q)</h3>
   {qoq!==null&&<span className={`zg-v4-chip ${qoq>=0?'up':'down'}`}>QoQ {qoq>=0?'+':''}{qoq.toFixed(1)}</span>}
  </div>
  <div className="zg-v4-panel-body">
   <svg viewBox="0 0 320 128" role="img" aria-label="8분기 종합 점수" style={{width:'100%'}}>
    {[0,0.5,1].map(f=>{const gy=20+84*f;const gv=hi-span*f;return <g key={f}><line x1={26} x2={296} y1={gy} y2={gy} stroke="#132a3b" strokeDasharray="3 3"/><text x={22} y={gy+3} fontSize={7.5} textAnchor="end" fill="#6e8699">{gv.toFixed(0)}</text></g>;})}
    {areaPath&&<path d={areaPath} fill="#38bdf8" fillOpacity={0.12}/>}
    {rows.map((q,i)=>{
     const p=rows[i-1];
     const ok=isScore(q.final_score),pOk=p&&isScore(p.final_score);
     return <g key={q.quarter_end}>
      {ok&&pOk&&<line x1={x(i-1)} x2={x(i)} y1={y(p.final_score as number)} y2={y(q.final_score as number)} stroke="#38bdf8" strokeWidth={2}/>}
      {ok&&<><circle cx={x(i)} cy={y(q.final_score as number)} r={3} fill="#38bdf8"/><text x={x(i)} y={Math.max(10,y(q.final_score as number)-6)} fontSize={7.5} fontWeight={700} textAnchor="middle" fill="#eaf5fa">{(q.final_score as number).toFixed(1)}</text></>}
      <text x={x(i)} y={120} fontSize={8} textAnchor="middle" fill="#6e8699">{q.quarter_end.slice(2,7)}</text>
     </g>;
    })}
   </svg>
  </div>
 </section>;
}

function TargetPriceTrend({rows}:{rows:V4TargetPriceSeries}){
 const vals=rows.map(r=>r.target_price).filter((v):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>0);
 const lo=vals.length?Math.max(0,Math.min(...vals)*0.8):0;
 const hi=vals.length?Math.max(...vals)*1.18:1;
 const span=hi-lo||1;
 const x=(i:number)=>26+i*(270/Math.max(1,rows.length-1)),y=(v:number)=>20+84*(hi-v)/span;
 const validPts=rows.map((r,i)=>typeof r.target_price==='number'&&Number.isFinite(r.target_price)&&r.target_price>0?{x:x(i),y:y(r.target_price)}:null).filter((p):p is {x:number;y:number}=>p!==null);
 const areaPath=validPts.length>=2?`M ${validPts[0].x} 104 L ${validPts.map(p=>`${p.x} ${p.y}`).join(' L ')} L ${validPts.at(-1)!.x} 104 Z`:'';
 const last=vals.at(-1),first=vals[0];
 const chg=vals.length>=2&&first>0?((last!-first)/first)*100:null;
 return <section className="zg-v4-panel">
  <div className="zg-v4-panel-head">
   <h3>목표가 분기별 추이 (8Q)</h3>
   {chg!==null&&<span className={`zg-v4-chip ${chg>=0?'up':'down'}`}>{chg>=0?'+':''}{chg.toFixed(0)}%</span>}
  </div>
  <div className="zg-v4-panel-body">
   {!vals.length?<p className="zg-v4-empty">목표가 이력 미제공</p>:<svg viewBox="0 0 320 128" role="img" aria-label="8분기 목표가 추이" style={{width:'100%'}}>
    {[0,0.5,1].map(f=>{const gy=20+84*f;const gv=hi-span*f;return <g key={f}><line x1={26} x2={296} y1={gy} y2={gy} stroke="#132a3b" strokeDasharray="3 3"/><text x={22} y={gy+3} fontSize={7.5} textAnchor="end" fill="#6e8699">${gv.toFixed(0)}</text></g>;})}
    {areaPath&&<path d={areaPath} fill="#22c55e" fillOpacity={0.12}/>}
    {rows.map((r,i)=>{
     const prev=rows[i-1];
     const valid=typeof r.target_price==='number'&&Number.isFinite(r.target_price)&&r.target_price>0;
     const pValid=prev&&typeof prev.target_price==='number'&&Number.isFinite(prev.target_price)&&prev.target_price>0;
     return <g key={r.quarter_end}>
      {valid&&pValid&&<line x1={x(i-1)} x2={x(i)} y1={y(prev.target_price as number)} y2={y(r.target_price as number)} stroke="#22c55e" strokeWidth={2}/>}
      {valid&&<><circle cx={x(i)} cy={y(r.target_price as number)} r={3} fill="#22c55e"><title>{r.quarter_end} ${Number(r.target_price).toFixed(2)}</title></circle><text x={x(i)} y={Math.max(10,y(r.target_price as number)-6)} fontSize={7.5} fontWeight={700} textAnchor="middle" fill="#4ade80">${Number(r.target_price).toFixed(2)}</text></>}
      <text x={x(i)} y={120} fontSize={8} textAnchor="middle" fill="#6e8699">{r.quarter_end.slice(2,7)}</text>
     </g>;
    })}
   </svg>}
  </div>
 </section>;
}

export default function CompanyV4({name,ticker,exchange,snapshot,targetPrice=null,targetPriceSeries=[],quarterSeries=[],form4=null,quarters=[],years=[],peerAxes=null,filings=[]}:{name:string;ticker:string;exchange:string;snapshot:V4Snapshot;targetPrice?:V4TargetPrice;targetPriceSeries?:V4TargetPriceSeries;quarterSeries?:V4QuarterSeries;form4?:V4Form4;quarters?:V4Periods;years?:V4Periods;peerAxes?:V4PeerAxes;filings?:readonly {accession:string;filed:string;form:string;url:string}[]}){
 const [period,setPeriod]=useState<'Q'|'Y'>('Q');
 const [tab,setTab]=useState<(typeof tabs)[number]>('summary');
 const hydrated=useSyncExternalStore(subscribeHydration,clientHydration,serverHydration);
 const symbol=(exchange==='NYSE AMERICAN'?'AMEX':exchange)+':'+ticker;
 const flags=snapshot?.tabs.financial.red_flag_summaries??[];
 const enrich=(rows:V4Periods)=>rows.map(r=>({...r,facts:{...r.facts,...Object.fromEntries(Object.entries(displayFinancialFacts(r.facts)).filter(([,v])=>v!==null))}}));
 const earningsRows=enrich(period==='Q'?quarters:years),annualRows=enrich(years);
 const ratios=displayFinancialFacts({...snapshot?.tabs.earnings,...snapshot?.tabs.cash,...snapshot?.tabs.financial});
 const data=snapshot?.tabs[tab]??{};
 const sum=snapshot?.tabs.summary;
 const ttmRev=snapshot?.tabs.earnings.revenue;
 const ttmOp=snapshot?.tabs.earnings.operating_income;
 const ttmOcf=snapshot?.tabs.cash.ocf;
 const ttmCapex=snapshot?.tabs.cash.capex;
 const ttmFcf=typeof ttmOcf==='number'&&typeof ttmCapex==='number'?ttmOcf-ttmCapex:null;
 const netCash=(typeof snapshot?.tabs.cash.cash==='number'?snapshot.tabs.cash.cash:0)+(typeof snapshot?.tabs.cash.short_term_investments==='number'?snapshot.tabs.cash.short_term_investments:0)-(typeof snapshot?.tabs.financial.total_debt==='number'?snapshot.tabs.financial.total_debt:0);
 const hasNetCash=typeof snapshot?.tabs.cash.cash==='number'||typeof snapshot?.tabs.financial.total_debt==='number';
 const formattedTarget=targetPrice?.status==='READY'&&targetPrice.target_price!==null?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(targetPrice.target_price):'—';
 const band=targetPrice?.status==='READY'?targetPriceBandV4(targetPrice.target_price):null;
 const fmtBand=(v:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v);

 return <div className="zg-v4" aria-label="기업 분석">
  {/* 1. Compact Top Header Bar */}
  <header className="zg-v4-top-header">
   <div className="zg-v4-header-left">
    <Link href="/companies/" className="zg-v4-back-btn">← 기업 목록</Link>
    <span className="zg-v4-h-div" aria-hidden="true"/>
    <div className="zg-v4-comp-id">
     <strong className="zg-v4-ticker-main">{ticker}</strong>
     <span className="zg-v4-comp-name">{name}</span>
     {exchange&&<span className="zg-v4-chip">{exchange}</span>}
    </div>
   </div>
   <div className="zg-v4-kpi-row">
    <div className="zg-v4-kpi-tile">
     <span className="zg-v4-kpi-k">종합 점수</span>
     <span className="zg-v4-kpi-v zg-v4-num" data-testid="v4-top-score" style={{color:axisColor(sum?.final_score??null)}}>{isScore(sum?.final_score)?sum.final_score.toFixed(1):'—'}</span>
    </div>
    <div className="zg-v4-kpi-tile">
     <span className="zg-v4-kpi-k">전체 순위</span>
     <span className="zg-v4-kpi-v zg-v4-num">{isScore(sum?.raw_rank_pct)?sum.raw_rank_pct.toFixed(1)+'%':'—'}</span>
    </div>
    <div className="zg-v4-kpi-tile">
     <span className="zg-v4-kpi-k">공시 체크</span>
     <span className={`zg-v4-kpi-v ${flags.length?'zg-v4-c-down':''}`}>{flags.length?`${flags.length}건`:'특이사항 없음'}</span>
    </div>
    <div className="zg-v4-kpi-tile">
     <span className="zg-v4-kpi-k">공시 기준</span>
     <span className="zg-v4-kpi-v zg-v4-num">{snapshot?.as_of_date??'—'}</span>
    </div>
   </div>
  </header>

  {/* 2. Disclosure Alert Bar */}
  {flags.length>0&&<aside className="zg-v4-fact-alert">
   <span className="zg-v4-fact-label">공시 체크</span>
   {flags.map(f=><span key={f} className="zg-v4-chip down">{f}</span>)}
  </aside>}

  {/* 3. Price Comparison Bar (50:50) */}
  <div className="zg-v4-prices">
   <section className="zg-v4-panel">
    <div className="zg-v4-panel-head">
     <div className="zg-v4-title-group"><h2>현재가</h2><span className="zg-v4-chip">{symbol}</span></div>
    </div>
    <div className="zg-v4-quote-body">
     <TradingView symbol={symbol}/>
    </div>
   </section>
   <section className="zg-v4-panel">
    <div className="zg-v4-panel-head">
     <div className="zg-v4-title-group"><h2>ZGMINI 목표가</h2></div>
     <span className="zg-v4-meta-inline">{targetPrice?.status==='READY'?`공시 기준 ${targetPrice.as_of_date}`:'산출 자료 미제공'}</span>
    </div>
    <div className="zg-v4-target-body">
     <div className="zg-v4-target-top">
      <p className="zg-v4-target-price zg-v4-num" data-testid="v4-target-price">{formattedTarget}</p>
      <span className="zg-v4-meta-inline zg-v4-num">{band?`${fmtBand(band.low)} — ${fmtBand(band.base)} — ${fmtBand(band.high)}`:'USD'}</span>
     </div>
     <div className="zg-v4-gauge-wrap" aria-hidden="true">
      <div className="zg-v4-gauge-track">
       <div className="zg-v4-gauge-fill"/>
       {band&&<div className="zg-v4-gauge-dot" style={{left:'50%'}}/>}
      </div>
      <div className="zg-v4-gauge-ticks zg-v4-num">
       <span>{band?`저평가(25) ${fmtBand(band.low)}`:'저평가(25) —'}</span>
       <span>{band?`기준(50) ${fmtBand(band.base)}`:'기준(50) —'}</span>
       <span>{band?`선반영(75) ${fmtBand(band.high)}`:'선반영(75) —'}</span>
      </div>
     </div>
    </div>
   </section>
  </div>

  {/* 4. Full-Width TradingView Chart */}
  <section className="zg-v4-panel">
   <div className="zg-v4-panel-head">
    <div className="zg-v4-title-group"><h2>주가 차트</h2><span className="zg-v4-chip">{symbol}</span></div>
   </div>
   <div className="zg-v4-chart-body">
    <TradingView symbol={symbol} chart/>
   </div>
  </section>

  {/* 5. 4-Tab Bar */}
  <nav role="tablist" aria-label="분석 항목" className="zg-v4-tabs-bar">
   {tabs.map((key,i)=><button key={key} type="button" role="tab" id={`v4-tab-${key}`} aria-controls="v4-tab-panel" disabled={!hydrated} aria-selected={tab===key} aria-pressed={tab===key} className={`zg-v4-tab-btn${tab===key?' active':''}`} onClick={()=>setTab(key)}>{titles[i]}</button>)}
  </nav>

  {/* 6. Active Tab Panel */}
  <section role="tabpanel" id="v4-tab-panel" aria-labelledby={`v4-tab-${tab}`} data-active-tab={tab} className="zg-v4-tab-pane">
   <h2 className="zg-v4-sr-only">{titles[tabs.indexOf(tab)]}</h2>

   {tab==='summary'&&snapshot&&<section className="zg-v4-panel">
    <div className="zg-v4-panel-head">
     <h3>7개 영역 정량 점수</h3>
     <div className="zg-v4-legend-row">
      <span className="zg-v4-legend-item"><i className="zg-v4-l-line"/>종목</span>
      <span className="zg-v4-legend-item"><i className="zg-v4-l-line dash"/>업종 평균</span>
     </div>
    </div>
    <div className="zg-v4-summary-grid">
     <Radar summary={snapshot.tabs.summary} peerAxes={peerAxes}/>
     <table className="zg-v4-axis-table">
      <thead><tr><th>영역</th><th className="zg-v4-bar-col">점수 / 업종 평균</th><th>점수</th><th>업종 대비</th></tr></thead>
      <tbody>{axisKeys.map(k=>{
       const val=snapshot.tabs.summary[k];
       const peerVal=peerAxes?.[k]??null;
       const diff=isScore(val)&&isScore(peerVal)?val-peerVal:null;
       return <tr key={k}>
        <td className="zg-v4-axis-name">{labels[k]}</td>
        <td className="zg-v4-bar-col">
         <div className="zg-v4-axis-track">
          {isScore(val)&&<div className="zg-v4-axis-fill" style={{width:`${val}%`,background:axisColor(val)}}/>}
          {isScore(peerVal)&&<div className="zg-v4-axis-avg-mark" style={{left:`${peerVal}%`}}/>}
         </div>
        </td>
        <td className="zg-v4-num zg-v4-axis-num">{isScore(val)?val.toFixed(1):'—'}</td>
        <td className={`zg-v4-num zg-v4-axis-diff ${diff===null?'zg-v4-c-muted':diff>=0?'zg-v4-c-up':'zg-v4-c-down'}`}>{diff===null?'—':`${diff>=0?'+':''}${diff.toFixed(1)}`}</td>
       </tr>;
      })}</tbody>
     </table>
    </div>
   </section>}

   {tab==='summary'&&<div className="zg-v4-trend-grid">
    <ScoreTrend rows={quarterSeries}/>
    <TargetPriceTrend rows={targetPriceSeries}/>
   </div>}

   {tab==='summary'&&snapshot&&<div className="zg-v4-ttm-strip">
    <div className="zg-v4-ttm-cell"><span>TTM 매출</span><strong className="zg-v4-num">{fmtUsdCompact(ttmRev)}</strong></div>
    <div className="zg-v4-ttm-cell"><span>TTM 영업이익</span><strong className={`zg-v4-num ${typeof ttmOp==='number'&&ttmOp<0?'zg-v4-c-down':''}`}>{fmtUsdCompact(ttmOp)}</strong></div>
    <div className="zg-v4-ttm-cell"><span>TTM FCF</span><strong className={`zg-v4-num ${typeof ttmFcf==='number'&&ttmFcf<0?'zg-v4-c-down':''}`}>{fmtUsdCompact(ttmFcf)}</strong></div>
    <div className="zg-v4-ttm-cell"><span>순현금</span><strong className={`zg-v4-num ${hasNetCash&&netCash>=0?'zg-v4-c-up':''}`}>{hasNetCash?fmtUsdCompact(netCash,true):'—'}</strong></div>
   </div>}

   {tab==='earnings'&&<>
    <div className="zg-v4-period-toggle">
     <button type="button" aria-pressed={period==='Q'} className={period==='Q'?'active':''} onClick={()=>setPeriod('Q')}>분기별 8Q</button>
     <button type="button" aria-pressed={period==='Y'} className={period==='Y'?'active':''} onClick={()=>setPeriod('Y')}>연간 4Y</button>
    </div>
    <FinancialTrend rows={earningsRows} keys={['revenue','operating_income','net_income']} title="실적 추이"/>
    <FinancialTrend rows={earningsRows} keys={['gross_margin','operating_margin','net_margin']} title="3대 이익률 추이 (%)"/>
    <div className="zg-v4-cost-grid">
     <FinancialTrend rows={earningsRows} keys={['cost_ratio','rd_ratio','sga_ratio']} title="매출 대비 비용 구성비 (%)"/>
     <FinancialTrend rows={earningsRows} keys={['cost_of_revenue','selling_general_administrative','research_and_development']} title="비용 및 연구개발비 추이"/>
    </div>
   </>}

   {tab==='cash'&&<>
    <FinancialTrend rows={annualRows} keys={['net_income','ocf','fcf']} title="순이익·영업현금흐름·잉여현금흐름"/>
    <div className="zg-v4-cost-grid">
     <FinancialTrend rows={years} keys={['dividends_paid','share_repurchases','stock_based_compensation','debt_repaid']} title="자본 배분 및 주식보상"/>
     <FinancialTrend rows={years} keys={['shares_diluted']} title="희석주식수 추이"/>
    </div>
   </>}

   {tab==='financial'&&<section className="zg-v4-panel">
    <div className="zg-v4-panel-head"><h3>재무 건전성 및 핵심 재무비율</h3></div>
    <div className="zg-v4-panel-body zg-v4-health-grid">
     <dl>{(['total_assets','total_debt','stockholders_equity','cash'] as const).map(k=><div key={k}><dt>{labels[k]}</dt><dd>{(k==='cash'?snapshot?.tabs.cash.cash:snapshot?.tabs.financial[k])?.toLocaleString('ko-KR')??'—'}</dd></div>)}</dl>
     <dl>{(['current_ratio','equity_ratio','debt_asset_ratio','interest_coverage'] as const).map(k=><div key={k}><dt>{labels[k]}</dt><dd>{ratios[k]?.toFixed(2)??'—'}</dd></div>)}</dl>
    </div>
   </section>}

   {tab==='financial'&&<div className="zg-v4-filings-grid">
    <section className="zg-v4-panel">
     <div className="zg-v4-panel-head"><h3>최근 SEC 공시</h3></div>
     <div className="zg-v4-panel-body">
      {filings.length?<table className="zg-v4-filings-table"><thead><tr><th>접수일</th><th>유형</th><th>원문</th></tr></thead><tbody>{filings.filter(f=>/^(10-K|10-Q|8-K)(\/A)?$/.test(f.form)).slice(0,12).map(f=><tr key={f.accession}><td>{f.filed}</td><td>{f.form}</td><td><a href={f.url} target="_blank" rel="noopener noreferrer">SEC 원문</a></td></tr>)}</tbody></table>:<p className="zg-v4-empty">공시 자료 미제공</p>}
     </div>
    </section>
    <section className="zg-v4-panel">
     <div className="zg-v4-panel-head"><h3>Form 4 내부자 거래 집계 (최근 90일)</h3></div>
     <div className="zg-v4-panel-body">
      {form4?.status==='READY'?<><small className="zg-v4-meta-inline">기준일 {form4.as_of_date}</small><dl style={{marginTop:6}}><dt>매수</dt><dd>{form4.buy_count}건 / {form4.buy_shares?.toLocaleString('en-US')}주</dd><dt>매도</dt><dd>{form4.sell_count}건 / {form4.sell_shares?.toLocaleString('en-US')}주</dd><dt>매수 비중</dt><dd>{form4.buy_pct===null?'—':form4.buy_pct.toFixed(1)+'%'}</dd><dt>매도 비중</dt><dd>{form4.buy_pct===null?'—':(100-form4.buy_pct).toFixed(1)+'%'}</dd></dl></>:<p className="zg-v4-empty">집계 자료 미제공</p>}
     </div>
    </section>
   </div>}

   <section className="zg-v4-panel">
    <div className="zg-v4-panel-body">
     <dl>{Object.entries(data).filter(([k])=>Object.hasOwn(labels,k)).map(([k,v])=><div key={k}><dt>{labels[k]}</dt><dd>{typeof v==='number'?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):typeof v==='string'?v:'—'}</dd></div>)}</dl>
    </div>
   </section>
   {!snapshot&&<p className="zg-v4-empty">공개 분석 자료가 없습니다.</p>}
  </section>

  <footer className="zg-v4-footer">© ZGMINI · 시세 및 차트는 TradingView 제공이며, 점수와 목표가는 SEC 공시 기반 정량 산출치로 투자 권유나 매매 신호가 아닙니다.</footer>
 </div>;
}
