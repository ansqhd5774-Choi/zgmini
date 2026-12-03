"use client";
import type {CSSProperties} from 'react';
import styles from './market-selector.module.css';

export type SelectedUsMarket='usa'|'nasdaq';
export const US_MARKET_COLORS={usa:'#fbbf24',nasdaq:'#3b82f6',dow:'#22c55e',russell:'#a855f7'} as const;
const markets=[
 {id:'usa',label:'미국시장',color:US_MARKET_COLORS.usa},
 {id:'nasdaq',label:'나스닥',color:US_MARKET_COLORS.nasdaq},
 {id:'dow',label:'다우',color:US_MARKET_COLORS.dow},
 {id:'russell',label:'러셀',color:US_MARKET_COLORS.russell},
] as const;

export function UsMarketSelector({active,nasdaqReady,onChange,statusText}:{
 active:ReadonlySet<SelectedUsMarket>;
 nasdaqReady:boolean;
 statusText?:string|null;
 onChange:(market:SelectedUsMarket)=>void;
}){
 return <div className={styles.row} role="group" aria-label="시장 선택">
  <span role="status" className={styles.status}>{statusText}</span>
  {markets.map(({id,label,color})=><button key={id} type="button" className={styles.tab}
   data-us-market={id}
   aria-pressed={(id==='usa'||id==='nasdaq')&&active.has(id)}
   disabled={id==='dow'||id==='russell'||(id==='nasdaq'&&!nasdaqReady)}
   onClick={()=>{if(id==='usa'||(id==='nasdaq'&&nasdaqReady))onChange(id);}}>
   <span className={styles.dot} aria-hidden="true" style={{'--market-dot':color} as CSSProperties}/>{label}
  </button>)}
 </div>;
}
