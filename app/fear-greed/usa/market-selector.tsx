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

export function UsMarketSelector({active,nasdaqReady,dowReady,russellReady,onChange,statusText}:{
 active:readonly SelectedUsMarket[];
 nasdaqReady:boolean;
 dowReady:boolean;
 russellReady:boolean;
 statusText?:string|null;
 onChange:(market:SelectedUsMarket)=>void;
}){
 return <div className={styles.row} role="group" aria-label="시장 선택">
  <span role="status" className={styles.status}>{statusText}</span>
  {markets.map(({id,label,color})=><button key={id} type="button" className={styles.tab}
   data-us-market={id}
   aria-pressed={active.includes(id)}
   disabled={(id==='russell'&&!russellReady)||(id==='nasdaq'&&!nasdaqReady)||(id==='dow'&&!dowReady)}
   onClick={()=>{if(id==='usa'||(id==='nasdaq'&&nasdaqReady)||(id==='dow'&&dowReady)||(id==='russell'&&russellReady))onChange(id);}}>
   <span className={styles.dot} aria-hidden="true" style={{'--market-dot':color} as CSSProperties}/>{label}
  </button>)}
 </div>;
}
