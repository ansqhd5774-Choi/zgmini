"use client";
import type {CSSProperties} from 'react';
import styles from './market-selector.module.css';

export type SelectedUsMarket='usa'|'nasdaq';
export const markets=[
 {id:'usa',label:'미국시장',color:'#fbbf24'},
 {id:'nasdaq',label:'나스닥',color:'#3b82f6'},
 {id:'dow',label:'다우',color:'#22c55e'},
 {id:'russell',label:'러셀',color:'#a855f7'},
] as const;

export function UsMarketSelector({active,nasdaqReady,onChange,statusText}:{
 active:readonly SelectedUsMarket[];
 nasdaqReady:boolean;
 statusText?:string|null;
 onChange:(market:SelectedUsMarket)=>void;
}){
 return <div className={styles.row} role="group" aria-label="시장 선택">
  <span role="status" className={styles.status}>{statusText}</span>
  {markets.map(({id,label,color})=><button key={id} type="button" className={styles.tab}
   data-us-market={id}
   aria-pressed={(id==='usa'||id==='nasdaq')&&active.includes(id)}
   disabled={id==='dow'||id==='russell'||(id==='nasdaq'&&!nasdaqReady)}
   onClick={()=>{if(id==='usa'||(id==='nasdaq'&&nasdaqReady))onChange(id);}}>
   <span className={styles.dot} aria-hidden="true" style={{'--market-dot':color} as CSSProperties}/>{label}
  </button>)}
 </div>;
}
