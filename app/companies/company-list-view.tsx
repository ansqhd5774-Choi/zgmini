'use client';

import {useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import Link from 'next/link';
import {companyDetailHref} from '../../lib/company-detail-route.mjs';
import {CompanyCard} from './company-directory';
import {validCompanyScore,type CompanyEntry} from './company-model';

export type TierKey='all'|'buy'|'overweight'|'hold'|'underweight'|'sell'|'pending';

export const TIER_META:Record<Exclude<TierKey,'all'>,{label:string;tone:string}>={
 buy:{label:'매수',tone:'buy'},
 overweight:{label:'비중확대',tone:'overweight'},
 hold:{label:'보유',tone:'hold'},
 underweight:{label:'비중축소',tone:'underweight'},
 sell:{label:'매도',tone:'sell'},
 pending:{label:'판단유보',tone:'pending'},
};

export function classifyScoreTier(score:number|null):Exclude<TierKey,'all'>{
 const s=validCompanyScore(score);
 if(s===null)return 'pending';
 if(s>=70)return 'buy';
 if(s>=60)return 'overweight';
 if(s>=45)return 'hold';
 if(s>=35)return 'underweight';
 return 'sell';
}

const WATCH_KEY='zgmini_company_watchlist_v1';
const WATCH_EVENT='zgmini_company_watchlist_change';
const PAGE_SIZE=25;
const EMPTY_WATCH='[]';

function subscribeWatch(cb:()=>void){
 if(typeof window==='undefined')return()=>{};
 const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key===WATCH_KEY)cb();};
 window.addEventListener('storage',onStorage);
 window.addEventListener(WATCH_EVENT,cb);
 return()=>{
  window.removeEventListener('storage',onStorage);
  window.removeEventListener(WATCH_EVENT,cb);
 };
}

function readWatchSnapshot():string{
 try{return window.localStorage.getItem(WATCH_KEY)||EMPTY_WATCH;}catch{return EMPTY_WATCH;}
}

function serverWatchSnapshot():string{return EMPTY_WATCH;}

type MarketContext={
 overall:number|null;
 rotation:number|null;
 lowest:{name:string;score:number}[];
};

function Sparkline({values,tone}:{values:readonly number[]|undefined;tone:string}){
 const clean=(values??[]).filter(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100);
 if(clean.length<2)return <span className="zg-cl-muted">—</span>;
 const lo=Math.min(...clean),hi=Math.max(...clean),span=hi-lo||1;
 const w=72,h=22,pad=2;
 const pts=clean.map((v,i)=>{
  const x=pad+(i/(clean.length-1))*(w-pad*2);
  const y=h-pad-((v-lo)/span)*(h-pad*2);
  return `${x.toFixed(1)},${y.toFixed(1)}`;
 });
 const stroke=tone==='buy'?'#10b981':tone==='overweight'?'#22d3ee':tone==='underweight'?'#f59e0b':tone==='sell'?'#ef4444':'#94a3b8';
 return <svg className="zg-cl-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
  <polyline fill="none" stroke={stroke} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" points={pts.join(' ')}/>
 </svg>;
}

function formatTarget(val:number|null|undefined):string{
 return typeof val==='number'&&Number.isFinite(val)&&val>0
  ? new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(val)
  : '—';
}

export default function CompanyListView({entries}:{entries:readonly CompanyEntry[]}){
 const [tab,setTab]=useState<'all'|'watch'|'scored'>('all');
 const [tier,setTier]=useState<TierKey>('all');
 const [sector,setSector]=useState('');
 const [query,setQuery]=useState('');
 const [sortBy,setSortBy]=useState<'score'|'ticker'|'target'>('score');
 const [viewMode,setViewMode]=useState<'list'|'card'>('list');
 const [page,setPage]=useState(1);
 const [market,setMarket]=useState<MarketContext>({overall:null,rotation:null,lowest:[]});
 const watchRaw=useSyncExternalStore(subscribeWatch,readWatchSnapshot,serverWatchSnapshot);
 const watchIds=useMemo<string[]>(()=>{
  try{
   const saved=JSON.parse(watchRaw);
   return Array.isArray(saved)?saved.filter((x):x is string=>typeof x==='string'):[];
  }catch{return [];}
 },[watchRaw]);

 useEffect(()=>{
  let active=true;
  Promise.allSettled([
   fetch('/api/market-score').then(r=>r.ok?r.json():null),
   fetch('/api/sector-rotation').then(r=>r.ok?r.json():null),
  ]).then(([mRes,rRes])=>{
   if(!active)return;
   const m=mRes.status==='fulfilled'?mRes.value as {overall?:number|{score?:number};domains?:{name?:string;score?:number;status?:string}[]}|null:null;
   const r=rRes.status==='fulfilled'?rRes.value as {score?:number}|null:null;
   const overall=typeof m?.overall==='number'?m.overall:typeof m?.overall?.score==='number'?m.overall.score:null;
   const rotation=typeof r?.score==='number'&&Number.isFinite(r.score)?r.score:null;
   const lowest=(Array.isArray(m?.domains)?m.domains:[])
    .filter((d):d is {name:string;score:number}=>typeof d?.name==='string'&&typeof d?.score==='number'&&Number.isFinite(d.score))
    .sort((a,b)=>a.score-b.score)
    .slice(0,2);
   setMarket({overall,rotation,lowest});
  });
  return()=>{active=false;};
 },[]);

 const watchSet=useMemo(()=>new Set(watchIds),[watchIds]);
 const toggleWatch=(id:string)=>{
  const next=watchIds.includes(id)?watchIds.filter(x=>x!==id):[...watchIds,id];
  try{
   window.localStorage.setItem(WATCH_KEY,JSON.stringify(next));
   window.dispatchEvent(new Event(WATCH_EVENT));
  }catch{}
 };

 const sectors=useMemo(()=>[...new Set(entries.flatMap(e=>e.sectorCode?[e.sectorCode]:[]))].sort(),[entries]);
 const scoredCount=useMemo(()=>entries.filter(e=>validCompanyScore(e.score)!==null).length,[entries]);

 const tabEntries=useMemo(()=>{
  if(tab==='watch')return entries.filter(e=>watchSet.has(e.id));
  if(tab==='scored')return entries.filter(e=>validCompanyScore(e.score)!==null);
  return entries;
 },[entries,tab,watchSet]);

 const counts=useMemo(()=>{
  const c:Record<Exclude<TierKey,'all'>,number>={buy:0,overweight:0,hold:0,underweight:0,sell:0,pending:0};
  for(const e of tabEntries)c[classifyScoreTier(e.score)]++;
  return c;
 },[tabEntries]);

 const filtered=useMemo(()=>{
  const q=query.trim().toLowerCase();
  const list=tabEntries.filter(e=>{
   if(tier!=='all'&&classifyScoreTier(e.score)!==tier)return false;
   if(sector&&e.sectorCode!==sector)return false;
   if(q&&!e.ticker.toLowerCase().includes(q)&&!e.nameKo.toLowerCase().includes(q))return false;
   return true;
  });
  return [...list].sort((a,b)=>{
   if(sortBy==='ticker')return a.ticker.localeCompare(b.ticker);
   if(sortBy==='target'){
    const ta=typeof a.targetPrice==='number'?a.targetPrice:-1;
    const tb=typeof b.targetPrice==='number'?b.targetPrice:-1;
    return tb-ta||a.ticker.localeCompare(b.ticker);
   }
   const sa=validCompanyScore(a.score),sb=validCompanyScore(b.score);
   if(sa===null)return sb===null?a.ticker.localeCompare(b.ticker):1;
   if(sb===null)return -1;
   return sb-sa||a.ticker.localeCompare(b.ticker);
  });
 },[tabEntries,tier,sector,query,sortBy]);

 const totalPages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));
 const currentPage=Math.min(page,totalPages);
 const startIdx=(currentPage-1)*PAGE_SIZE;
 const pageRows=filtered.slice(startIdx,startIdx+PAGE_SIZE);

 const changeFilter=(fn:()=>void)=>{fn();setPage(1);};

 return <div className="zg-cl">
  <header className="zg-cl-header">
   <div className="zg-cl-title-wrap">
    <h1>기업</h1>
    <span className="zg-cl-subtitle">거시·섹터·기업 3축 기준 참고 현황</span>
   </div>
   <div className="zg-cl-market-pills">
    {market.overall!==null&&<span className="zg-cl-mpill zg-cl-mpill-ok"><i/>종합 {market.overall.toFixed(1)}</span>}
    {market.rotation!==null&&<span className="zg-cl-mpill zg-cl-mpill-rot">순환매 {market.rotation.toFixed(1)}</span>}
    {market.lowest.length>0&&<span className="zg-cl-mpill zg-cl-mpill-warn">{market.lowest.map(d=>`${d.name} ${Math.round(d.score)}`).join(' · ')}</span>}
   </div>
  </header>

  <div className="zg-cl-tabs-bar">
   <div className="zg-cl-tabs" role="tablist" aria-label="목록 보기">
    <button type="button" role="tab" aria-selected={tab==='all'} className={tab==='all'?'zg-cl-tab is-active':'zg-cl-tab'} onClick={()=>changeFilter(()=>setTab('all'))}>전체 ({entries.length})</button>
    <button type="button" role="tab" aria-selected={tab==='watch'} className={tab==='watch'?'zg-cl-tab is-active':'zg-cl-tab'} onClick={()=>changeFilter(()=>setTab('watch'))}>내 관심리스트 ({watchIds.length})</button>
    <button type="button" role="tab" aria-selected={tab==='scored'} className={tab==='scored'?'zg-cl-tab is-active':'zg-cl-tab'} onClick={()=>changeFilter(()=>setTab('scored'))}>점수 산출 ({scoredCount})</button>
   </div>
   <div className="zg-cl-view-toggle" role="group" aria-label="표시 형식">
    <button type="button" aria-pressed={viewMode==='card'} className={viewMode==='card'?'is-active':''} onClick={()=>setViewMode('card')}>카드</button>
    <button type="button" aria-pressed={viewMode==='list'} className={viewMode==='list'?'is-active':''} onClick={()=>setViewMode('list')}>목록</button>
   </div>
  </div>

  <div className="zg-cl-controls">
   <div className="zg-cl-pills" role="group" aria-label="점수 구간 필터">
    <button type="button" className={tier==='all'?'zg-cl-pill is-active':'zg-cl-pill'} onClick={()=>changeFilter(()=>setTier('all'))}>전체 {tabEntries.length}</button>
    {(['buy','overweight','hold','underweight','sell','pending'] as const).map(k=>(
     <button key={k} type="button" className={`zg-cl-pill zg-cl-pill-${TIER_META[k].tone}${tier===k?' is-active':''}`} onClick={()=>changeFilter(()=>setTier(k))}>
      {TIER_META[k].label} {counts[k]}
     </button>
    ))}
   </div>
   <div className="zg-cl-inputs">
    <input type="search" className="zg-cl-search" placeholder="종목·티커 검색" aria-label="종목 또는 티커 검색" value={query} onChange={e=>changeFilter(()=>setQuery(e.target.value))}/>
    <select className="zg-cl-select" aria-label="섹터 필터" value={sector} onChange={e=>changeFilter(()=>setSector(e.target.value))}>
     <option value="">섹터 전체</option>
     {sectors.map(s=><option key={s} value={s}>{s}</option>)}
    </select>
    <select className="zg-cl-select" aria-label="정렬 기준" value={sortBy} onChange={e=>changeFilter(()=>setSortBy(e.target.value as 'score'|'ticker'|'target'))}>
     <option value="score">점수순</option>
     <option value="ticker">티커순</option>
     <option value="target">목표가순</option>
    </select>
   </div>
  </div>

  {filtered.length===0?<p className="zg-company-empty">{entries.length===0?'기업 데이터 준비 중':'조건에 맞는 기업이 없습니다'}</p>
  :viewMode==='card'?<div className="zg-company-grid">{pageRows.map(company=><CompanyCard key={company.id} company={company}/>)}</div>
  :<div className="zg-cl-table-wrap">
   <table className="zg-cl-table">
    <thead>
     <tr>
      <th className="zg-cl-col-star" aria-label="관심"/>
      <th>종목(티커)</th>
      <th className="zg-cl-hide-sm">섹터 · 거래소</th>
      <th>구간</th>
      <th className="zg-cl-num">점수</th>
      <th className="zg-cl-num">목표가</th>
      <th className="zg-cl-hide-sm">생존 등급</th>
      <th className="zg-cl-col-spark">추이</th>
      <th className="zg-cl-col-nav zg-cl-hide-sm">상세</th>
     </tr>
    </thead>
    <tbody>
     {pageRows.map(entry=>{
      const s=validCompanyScore(entry.score);
      const t=classifyScoreTier(s);
      const meta=TIER_META[t];
      const href=companyDetailHref(entry);
      const starred=watchSet.has(entry.id);
      const labelCell=<><strong className="zg-cl-name">{entry.nameKo}</strong><span className="zg-cl-ticker">{entry.ticker}</span></>;
      return <tr key={entry.id} className="zg-cl-row">
       <td className="zg-cl-col-star">
        <button type="button" className={starred?'zg-cl-star is-on':'zg-cl-star'} aria-label={starred?`${entry.ticker} 관심 해제`:`${entry.ticker} 관심 추가`} onClick={()=>toggleWatch(entry.id)}>{starred?'★':'☆'}</button>
       </td>
       <td className="zg-cl-col-name">{href?<Link href={href} className="zg-cl-link">{labelCell}</Link>:<span className="zg-cl-link is-inert">{labelCell}</span>}</td>
       <td className="zg-cl-hide-sm zg-cl-muted">{[entry.sectorCode||'—',entry.exchange].filter(Boolean).join(' · ')}</td>
       <td><span className={`zg-cl-badge zg-cl-badge-${meta.tone}`}>{meta.label}</span></td>
       <td className="zg-cl-num zg-cl-score">{s===null?'—':s.toFixed(1)}</td>
       <td className="zg-cl-num">{formatTarget(entry.targetPrice)}</td>
       <td className="zg-cl-hide-sm zg-cl-muted">{entry.survivalGrade??'—'}</td>
       <td className="zg-cl-col-spark"><Sparkline values={entry.scoreHistory} tone={meta.tone}/></td>
       <td className="zg-cl-col-nav zg-cl-hide-sm">{href?<Link href={href} className="zg-cl-chevron" aria-label={`${entry.nameKo} 상세`}>›</Link>:<span className="zg-cl-muted">—</span>}</td>
      </tr>;
     })}
    </tbody>
   </table>
  </div>}

  <footer className="zg-cl-footer">
   <span className="zg-cl-muted">행 클릭 시 종목 상세 이동 · 저장된 공개 데이터 기준</span>
   {filtered.length>0&&<div className="zg-cl-pager">
    <span className="zg-cl-muted">{startIdx+1}-{Math.min(startIdx+PAGE_SIZE,filtered.length)} / {filtered.length}</span>
    <button type="button" disabled={currentPage<=1} onClick={()=>setPage(p=>Math.max(1,p-1))} aria-label="이전 페이지">‹</button>
    <span className="zg-cl-page-num">{currentPage} / {totalPages}</span>
    <button type="button" disabled={currentPage>=totalPages} onClick={()=>setPage(p=>Math.min(totalPages,p+1))} aria-label="다음 페이지">›</button>
   </div>}
  </footer>
 </div>;
}
