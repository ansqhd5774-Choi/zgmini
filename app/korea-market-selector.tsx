"use client";
import {useMemo,useSyncExternalStore,type CSSProperties} from 'react';
import type {ChartInspectionStore} from '../components/chart-inspection-observer';
import type {MarketScore} from './korea-funds-store';
import {koreaRev7DisplayDayMs} from '../lib/korea-rev7-display-day-r4.mjs';
import {fearGreedStateColor} from '../lib/fear-greed-state-color.mjs';
import styles from './fear-greed/usa/market-selector.module.css';

export const KOREA_MARKETS=[
 {id:'kospi',key:'KOSPI',label:'코스피',color:'#3b82f6'},
 {id:'kosdaq',key:'KOSDAQ',label:'코스닥',color:'#ec4899'},
 {id:'konex',key:'KONEX',label:'코넥스',color:'#a855f7'},
] as const;

export function KoreanMarketButtons({markets,selected,store,onToggle}:{
 markets:Partial<Record<MarketScore['market'],MarketScore>>;
 selected:readonly string[];store:ChartInspectionStore;onToggle:(id:string)=>void;
}){
 // Subscribe only this selector. Hover must not rebuild chart data or reset gestures.
 const point=useSyncExternalStore(store.subscribe,store.getSnapshot,store.getServerSnapshot);
 const indexes=useMemo(()=>Object.fromEntries(KOREA_MARKETS.map(m=>[
  m.key,new Map((markets[m.key]?.history??[]).map(row=>[row.date,row.score])),
 ])),[markets]);
 const inspectionDate=point&&Number.isFinite(koreaRev7DisplayDayMs(point.date))?point.date:null;
 return <>{KOREA_MARKETS.map(m=>{
  const market=markets[m.key],ready=market?.status==='READY';
  // Missing inspected dates stay missing; never substitute latest or another market.
  const candidate=!ready?null:point?(inspectionDate?indexes[m.key]?.get(inspectionDate):null):market.score;
  const score=typeof candidate==='number'&&Number.isFinite(candidate)&&candidate>=0&&candidate<=100?candidate:null;
  const state=score===null?'':score<25?'극단적 공포':score<45?'공포':score<=55?'중립':score<=75?'탐욕':'극단적 탐욕';
  return <button key={m.id} className={styles.tab} type="button" data-kr-market={m.id}
   data-inspection-date={point?.date??''}
   title={m.key==='KONEX'?'비교 가능 종목집합 · 자체 7팩터 지수(PCR·신용잔고 대체)':undefined}
   disabled={!ready} aria-pressed={selected.includes(m.id)&&ready}
   onClick={()=>{store.publish(null);onToggle(m.id);}}>
   <span className={styles.dot} aria-hidden="true" style={{background:m.color}}/>
   <span className={styles.label}><span data-market-label>{m.label}</span><span className={styles.score} data-market-score>
    <span data-market-score-text style={{'--usa-score-color':fearGreedStateColor(state)} as CSSProperties}>{score===null?'—':score.toFixed(1)}</span>
   </span></span>
  </button>;
 })}</>;
}
