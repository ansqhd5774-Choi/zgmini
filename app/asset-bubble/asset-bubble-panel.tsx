"use client";
import Link from 'next/link';
import {useStoredIndex} from '../../components/use-stored-index';
import {mergeAssetR10RawForUi,mergeAssetR10LatestForUi} from './asset-r10-raw-ui-r1.mjs';
import {mergeAssetR10HistoryForUi} from './asset-r10-history-ui-r1.mjs';
import {useChartCalendarDay} from '../../hooks/use-chart-calendar-day';
import {assetBubbleCalendarDisplayWindow,assetBubbleVerifiedDisplayScore,assetBubbleVerifiedDisplayTrend} from '../../lib/asset-bubble-stored-display-r4.mjs';
import {ContentHelp} from '../content-help';
import {HelpText} from '../help-copy';


import {useMemo} from "react";
import {MarketCardHeader} from "../market-card-header";
import {MarketScoreOrb} from "../market-score-orb";
import {liquidityStoredScoreComparisons} from "../../worker/projection-builders/liquidity-stored-history.mjs";
import {MarketTrendFrame} from "../market-trend-frame";
import {MarketFearGreedChart,type MarketFearGreedChartPoint,type MarketFearGreedChartValidPoint,type MarketRetentionSegment} from "../market-fear-greed-chart";
import {InflationMiniChart} from "../inflation/inflation-mini-chart";
import {AssetFavoriteButton,AssetFavoriteHeaderIcon} from "./asset-favorite-button";
import "./asset-indicator-r2.css";
import "../risk-last3-hero-parity-r2.css";
import "../shared-risk-indicator-width-r1.css";

type LatestObservation={quarter:string;value:number;observationDate:string;previousValue:number;previousObservationDate:string};
type Row={id:string;name:string;status:string;score:number|null;value:number|null;unit:string;observationDate:string|null;source:string;weight:number;previousValue?:number|null;previousObservationDate?:string|null;latestObservation?:LatestObservation;trend?:Array<{date:string;value:number}>;nextReleaseDate?:string|null;trendPeriodLabel?:string;historyStatus?:'READY_1Y'|'PARTIAL_1Y'};
export type Payload={status:string;score:number|null;asOfDate?:string|null;methodologyVersion?:string;missingFactors?:string[];indicators?:Row[];trend?:Array<{label:string;value:number}>;diagnosticQuarter?:string|null;scoreObservationQuarter?:string|null;sourceVersion?:string;sourceStoredAt?:number|null;historyMode?:string;rightsStatus?:string;publicationPolicy?:string;notes?:string[];scoreComparisons?:{week?:number|null;month?:number|null;threeMonth?:number|null;sixMonth?:number|null;year?:number|null}};
type RawPayload={schemaVersion:string;status:string;sourceVersion:string;sourceStoredAt:number;asOfDate:string;scoreObservationQuarter:string;rightsStatus:string;diagnosticScore:number;factors:Array<{id:string;score:number;value:number;previousValue:number|null;observationDate:string;previousObservationDate:string|null;unit:string;source:string;latestObservation?:LatestObservation}>};
type HistoryPayload={schemaVersion:string;status:string;sourceVersion?:string;sourceStoredAt?:number;factors?:unknown[]};
const meta:Record<string,{label:string;content:string;criterion:string;help:string}>={
 valuationPressure:{label:"밸류에이션 압력",content:"주식시장 가치가 명목 GDP 대비 얼마나 높은지 측정",criterion:"장기분포 대비 낮을수록 양호",help:"금융·비금융 상장주식 가치 합계를 명목 GDP와 비교합니다. 장기 분포에서 밸류에이션 압력이 높을수록 버블 위험이 커져 안전점수는 낮아집니다."},
 priceAcceleration:{label:"가격가속",content:"최근 3개월 상승속도가 12개월 추세보다 얼마나 빨라졌는지 측정",criterion:"급격한 가속이 없을수록 양호",help:"단순 수익률이 아니라 단기 가격 상승속도의 가속을 봅니다. 짧은 기간 가격이 장기 추세보다 빠르게 치솟으면 버블 위험 신호가 강해집니다."},
 riskAssetShare:{label:"위험자산 비중",content:"가계·시장 내 위험자산 비중의 4분기 변화",criterion:"급격한 증가가 없을수록 양호",help:"위험자산 비중이 빠르게 커지면 투자자 포지셔닝이 공격적으로 변한 것으로 해석합니다. 장기 분포 대비 증가폭이 작을수록 안전점수가 높습니다."},
 speculativeFlows:{label:"투기성 자금흐름",content:"주가 가속 국면에서 위험자산으로 유입되는 자금 강도",criterion:"가격가속+과도한 유입이 없을수록 양호",help:"가격가속이 양수일 때 최근 자금유입 규모가 장기 분포에서 얼마나 과도한지 봅니다. 가격가속이 없으면 이 구성요소는 안전한 방향으로 처리합니다."},
 breadthDivergence:{label:"시장폭 괴리",content:"지수 상승과 시장 참여 폭 사이의 불균형",criterion:"상승 참여가 넓을수록 양호",help:"소수 종목만 지수를 끌어올리고 상승 참여 종목이 줄면 시장폭 괴리 위험이 커질 수 있습니다. 저장된 승인 시장폭 점수를 사용합니다."},
 excessLiquidity:{label:"과잉유동성",content:"M2 증가율이 명목 GDP 증가율을 웃도는 정도",criterion:"과도한 초과 증가가 없을수록 양호",help:"통화량이 실물경제 성장보다 훨씬 빠르게 늘면 자산가격을 밀어올릴 유동성 압력이 커질 수 있습니다. 장기 분포 대비 초과유동성이 낮을수록 안전점수가 높습니다."},
};
const order=["valuationPressure","priceAcceleration","riskAssetShare","speculativeFlows","breadthDivergence","excessLiquidity"] as const;
const dev=[
 ["주택가격 밸류에이션","주택가격의 소득·임대료 대비 고평가 정도","장기평균 근처","주식 외 부동산 자산의 버블 압력을 별도로 추가할 예정입니다."],
 ["마진대출·레버리지","투자자 레버리지 확대 정도","급증 없음","증권신용과 레버리지 확대가 자산가격 과열과 함께 진행되는지 추가할 예정입니다."],
 ["IPO·신규발행 과열","신규 상장·주식공급의 과열 정도","과도한 발행 없음","신규 주식공급과 IPO 활동이 투기적 과열 수준인지 확인할 예정입니다."],
 ["옵션 투기수요","단기 콜옵션 등 고위험 거래 쏠림","극단적 쏠림 없음","파생상품 시장에서 나타나는 투기적 위험선호를 추가할 예정입니다."],
] as const;

function dateLabel(v?:string|null){if(!v)return "—";const d=new Date(v.length===10?v+"T00:00:00Z":v);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat("ko-KR",{dateStyle:"medium",timeZone:"Asia/Seoul"}).format(d):v}
function stage(s:number|null|undefined){if(typeof s!=="number"||!Number.isFinite(s))return "데이터 준비 중";if(s>=75)return "매우 양호";if(s>=60)return "양호";if(s>=45)return "중립";if(s>=25)return "버블 주의";return "버블 위험"}
function judge(s:number|null|undefined,status?:string){if(status!=="READY"||typeof s!=="number"||!Number.isFinite(s))return {label:"데이터 준비 중",tone:"neutral"};if(s>=60)return {label:"긍정",tone:"positive"};if(s>=45)return {label:"중립",tone:"neutral"};return {label:"부정",tone:"negative"}}
function fmt(r:Row|null|undefined){const value=r?.latestObservation?.value??r?.value;if(typeof value!=="number"||!Number.isFinite(value))return "—";const n=Math.abs(value)>=100?1:3;return value.toFixed(n)+(r?.unit?" "+r.unit:"")}
const displayedPrevious=(r:Row|null|undefined)=>r?.latestObservation?.previousValue??r?.previousValue;
const displayedPreviousDate=(r:Row|null|undefined)=>r?.latestObservation?.previousObservationDate??r?.previousObservationDate;
const displayedDate=(r:Row|null|undefined)=>r?.latestObservation?.observationDate??r?.observationDate;
function fmtValue(value:number|null|undefined,unit?:string|null){if(typeof value!=="number"||!Number.isFinite(value))return "—";const n=Math.abs(value)>=100?1:3;return value.toFixed(n)+(unit?" "+unit:"")}
function releaseLabel(value?:string|null){return value&&Number.isFinite(Date.parse(value))?dateLabel(value):"—"}
const sourceLabels:Record<string,string>={
 FRB_Z1_EQUITY_MARKET_VALUE_AND_BEA_GDP:'FRB Z.1 · BEA',
 STORED_SP500_PRICE_3M_VS_12M:'저장 S&P 500',
 FRB_Z1_HOUSEHOLD_EQUITY_SHARE_4Q_CHANGE:'FRB Z.1',
 FRB_Z1_POSITIVE_EQUITY_NET_FLOW_4Q:'FRB Z.1',
 STORED_ALPACA_RESEARCH_12M_RETURN_VS_200MA_BREADTH:'저장 Alpaca 연구값',
 FRB_M2_YOY_MINUS_BEA_NOMINAL_GDP_YOY:'FRB M2 · BEA',
};
const sourceLabel=(source?:string|null)=>source?sourceLabels[source]??'출처 확인 필요':null;
function HelpTip({label,text}:{label:string;text:string}){return <ContentHelp label={label+' 도움말'}><HelpText copy={{meaning:text,reading:'원자료의 단위와 기준선, 관측일을 함께 확인하세요. 원자료의 상승·하락과 시장 평가 점수의 상승·하락은 서로 다를 수 있습니다.',note:'자료가 없거나 개발 중인 항목은 숫자를 표시하지 않습니다. 「—」는 0이 아닙니다.'}}/></ContentHelp>;}

export default function AssetBubblePanel({initialPayload}:{initialPayload?:Payload}={}){
 const {payload,loading,error}=useStoredIndex<Payload>('/api/asset-bubble-detail',initialPayload??null);
 const {payload:raw}=useStoredIndex<RawPayload>('/api/asset-bubble-raw',null,payload?.status==='READY'&&payload?.methodologyVersion==='ASSET_BUBBLE_R10_CANDIDATE');
 const {payload:history}=useStoredIndex<HistoryPayload>('/api/asset-bubble-history',null,payload?.status==='READY'&&payload?.methodologyVersion==='ASSET_BUBBLE_R10_CANDIDATE');
 const displayPayload=useMemo(()=>mergeAssetR10HistoryForUi(mergeAssetR10RawForUi(payload,raw),history) as Payload|null,[payload,raw,history]);
 const displayedObservations=useMemo(()=>mergeAssetR10LatestForUi(displayPayload,raw) as Payload|null,[displayPayload,raw]);
 const candidate=payload?.methodologyVersion==='ASSET_BUBBLE_R10_CANDIDATE';
 const score=assetBubbleVerifiedDisplayScore(payload);
 const publishedCurrentVintage=payload?.publicationPolicy==='USER_APPROVED_CURRENT_VINTAGE_UNVERIFIED_SOURCES'&&score!==null;
 const trend=useMemo(()=>assetBubbleVerifiedDisplayTrend(payload,score).map(p=>({date:p.label,score:p.value} satisfies MarketFearGreedChartPoint)),[payload,score]);
 const calendarDay=useChartCalendarDay();
 const calendar=useMemo(()=>assetBubbleCalendarDisplayWindow(payload,calendarDay??payload?.asOfDate,Boolean(error)),[payload,calendarDay,error]);
 const latest=trend.at(-1),latestPoint:MarketFearGreedChartValidPoint|null=latest?{date:latest.date,score:latest.score as number}:null;
 const axisTicks=trend.map(p=>p.date),axisLabels=new Map(trend.map(p=>[p.date,p.date.slice(2,7).replace("-","/")]));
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
 ].map(item=>score===null||(candidate&&trend.length===0)?{...item,value:null}:item);
 const rows=new Map((displayedObservations?.indicators??[]).map(x=>[x.id,x]));
 const fullYearFactors=order.filter(id=>rows.get(id)?.historyStatus==='READY_1Y').length;
 const partialHistoryFactors=order.filter(id=>rows.get(id)?.historyStatus==='PARTIAL_1Y').length;
 const breadthTrendCount=rows.get('breadthDivergence')?.trend?.length??3;
 return <>
  <section className="cnn-reference-panel fg-card fg-shared-shell asset-bubble-target-card" data-testid="asset-bubble-detail-hero" data-market-state={loading?"loading":score===null?"unavailable":"ready"} aria-busy={loading}>
   <div className="fg-header-slot"><MarketCardHeader flag="/flags/us.svg" eyebrow={candidate?(publishedCurrentVintage?'ZGMINI ASSET BUBBLE R10 · 참고 지표':'ZGMINI ASSET BUBBLE R10 · 연구 후보'):'ZGMINI ASSET BUBBLE R9'} title="미국 자산 버블" description="저장된 현재 개정 자료 기반" dateLabel="데이터 기준일" date={dateLabel(payload?.asOfDate)} source={payload?.methodologyVersion??"ASSET_BUBBLE_R9"}/></div>
   <div className="fg-content-slot">
    <div className="fg-score-slot"><MarketScoreOrb score={loading||score===null?"—":score.toFixed(1)} state={loading?"확인 중":stage(score)} variant="hero" comparisonItems={scoreComparisonItems} comparisonAriaLabel="자산 버블 안전점수 변화"/></div>
    <MarketTrendFrame className="fg-analysis-slot"><div className="fg-chart-slot"><div className="fg-renderer"><MarketFearGreedChart showExtrema data={calendar?.points??trend} timeAxis={calendar?.timeAxis} retentionSegments={calendar?.retentionSegments as MarketRetentionSegment[]|undefined} calendarAxisInspection={Boolean(calendar)} axisTicks={axisTicks} axisLabels={axisLabels} latestPoint={calendar?calendar.latestPoint:latestPoint} instanceKey="asset-bubble-1y" gradientId="asset-bubble-fill" formatTooltipLabel={dateLabel} emptyLabel={loading?"확인 중":"계산 가능한 최근 1년 이력 없음"}/></div></div></MarketTrendFrame>
   </div>
   <div className="fg-footer-slot"><div className="cnn-panel-note"><span>차트 원칙</span><strong>최근 1년 · 계산 가능한 실제 분기점수만 표시 · 임의 보간 없음</strong></div></div>
  </section>
  {candidate&&<p className="asset-r2-candidate-status" role="status">종합 상태: {payload?.status} · 평가 분기: {payload?.scoreObservationQuarter??'—'} · 구성요소 진단 분기: {payload?.diagnosticQuarter??'—'} · 최근 저장: {dateLabel(payload?.sourceStoredAt?new Date(payload.sourceStoredAt).toISOString():null)}<br/>{payload?.notes?.join(' ')} {!publishedCurrentVintage&&'공개 전환 전 검증 중입니다.'}</p>}
  <section className="inflation-explainer" aria-labelledby="asset-bubble-what-title">
   <p className="cnn-eyebrow">WHAT IS AN ASSET BUBBLE?</p><h1 id="asset-bubble-what-title">자산 버블이란?</h1>
   <p>자산 버블은 주식·부동산 같은 자산가격이 펀더멘털과 장기 추세에 비해 과도하게 상승하고, 그 과정에서 레버리지와 투기적 자금이 몰리는 상태입니다. 단순히 가격이 높다는 이유만으로 버블이라 판단하지 않고 밸류에이션, 가격가속, 위험선호, 자금흐름, 시장폭, 유동성이 함께 과열되는지를 봐야 합니다.</p>
   <div className="inflation-direction-strip"><span><b>버블 위험</b>고평가↑ · 가격가속↑ · 위험자산 쏠림↑ · 투기자금↑</span><span><b>안정 방향</b>밸류에이션 안정 · 폭넓은 상승 · 유동성 과잉 완화</span></div>
  </section>
  <section className="inflation-indicator-section asset-r2-indicators" aria-labelledby="asset-bubble-indicator-title">
    <header><div><p className="cnn-eyebrow">ASSET BUBBLE INDICATORS</p><h2 id="asset-bubble-indicator-title">자산 버블 분석 지표</h2></div><p>{fullYearFactors===5&&partialHistoryFactors===1?`관측 추이는 실제 저장된 5개 분기 원자료를 표시합니다. 시장폭 괴리는 과거 2개 분기가 누락되어 ${breadthTrendCount}개 분기만 표시합니다.`:'관측 추이는 실제 저장된 이전·현재 2개 관측값의 변화이며, 완전한 1년 이력은 아닙니다.'} 발표일은 확인된 일정만 표시합니다. 자료가 없는 칸의 <b>—</b>는 0이 아닙니다. 판단은 구성 안전점수 기준입니다.</p></header>

   <div className="inflation-table-wrap asset-r2-table-wrap"><table className="inflation-indicator-table asset-indicator-table-r2">
    <colgroup><col className="asset-col-favorite"/><col className="asset-col-name"/><col className="asset-col-content"/><col className="asset-col-criterion"/><col className="asset-col-previous"/><col className="asset-col-current"/><col className="asset-col-release"/><col className="asset-col-judgement"/><col className="asset-col-spark"/><col className="asset-col-help"/></colgroup>
     <thead><tr><th><AssetFavoriteHeaderIcon/><span className="sr-only">즐겨찾기</span></th><th>지표</th><th>내용</th><th>기준</th><th>이전</th><th>현재</th><th>발표</th><th>판단</th><th>관측 추이</th><th><span className="sr-only">도움말</span>ⓘ</th></tr></thead>
    <tbody>
     {order.map(id=>{const row=rows.get(id),m=meta[id],j=judge(row?.score,row?.status);return <tr key={id} data-judgement={j.tone}>
      <td><AssetFavoriteButton id={id} label={m.label}/></td>
      <th scope="row"><strong>{m.label}</strong><small>{row?.status==="READY"?"저장 데이터":"자료 확인 중"}</small></th>
      <td>{m.content}</td><td className="asset-r2-criterion">{m.criterion}</td>
      <td className="asset-r2-value"><strong>{fmtValue(displayedPrevious(row),row?.unit)}</strong><small>{dateLabel(displayedPreviousDate(row))}</small></td>
      <td className="asset-r2-value"><strong>{fmt(row)}</strong><small>{dateLabel(displayedDate(row))}</small>{sourceLabel(row?.source)&&<small>{sourceLabel(row?.source)}</small>}</td>
      <td className="asset-r2-release"><strong>{releaseLabel(row?.nextReleaseDate)}</strong><small>확인된 일정만</small></td>
      <td><span className="inflation-judgement">{j.label}</span></td>
       <td className="asset-r2-spark-cell"><InflationMiniChart label={m.label} points={row?.trend} periodLabel={row?.trendPeriodLabel??"실제 저장된 관측 2개"}/>{row?.trendPeriodLabel&&<small className="asset-r2-spark-caption">{row.trendPeriodLabel}</small>}</td>
      <td><HelpTip label={m.label} text={candidate&&id==='breadthDivergence'?'12개월 지수 수익률과 200일 이동평균 위에 있는 종목 비율의 순위를 비교합니다. 최소 252개 관측을 사용하며, 분기 점수는 세 월말 점수의 평균입니다. 확인되지 않은 가격 불연속 구간은 보류합니다.':m.help}/></td>
     </tr>})}
     {dev.map(item=><tr key={item[0]} data-development="true">
      <td><AssetFavoriteButton id={`development:${item[0]}`} label={item[0]}/></td>
      <th scope="row"><strong>{item[0]}</strong><small>개발중</small></th><td>{item[1]}</td><td>{item[2]}</td>
      <td>—</td><td>—</td><td>—</td><td><span className="inflation-judgement is-development">개발중</span></td>
      <td className="asset-r2-spark-cell">—</td><td><HelpTip label={item[0]} text={item[3]+" 현재 ZGmini 데이터 연결 개발 중입니다."}/></td>
     </tr>)}
    </tbody>
   </table></div>
   <div className="asset-r2-mobile-list">
    {order.map(id=>{const row=rows.get(id),m=meta[id],j=judge(row?.score,row?.status);return <article className="asset-r2-mobile-card" key={id} data-judgement={j.tone}>
     <div className="asset-r2-mobile-head"><div className="asset-r2-mobile-title"><AssetFavoriteButton id={id} label={m.label}/><div><strong>{m.label}</strong><small>{row?.status==="READY"?"저장 데이터":"자료 확인 중"}</small></div></div><div className="asset-r2-mobile-actions"><span className="inflation-judgement">{j.label}</span><HelpTip label={m.label} text={candidate&&id==='breadthDivergence'?'12개월 지수 수익률과 200일 이동평균 위에 있는 종목 비율의 순위를 비교합니다. 최소 252개 관측을 사용하며, 분기 점수는 세 월말 점수의 평균입니다. 확인되지 않은 가격 불연속 구간은 보류합니다.':m.help}/></div></div>
     <p className="asset-r2-mobile-content">{m.content}</p>
     <p className="asset-r2-mobile-criterion"><span>기준</span>{m.criterion}</p>
      <div className="asset-r2-mobile-spark"><span>{row?.historyStatus==="READY_1Y"?"1년 관측 추이":row?.historyStatus==="PARTIAL_1Y"?"부분 관측 추이":"관측 추이"}</span><InflationMiniChart label={m.label} points={row?.trend} periodLabel={row?.trendPeriodLabel??"실제 저장된 관측 2개"}/></div>
     <div className="asset-r2-mobile-metrics">
      <div><span>이전</span><strong>{fmtValue(displayedPrevious(row),row?.unit)}</strong><small>{dateLabel(displayedPreviousDate(row))}</small></div>
      <div><span>현재</span><strong>{fmt(row)}</strong><small>{dateLabel(displayedDate(row))}</small>{sourceLabel(row?.source)&&<small>{sourceLabel(row?.source)}</small>}</div>
      <div><span>발표</span><strong>{releaseLabel(row?.nextReleaseDate)}</strong><small>확인된 일정만</small></div>
     </div>
    </article>})}
    {dev.map(item=><article className="asset-r2-mobile-card is-development" key={item[0]}>
     <div className="asset-r2-mobile-head"><div className="asset-r2-mobile-title"><AssetFavoriteButton id={`development:${item[0]}`} label={item[0]}/><div><strong>{item[0]}</strong><small>개발중</small></div></div><div className="asset-r2-mobile-actions"><span className="inflation-judgement is-development">개발중</span><HelpTip label={item[0]} text={item[3]+" 현재 ZGmini 데이터 연결 개발 중입니다."}/></div></div>
     <p className="asset-r2-mobile-content">{item[1]}</p><p className="asset-r2-mobile-criterion"><span>기준</span>{item[2]}</p>
     <div className="asset-r2-mobile-metrics"><div><span>이전</span><strong>—</strong></div><div><span>현재</span><strong>—</strong></div><div><span>발표</span><strong>—</strong></div></div>
    </article>)}
   </div>
  </section>
  <Link className="cnn-return-cta" href="/">← 메인 대시보드로 돌아가기</Link>
 </>;
}
