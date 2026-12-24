"use client";
import {Fragment,useSyncExternalStore,type CSSProperties} from 'react';
import type {ChartInspectionStore,ChartInspectionPoint} from '../../../components/chart-inspection-observer';
import {cnnUsMultiDayTooltipDate} from '../../../lib/cnn-tooltip-calendar-date-r1.mjs';
import {fearGreedStateColor} from '../../../lib/fear-greed-state-color.mjs';
import styles from './market-selector.module.css';

export type SelectedUsMarket='usa'|'nasdaq'|'dow'|'russell';
export const markets=[
 {id:'usa',label:'미국시장',color:'#fbbf24'},
 {id:'nasdaq',label:'나스닥',color:'#3b82f6'},
 {id:'dow',label:'다우',color:'#ec4899'},
 {id:'russell',label:'러셀',color:'#a855f7'},
] as const;

export function UsMarketSelector({active,nasdaqReady,dowReady,russellReady,scores,inspectionStore,scoresAtPoint,onChange,statusText}:{
 active:readonly SelectedUsMarket[];
 nasdaqReady:boolean;
 dowReady:boolean;
 russellReady:boolean;
 scores:Readonly<Record<SelectedUsMarket,number|null>>;
 inspectionStore:ChartInspectionStore;
 scoresAtPoint:(point:ChartInspectionPoint)=>Readonly<Record<SelectedUsMarket,number|null>>;
 statusText?:string|null;
 onChange:(market:SelectedUsMarket)=>void;
}){
 const point=useSyncExternalStore(inspectionStore.subscribe,inspectionStore.getSnapshot,inspectionStore.getServerSnapshot);
 const inspectionDate=point?cnnUsMultiDayTooltipDate(point.date):null;
 const displayedScores=point?scoresAtPoint(point):scores;
 return <div className={styles.row} role="group" aria-label="시장 선택" data-inspection-date={inspectionDate??""}>
  <span role="status" className={styles.status}>{statusText}</span>
  {markets.map(({id,label,color},index)=>{
   const score=displayedScores[id];
   const formatted=typeof score==='number'&&Number.isFinite(score)&&score>=0&&score<=100?score.toFixed(1):null;
   return <Fragment key={id}>
   {index>0&&<span className={styles.separator} aria-hidden="true"><span data-market-divider/></span>}
   <button type="button" className={styles.tab}
   data-us-market={id}
   aria-pressed={active.includes(id)}
   disabled={(id==='russell'&&!russellReady)||(id==='nasdaq'&&!nasdaqReady)||(id==='dow'&&!dowReady)}
   onClick={()=>{if(id==='usa'||(id==='nasdaq'&&nasdaqReady)||(id==='dow'&&dowReady)||(id==='russell'&&russellReady))onChange(id);}}>
   <span className={styles.dot} aria-hidden="true" style={{'--market-dot':color} as CSSProperties}/><span className={styles.label}><span data-market-label>{label}</span><span className={styles.score} data-market-score><span data-market-score-text style={{'--usa-score-color':formatted===null?undefined:fearGreedStateColor(score!<25?'극단적 공포':score!<45?'공포':score!<=55?'중립':score!<=75?'탐욕':'극단적 탐욕')} as CSSProperties}>{formatted??'—'}</span></span></span>
  </button></Fragment>})}
 </div>;
}
