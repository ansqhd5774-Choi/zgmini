"use client";

import { lazy, Suspense, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { DEFAULT_MARKET_PERIOD, getMarketPeriodConfig, type MarketPeriod } from "../../market-card-shared";
import { MarketPeriodControls } from "../../market-period-controls";
import {UsMarketSelector,markets,type SelectedUsMarket} from "./market-selector";

import { FearGreedCardShell } from "../../fear-greed-card-shell";
import { PaidUsBreadthR2Panel } from "../../market-breadth-paid-r2-panel";
import { MarketCardInsight } from "../../market-card-insight";
import { MarketFearGreedChart } from "../../market-fear-greed-chart";
import {useChartCalendarDay} from "../../../hooks/use-chart-calendar-day";
import {etfMarketCalendarDisplayWindow} from "../../../lib/etf-market-calendar-display-r1.mjs";
import {composeMarketCalendarWindows} from "../../../lib/multi-market-calendar-display-r1.mjs";
import {createChartInspectionStore,type ChartInspectionHandler,type ChartInspectionPoint} from "../../../components/chart-inspection-observer";
import {marketInspectionDateIndex,inspectedMarketScores} from "../../../lib/us-market-inspection-r1.mjs";
import {fearGreedStateColor} from '../../../lib/fear-greed-state-color.mjs';
import {CNN_OBSERVED_HISTORY_VERSION} from '../../../lib/cnn-observed-history-r1.mjs';
import {cnnNyObservationDay} from '../../../lib/cnn-current-session-history-r4.mjs';
import {cnnUsMultiDayTooltipDate} from '../../../lib/cnn-tooltip-calendar-date-r1.mjs';

import {useStoredIndex} from '../../../components/use-stored-index';
import {startStoredRefresh} from '../../../lib/market-score/live-refresh.mjs';
import {aggregateCnnIntraday,cnnDisplayScore} from '../../../lib/cnn-intraday-buckets-r1.mjs';
import {buildCnnPeriodChart,projectCnnObservedRanges} from '../../../lib/cnn-period-chart-r1.mjs';
import FactorAnalysisR2,{type FactorR2} from '../factor-analysis-r2';

const SectorSentimentChart=lazy(()=>import("../../../components/sector-sentiment-chart"));

type HistoryPoint = {
  date?: string;
  timestamp?: string;
  score?: number;
  value?: number;
  rating?: string;
};

type UsaPeriod = MarketPeriod | "1D";
type ObservedScorePoint = { observedAt: string; score: number };
type CheckedScorePoint = {checkedAt:string;sourceObservedAt:string;score:number};
type ObservedDailyRange = {
  date: string;
  first: ObservedScorePoint;
  last: ObservedScorePoint;
  low: ObservedScorePoint;
  high: ObservedScorePoint;
};

type CnnComponent = {
  id: string;
  score: number;
  rating: string;
  observedAt: string;
  rawValue: number;
  rawObservedAt: string;
  referenceValue?: number;
  referenceObservedAt?: string;
};

type IndexPayload = {
  status?: string;
  score?: number | null;
  rating?: string;
  observedAt?: string;
  previous?: { close?: number | null };
  history?: HistoryPoint[];
  components?: CnnComponent[];
  observedHistoryVersion?: string;
  intradayObservations?: ObservedScorePoint[];
  dailyObservedRanges?: ObservedDailyRange[];
};

const label = (rating = "") => rating || "확인 불가";
// Reuse ICU formatters across history points and period changes.
const koreanDateFormatter = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeZone: "Asia/Seoul" });
const chartDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const usIntradayDay = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", month: "2-digit", day: "2-digit",
});
const usIntradayClock = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false,
});
const usIntradayDateTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "America/New_York", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hour12: false,
});
const intradayLabel = (value: string) => {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? usIntradayDateTime.format(new Date(timestamp)) : "—";
};
const dateLabel = (value?: string) => value
  ? koreanDateFormatter.format(new Date(value))
  : "—";

function chartDateParts(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;

  const parts = chartDateFormatter.formatToParts(date);

  const year = Number(parts.find((part) => part.type === "year")?.value);
  const monthText = parts.find((part) => part.type === "month")?.value;
  const dayText = parts.find((part) => part.type === "day")?.value;

  if (!year || !monthText || !dayText) return null;
  return {
    year,
    month: Number(monthText),
    monthText,
    dayText,
  };
}

function samplePoints<T>(points: T[], count: number) {
  if (points.length <= count) return points;
  if (count <= 1) return [points[points.length - 1]];

  const selected: T[] = [];
  const seen = new Set<number>();

  for (let index = 0; index < count; index += 1) {
    const pointIndex = Math.round((index * (points.length - 1)) / (count - 1));
    if (seen.has(pointIndex)) continue;
    seen.add(pointIndex);
    selected.push(points[pointIndex]);
  }

  return selected;
}

function buildChartAxisTicks(
  points: ReturnType<typeof normalizeHistory>,
  period: UsaPeriod,
) {
  const labels = new Map<string, string>();
  if (points.length === 0) return { ticks: [] as string[], labels };

  const add = (point: (typeof points)[number], label: string) => {
    labels.set(point.date, label);
  };

  if (period === "1D") {
    const selected = samplePoints(points, 5);
    for (const [index, point] of selected.entries()) {
      const at = new Date(point.time);
      const clock = usIntradayClock.format(at);
      add(point, index === 0 || index === selected.length - 1
        ? `${usIntradayDay.format(at)} ${clock}` : clock);
    }
    return { ticks: [...labels.keys()], labels };
  }

  if (period === "1W" || period === "1M") {
    const count = period === "1W" ? 4 : 5;
    for (const point of samplePoints(points, count)) {
      const parts = chartDateParts(point.date);
      if (parts) add(point, `${parts.monthText}.${parts.dayText}`);
    }
    return { ticks: [...labels.keys()], labels };
  }

  const monthGroups = new Map<string, {
    year: number;
    month: number;
    monthText: string;
    point: (typeof points)[number];
  }>();

  for (const point of points) {
    const parts = chartDateParts(point.date);
    if (!parts) continue;
    const key = `${parts.year}-${parts.monthText}`;
    if (!monthGroups.has(key)) {
      monthGroups.set(key, {
        year: parts.year,
        month: parts.month,
        monthText: parts.monthText,
        point,
      });
    }
  }

  const groups = [...monthGroups.values()];

  if (period === "3M") {
    for (const group of groups) {
      add(group.point, group.monthText);
    }
    return { ticks: [...labels.keys()], labels };
  }

  if (period === "6M") {
    for (const group of groups.slice(-6)) {
      add(group.point, group.monthText);
    }
    return { ticks: [...labels.keys()], labels };
  }

  // 1Y: keep labels sparse. Months are enough; only the previous year's
  // December carries a year marker so the year transition is obvious once.
  const selectedIndexes = new Set<number>();
  selectedIndexes.add(0);
  for (let index = 2; index < groups.length - 1; index += 2) {
    selectedIndexes.add(index);
  }
  selectedIndexes.add(groups.length - 1);

  const latestYear = groups.at(-1)?.year;
  groups.forEach((group, index) => {
    if (group.month === 12 && latestYear && group.year < latestYear) {
      selectedIndexes.add(index);
    }
  });

  [...selectedIndexes]
    .sort((a, b) => a - b)
    .forEach((index) => {
      const group = groups[index];
      if (!group) return;
      const label =
        group.month === 12 && latestYear && group.year < latestYear
          ? `${String(group.year).slice(-2)}.12`
          : group.monthText;
      add(group.point, label);
    });

  return { ticks: [...labels.keys()], labels };
}

// The USA chart uses the existing categorical X axis: each genuine populated
// observation bucket is one slot; no slots for missing timestamps. Period data
// selection and source timestamps remain unchanged.
function normalizeHistory(history: HistoryPoint[] = []) {
  return history.flatMap((point) => {
    const date = point.date ?? point.timestamp;
    const score = typeof point.score === "number" ? point.score : point.value;
    if (!date || typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 100) return [];
    const time = Date.parse(date);
    return Number.isFinite(time) ? [{ date, time, score }] : [];
  }).sort((a, b) => a.time - b.time);
}


const periodComparisonLabels: Record<UsaPeriod, string> = {
  "1D": "1일 첫 관측 대비",
  "1W": "1주 대비",
  "1M": "1개월 대비",
  "3M": "3개월 대비",
  "6M": "6개월 대비",
  "1Y": "1년 대비",
};

function subtractCalendarMonths(value: string | undefined, months: number) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  date.setUTCMonth(date.getUTCMonth() - months);
  return date.getTime();
}

function historicalBaseline(points: ReturnType<typeof normalizeHistory>, targetTime: number | null) {
  if (targetTime === null) return null;
  let candidate: number | null = null;
  for (const point of points) {
    if (point.time > targetTime) break;
    candidate = point.score;
  }
  return candidate;
}

function formatStatDelta(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  const rounded = Math.abs(value) < 0.05 ? 0 : value;
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}`;
}

function formatStatDate(value: string) {
  const parts = chartDateParts(value);
  return parts ? `${parts.year}.${parts.monthText}.${parts.dayText}` : "—";
}

function subtractCalendarDays(value: string | undefined, days: number) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() - days);
  return date.getTime();
}



const componentDefinitions = [
  {
    id: "market-momentum",
    title: "시장 모멘텀",
    question: "S&P 500은 장기 추세보다 강한가?",
    metricLabel: "S&P 500",
    referenceLabel: "125일 이동평균",
    meaning: "S&P 500 지수를 125거래일 이동평균과 비교해 시장의 큰 추세를 확인합니다.",
    fearDirection: "125일 평균 아래",
    greedDirection: "125일 평균 위",
  },
  {
    id: "stock-price-strength",
    title: "주가 강도",
    question: "신고가 종목이 신저가 종목보다 강한가?",
    metricLabel: "52주 신고가·신저가 강도",
    referenceLabel: null,
    meaning: "NYSE에서 52주 신고가와 신저가의 힘을 비교해 시장 내부의 강도를 봅니다.",
    fearDirection: "신저가 우세",
    greedDirection: "신고가 우세",
  },
  {
    id: "stock-price-breadth",
    title: "시장 폭",
    question: "상승 거래량이 시장 전체로 퍼지고 있는가?",
    metricLabel: "McClellan Volume Summation",
    referenceLabel: null,
    meaning: "상승 종목과 하락 종목의 거래량 차이를 누적해 상승 참여가 넓은지 확인합니다.",
    fearDirection: "하락 거래량 우세",
    greedDirection: "상승 거래량 우세",
  },
  {
    id: "put-call-options",
    title: "풋/콜 옵션",
    question: "옵션 투자자는 하락을 얼마나 경계하는가?",
    metricLabel: "Put / Call 비율",
    referenceLabel: null,
    meaning: "최근 옵션 시장에서 풋과 콜 수요의 균형을 봅니다. 풋 비중이 커질수록 방어 심리가 강해집니다.",
    fearDirection: "비율 상승",
    greedDirection: "비율 하락",
  },
  {
    id: "market-volatility",
    title: "시장 변동성",
    question: "예상 변동성은 평소보다 높은가?",
    metricLabel: "VIX",
    referenceLabel: "VIX 50일 평균",
    meaning: "S&P 500 옵션에 반영된 예상 변동성인 VIX를 50일 평균과 비교합니다.",
    fearDirection: "VIX가 평균보다 높음",
    greedDirection: "VIX가 평균보다 낮음",
  },
  {
    id: "junk-bond-demand",
    title: "정크본드 수요",
    question: "투자자는 낮은 신용등급의 위험까지 감수하는가?",
    metricLabel: "고위험-투자등급 스프레드",
    referenceLabel: null,
    meaning: "고위험 회사채와 투자등급 회사채의 금리 차이로 신용위험에 대한 보상 요구를 확인합니다.",
    fearDirection: "스프레드 확대",
    greedDirection: "스프레드 축소",
  },
  {
    id: "safe-haven-demand",
    title: "안전자산 수요",
    question: "주식과 국채 중 어느 쪽이 더 강한가?",
    metricLabel: "20일 주식-국채 수익률 차",
    referenceLabel: null,
    meaning: "최근 20거래일 주식과 미국 국채의 수익률 차이로 위험자산 선호를 확인합니다.",
    fearDirection: "국채 상대우위",
    greedDirection: "주식 상대우위",
  },
] as const;

const scoreGuide = [
  { range: "0–<25", label: "극심한 공포" },
  { range: "25–<45", label: "공포" },
  { range: "45–55", label: "중립" },
  { range: ">55–75", label: "탐욕" },
  { range: ">75–100", label: "극심한 탐욕" },
] as const;

function componentValue(id: string, value: number) {
  if (id === "market-momentum") return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (id === "stock-price-breadth") return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (id === "market-volatility") return value.toFixed(2);
  if (id === "put-call-options" || id === "stock-price-strength") return value.toFixed(3);
  if (id === "junk-bond-demand" || id === "safe-haven-demand") return `${value.toFixed(3)}%p`;
  return value.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

function signedPercent(value: number) {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

function rawValueReading(
  id: string,
  component: CnnComponent | undefined,
  referenceGap: number | null,
) {
  if (!component) return "검증 가능한 저장 원시값이 없습니다.";

  if (id === "market-momentum" && referenceGap !== null) {
    if (referenceGap > 0) return `S&P 500이 125일 이동평균보다 ${Math.abs(referenceGap).toFixed(2)}% 위입니다. 원시 추세는 상승 모멘텀 방향입니다.`;
    if (referenceGap < 0) return `S&P 500이 125일 이동평균보다 ${Math.abs(referenceGap).toFixed(2)}% 아래입니다. 원시 추세는 약화 방향입니다.`;
    return "S&P 500이 125일 이동평균과 같은 수준입니다.";
  }

  if (id === "stock-price-strength") {
    if (component.rawValue > 0) return "원시값이 양수여서 신고가 우위 방향입니다. CNN 등급은 이 값의 최근 상대 위치까지 함께 반영합니다.";
    if (component.rawValue < 0) return "원시값이 음수여서 신저가 우위 방향입니다. CNN 등급은 이 값의 최근 상대 위치까지 함께 반영합니다.";
    return "신고가와 신저가 강도가 균형에 가까운 원시값입니다.";
  }

  if (id === "stock-price-breadth") {
    if (component.rawValue < 0) return `McClellan Summation Index가 ${component.rawValue.toLocaleString("en-US", { maximumFractionDigits: 2 })}로 음수입니다. CNN 설명상 낮거나 음수인 값은 약세 신호입니다. 최종 공포·탐욕 강도는 최근 상대 범위와 CNN 환산점수를 함께 봅니다.`;
    return `McClellan Summation Index는 ${component.rawValue.toLocaleString("en-US", { maximumFractionDigits: 2 })}입니다. 양수라는 이유만으로 탐욕으로 단정하지 않고 최근 상대 범위와 CNN 환산점수를 함께 봅니다.`;
  }

  if (id === "put-call-options") {
    const ratio = component.rawValue.toFixed(3);
    if (component.rawValue > 1) return `현재 Put/Call 비율은 ${ratio}입니다. CNN 설명상 1.0 초과는 bearish 신호로 봅니다. 최종 공포·탐욕 강도는 최근 상대 범위까지 반영한 CNN 환산점수와 함께 확인합니다.`;
    return `현재 Put/Call 비율은 ${ratio}입니다. 1.0 아래에서는 콜이 풋보다 상대적으로 많지만, 이것만으로 탐욕을 확정하지 않고 최근 상대 범위와 CNN 환산점수를 함께 확인합니다.`;
  }

  if (id === "market-volatility" && referenceGap !== null) {
    const direction = referenceGap > 0 ? "높아" : referenceGap < 0 ? "낮아" : "같아";
    return `VIX가 50일 평균보다 ${Math.abs(referenceGap).toFixed(2)}% ${direction} 최근 평균 대비 예상 변동성을 보여줍니다. VIX는 주가 상승·하락 방향을 예측하는 지표가 아닙니다.`;
  }

  if (id === "junk-bond-demand") {
    return `고위험채와 투자등급채의 스프레드는 ${component.rawValue.toFixed(3)}%p입니다. 스프레드가 좁을수록 위험 선호, 넓을수록 공포 방향입니다.`;
  }

  if (id === "safe-haven-demand") {
    if (component.rawValue > 0) return `최근 20거래일 주식이 국채보다 ${component.rawValue.toFixed(3)}%p 더 강했습니다. 다만 플러스라고 자동으로 탐욕은 아니며, 최근 상대 범위에서 약하면 CNN은 공포로 분류할 수 있습니다.`;
    if (component.rawValue < 0) return `최근 20거래일 국채가 주식보다 ${Math.abs(component.rawValue).toFixed(3)}%p 더 강했습니다. 안전자산 선호가 커진 방향입니다.`;
    return "최근 20거래일 주식과 국채 수익률 차이가 거의 없습니다.";
  }

  return "원시값은 해당 지표 고유 단위로 읽고, CNN 환산점수와 함께 해석합니다.";
}

function normalizedReading(component: CnnComponent | undefined) {
  if (!component) return "검증 가능한 CNN 환산점수가 없습니다.";
  return `${component.score.toFixed(1)} / 100 · ${component.rating}. 원시값의 절대 수준과 별개로 CNN이 이 지표의 상대적인 공포·탐욕 강도를 0~100으로 환산한 값입니다.`;
}

function buildMarketInsight({
  stage,
  score,
  dayDelta,
  periodDelta,
  periodLabel,
  loading,
}: {
  stage: string;
  score: number | null;
  dayDelta: number | null;
  periodDelta: number | null;
  periodLabel: string;
  loading: boolean;
}) {
  if (loading) return "시장 심리 데이터를 확인하고 있습니다.";
  if (score === null) return "시장 심리 원본을 확인할 수 없습니다.";

  const periodName = periodLabel.replace(" 대비", "");
  const dayDown = dayDelta !== null && dayDelta < -0.05;
  const dayUp = dayDelta !== null && dayDelta > 0.05;
  const periodDown = periodDelta !== null && periodDelta < -0.05;
  const periodUp = periodDelta !== null && periodDelta > 0.05;

  if (dayDown && periodDown) {
    return `${stage} 구간이 이어지고 있으며 단기와 ${periodName} 기준 심리가 모두 약화되고 있습니다.`;
  }
  if (dayUp && periodUp) {
    return `${stage} 구간이지만 단기와 ${periodName} 기준 심리는 함께 회복되고 있습니다.`;
  }
  if (dayUp && periodDown) {
    return `${stage} 구간입니다. 단기 심리는 반등했지만 ${periodName} 기준 흐름은 아직 약세입니다.`;
  }
  if (dayDown && periodUp) {
    return `${stage} 구간입니다. 단기는 약화됐지만 ${periodName} 기준 흐름은 개선된 상태입니다.`;
  }
  if (dayDown) return `${stage} 구간에서 단기 심리가 약화되고 있습니다.`;
  if (dayUp) return `${stage} 구간에서 단기 심리가 회복되고 있습니다.`;
  if (periodDown) return `${stage} 구간이며 ${periodName} 기준 심리는 약화된 상태입니다.`;
  if (periodUp) return `${stage} 구간이며 ${periodName} 기준 심리는 개선된 상태입니다.`;

  return `${stage} 구간에서 뚜렷한 방향 변화는 확인되지 않습니다.`;
}

type EtfPublicPayload = {
  status: "READY";
  market: "nasdaq"|"dow"|"russell";
  revision: "NASDAQ_ETF_FG_R2"|"DOW_ETF_FG_R1"|"RUSSELL_ETF_FG_R1"|"NASDAQ_ETF_FG_GF_R1"|"DOW_ETF_FG_GF_R1"|"RUSSELL_ETF_FG_GF_R1";
  observationDate: string;
  score: number;
  updatedAt: string;
  history: Array<{date:string;score:number|null}>;
};

function EtfMarketView({payload,period,onPeriodChange,selector,showBreadth,comparisonChart,onInspectPoint}:{
  payload:EtfPublicPayload;
  comparisonChart?:ReactNode;
  onInspectPoint?:ChartInspectionHandler;
  period:MarketPeriod;
  onPeriodChange:(period:MarketPeriod)=>void;
  selector:ReactNode;
  showBreadth:boolean;
}){
  const marketName=payload.market==='russell'?'러셀':payload.market==='dow'?'다우':'나스닥';
  const marketTitle=payload.market==='russell'?'RUSSELL 2000':payload.market==='dow'?'DOW JONES':'NASDAQ';
  const displayDay=useChartCalendarDay();
  const calendarWindow=useMemo(()=>etfMarketCalendarDisplayWindow(payload,displayDay??payload.observationDate,period),[payload,displayDay,period]);
  const end=Date.parse(payload.observationDate);
  const start=end-getMarketPeriodConfig(period).days*86400000;
  const data=useMemo(()=>payload.history.filter(point=>Date.parse(point.date)>=start&&Date.parse(point.date)<=end),[payload.history,start,end]);
  const displayData=calendarWindow?.points??data;
  const valid=displayData.flatMap((point:{date:string;score:number|null})=>typeof point.score==="number"?[{date:point.date,time:Date.parse(point.date),score:point.score}]:[]);
  const axis=buildChartAxisTicks(valid,period);
  const stage=payload.score<25?"극단적 공포":payload.score<45?"공포":payload.score<=55?"중립":payload.score<=75?"탐욕":"극단적 탐욕";
  const prior=payload.history.at(-2)?.score;
  const dayDelta=typeof prior==="number"?payload.score-prior:null;
  const periodTarget=period==="1W"?subtractCalendarDays(payload.observationDate,7):
    subtractCalendarMonths(payload.observationDate,period==="1M"?1:period==="3M"?3:period==="6M"?6:12);
  let baseline:number|null=null;
  if(periodTarget!==null)for(const point of payload.history){
    if(Date.parse(point.date)>periodTarget)break;
    baseline=point.score;
  }
  const periodDelta=calendarWindow?calendarWindow.periodDelta:baseline===null?null:payload.score-baseline;
  return <FearGreedCardShell
    className="usa-target-card"
    layoutVariant="shared"
    testId={`${payload.market}-fear-greed-panel`}
    marketState="ready"
    busy={false}
    titleLink={false}
    header={{flag:"/flags/us.svg",eyebrow:`${marketTitle} FEAR & GREED INDEX`,title:"미국 시장",description:marketTitle,
      dateLabel:"데이터 기준일",date:dateLabel(payload.observationDate),source:"ZGMINI · MarketParquet"}}
    score={{arrowId:"usa",value:payload.score.toFixed(1),state:stage,caption:"",variant:"hero",dayDelta,periodDelta,
      periodLabel:periodComparisonLabels[period],metaDate:dateLabel(payload.observationDate),comparisonAriaLabel:`${marketName} 공포탐욕 변화량`}}
    period={<MarketPeriodControls<UsaPeriod> activeKey={period} onChange={value=>{if(value!=="1D")onPeriodChange(value);}} ariaLabel={`${marketName} 지수 기간 선택`} includeOneDay disableOneDay/>}
    chart={<div style={{display:"flex",flexDirection:"column",height:"100%",minHeight:0,width:"100%"}}>
      <div className="fg-us-selector-slot">{selector}</div>
      <div style={{flex:1,minHeight:0,width:"100%"}}>
        {comparisonChart??<MarketFearGreedChart
          showExtrema
          onInspectPoint={onInspectPoint}
          axisDateOnly={Boolean(onInspectPoint)}
          showIsolatedPoints
          showLatestPointTouchTooltip
          color={fearGreedStateColor(stage)}
          data={displayData}
          axisTicks={axis.ticks}
          axisLabels={axis.labels}
          latestPoint={calendarWindow?calendarWindow.latestPoint:valid.at(-1)??null}
          timeAxis={calendarWindow?.timeAxis}
          retentionSegments={calendarWindow?.retentionSegments as import('../../market-fear-greed-chart').MarketRetentionSegment[]|undefined}
          calendarAxisInspection={Boolean(calendarWindow)}
          instanceKey={payload.market+"-"+period}
          gradientId={`${payload.market}-fg-fill`}
          formatTooltipLabel={cnnUsMultiDayTooltipDate}
        />}
      </div>
    </div>}
    breadth={showBreadth?<PaidUsBreadthR2Panel period={period}/>:undefined}
    footer={{children:<>데이터 출처: MarketParquet</>}}
  />;
}

export default function CnnPanel({ showEducation = false, showBreadth = false }: { showEducation?: boolean; showBreadth?: boolean }) {
  const displayDay=useChartCalendarDay();
  const {payload,loading}=useStoredIndex<IndexPayload>("/api/fear-greed");
  const {payload:nasdaqPayload,error:nasdaqError}=useStoredIndex<EtfPublicPayload>("/api/fear-greed/nasdaq",null,!showEducation);
  const {payload:dowPayload,error:dowError}=useStoredIndex<EtfPublicPayload>("/api/fear-greed/dow",null,!showEducation);
  const {payload:russellPayload,error:russellError}=useStoredIndex<EtfPublicPayload>("/api/fear-greed/russell",null,!showEducation);
  const [selectedMarkets,setSelectedMarkets]=useState<SelectedUsMarket[]>(["usa"]);
  const [mobileMarketLayout,setMobileMarketLayout]=useState(false);
  useEffect(()=>{const mq=window.matchMedia("(max-width:959px)");const sync=()=>setMobileMarketLayout(mq.matches&&!showEducation);sync();mq.addEventListener("change",sync);return ()=>mq.removeEventListener("change",sync);},[showEducation]);
  const nasdaqReady=nasdaqError===null&&nasdaqPayload?.status==="READY"&&nasdaqPayload.market==="nasdaq"&&(nasdaqPayload.revision==="NASDAQ_ETF_FG_R2"||nasdaqPayload.revision==="NASDAQ_ETF_FG_GF_R1");
  const dowReady=dowError===null&&dowPayload?.status==="READY"&&dowPayload.market==="dow"&&(dowPayload.revision==="DOW_ETF_FG_R1"||dowPayload.revision==="DOW_ETF_FG_GF_R1");
  const russellReady=russellError===null&&russellPayload?.status==="READY"&&russellPayload.market==="russell"&&(russellPayload.revision==="RUSSELL_ETF_FG_R1"||russellPayload.revision==="RUSSELL_ETF_FG_GF_R1");
  const availableMarkets=selectedMarkets.filter(market=>market==="usa"||(market==="nasdaq"&&nasdaqReady)||(market==="dow"&&dowReady)||(market==="russell"&&russellReady));
  const activeMarkets:readonly SelectedUsMarket[]=showEducation?["usa"]:mobileMarketLayout?["usa",...availableMarkets.filter(id=>id!=="usa")]:availableMarkets.length===0?["usa"]:availableMarkets;
  const activeMarket=activeMarkets.includes("usa")?"usa":activeMarkets.includes("nasdaq")?"nasdaq":activeMarkets.includes("dow")?"dow":"russell";
  const comparison=activeMarkets.length!==1;
  const [selectedPeriod, setSelectedPeriod] = useState<UsaPeriod>(DEFAULT_MARKET_PERIOD);
  const inspectionScope=activeMarkets.join(",")+":"+selectedPeriod;
  // Each chart scope owns an isolated stream. Only the selector subscribes.
  const inspectionStore=useMemo(()=>createChartInspectionStore(),[inspectionScope]);
  const onInspectPoint=inspectionStore.publish;
  const inspectedPoint=useSyncExternalStore(inspectionStore.subscribe,inspectionStore.getSnapshot,inspectionStore.getServerSnapshot);
  const changePeriod=(period:UsaPeriod)=>{onInspectPoint(null);setSelectedPeriod(period);};
  // In 1D the chart always uses actual CNN source observations in 1-minute buckets.
  // Verified PC checks remain stored separately; they are not 1-minute candles.
  // A selected period is displayed only with its verified detailed archive.
  // Keep a separate last-good archive per period so switching back never
  // flashes an incomplete daily-only curve before the GET finishes.
  const [archiveByPeriod,setArchiveByPeriod]=useState<Partial<Record<UsaPeriod,{
    points:ObservedScorePoint[];checkedPoints:CheckedScorePoint[];receivedAt:number
  }>>>({});
  const archived=archiveByPeriod[selectedPeriod]??null;
  const [archiveDelayedPeriod,setArchiveDelayedPeriod]=useState<UsaPeriod|null>(null);
  useEffect(()=>{
    // Reuse the stored-reader scheduler: one in-flight GET, 60s cadence,
    // visibility/focus refresh, bounded timeout, and abort on period change.
    let live=true;
    const stop=startStoredRefresh(async (signal:AbortSignal)=>{
      // Timeout is a delayed read; effect cleanup is not an error.
      const markDelayed=()=>{if(live)setArchiveDelayedPeriod(selectedPeriod);};
      signal.addEventListener('abort',markDelayed,{once:true});
      try{
        const response=await fetch(`/api/fear-greed/observations?period=${selectedPeriod}`,{cache:'no-store',signal});
        const data=(response.ok?await response.json():null) as {status?:string;period?:string;points?:ObservedScorePoint[];checkedPoints?:CheckedScorePoint[]} | null;
        if(!live||signal.aborted)return;
        if(data?.status!=="READY"||data.period!==selectedPeriod||!Array.isArray(data.points)){
          setArchiveDelayedPeriod(selectedPeriod);
          return;
        }
        const points=data.points;
        const checkedPoints=Array.isArray(data.checkedPoints)?data.checkedPoints:[];
        setArchiveByPeriod(previous=>{
          const saved=previous[selectedPeriod];
          // Identical 60-second readbacks must not restart the chart animation
          // or move its points. A genuinely new observedAt still replaces it.
          if(saved&&saved.points.length===points.length
            &&saved.points.every((point,index)=>point.observedAt===points[index].observedAt&&point.score===points[index].score)
            &&saved.checkedPoints.length===checkedPoints.length
            &&saved.checkedPoints.every((point,index)=>point.checkedAt===checkedPoints[index].checkedAt
              &&point.sourceObservedAt===checkedPoints[index].sourceObservedAt
              &&point.score===checkedPoints[index].score))return previous;
          return {...previous,[selectedPeriod]:{points,checkedPoints,receivedAt:Date.now()}};
        });
        setArchiveDelayedPeriod(null);
      }catch{
        // Do not erase the last verified archive on a transient read failure.
        // A superseded request may not change the newly selected period.
        if(live&&!signal.aborted)markDelayed();
      }finally{
        signal.removeEventListener('abort',markDelayed);
      }
    });
    return ()=>{live=false;stop();};
  },[selectedPeriod]);


  const score = typeof payload?.score === "number" && Number.isFinite(payload.score) ? payload.score : null;
  const allHistory = useMemo(() => normalizeHistory(payload?.history), [payload?.history]);
  const inspectionIndexes=useMemo(()=>({
    usa:marketInspectionDateIndex(allHistory),
    nasdaq:marketInspectionDateIndex(nasdaqReady?nasdaqPayload.history:[]),
    dow:marketInspectionDateIndex(dowReady?dowPayload.history:[]),
    russell:marketInspectionDateIndex(russellReady?russellPayload.history:[]),
  }),[allHistory,nasdaqReady,nasdaqPayload,dowReady,dowPayload,russellReady,russellPayload]);
  const observedSidecarReady = payload?.observedHistoryVersion === CNN_OBSERVED_HISTORY_VERSION;
  const allIntraday = useMemo(() => observedSidecarReady
    ? normalizeHistory((payload?.intradayObservations ?? []).map(point=>({timestamp:point.observedAt,score:point.score})))
    : [], [observedSidecarReady,payload?.intradayObservations]);
  // After two real successful PC feed checks, the 1D/long-term chart uses their checkedAt time.
  // CNN sourceObservedAt stays separate and is never invented or rewritten.
  const archiveHistory=useMemo(()=>{
    if(!archived)return [];
    // Keep every authentic CNN point even when the PC verifies it twice.
    // On equal timestamps, a stored source observation wins over a PC check.
    const checks=archived.checkedPoints.length>=2
      ? normalizeHistory(archived.checkedPoints.map(point=>({timestamp:point.checkedAt,score:point.score})))
      : [];
    const observations=normalizeHistory(archived.points.map(point=>({timestamp:point.observedAt,score:point.score})));
    const byTime=new Map([...checks,...observations].map(point=>[point.date,point]));
    return [...byTime.values()].sort((a,b)=>a.time-b.time);
  },[archived,selectedPeriod]);
  // Archive is an addition to existing real daily closes, not a replacement.
  // When an intraday date exists, use its real individual points instead of
  // drawing a second daily point on top. Unrecorded dates keep CNN daily data.
  const combinedObserved=useMemo(()=>{
    const byTime=new Map([...archiveHistory,...allIntraday].map(point=>[point.date,point]));
    return [...byTime.values()].sort((a,b)=>a.time-b.time);
  },[archiveHistory,allIntraday]);
  const history = useMemo(() => {
    if (selectedPeriod === "1D") {
      // Genuine CNN source timestamps from the last 24 hours only; PC
      // checkedAt times and previous-day daily closes are never inserted.
      const anchor=Date.parse(payload?.observedAt??'');
      if(!Number.isFinite(anchor))return [];
      const archive=normalizeHistory((archived?.points??[]).map(point=>({timestamp:point.observedAt,score:point.score})));
      const byTime=new Map([...archive,...allIntraday].map(point=>[point.date,point]));
      return [...byTime.values()].filter(point=>cnnNyObservationDay(point.date)!==null
        &&point.time>=anchor-86400000&&point.time<=anchor)
        .sort((a,b)=>a.time-b.time);
    }
    // Long ranges use the existing CNN daily closes only.
    if (selectedPeriod === "6M" || selectedPeriod === "1Y") {
      const selected = getMarketPeriodConfig(selectedPeriod);
      const end = allHistory.at(-1)?.time;
      return end === undefined ? [] : allHistory.filter(point => point.time >= end - selected.days * 86400000 && point.time <= end);
    }
    const selected = getMarketPeriodConfig(selectedPeriod);
    // Real source observations or verified checks may post after the daily close.
    // The latest actual timestamp determines the chart end, not PC checks alone.
    const dailyEnd=allHistory.at(-1)?.time;
    const observedEnd=combinedObserved.at(-1)?.time;
    const end=observedEnd===undefined?dailyEnd:dailyEnd===undefined?observedEnd:Math.max(dailyEnd,observedEnd);
    const start = end===undefined?null:end-selected.days*86400000;
    const maxTime=end??Number.POSITIVE_INFINITY;
    const daily = start===null?allHistory:allHistory.filter(point=>point.time>=start&&point.time<=maxTime);
    if(combinedObserved.length<2)return daily;
    const actual = start===null?combinedObserved:combinedObserved.filter(point=>point.time>=start&&point.time<=maxTime);
    const observedDays=new Set(actual.map(point=>point.date.slice(0,10)));
    return [...daily.filter(point=>!observedDays.has(point.date.slice(0,10))),...actual]
      .sort((a,b)=>a.time-b.time);
  }, [allHistory, allIntraday, archiveHistory, combinedObserved, selectedPeriod, archived, observedSidecarReady, payload?.observedAt, payload?.intradayObservations]);


  // CNN's previous_close is the authoritative baseline for a live score.
  // The most recent chart point can equal today's score.
  const previousClose = payload?.previous?.close;
  const dayBaseline =
    typeof previousClose === "number" &&
    Number.isFinite(previousClose) &&
    previousClose >= 0 &&
    previousClose <= 100
      ? previousClose
      : null;
  const periodBaseline = useMemo(() => {
    if (selectedPeriod === "1D") return history.length>=2 ? history[0].score : null;
    const targetTime =
      selectedPeriod === "1W"
        ? subtractCalendarDays(payload?.observedAt, 7)
        : selectedPeriod === "1M"
          ? subtractCalendarMonths(payload?.observedAt, 1)
          : selectedPeriod === "3M"
            ? subtractCalendarMonths(payload?.observedAt, 3)
            : selectedPeriod === "6M"
              ? subtractCalendarMonths(payload?.observedAt, 6)
              : subtractCalendarMonths(payload?.observedAt, 12);

    return historicalBaseline(allHistory, targetTime);
  }, [allHistory, history, payload?.observedAt, selectedPeriod]);

  // U11 Data Honesty:
  // Day change uses CNN's previous close; period changes use verified history.
  // Missing baselines remain unavailable rather than becoming fabricated zeroes.
  const dayDelta = score !== null && dayBaseline !== null ? score - dayBaseline : null;
  const periodDelta = score !== null && periodBaseline !== null ? score - periodBaseline : null;
  const observedAt=payload?.observedAt;
  const extrema52Week = useMemo(() => {
    const observedTime = Date.parse(observedAt ?? "");
    if (!Number.isFinite(observedTime)) return null;
    const windowStart = observedTime - 364 * 86400000;
    const historyInWindow = allHistory.filter((point) => point.time >= windowStart && point.time <= observedTime);
    // Do not label a partial history as the full 52-week high or low.
    if (historyInWindow.length < 180 || allHistory[0]?.time > windowStart + 7 * 86400000 || historyInWindow.at(-1)!.time < observedTime - 7 * 86400000) return null;
    const points = [...historyInWindow];
    if (score !== null && observedAt) points.push({ date: observedAt, time: observedTime, score });
    let highest = points[0];
    let lowest = points[0];
    for (const point of points) {
      if (point.score >= highest.score) highest = point;
      if (point.score <= lowest.score) lowest = point;
    }
    return { highest, lowest };
  }, [allHistory, observedAt, score]);
  const fixedPeriodChanges = useMemo(() => {
    const reference = observedAt;
    const periods = [
      { label: "1주", target: subtractCalendarDays(reference, 7) },
      { label: "1개월", target: subtractCalendarMonths(reference, 1) },
      { label: "3개월", target: subtractCalendarMonths(reference, 3) },
      { label: "6개월", target: subtractCalendarMonths(reference, 6) },
      { label: "1년", target: subtractCalendarMonths(reference, 12) },
    ];
    return periods.map(({ label, target }) => {
      const baseline = historicalBaseline(allHistory, target);
      return { label, delta: score !== null && baseline !== null ? score - baseline : null };
    });
  }, [allHistory, observedAt, score]);
  const minuteMode=selectedPeriod==='1D';
  const minuteHistory=useMemo(()=>{
    if(!minuteMode||!observedAt)return null;
    const points=[...(archived?.points??[]),
      ...allIntraday.map(point=>({observedAt:point.date,score:point.score}))];
    const observedTime=Date.parse(observedAt);
    const now=Math.max(Number.isFinite(observedTime)?observedTime:0,archived?.receivedAt??0);
    return aggregateCnnIntraday(points,{currentObservedAt:observedAt,minutes:1,now,windowMinutes:1440});
  },[minuteMode,observedAt,archived,allIntraday]);
  // Long periods keep their entire calendar window with more than one genuine
  // source point per day when available. Check timestamps are never chart input.
  const periodChart=useMemo(()=>{
    if(selectedPeriod==='1D')return null;
    const observedPoints=[...(archived?.points??[]),
      ...(observedSidecarReady?(payload?.intradayObservations??[]):[])];
    return buildCnnPeriodChart({period:selectedPeriod,days:getMarketPeriodConfig(selectedPeriod).days,
      observedPoints,dailyPoints:allHistory});
  },[selectedPeriod,archived,observedSidecarReady,payload?.intradayObservations,allHistory]);
  const chartData=minuteMode?(minuteHistory?.connectedLinePoints??[]):(periodChart??history);
  const realChartPoints=useMemo(()=>chartData.flatMap(point=>typeof point.score==='number'?[{date:point.date,time:point.time,score:point.score}]:[]),[chartData]);
  const observedRanges = useMemo(() => {
    if (!observedSidecarReady || selectedPeriod === "1D") return [];
    // Keep the existing short-period range suppression. Use rendered chart
    // keys, not the separate history/baseline projection, for all range lines.
    const displayIntraday=selectedPeriod!=="6M"&&selectedPeriod!=="1Y"&&combinedObserved.length>=2;
    const observedDays=new Set(displayIntraday?combinedObserved.map(point=>point.date.slice(0,10)):[]);
    return projectCnnObservedRanges(realChartPoints,payload?.dailyObservedRanges??[],observedDays);
  }, [observedSidecarReady,payload?.dailyObservedRanges,realChartPoints,selectedPeriod,combinedObserved]);
  const latestHistoryPoint = realChartPoints.at(-1) ?? null;
  const chartAxis = useMemo(
    () => buildChartAxisTicks(realChartPoints, selectedPeriod),
    [realChartPoints, selectedPeriod],
  );

  const stage = label(payload?.rating);
  const status = payload?.status === "verified" && score !== null ? "검증된 CNN 원본" : "원본 확인 필요";
  const currentPeriodLabel = periodComparisonLabels[selectedPeriod];
  // U11 Data Honesty: interpretation is always derived from the verified
  // score/rating and verified comparison baselines. No upstream insight text is trusted.
  const marketInsight = buildMarketInsight({
    stage,
    score,
    dayDelta,
    periodDelta,
    periodLabel: currentPeriodLabel,
    loading,
  });

  const componentMap = new Map((payload?.components ?? []).map((component) => [component.id, component]));
  const verifiedComponentCount = componentDefinitions.filter((item) => componentMap.has(item.id)).length;
  const componentScores = componentDefinitions.flatMap((item) => {
    const component = componentMap.get(item.id);
    return component ? [component.score] : [];
  });
  const componentScoreSum = componentScores.length === componentDefinitions.length
    ? componentScores.reduce((sum, value) => sum + value, 0)
    : null;
  const componentScoreAverage = componentScoreSum === null
    ? null
    : componentScoreSum / componentDefinitions.length;

  // R2 reuses the already-fetched CNN payload; no new API request or scoring rule.
  const factorRows:FactorR2[]=componentDefinitions.map(definition=>{
    const component=componentMap.get(definition.id);
    const hasScore=component&&Number.isFinite(component.score)&&component.score>=0&&component.score<=100;
    const hasRaw=component&&Number.isFinite(component.rawValue);
    return {id:definition.id,name:definition.title,metric:definition.metricLabel,
      score:hasScore?component.score:null,
      raw:hasRaw?componentValue(definition.id,component.rawValue):null,
      reference:definition.referenceLabel&&component&&typeof component.referenceValue==="number"&&Number.isFinite(component.referenceValue)
        ?`${definition.referenceLabel}: ${componentValue(definition.id,component.referenceValue!)}`:null,
      state:hasScore?component.rating:"미확인",
      observedAt:component?.rawObservedAt??null,
      meaning:definition.meaning,
      direction:`공포 방향: ${definition.fearDirection} · 탐욕 방향: ${definition.greedDirection}`,
    };
  });

  const chartStatus=archiveDelayedPeriod===selectedPeriod?"이력 갱신 지연":minuteMode?"CNN 원본 기준 최근 24시간":null;
  const toggleMarket=(market:SelectedUsMarket)=>{
    if(mobileMarketLayout&&market==="usa")return;
    onInspectPoint(null);
    setSelectedMarkets(previous=>{
      const next=new Set(previous.filter(id=>id==="usa"||(id==="nasdaq"&&nasdaqReady)||(id==="dow"&&dowReady)||(id==="russell"&&russellReady)));
      if(mobileMarketLayout||next.size===0)next.add("usa");
      if(next.has(market)){
        if(next.size===1)return previous;
        next.delete(market);
      }else next.add(market);
      return [...next];
    });
    if(market!=="usa"&&!activeMarkets.includes(market)&&selectedPeriod==="1D")setSelectedPeriod(DEFAULT_MARKET_PERIOD);
  };
  const comparisonSeries=markets.filter(item=>activeMarkets.some(id=>id===item.id)).map(item=>({id:item.id,name:item.label,color:item.color}));
  const comparisonRows=new Map<string,{date:string;usa?:number|null;nasdaq?:number|null;dow?:number|null;russell?:number|null}>();
  if(comparison){
    // Include only selected markets and actual observations, never forward-fill.
    for(const [id,history] of [["usa",allHistory],["nasdaq",nasdaqPayload?.history??[]],["dow",dowPayload?.history??[]],["russell",russellPayload?.history??[]]] as const){
      if(!activeMarkets.includes(id))continue;
      for(const point of history){
        const date=point.date.slice(0,10);
        comparisonRows.set(date,{...comparisonRows.get(date),date,[id]:point.score});
      }
    }
  }
  const latestScores={usa:loading?null:score,nasdaq:nasdaqReady?nasdaqPayload.score:null,dow:dowReady?dowPayload.score:null,russell:russellReady?russellPayload.score:null};
  const scoresAtPoint=(point:ChartInspectionPoint)=>inspectedMarketScores(inspectionIndexes,point,comparison?null:activeMarket,comparison?comparisonRows.get(point.date):undefined);
  const inspectedScore=inspectedPoint&&!showEducation?scoresAtPoint(inspectedPoint)[activeMarket]:null;
  const hoverScore=typeof inspectedScore==='number'&&Number.isFinite(inspectedScore)?inspectedScore:null;
  const hoverStage=hoverScore===null?null:hoverScore<25?'극단적 공포':hoverScore<45?'공포':hoverScore<=55?'중립':hoverScore<=75?'탐욕':'극단적 탐욕';
  const selector=!showEducation?<UsMarketSelector active={activeMarkets} nasdaqReady={nasdaqReady} dowReady={dowReady} russellReady={russellReady} scores={latestScores} inspectionStore={inspectionStore} scoresAtPoint={scoresAtPoint} onChange={toggleMarket} statusText={activeMarket==="usa"?chartStatus:null}/>:null;
  const dailyPeriod=selectedPeriod==="1D"?DEFAULT_MARKET_PERIOD:selectedPeriod;
  const etfOnlyComparison=comparison&&activeMarkets.every(id=>id!=="usa");
  const calendarInputs=etfOnlyComparison?activeMarkets.map(id=>{
    const current=id==="nasdaq"&&nasdaqReady?nasdaqPayload:id==="dow"&&dowReady?dowPayload:id==="russell"&&russellReady?russellPayload:null;
    if(!current)return null;
    const window=etfMarketCalendarDisplayWindow(current,displayDay??current.observationDate,dailyPeriod);
    return window?{id,window}:null;
  }):[];
  const validInputs=calendarInputs.filter((item):item is NonNullable<typeof item>=>item!==null);
  const calendarComparison=etfOnlyComparison&&validInputs.length===activeMarkets.length?composeMarketCalendarWindows(validInputs):null;
  // A partial or mismatched ETF calendar cannot be reinterpreted as complete history.
  const overlayRows=etfOnlyComparison?calendarComparison?.rows??[]:[...comparisonRows.values()];
  const unifiedComparison=mobileMarketLayout&&comparison&&activeMarkets.includes('usa');
  const comparisonLines=unifiedComparison?comparisonSeries.filter(item=>item.id!=='usa').map(item=>({id:item.id,color:item.color,values:new Map([...comparisonRows].map(([date,row])=>[date,row[item.id as 'nasdaq'|'dow'|'russell']??null]))})):undefined;
  const overlay=comparison&&!unifiedComparison?<Suspense fallback={<div className="cnn-history-chart-hitbox"/>}><SectorSentimentChart data={overlayRows} series={comparisonSeries} embeddedDays={getMarketPeriodConfig(dailyPeriod).days} calendarTimeAxis={calendarComparison?.timeAxis} calendarRetentionBySeries={calendarComparison?.retentionBySeries} onInspectPoint={onInspectPoint}/></Suspense>:null;
  const etfPayload=activeMarket==="nasdaq"&&nasdaqReady?nasdaqPayload:activeMarket==="dow"&&dowReady?dowPayload:activeMarket==="russell"&&russellReady?russellPayload:null;
  // Stable gauge: USA when selected; otherwise Nasdaq, Dow, then Russell.
  if(etfPayload)return <EtfMarketView payload={etfPayload} period={dailyPeriod} onPeriodChange={changePeriod} selector=<div className="fg-us-selector-slot">{selector}</div> showBreadth={showBreadth} comparisonChart={overlay} onInspectPoint={onInspectPoint}/>;

  return <>
    <FearGreedCardShell
      className="usa-target-card"
      layoutVariant="shared"
      testId="cnn-reference-panel"
      marketState={loading ? "loading" : score === null ? "unavailable" : realChartPoints.length > 1 ? "ready" : "empty"}
      busy={loading}
      showHeaderDate={showEducation}
      titleLink={!showEducation}
      header={{
        flag: "/flags/us.svg",
        eyebrow: "CNN FEAR & GREED INDEX",
        title: "미국 시장",
        description: "S&P 500 · NASDAQ",
        dateLabel: "데이터 기준일",
        date: dateLabel(payload?.observedAt),
        source: loading ? "확인 중" : archiveDelayedPeriod===selectedPeriod ? `${status} · 이력 갱신 지연` : status,
        rightContent: <MarketCardInsight text={marketInsight}/>,
      }}
      score={{arrowId:"usa",
        value: hoverScore!==null?hoverScore.toFixed(1):loading || score === null ? "—" : cnnDisplayScore(score)??"—",
        state: hoverStage??(loading ? "확인 중" : stage),
        caption: "",
        variant: "hero",
        dayDelta,
        periodDelta,
        periodLabel: currentPeriodLabel,
        metaDate: showEducation ? undefined : dateLabel(payload?.observedAt),
        inlineDayDelta: showEducation,
        dashboardDayBadge: showBreadth && !showEducation && !loading,
      }}
      scoreAside={showEducation ? <div className="usa-score-stats" aria-label="CNN 공포탐욕 52주 최고 최저와 기간별 점수 변동">
        <div className="usa-score-extremes">
          {([
            { label: "52주 최고", point: extrema52Week?.highest ?? null, tone: "high" },
            { label: "52주 최저", point: extrema52Week?.lowest ?? null, tone: "low" },
          ]).map(({ label: statLabel, point, tone }) => <div className={`usa-score-stat is-${tone}`} key={tone}>
            <span className="usa-score-stat-label">{statLabel}</span>
            <strong className="usa-score-stat-value">{point ? point.score.toFixed(1) : "—"}</strong>
            {point ? <time className="usa-score-stat-date" dateTime={point.date}>{formatStatDate(point.date)}</time> : <small className="usa-score-stat-date">—</small>}
          </div>)}
        </div>
        <div className="usa-score-changes">
          {fixedPeriodChanges.map(({ label: statLabel, delta }) => {
            const direction = delta === null || Math.abs(delta) < 0.05 ? "neutral" : delta > 0 ? "positive" : "negative";
            return <div className={`usa-score-stat is-${direction}`} key={statLabel}>
              <span className="usa-score-stat-label">{statLabel}</span>
              <strong className="usa-score-stat-value">{formatStatDelta(delta)}{direction === "positive" ? <small aria-hidden="true">▲</small> : direction === "negative" ? <small aria-hidden="true">▼</small> : null}</strong>
            </div>;
          })}
        </div>
      </div> : undefined}
      period={<MarketPeriodControls
        activeKey={selectedPeriod}
        onChange={changePeriod}
        ariaLabel="CNN 지수 기간 선택"
        disableOneDay={activeMarkets.some(market=>market!=="usa")}
        includeOneDay
      />}
      chart={<div style={{display:"flex",flexDirection:"column",height:"100%",minHeight:0,width:"100%"}}>
        {/* Reuse the original 18px status row. Never stack a second row above the chart. */}
        <div className="fg-us-selector-slot">{selector??<small role="status" style={{display:"block",height:18,lineHeight:"18px",flexShrink:0,whiteSpace:"nowrap"}}>{chartStatus}</small>}</div>
        <div style={{flex:1,minHeight:0,width:"100%"}} data-cnn-intraday-mode={minuteMode?1:"period"} data-cnn-bucket-count={minuteHistory?.buckets.length} data-cnn-period-point-count={periodChart?.length}>
        {comparison&&!unifiedComparison?overlay:!archived?<div className="cnn-chart-empty" role="status"
          data-cnn-archive-state={archiveDelayedPeriod===selectedPeriod?'delayed':'loading'}>
          {archiveDelayedPeriod===selectedPeriod?'상세 이력 확인 지연':'상세 이력 불러오는 중'}
        </div>:<MarketFearGreedChart
        comparisonLines={comparisonLines}
        showExtrema={!unifiedComparison&&(showEducation?!minuteMode:true)}
        onInspectPoint={showEducation?undefined:onInspectPoint}
        axisDateOnly={!showEducation&&selectedPeriod!=="1D"}
        showIsolatedPoints={realChartPoints.length===1}
        hideLatestPointMarker={minuteMode&&realChartPoints.length>1}
        showLatestPointTouchTooltip
        color={fearGreedStateColor(loading?'확인 중':stage)}
        data={chartData}
        axisTicks={chartAxis.ticks}
        axisLabels={chartAxis.labels}
        observedRanges={observedRanges}
        latestPoint={latestHistoryPoint}
        instanceKey={selectedPeriod}
        gradientId="cnn-fill"
        formatTooltipLabel={selectedPeriod==="1D"
          ? (value:string)=>intradayLabel(value)
          : selectedPeriod==="1W"||selectedPeriod==="1M"
            ? (value:string)=>value.includes('T')?intradayLabel(value):cnnUsMultiDayTooltipDate(value)
            : cnnUsMultiDayTooltipDate}
        emptyLabel={minuteMode?"최근 24시간 CNN 원본 관측 없음":"이력 없음"}
      />}</div></div>}
      breadth={showBreadth && !showEducation ? <PaidUsBreadthR2Panel period={selectedPeriod}/> : undefined}
      detailHref={showEducation ? undefined : "/fear-greed/usa/"}
      footer={{
        href: "https://www.cnn.com/markets/fear-and-greed",
        label: showEducation ? "CNN 원문 보기" : "자세히",
        ariaLabel: "CNN Fear & Greed 원본 페이지 열기",
        children: showEducation ? <>데이터 출처: CNN</> : <a href="https://www.cnn.com/markets/fear-and-greed" aria-label="CNN Fear & Greed 출처 열기" style={{color:"inherit",textDecoration:"none"}}>데이터 출처</a>,
      }}
    />

    {showEducation ? <FactorAnalysisR2 market="usa" factors={factorRows} source="CNN Business"
      observedAt={payload?.observedAt} sourceNote="원시값과 환산점수의 기준·갱신 시각이 다를 수 있습니다. 확인되지 않은 값은 0으로 대체하지 않습니다."/> : null}
    {showEducation ? <details className="fg-r2-extended"><summary>7개 구성요소의 원시값·비교 기준·산출 원리 자세히 보기</summary><section className="cnn-education-panel" aria-labelledby="cnn-education-title">
      <header className="cnn-education-header">
        <div>
          <p className="cnn-eyebrow">LEARN THE 7 COMPONENTS</p>
          <h2 id="cnn-education-title">공포·탐욕지수를 숫자로 이해하기</h2>
          <p>종합점수만 보지 않고, 어떤 시장 데이터가 공포와 탐욕을 만들었는지 7개 구성요소로 확인합니다.</p>
        </div>
        <div className="cnn-education-status" aria-label="검증된 구성요소 수">
          <strong>{loading ? "—" : `${verifiedComponentCount}/7`}</strong>
          <span>현재 확인된 구성요소</span>
        </div>
      </header>

      <div className="cnn-method-strip">
        <div><strong>원시값</strong><span>실제 시장에서 관측된 숫자</span></div>
        <b aria-hidden="true">→</b>
        <div><strong>기준과 비교</strong><span>평균·상대 강도·정상 변동폭 확인</span></div>
        <b aria-hidden="true">→</b>
        <div><strong>0~100 정규화</strong><span>낮을수록 공포 · 높을수록 탐욕</span></div>
      </div>

      <div className="cnn-composite-formula" aria-label="CNN 공포탐욕 구성점수 평균과 현재 종합점수 비교">
        <div>
          <span>7개 구성점수 합</span>
          <strong>{componentScoreSum === null ? "—" : componentScoreSum.toFixed(1)}</strong>
        </div>
        <b aria-hidden="true">÷ 7</b>
        <div>
          <span>구성요소 단순평균</span>
          <strong>{componentScoreAverage === null ? "—" : componentScoreAverage.toFixed(1)}</strong>
        </div>
        <b aria-hidden="true">↔</b>
        <div className="is-total">
          <span>CNN 현재 종합점수</span>
          <strong>{score === null ? "—" : score.toFixed(1)}</strong>
        </div>
      </div>
      <p className="cnn-composite-caption">
        7개 구성요소는 동일 비중으로 반영됩니다. 다만 각 구성요소와 CNN 종합점수의 갱신 시각이 서로 다를 수 있어, 화면에 보이는 7개 현재값의 단순평균과 종합점수가 소수점 단위에서 다를 수 있습니다. 이 페이지의 현재 종합점수는 CNN이 제공한 종합값을 우선 표시합니다.
      </p>

      <p className="cnn-scale-note"><strong>중요:</strong> 원시값의 방향과 CNN 환산점수는 같은 척도가 아닙니다. 예를 들어 주식이 채권보다 강하거나 S&P 500이 이동평균 위에 있어도, 최근 상대 범위에서 약하면 CNN 점수는 공포로 나올 수 있습니다.</p>

      <div className="cnn-score-guide" aria-label="CNN 공포탐욕 점수 해석 구간">
        {scoreGuide.map((item) => <span key={item.range}><b>{item.range}</b><small>{item.label}</small></span>)}
      </div>

      <section className="cnn-component-overview" aria-labelledby="cnn-component-overview-title">
        <div className="cnn-component-overview-head">
          <div>
            <p className="cnn-eyebrow">CURRENT COMPONENT SNAPSHOT</p>
            <h2 id="cnn-component-overview-title">7개 구성요소 한눈에 보기</h2>
          </div>
          <span>원시값 → CNN 환산점수 → 상태 순서로 읽으세요.</span>
        </div>
        <div className="cnn-component-overview-list" role="list">
          {componentDefinitions.map((definition, index) => {
            const component = componentMap.get(definition.id);
            const overviewTone = component?.rating.includes("공포")
              ? "fear"
              : component?.rating.includes("탐욕")
                ? "greed"
                : "neutral";
            return <div className="cnn-component-overview-row" data-tone={overviewTone} role="listitem" key={definition.id}>
              <div className="cnn-component-overview-name">
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{definition.title}</strong>
              </div>
              <div className="cnn-component-overview-value">
                <small>현재 원시값</small>
                <strong>{component ? componentValue(definition.id, component.rawValue) : "—"}</strong>
              </div>
              <div className="cnn-component-overview-score">
                <small>CNN 점수</small>
                <strong>{component ? component.score.toFixed(1) : "—"}</strong>
              </div>
              <div className="cnn-component-overview-rating">
                <small>현재 상태</small>
                <strong>{component?.rating ?? "확인 필요"}</strong>
              </div>
            </div>;
          })}
        </div>
      </section>

      <div className="cnn-component-education-grid">
        {componentDefinitions.map((definition, index) => {
          const component = componentMap.get(definition.id);
          const referenceGap = component?.referenceValue && component.referenceValue !== 0
            ? ((component.rawValue / component.referenceValue) - 1) * 100
            : null;
          const tone = component?.rating.includes("공포")
            ? "fear"
            : component?.rating.includes("탐욕")
              ? "greed"
              : "neutral";

          return <article className="cnn-education-card" key={definition.id} data-tone={tone} data-layout={index === componentDefinitions.length - 1 ? "wide" : "standard"}>
            <div className="cnn-education-card-head">
              <span className="cnn-component-number">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h2>{definition.title}</h2>
                <p>{definition.question}</p>
              </div>
              <span className="cnn-component-rating">{component?.rating ?? "확인 필요"}</span>
            </div>

            <p className="cnn-component-meaning">{definition.meaning}</p>

            <div className="cnn-component-metrics">
              <div>
                <span>{definition.metricLabel}</span>
                <strong>{component ? componentValue(definition.id, component.rawValue) : "—"}</strong>
              </div>
              {definition.referenceLabel ? <div>
                <span>{definition.referenceLabel}</span>
                <strong>{component?.referenceValue !== undefined ? componentValue(definition.id, component.referenceValue) : "—"}</strong>
              </div> : null}
              {definition.referenceLabel ? <div>
                <span>기준 대비</span>
                <strong>{referenceGap === null ? "—" : signedPercent(referenceGap)}</strong>
              </div> : null}
              <div className="cnn-component-score">
                <span>CNN 정규화 점수</span>
                <strong>{component ? `${component.score.toFixed(1)} / 100` : "—"}</strong>
              </div>
            </div>

            <div className="cnn-component-scorebar" aria-label={component ? `${definition.title} CNN 정규화 점수 ${component.score.toFixed(1)}점` : `${definition.title} 점수 확인 필요`}>
              <div className="cnn-component-scorebar-track">
                {component ? <i style={{ left: `${component.score}%` }} aria-hidden="true"/> : null}
              </div>
              <div className="cnn-component-scorebar-ticks" aria-hidden="true">
                <span>0</span><span>25</span><span>45</span><span>55</span><span>75</span><span>100</span>
              </div>
            </div>

            <div className="cnn-component-direction" aria-label={`${definition.title} 해석 방향`}>
              <span><b>공포 방향</b>{definition.fearDirection}</span>
              <span><b>탐욕 방향</b>{definition.greedDirection}</span>
            </div>

            <div className="cnn-component-reading-grid">
              <div className="cnn-component-reading is-raw">
                <strong>원시값 해석</strong>
                <p>{rawValueReading(definition.id, component, referenceGap)}</p>
              </div>
              <div className="cnn-component-reading is-score">
                <strong>CNN 환산점수</strong>
                <p>{normalizedReading(component)}</p>
                <small>{component ? `원시값 기준일 ${dateLabel(component.rawObservedAt)}` : "임의 수치로 대체하지 않습니다."}</small>
              </div>
            </div>
          </article>;
        })}
      </div>

      <aside className="cnn-education-note">
        <strong>숫자를 읽는 핵심</strong>
        <p>원시값의 절대 숫자만으로 매수·매도를 판단하지 않습니다. 각 구성요소가 자신의 기준에서 얼마나 벗어났는지를 정규화한 CNN 점수와 함께 읽습니다.</p>
      </aside>

      <Link className="cnn-return-cta" href="/">← 메인 대시보드로 돌아가기</Link>
    </section></details> : null}
  </>;
}
