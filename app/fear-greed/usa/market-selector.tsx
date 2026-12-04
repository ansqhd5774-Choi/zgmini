"use client";
import type {CSSProperties} from 'react';
import styles from './market-selector.module.css';

export type SelectedUsMarket='usa'|'nasdaq'|'dow'|'russell';
export const markets=[
 {id:'usa',label:'미국시장',color:'#fbbf24'},
 {id:'nasdaq',label:'나스닥',color:'#3b82f6'},
 {id:'dow',label:'다우',color:'#22c55e'},
 {id:'russell',label:'러셀',color:'#a855f7'},
] as const;

export function UsMarketSelector({active,nasdaqReady,dowReady,russellReady,scores,inspectionDate,onChange,statusText}:{
 active:readonly SelectedUsMarket[];
 nasdaqReady:boolean;
 dowReady:boolean;
 russellReady:boolean;
 scores:Readonly<Record<SelectedUsMarket,number|null>>;
 inspectionDate?:string|null;
 statusText?:string|null;
 onChange:(market:SelectedUsMarket)=>void;
}){
 return <div className={styles.row} role="group" aria-label="시장 선택" data-inspection-date={inspectionDate??""}>
  <span role="status" className={styles.status}>{statusText}</span>
  {markets.map(({id,label,color})=>{
   const score=scores[id];
   const rounded=typeof score==='number'&&Number.isFinite(score)&&score>=0&&score<=100?Math.round(score):null;
   return <button key={id} type="button" className={styles.tab}
   data-us-market={id}
   aria-pressed={active.includes(id)}
   disabled={(id==='russell'&&!russellReady)||(id==='nasdaq'&&!nasdaqReady)||(id==='dow'&&!dowReady)}
   onClick={()=>{if(id==='usa'||(id==='nasdaq'&&nasdaqReady)||(id==='dow'&&dowReady)||(id==='russell'&&russellReady))onChange(id);}}>
   <span className={styles.dot} aria-hidden="true" style={{'--market-dot':color} as CSSProperties}/><span>{label}<span className={styles.score} data-market-score>{rounded??'—'}</span></span>
  </button>})}
 </div>;
}
