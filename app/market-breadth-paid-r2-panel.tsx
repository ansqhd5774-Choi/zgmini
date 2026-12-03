"use client";

import {useEffect, useId, useState} from "react";
import type {MarketPeriod} from "./market-card-shared";
import {MarketBreadthHistoryChart} from "./market-breadth-r2-history-chart";
import styles from "./market-breadth-strip.module.css";

/**
 * Whole-US confirmed breadth from the verified public GETs.
 * Provider rights and provenance are enforced by the API reader, not the UI.
 * Never synthesize stock counts or fall back to a different feed.
 */
type Period = MarketPeriod | "1D";
type Point = {date:string; risingPct:number; unchangedPct:number; fallingPct:number};
type PaidCurrent = {
  status:"READY"; market:"usa"; phase:"CONFIRMED";
  observationDate:string; current:Point;
};
type PaidHistory = PaidCurrent & {
  points:Point[]; firstDate:string; lastDate:string; historyComplete:boolean;
};
const day=(x:unknown):x is string=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)
  &&Number.isFinite(Date.parse(x+"T00:00:00Z"))
  &&new Date(x+"T00:00:00Z").toISOString().slice(0,10)===x;
const percent=(x:unknown):x is number=>typeof x==="number"
  &&Number.isFinite(x)&&x>=0&&x<=100;
const checkedPoint=(x:unknown):x is Point=>{
  if(!x||typeof x!=="object")return false;
  const p=x as Point;
  return day(p.date)&&percent(p.risingPct)&&percent(p.unchangedPct)
    &&percent(p.fallingPct)&&Math.abs(p.risingPct+p.unchangedPct+p.fallingPct-100)<1e-7;
};
const checkedCurrent=(x:unknown):x is PaidCurrent=>{
  if(!x||typeof x!=="object")return false;
  const v=x as PaidCurrent;
  return v.market==="usa"&&v.status==="READY"&&v.phase==="CONFIRMED"
    &&day(v.observationDate)&&checkedPoint(v.current)
    &&v.current.date===v.observationDate;
};
const checkedHistory=(x:unknown):x is PaidHistory=>{
  if(!checkedCurrent(x))return false;
  const h=x as PaidHistory;
  return Array.isArray(h.points)&&h.points.length>0&&h.points.length<=250
    &&day(h.firstDate)&&day(h.lastDate)&&h.firstDate===h.points[0].date
    &&h.lastDate===h.points.at(-1)?.date
    &&h.lastDate===h.observationDate
    &&h.historyComplete===(h.points.length===250)
    &&h.points.every((p,i)=>checkedPoint(p)
      &&(i===0||p.date>h.points[i-1].date))
    &&JSON.stringify(h.points.at(-1))===JSON.stringify(h.current);
};

const percentLabel=(n:number)=>n.toFixed(1)+"%";
export function PaidUsBreadthR2Panel({period="1Y"}:{period?:Period}){
  const [current,setCurrent]=useState<PaidCurrent|null>(null);
  const [history,setHistory]=useState<PaidHistory|null>(null);
  const [expanded,setExpanded]=useState(false);
  const [currentLoading,setCurrentLoading]=useState(true);
  const id=useId();

  useEffect(()=>{
    let active=true;
    const controller=new AbortController();
    const load=async(url:string)=>{
      try{
        const response=await fetch(url,{cache:"no-store",signal:controller.signal});
        return response.ok?await response.json() as unknown:null;
      }catch{return null;}
    };
    // Both views consume the same published snapshot, even when its
    // observation date precedes the latest completed market session.
    void load("/api/market-breadth-r2-history?market=usa").then(payload=>{
      if(!active)return;
      setCurrent(checkedCurrent(payload)?payload:null);
      setHistory(checkedHistory(payload)?payload:null);
      setCurrentLoading(false);
    });
    return ()=>{active=false;controller.abort();};
  },[]);

  const available=current?.current??null;

  return <section className={styles.root} data-market="usa"
    data-expanded={expanded} aria-label="미국 전체 주식 등락 지수">
    <button type="button" className={styles.summaryButton}
      aria-expanded={expanded} aria-controls={id}
      onClick={()=>setExpanded(v=>!v)}>
      <div className={styles.stats}>
        <div className={styles.heading}><strong>미국 등락 지수</strong>
          {available?<small className={styles.pending}><time dateTime={available.date}>{available.date.replaceAll("-",".")}</time> 기준</small>
            :<small className={styles.pending}>{currentLoading?"조회 중":"미제공"}</small>}
        </div>
        {([
          ["up","상승","▲",available?.risingPct],
          ["flat","보합","―",available?.unchangedPct],
          ["down","하락","▼",available?.fallingPct],
        ] as const).map(([key,label,symbol,value])=>
          <div className={`${styles.stat} ${styles[key]}`} key={key}
            aria-label={label+": "+(value===undefined?"미제공":percentLabel(value))}>
            <span className={styles.symbol} aria-hidden="true">{symbol}</span>
            <span className={styles.percent}>{value===undefined?"—":percentLabel(value)}</span>
          </div>)}
      </div>
      <div className={styles.track} role="img"
        aria-label={available
          ?`상승 ${percentLabel(available.risingPct)}, 보합 ${percentLabel(available.unchangedPct)}, 하락 ${percentLabel(available.fallingPct)}, 확정일 ${available.date}`
          :"현재 제공 가능한 등락 비율이 없습니다"}>
        {available&&<>
          <span className={styles.rising} style={{width:available.risingPct+"%"}}/>
          <span className={styles.unchanged} style={{width:available.unchangedPct+"%"}}/>
          <span className={styles.falling} style={{width:available.fallingPct+"%"}}/>
        </>}
      </div>
    </button>
    <div id={id} className={styles.details} role="region"
      aria-label="미국 전체 시장 확정 등락 비율 이력" hidden={!expanded}>
      {!history?<p className={styles.historyEmpty}>확정 등락 이력을 제공할 수 없습니다.</p>
        :expanded?<MarketBreadthHistoryChart key={period} history={history} period={period}/>:null}
    </div>
  </section>;
}
