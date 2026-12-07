"use client";
import Link from "next/link";
import {useStoredIndex} from '../../components/use-stored-index';
import {useChartCalendarDay} from '../../hooks/use-chart-calendar-day';
import {ContentHelp} from '../content-help';
import {HelpText} from '../help-copy';


import {useMemo} from "react";
import {MarketCardHeader} from "../market-card-header";
import {MarketScoreOrb} from "../market-score-orb";
import {liquidityStoredScoreComparisons} from "../../worker/projection-builders/liquidity-stored-history.mjs";
import {MarketTrendFrame} from "../market-trend-frame";
import {MarketFearGreedChart,type MarketFearGreedChartPoint,type MarketFearGreedChartValidPoint} from "../market-fear-greed-chart";
import {InflationMiniChart} from "../inflation/inflation-mini-chart";
import {SupplyFavoriteButton,SupplyFavoriteHeaderIcon} from "./supply-favorite-button";
import {supplyR10VerifiedDisplayScore,supplyR10VerifiedDisplayTrend,supplyShockCalendarDisplayWindow} from '../../lib/supply-r10-stored-display-r4.mjs';
import "./supply-indicator-r2.css";
import "../risk-last3-hero-parity-r2.css";
import "../shared-risk-indicator-width-r1.css";

type Row={id:string;name:string;status:string;score:number|null;value:number|null;unit:string;observationDate:string|null;source:string;weight:number;previousValue?:number|null;previousObservationDate?:string|null;trend?:Array<{date:string;value:number}>;nextReleaseDate?:string|null};
type Payload={status:string;score:number|null;asOfDate?:string|null;scoreObservationMonth?:string;methodologyVersion?:string;historyMode?:string;lookAheadSafe?:boolean;inputCount?:number;sourceVersion?:string;sourceStoredAt?:number;notes?:string[];missingFactors?:string[];indicators?:Row[];trend?:Array<{label:string;value:number}>;scoreComparisons?:{week?:number|null;month?:number|null;threeMonth?:number|null;sixMonth?:number|null;year?:number|null}};

const meta:Record<string,{label:string;content:string;criterion:string;help:string}>={
 G:{label:'글로벌 공급망 압력',content:'NY Fed GSCPI의 공급망 압력',criterion:'압력이 낮을수록 양호',help:'세계 운송·제조업 자료를 종합합니다. 정규분포 함수로 변환한 위험점수이며 충격 발생 확률이 아닙니다. 가중치 35%입니다.'},
 E:{label:'미국 석유 공급 제약',content:'재고·생산·정제 자료의 수요 통제 잔차',criterion:'물량 부족 압력이 낮을수록 양호',help:'EIA 재고·생산·정제·수출입·제품 공급량으로 계절성과 수요 영향을 줄입니다. 공급 원인을 확정하는 지표는 아닙니다. 가중치 25%입니다.'},
 O:{label:'에너지 가격 충격',content:'WTI·휘발유 가격의 예상 밖 변화',criterion:'상승 압력이 낮을수록 양호',help:'저장된 가격 변화에서 자기 시차·수요 또는 원유 가격 영향을 통제한 잔차를 평가합니다. 가중치 15%입니다.'},
 P:{label:'공급 주도 물가 압력',content:'SF Fed 근원 PCE 공급 주도 월간 기여도',criterion:'물가 압력이 낮을수록 양호',help:'가격과 수량 변화로 분리한 공급 주도 근원 PCE 기여도를 사용합니다. 불분명한 항목은 공급으로 편입하지 않습니다. 가중치 15%입니다.'},
 I:{label:'산업생산 충격',content:'실질 소비 영향을 통제한 생산 변화',criterion:'생산 감소 압력이 낮을수록 양호',help:'산업생산 변화에서 실질 소비지수 변화와 자기 시차를 통제한 잔차를 평가합니다. 가중치 10%입니다.'},
 gscpi:{label:"NY Fed GSCPI",content:"글로벌 공급망 압력의 종합 상태",criterion:"낮은 압력·높은 점수",help:"운송비·배송시간 등 글로벌 공급망 압력을 종합한 지수입니다. 압력이 낮을수록 공급 충격 방어에 긍정적입니다."},
 oilShock:{label:"WTI 유가충격",content:"WTI의 1개월·3개월 급등 충격",criterion:"급등이 작을수록 양호",help:"최근 1개월과 3개월 로그변화 중 더 큰 양의 충격을 사용합니다. 급격한 유가 상승은 생산·운송비를 높일 수 있습니다."},
 gasolineShock:{label:"휘발유 충격",content:"휘발유 가격의 단기 급등 충격",criterion:"급등이 작을수록 양호",help:"소비자 체감 에너지비용과 운송비 상승 압력을 빠르게 포착합니다."},
 copperShock:{label:"구리 충격",content:"구리 가격의 단기 급등 충격",criterion:"급등이 작을수록 양호",help:"산업 원자재 가격의 급등은 제조업 비용 상승과 공급 제약을 반영할 수 있습니다."},
 industrialProduction:{label:"산업생산",content:"최근 3개월 산업생산의 연율 성장",criterion:"강하고 안정적일수록 양호",help:"공급 충격이 실제 생산 위축으로 번지는지 확인합니다. 성장률이 장기분포에서 높을수록 긍정적입니다."},
 headlineCoreGap:{label:"Headline-Core 물가괴리",content:"헤드라인 CPI와 근원 CPI의 상승률 차이",criterion:"격차 확대가 작을수록 양호",help:"에너지·식품 등 공급측 가격이 근원물가보다 얼마나 더 강하게 오르는지 봅니다. 격차 확대는 공급 충격 신호가 될 수 있습니다."},
};
const order=['G','E','O','P','I'] as const;
const dev=[
 ["운임지수","해상·컨테이너 운임의 급등 여부","급등 없음","운송비 급등을 추가 공급망 스트레스 지표로 연결할 예정입니다."],
 ["배송지연","공급업체 납기 지연 정도","지연 완화","기업 현장에서 나타나는 공급 병목을 추가할 예정입니다."],
 ["반도체 공급","핵심 부품 공급 제약","제약 완화","제조업 핵심 부품 병목을 별도 지표로 추가할 예정입니다."],
 ["식품 원자재","곡물·식품 원자재 충격","급등 없음","에너지 외 식품 공급충격을 보조지표로 추가할 예정입니다."],
] as const;

function dateLabel(v?:string|null){if(!v)return "—";const d=new Date(v.length===10?v+"T00:00:00Z":v);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat("ko-KR",{dateStyle:"medium",timeZone:"Asia/Seoul"}).format(d):v}
function stage(s:number|null|undefined){if(typeof s!=="number"||!Number.isFinite(s))return "데이터 준비 중";if(s>=75)return "매우 양호";if(s>=60)return "양호";if(s>=45)return "중립";if(s>=25)return "공급 주의";return "공급 충격 위험"}
function judge(s:number|null|undefined,status?:string){if(status!=="READY"||typeof s!=="number"||!Number.isFinite(s))return {label:"데이터 준비 중",tone:"neutral"};if(s>=60)return {label:"긍정",tone:"positive"};if(s>=45)return {label:"중립",tone:"neutral"};return {label:"부정",tone:"negative"}}
function fmt(r:Row|null|undefined){if(!r||typeof r.value!=="number"||!Number.isFinite(r.value))return "—";const n=Math.abs(r.value)>=100?1:3;return r.value.toFixed(n)+(r.unit?" "+r.unit:"")}
function fmtValue(value:number|null|undefined,unit?:string|null){if(typeof value!=="number"||!Number.isFinite(value))return "—";const n=Math.abs(value)>=100?1:3;return value.toFixed(n)+(unit?" "+unit:"")}
function releaseLabel(value?:string|null){return value&&Number.isFinite(Date.parse(value))?dateLabel(value):"—"}
function HelpTip({label,text}:{label:string;text:string}){return <ContentHelp label={label+' 도움말'}><HelpText copy={{meaning:text,reading:'원자료의 단위와 기준선, 관측일을 함께 확인하세요. 원자료의 상승·하락과 시장 평가 점수의 상승·하락은 서로 다를 수 있습니다.',note:'자료가 없거나 개발 중인 항목은 숫자를 표시하지 않습니다. 「—」는 0이 아닙니다.'}}/></ContentHelp>;}

export default function SupplyShockPanel(){
 const {payload,loading,error}=useStoredIndex<Payload>('/api/supply-shock-detail');
 const score=supplyR10VerifiedDisplayScore(payload);
 const trend=useMemo(()=>supplyR10VerifiedDisplayTrend(payload,score).map(p=>({date:p.label,score:p.value} satisfies MarketFearGreedChartPoint)),[payload,score]);
 const calendarDay=useChartCalendarDay();
 const calendarWindow=useMemo(()=>supplyShockCalendarDisplayWindow(payload,calendarDay??payload?.asOfDate??null,'1Y',Boolean(error)),[payload,calendarDay,error]);
 const displayTrend:MarketFearGreedChartPoint[]=calendarWindow?.points??trend;
 const latest=displayTrend.findLast(point=>typeof point.score==='number'&&Number.isFinite(point.score)),latestPoint:MarketFearGreedChartValidPoint|null=latest?{date:latest.date,score:latest.score as number}:null;
 const axisTicks=displayTrend.filter((_,i)=>i===0||i===displayTrend.length-1||i%Math.max(1,Math.ceil((displayTrend.length-1)/4))===0).map(p=>p.date),axisLabels=new Map(displayTrend.map(p=>[p.date,p.date.slice(2,7).replace("-","/")]));
 // The public saved comparison object takes precedence, including intentional nulls.
 // Only if absent, reuse the existing saved-score delta reader; it rejects
 // missing anchors, interpolated weeks, and score/trend lineage mismatch.
 const storedComparison=payload?.scoreComparisons??liquidityStoredScoreComparisons(payload?.trend??[],payload?.asOfDate??"",score);
 const scoreComparisonItems=[
  {label:"1주",value:storedComparison?.week??null},
  {label:"1개월",value:storedComparison?.month??null},
  {label:"3개월",value:storedComparison?.threeMonth??null},
  {label:"6개월",value:storedComparison?.sixMonth??null},
  {label:"1년",value:storedComparison?.year??null},
 ].map(item=>score===null||trend.length===0?{...item,value:null}:item);
 const rows=new Map((payload?.indicators??[]).map(x=>[x.id,x]));
 return <>
  <section className="cnn-reference-panel fg-card fg-shared-shell supply-shock-target-card" data-chart-tail-state={calendarWindow?.tailState??"NOT_PROJECTED"} data-testid="supply-shock-detail-hero" data-market-state={loading?"loading":score===null?"unavailable":"ready"} aria-busy={loading}>
   <div className="fg-header-slot"><MarketCardHeader flag="/flags/us.svg" eyebrow="ZGMINI SUPPLY SHOCK R10" title="미국 공급 충격" description="5개 평가 영역 · 높은 점수는 낮은 공급 충격 위험" dateLabel="공통 기준월" date={payload?.scoreObservationMonth??'—'} source={payload?.methodologyVersion??"SUPPLY_SHOCK_R10"}/></div>
   <div className="fg-content-slot">
    <div className="fg-score-slot"><MarketScoreOrb score={loading||score===null?"—":score.toFixed(1)} state={loading?"확인 중":stage(score)} variant="hero" comparisonItems={scoreComparisonItems} comparisonAriaLabel="공급 충격 안전점수 변화"/></div>
    <MarketTrendFrame className="fg-analysis-slot"><div className="fg-chart-slot"><div className="fg-renderer"><MarketFearGreedChart showExtrema data={displayTrend} axisTicks={axisTicks} axisLabels={axisLabels} latestPoint={latestPoint} timeAxis={calendarWindow?.timeAxis} retentionSegments={calendarWindow?.retentionSegments as import("../market-fear-greed-chart").MarketRetentionSegment[]|undefined} calendarAxisInspection={Boolean(calendarWindow)} instanceKey="supply-shock-1y" gradientId="supply-shock-fill" formatTooltipLabel={dateLabel} emptyLabel={loading?"확인 중":"계산 가능한 최근 1년 이력 없음"}/></div></div></MarketTrendFrame>
   </div>
   <div className="fg-footer-slot"><div className="cnn-panel-note"><span>차트 원칙</span><strong>최근 1년 · 계산 가능한 실제 월간점수만 표시 · 임의 보간 없음</strong></div></div>
  </section>

  <section className="inflation-explainer" aria-labelledby="supply-shock-what-title">
   <p className="cnn-eyebrow">WHAT IS A SUPPLY SHOCK?</p><h1 id="supply-shock-what-title">공급 충격이란?</h1>
   <p>공급망 압력 35%, 미국 석유 공급 제약 25%, 에너지 가격 충격 15%, 공급 주도 물가 압력 15%, 산업생산 충격 10%를 종합합니다. 높은 점수는 관측된 공급 충격 위험이 낮다는 뜻이며 발생 확률이 아닙니다. 총 12개 입력 자료를 사용합니다.</p>
   <p>현재 수정 자료로 재구성한 월간 이력입니다. 수요 영향을 통계적으로 줄인 결과이며 공급 원인을 확정하지 않습니다. 당시 발표본 기준 검증은 미완료입니다.</p>
  </section>

  <section className="inflation-indicator-section supply-r2-indicators" aria-labelledby="supply-shock-indicator-title"><header><div><p className="cnn-eyebrow">SUPPLY SHOCK INDICATORS</p><h2 id="supply-shock-indicator-title">공급 충격 분석 지표</h2></div><p>저장된 5개 평가 영역을 표시합니다. 이전 값·발표일·1년 미니차트의 미확인 자료는 <b>—</b>로 표시하며 0과 구분합니다.</p></header>
   <div className="inflation-table-wrap supply-r2-table-wrap"><table className="inflation-indicator-table supply-indicator-table-r2">
    <colgroup><col className="supply-col-favorite"/><col className="supply-col-name"/><col className="supply-col-content"/><col className="supply-col-criterion"/><col className="supply-col-previous"/><col className="supply-col-current"/><col className="supply-col-release"/><col className="supply-col-judgement"/><col className="supply-col-spark"/><col className="supply-col-help"/></colgroup>
    <thead><tr><th><SupplyFavoriteHeaderIcon/><span className="sr-only">즐겨찾기</span></th><th>지표</th><th>내용</th><th>기준</th><th>이전</th><th>현재</th><th>발표</th><th>판단</th><th>미니차트(1Y)</th><th><span className="sr-only">도움말</span>ⓘ</th></tr></thead>
    <tbody>
     {order.map(id=>{const row=rows.get(id),m=meta[id],j=judge(row?.score,row?.status);return <tr key={id} data-judgement={j.tone}>
      <td><SupplyFavoriteButton id={id} label={m.label}/></td>
      <th scope="row"><strong>{m.label}</strong><small>{row?.status==="READY"?"저장 데이터":"자료 확인 중"}</small></th>
      <td>{m.content}</td><td className="supply-r2-criterion">{m.criterion}</td>
      <td className="supply-r2-value"><strong>{fmtValue(row?.previousValue,row?.unit)}</strong><small>{dateLabel(row?.previousObservationDate)}</small></td>
      <td className="supply-r2-value"><strong>{fmt(row)}</strong><small>{dateLabel(row?.observationDate)}</small></td>
      <td className="supply-r2-release"><strong>{releaseLabel(row?.nextReleaseDate)}</strong><small>확인된 일정만</small></td>
      <td><span className="inflation-judgement">{j.label}</span></td>
      <td className="supply-r2-spark-cell"><InflationMiniChart label={m.label} points={row?.trend}/></td>
      <td><HelpTip label={m.label} text={m.help}/></td>
     </tr>})}
     {dev.map(item=><tr key={item[0]} data-development="true">
      <td><SupplyFavoriteButton id={`development:${item[0]}`} label={item[0]}/></td>
      <th scope="row"><strong>{item[0]}</strong><small>개발중</small></th><td>{item[1]}</td><td>{item[2]}</td>
      <td>—</td><td>—</td><td>—</td><td><span className="inflation-judgement is-development">개발중</span></td>
      <td className="supply-r2-spark-cell">—</td><td><HelpTip label={item[0]} text={item[3]+" 현재 ZGmini 데이터 연결 개발 중입니다."}/></td>
     </tr>)}
    </tbody>
   </table></div>
   <div className="supply-r2-mobile-list">
    {order.map(id=>{const row=rows.get(id),m=meta[id],j=judge(row?.score,row?.status);return <article className="supply-r2-mobile-card" key={id} data-judgement={j.tone}>
     <div className="supply-r2-mobile-head"><div className="supply-r2-mobile-title"><SupplyFavoriteButton id={id} label={m.label}/><div><strong>{m.label}</strong><small>{row?.status==="READY"?"저장 데이터":"자료 확인 중"}</small></div></div><div className="supply-r2-mobile-actions"><span className="inflation-judgement">{j.label}</span><HelpTip label={m.label} text={m.help}/></div></div>
     <p className="supply-r2-mobile-content">{m.content}</p>
     <p className="supply-r2-mobile-criterion"><span>기준</span>{m.criterion}</p>
     <div className="supply-r2-mobile-spark"><span>미니차트(1Y)</span><InflationMiniChart label={m.label} points={row?.trend}/></div>
     <div className="supply-r2-mobile-metrics">
      <div><span>이전</span><strong>{fmtValue(row?.previousValue,row?.unit)}</strong><small>{dateLabel(row?.previousObservationDate)}</small></div>
      <div><span>현재</span><strong>{fmt(row)}</strong><small>{dateLabel(row?.observationDate)}</small></div>
      <div><span>발표</span><strong>{releaseLabel(row?.nextReleaseDate)}</strong><small>확인된 일정만</small></div>
     </div>
    </article>})}
    {dev.map(item=><article className="supply-r2-mobile-card is-development" key={item[0]}>
     <div className="supply-r2-mobile-head"><div className="supply-r2-mobile-title"><SupplyFavoriteButton id={`development:${item[0]}`} label={item[0]}/><div><strong>{item[0]}</strong><small>개발중</small></div></div><div className="supply-r2-mobile-actions"><span className="inflation-judgement is-development">개발중</span><HelpTip label={item[0]} text={item[3]+" 현재 ZGmini 데이터 연결 개발 중입니다."}/></div></div>
     <p className="supply-r2-mobile-content">{item[1]}</p><p className="supply-r2-mobile-criterion"><span>기준</span>{item[2]}</p>
     <div className="supply-r2-mobile-metrics"><div><span>이전</span><strong>—</strong></div><div><span>현재</span><strong>—</strong></div><div><span>발표</span><strong>—</strong></div></div>
    </article>)}
   </div>
  </section>
  <Link className="cnn-return-cta" href="/">← 메인 대시보드로 돌아가기</Link>
 </>;
}
