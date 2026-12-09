'use client';

import Link from 'next/link';
import {useMemo, useState} from 'react';
import type {HistoryData, HistorySeries, SupplementalData} from './company-financial-history';
import {historyFiscalPeriod} from '../../lib/company-history-display.mjs';

export type SnapshotOverviewMetrics = Readonly<{
  revenue: number | null;
  operatingIncome: number | null;
  parentIncome: number | null;
  consolidatedIncome: number | null;
  basicEps: number | null;
  assets: number | null;
  liabilities: number | null;
  parentEquity: number | null;
  totalEquity: number | null;
  cash: number | null;
  operatingCashFlow: number | null;
  shares: number | null;
  sharesPeriod: string | null;
}>;

type Props = Readonly<{
  name: string;
  ticker: string;
  form: string;
  periodEnd: string;
  source: string | null;
  fallback: SnapshotOverviewMetrics;
  history: HistoryData | null;
  supplemental: SupplementalData | null;
}>;

type UnitMode = 'compact' | 'raw';
type SeriesKey = 'revenue' | 'operatingIncome' | 'researchDevelopment';

type QuarterRow = {
  end: string;
  label: string;
  revenue: number | null;
  operatingIncome: number | null;
  parentIncome: number | null;
  consolidatedIncome: number | null;
  basicEps: number | null;
  operatingCashFlow: number | null;
  researchDevelopment: number | null;
  stockCompensation: number | null;
  capitalExpenditure: number | null;
  assets: number | null;
  liabilities: number | null;
  parentEquity: number | null;
  currentAssets: number | null;
  currentLiabilities: number | null;
  cash: number | null;
};


function quarterNumber(end: string, history:HistoryData|null): number|null {
  return historyFiscalPeriod(history,end)?.quarter??null;
}

function quarterLabel(end: string, history:HistoryData|null): string {
  const p=historyFiscalPeriod(history,end);return p?`${String(p.fiscalYear).slice(2)}Q${p.quarter}`:end;
}

function quarterTitle(end: string, history:HistoryData|null): string {
  const p=historyFiscalPeriod(history,end);return p?`${p.fiscalYear}년 ${p.quarter}분기`:end;
}

function formatCompactUsd(val: number, forcePlus = false): string {
  const sign = val < 0 ? '-' : forcePlus && val > 0 ? '+' : '';
  const abs = Math.abs(val);
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toLocaleString('en-US')}`;
}

function formatRawUsd(val: number, forcePlus = false): string {
  const sign = val < 0 ? '-' : forcePlus && val > 0 ? '+' : '';
  return `${sign}${Math.abs(val).toLocaleString('en-US')} USD`;
}

function formatMoney(val: number | null, mode: UnitMode, forcePlus = false): string {
  if (val === null || !Number.isFinite(val)) return '-';
  return mode === 'compact' ? formatCompactUsd(val, forcePlus) : formatRawUsd(val, forcePlus);
}

function formatShares(val: number | null, mode: UnitMode): string {
  if (val === null || !Number.isFinite(val)) return '-';
  return mode === 'compact' ? `${(val / 1e6).toFixed(1)}M주` : `${val.toLocaleString('en-US')}주`;
}

function formatEps(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '-';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}${Math.abs(val).toFixed(2)} USD`;
}

function findYearAgoRow(rows: QuarterRow[],target:QuarterRow,history:HistoryData|null):QuarterRow|null {
 const f=historyFiscalPeriod(history,target.end);if(!f)return null;
 const matches=rows.filter(r=>{const p=historyFiscalPeriod(history,r.end);return p&&p.fiscalYear===f.fiscalYear-1&&p.quarter===f.quarter;});
 return matches.length===1?matches[0]:null;
}

type YoyDisplay = {text: string; tone: 'pos' | 'neg' | 'neutral'};

function computeYoy(
  curr: number | null,
  prev: number | null,
  mode: 'standard' | 'cashflow' = 'standard',
): YoyDisplay {
  if (curr === null || prev === null || !Number.isFinite(curr) || !Number.isFinite(prev)) {
    return {text: '-', tone: 'neutral'};
  }
  if (prev < 0 && curr >= 0) return {text: '흑자전환', tone: 'pos'};
  if (prev > 0 && curr < 0) return {text: '적자전환', tone: 'neg'};
  if (prev < 0 && curr < 0) {
    if (curr < prev) return {text: mode === 'cashflow' ? '유출 확대' : '적자 확대', tone: 'neg'};
    if (curr > prev) return {text: mode === 'cashflow' ? '유출 축소' : '적자 축소', tone: 'pos'};
    return {text: '0.0%', tone: 'neutral'};
  }
  if (prev === 0) return {text: '-', tone: 'neutral'};
  const pct = ((curr - prev) / Math.abs(prev)) * 100;
  return {
    text: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`,
    tone: pct > 0 ? 'pos' : pct < 0 ? 'neg' : 'neutral',
  };
}

function buildQuarterRows(
  history: HistoryData | null,
  supplemental: SupplementalData | null,
): QuarterRow[] {
  if (!history?.series?.length) return [];

  const suppValid = Boolean(
    supplemental &&
      history.anchor?.accession &&
      history.anchor.accession === supplemental.anchor.accession &&
      history.anchor.periodEnd === supplemental.anchor.periodEnd &&
      history.anchor.filed === supplemental.anchor.filed,
  );

  const byId = new Map<string, HistorySeries>(history.series.map((s) => [s.id, s]));
  const suppById = new Map(
    suppValid && supplemental ? supplemental.series.map((s) => [s.id, s.points]) : [],
  );

  const revSeries = byId.get('revenue');
  const ends = [...new Set((revSeries?.quarterly ?? []).map((p) => p.end))].sort();
  if (!ends.length) return [];

  const getQuarterVal = (id: string, end: string): number | null => {
    const pt = byId.get(id)?.quarterly?.find((p) => p.end === end);
    return typeof pt?.value === 'number' ? pt.value : null;
  };

  const getBalanceVal = (id: string, end: string): number | null => {
    const pt = byId.get(id)?.points?.find((p) => p.end === end);
    return typeof pt?.value === 'number' ? pt.value : null;
  };

  const getSuppQuarterVal = (id: string, end: string): number | null => {
    const pts = suppById.get(id);
    if (!pts) return null;
    const expectedStart = historyFiscalPeriod(history,end)?.quarterStart;
    if(!expectedStart)return null;
    const exact = pts.find((p) => p.end === end && p.start === expectedStart && typeof p.value === 'number');
    return typeof exact?.value === 'number' ? exact.value : null;
  };

  const getSuppYtdOrQuarterVal = (id: string, end: string): number | null => {
    const pts = suppById.get(id);
    if (!pts) return null;
    const ytd = pts.find(
      (p) => p.end === end && p.start === historyFiscalPeriod(history,end)?.fyStart && typeof p.value === 'number',
    );
    if (typeof ytd?.value === 'number') return ytd.value;
    return getSuppQuarterVal(id, end);
  };

  const getSuppBalanceVal = (id: string, end: string): number | null => {
    const pts = suppById.get(id);
    if (!pts) return null;
    const pt = pts.find((p) => p.end === end && typeof p.value === 'number');
    return typeof pt?.value === 'number' ? pt.value : null;
  };

  return ends.map((end) => ({
    end,
    label: quarterLabel(end,history),
    revenue: getQuarterVal('revenue', end),
    operatingIncome: getQuarterVal('operatingIncome', end),
    parentIncome: getQuarterVal('parentIncome', end),
    consolidatedIncome: getQuarterVal('consolidatedIncome', end),
    basicEps: getQuarterVal('basicEps', end),
    operatingCashFlow: getQuarterVal('operatingCashFlow', end),
    researchDevelopment: getSuppQuarterVal('researchDevelopment', end),
    stockCompensation: getSuppYtdOrQuarterVal('stockCompensation', end),
    capitalExpenditure: getSuppYtdOrQuarterVal('capitalExpenditure', end),
    assets: getBalanceVal('assets', end),
    liabilities: getBalanceVal('liabilities', end),
    parentEquity: getBalanceVal('parentEquity', end),
    currentAssets: getSuppBalanceVal('currentAssets', end),
    currentLiabilities: getSuppBalanceVal('currentLiabilities', end),
    cash: getBalanceVal('cash', end),
  }));
}

export default function CompanyOverview({
  name,
  ticker,
  form,
  periodEnd,
  source,
  fallback,
  history,
  supplemental,
}: Props) {
  const [unitMode, setUnitMode] = useState<UnitMode>('compact');
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({
    revenue: true,
    operatingIncome: true,
    researchDevelopment: true,
  });

  const quarters = useMemo(() => buildQuarterRows(history, supplemental), [history, supplemental]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const chartQuarters = useMemo(() => quarters.slice(-9), [quarters]);
  const activeIdx =
    selectedIndex !== null && selectedIndex >= 0 && selectedIndex < chartQuarters.length
      ? selectedIndex
      : Math.max(0, chartQuarters.length - 1);

  const latestRow = chartQuarters.at(-1) ?? null;
  const prevRow = chartQuarters.length >= 2 ? chartQuarters.at(-2) ?? null : null;
  const yoyRow = latestRow ? findYearAgoRow(quarters, latestRow,history) : null;

  const hasRdData = chartQuarters.some((q) => q.researchDevelopment !== null);

  const headlineRevenue = latestRow?.revenue ?? fallback.revenue;
  const headlinePeriod = latestRow?.end ?? periodEnd;
  const headlineQoq =
    headlineRevenue !== null && prevRow?.revenue && latestRow && Date.parse(historyFiscalPeriod(history,latestRow.end)?.quarterStart??'')-Date.parse(prevRow.end)===86400000
      ? ((headlineRevenue - prevRow.revenue) / Math.abs(prevRow.revenue)) * 100
      : null;
  const headlineYoy =
    headlineRevenue !== null && yoyRow?.revenue
      ? ((headlineRevenue - yoyRow.revenue) / Math.abs(yoyRow.revenue)) * 100
      : null;

  const railOpIncome = latestRow?.operatingIncome ?? fallback.operatingIncome;
  const railRd3m = latestRow?.researchDevelopment ?? null;
  const railParentIncome = latestRow?.parentIncome ?? fallback.parentIncome;
  const railEps = latestRow?.basicEps ?? fallback.basicEps;
  const railCash = latestRow?.cash ?? fallback.cash;
  const railCurrentAssets = latestRow?.currentAssets ?? null;
  const railCurrentLiabilities = latestRow?.currentLiabilities ?? null;
  const railCurrentRatio =
    railCurrentAssets !== null && railCurrentLiabilities
      ? railCurrentAssets / railCurrentLiabilities
      : null;
  const railAssets = latestRow?.assets ?? fallback.assets;
  const railLiabilities = latestRow?.liabilities ?? fallback.liabilities;
  const railTotalEquity =
    railAssets !== null && railLiabilities !== null
      ? railAssets - railLiabilities
      : fallback.totalEquity;

  const equityPct =
    railAssets && railTotalEquity !== null ? (railTotalEquity / railAssets) * 100 : null;
  const debtPct =
    railAssets && railLiabilities !== null ? (railLiabilities / railAssets) * 100 : null;
  const liquidityTotal =
    railCurrentAssets !== null && railCurrentLiabilities !== null
      ? railCurrentAssets + railCurrentLiabilities
      : null;
  const currentAssetWidth =
    liquidityTotal && railCurrentAssets !== null ? (railCurrentAssets / liquidityTotal) * 100 : 0;

  const scaleMax = Math.max(
    1,
    Math.abs(headlineRevenue ?? 0),
    Math.abs(railRd3m ?? 0),
    Math.abs(railOpIncome ?? 0),
    Math.abs(railParentIncome ?? 0),
  );

  // Sparkline coordinates for revenue curve
  const sparkPoints = chartQuarters.filter((q) => q.revenue !== null);
  const sparkCoords = useMemo(() => {
    if (sparkPoints.length < 2) return [];
    const W = 180;
    const H = 56;
    const padX = 6;
    const padY = 8;
    const maxVal = Math.max(1, ...sparkPoints.map((p) => p.revenue ?? 0));
    return sparkPoints.map((p, i) => {
      const x = padX + (i / (sparkPoints.length - 1)) * (W - padX * 2);
      const y = padY + (1 - Math.max(0, p.revenue ?? 0) / maxVal) * (H - padY * 2);
      return [x, y] as const;
    });
  }, [sparkPoints]);

  // Unified chart geometry
  const W = 680;
  const H = 260;
  const pad = {top: 24, right: 16, bottom: 34, left: 56};
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const activeVals = [0];
  for (const q of chartQuarters) {
    if (visible.revenue && q.revenue !== null) activeVals.push(q.revenue / 1e6);
    if (visible.operatingIncome && q.operatingIncome !== null) activeVals.push(q.operatingIncome / 1e6);
    if (visible.researchDevelopment && hasRdData && q.researchDevelopment !== null) {
      activeVals.push(q.researchDevelopment / 1e6);
    }
  }
  const rawMax = Math.max(...activeVals);
  const rawMin = Math.min(...activeVals);
  const yMax = rawMax > 0 ? rawMax * 1.15 : 0;
  const yMin = rawMin < 0 ? rawMin * 1.12 : 0;
  const ySpan = yMax - yMin || 1;
  const toY = (v: number) => pad.top + ((yMax - v) / ySpan) * plotH;
  const zeroY = toY(0);
  const ticks = [0];
  if (yMax > 10) ticks.push(Math.round(rawMax));
  if (yMin < -10) ticks.push(Math.round(rawMin), Math.round(rawMin * 0.5));

  const slotW = chartQuarters.length ? plotW / chartQuarters.length : plotW;
  const showRevBars = visible.revenue;
  const showOpBars = visible.operatingIncome;
  const bothBars = showRevBars && showOpBars;
  const barGap = 3;
  const groupedBarW = Math.min(20, Math.max(10, (slotW - 14) / 2));
  const singleBarW = Math.min(30, Math.max(16, slotW * 0.44));
  const barW = bothBars ? groupedBarW : singleBarW;

  const rdLineCoords = chartQuarters.flatMap((q, idx) => {
    if (!visible.researchDevelopment || !hasRdData || q.researchDevelopment === null) return [];
    const cx = pad.left + slotW * idx + slotW / 2;
    return [{cx, y: toY(q.researchDevelopment / 1e6), selected: idx === activeIdx, end: q.end}];
  });

  const selectedQuarter = chartQuarters[activeIdx] ?? null;
  const tableRows = quarters.slice(-4);
  const lastTableCol = tableRows.at(-1) ?? null;

  const toggleSeries = (key: SeriesKey) => {
    setVisible((prev) => {
      const next = {...prev, [key]: !prev[key]};
      const enabledCount =
        Number(next.revenue) +
        Number(next.operatingIncome) +
        Number(hasRdData && next.researchDevelopment);
      return enabledCount === 0 ? prev : next;
    });
  };

  return (
    <div className="zg-ionq-overview">
      {/* Top Utility Strip */}
      <nav aria-label="상단 탐색 및 표시 설정" className="zg-ionq-topbar">
        <div className="zg-ionq-breadcrumb">
          <Link href="/companies/">기업 목록</Link>
          <span aria-hidden="true">/</span>
          <strong>
            {name} ({ticker})
          </strong>
        </div>

        <div className="zg-ionq-top-actions">
          <div role="group" aria-label="금액 표시 단위" className="zg-ionq-unit-toggle">
            <button
              type="button"
              className="zg-ionq-unit-btn"
              aria-pressed={unitMode === 'compact'}
              onClick={() => setUnitMode('compact')}
            >
              축약 (M/B)
            </button>
            <span aria-hidden="true" className="zg-ionq-unit-sep">
              |
            </span>
            <button
              type="button"
              className="zg-ionq-unit-btn"
              aria-pressed={unitMode === 'raw'}
              onClick={() => setUnitMode('raw')}
            >
              원단위 (USD)
            </button>
          </div>

          {source&&<a
            href={source}
            target="_blank"
            rel="noopener noreferrer"
            className="zg-ionq-sec-link"
          >
            SEC {form} 원문 ↗
          </a>}
        </div>
      </nav>

      {/* Open Hero Section */}
      <header className="zg-ionq-hero">
        <div className="zg-ionq-identity">
          <h1>
            {name} <span>{ticker}</span>
          </h1>
          <p className="zg-ionq-subtitle">
            {form} · {periodEnd} 결산
          </p>
        </div>

        <div className="zg-ionq-hero-rev">
          <div className="zg-ionq-hero-metric">
            <div className="zg-ionq-hero-kicker">{quarterTitle(headlinePeriod,history)} 매출</div>
            <div className="zg-ionq-hero-value">{formatMoney(headlineRevenue, unitMode)}</div>
            <div className="zg-ionq-hero-deltas">
              {headlineQoq !== null && (
                <span className={headlineQoq >= 0 ? 'zg-ionq-pos' : 'zg-ionq-neg'}>
                  전분기 {headlineQoq > 0 ? '+' : ''}
                  {headlineQoq.toFixed(1)}%
                </span>
              )}
              {headlineQoq !== null && headlineYoy !== null && (
                <span aria-hidden="true" className="zg-ionq-muted">
                  ·
                </span>
              )}
              {headlineYoy !== null && (
                <span className={headlineYoy >= 0 ? 'zg-ionq-pos' : 'zg-ionq-neg'}>
                  전년 동기 {headlineYoy > 0 ? '+' : ''}
                  {headlineYoy.toFixed(1)}%
                </span>
              )}
            </div>
          </div>

          {sparkCoords.length >= 2 && (
            <div className="zg-ionq-spark-wrap">
              <svg
                className="zg-ionq-spark-svg"
                viewBox="0 0 180 56"
                role="img"
                aria-label="분기별 매출 흐름"
              >
                <defs>
                  <linearGradient id="ionq-hero-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6daed1" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#6daed1" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d={`${sparkCoords
                    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
                    .join(' ')} L${sparkCoords.at(-1)![0].toFixed(1)},54 L${sparkCoords[0][0].toFixed(1)},54 Z`}
                  fill="url(#ionq-hero-area)"
                />
                <path
                  d={sparkCoords
                    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke="#6daed1"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={sparkCoords.at(-1)![0].toFixed(1)}
                  cy={sparkCoords.at(-1)![1].toFixed(1)}
                  r="3.5"
                  fill="#e1f2ff"
                />
              </svg>
              <div className="zg-ionq-spark-range">
                <span>
                  {sparkPoints[0].label} {formatMoney(sparkPoints[0].revenue, 'compact')}
                </span>
                <strong>
                  {sparkPoints.at(-1)!.label} {formatMoney(sparkPoints.at(-1)!.revenue, 'compact')}
                </strong>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Open 4-Col Key Metric Rail */}
      <section aria-label="핵심 재무 요약" className="zg-ionq-rail">
        <div className="zg-ionq-rail-item">
          <div className="zg-ionq-rail-label">
            영업손익 ({quarterLabel(headlinePeriod,history)})
          </div>
          <div
            className={`zg-ionq-rail-val ${
              railOpIncome !== null && railOpIncome >= 0 ? 'zg-ionq-pos' : 'zg-ionq-neg'
            }`}
          >
            {formatMoney(railOpIncome, unitMode, true)}
          </div>
          <div className="zg-ionq-rail-sub">
            {railRd3m !== null
              ? `연구개발비 ${formatMoney(railRd3m, unitMode)} 포함`
              : `${quarterTitle(headlinePeriod,history)} 공시 기준`}
          </div>
        </div>

        <div className="zg-ionq-rail-item">
          <div className="zg-ionq-rail-label">
            지배기업 순이익 ({quarterLabel(headlinePeriod,history)})
          </div>
          <div
            className={`zg-ionq-rail-val ${
              railParentIncome !== null && railParentIncome >= 0 ? 'zg-ionq-pos' : 'zg-ionq-neg'
            }`}
          >
            {formatMoney(railParentIncome, unitMode, true)}
          </div>
          <div className="zg-ionq-rail-sub">
            기본 주당순이익 {railEps !== null ? `${railEps.toFixed(2)} USD/주` : '-'}
          </div>
        </div>

        <div className="zg-ionq-rail-item">
          <div className="zg-ionq-rail-label">현금 및 단기 유동성</div>
          <div className="zg-ionq-rail-val">{formatMoney(railCash, unitMode)}</div>
          <div className="zg-ionq-rail-sub">
            {railCurrentAssets !== null && railCurrentRatio !== null
              ? `유동자산 ${formatMoney(railCurrentAssets, unitMode)} · 유동비율 ${railCurrentRatio.toFixed(2)}배`
              : `${periodEnd} 결산 시점`}
          </div>
        </div>

        <div className="zg-ionq-rail-item">
          <div className="zg-ionq-rail-label">연결 총자본 · 발행주식</div>
          <div className="zg-ionq-rail-val">{formatMoney(railTotalEquity, unitMode)}</div>
          <div className="zg-ionq-rail-sub">
            <span className="zg-ionq-sky">{formatShares(fallback.shares, unitMode)}</span>
            {fallback.sharesPeriod ? ` (${fallback.sharesPeriod.slice(5)} 표지 기준)` : ''}
          </div>
        </div>
      </section>

      {/* 12-Col Visual Stage (Unified Grouped-Bar Chart + Structural Snapshot) */}
      {chartQuarters.length > 0 && (
        <section aria-label="실적 추이 및 재무 구조" className="zg-ionq-stage">
          <div className="zg-ionq-panel zg-ionq-stage-chart">
            <div className="zg-ionq-panel-head">
              <h2>
                분기별 매출 · 영업손익{hasRdData ? ' · 연구개발비' : ''}
              </h2>

              <div className="zg-ionq-legend">
                <button
                  type="button"
                  className="zg-ionq-legend-btn"
                  aria-pressed={visible.revenue}
                  onClick={() => toggleSeries('revenue')}
                >
                  <span className="zg-ionq-swatch-sq" style={{backgroundColor: '#6daed1'}} />
                  <span>매출</span>
                </button>
                <button
                  type="button"
                  className="zg-ionq-legend-btn"
                  aria-pressed={visible.operatingIncome}
                  onClick={() => toggleSeries('operatingIncome')}
                >
                  <span
                    className="zg-ionq-swatch-sq"
                    style={{
                      background:
                        railOpIncome !== null && railOpIncome >= 0 ? '#10b981' : '#f87171',
                    }}
                  />
                  <span>영업손익</span>
                </button>
                {hasRdData && (
                  <button
                    type="button"
                    className="zg-ionq-legend-btn"
                    aria-pressed={visible.researchDevelopment}
                    onClick={() => toggleSeries('researchDevelopment')}
                  >
                    <span className="zg-ionq-swatch-dot" style={{backgroundColor: '#f5b942'}} />
                    <span>연구개발비</span>
                  </button>
                )}
              </div>
            </div>

            {selectedQuarter && (
              <div className="zg-ionq-readout">
                <div className="zg-ionq-readout-q">
                  <strong>{selectedQuarter.label}</strong>
                  <span>{selectedQuarter.end}</span>
                </div>
                <div className="zg-ionq-readout-vals">
                  <span>
                    매출{' '}
                    <strong className="zg-ionq-sky">
                      {formatMoney(selectedQuarter.revenue, unitMode)}
                    </strong>
                  </span>
                  <span>
                    영업손익{' '}
                    <strong
                      className={
                        selectedQuarter.operatingIncome !== null &&
                        selectedQuarter.operatingIncome >= 0
                          ? 'zg-ionq-pos'
                          : 'zg-ionq-neg'
                      }
                    >
                      {formatMoney(selectedQuarter.operatingIncome, unitMode, true)}
                    </strong>
                  </span>
                  {hasRdData && (
                    <span>
                      연구개발비{' '}
                      <strong className="zg-ionq-amber">
                        {formatMoney(selectedQuarter.researchDevelopment, unitMode)}
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            )}

            <svg
              className="zg-ionq-svg"
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label="분기별 매출 영업손익 연구개발비 통합 차트"
            >
              <defs>
                <linearGradient id="zg-rev-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6daed1" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#1749b5" stopOpacity="0.55" />
                </linearGradient>
                <linearGradient id="zg-op-pos-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#86efac" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.6" />
                </linearGradient>
                <linearGradient id="zg-op-neg-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f87171" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#f87171" stopOpacity="0.92" />
                </linearGradient>
              </defs>

              {ticks.map((tv) => {
                const y = toY(tv);
                const isZero = tv === 0;
                return (
                  <g key={tv}>
                    <line
                      x1={pad.left}
                      y1={y.toFixed(1)}
                      x2={W - pad.right}
                      y2={y.toFixed(1)}
                      stroke={isZero ? '#98b2c4' : '#6daed1'}
                      strokeOpacity={isZero ? '0.5' : '0.12'}
                      strokeDasharray={isZero ? undefined : '3 4'}
                      strokeWidth="1"
                    />
                    <text
                      x={pad.left - 10}
                      y={(y + 4).toFixed(1)}
                      textAnchor="end"
                      fill="#98b2c4"
                      fontSize="12"
                      style={{fontVariantNumeric: 'tabular-nums'}}
                    >
                      {tv === 0 ? '0' : `${tv}M`}
                    </text>
                  </g>
                );
              })}

              {chartQuarters.map((q, idx) => {
                const cx = pad.left + slotW * idx + slotW / 2;
                const selected = idx === activeIdx;
                const revX = bothBars ? cx - barW - barGap / 2 : cx - barW / 2;
                const opX = bothBars ? cx + barGap / 2 : cx - barW / 2;
                const revCx = revX + barW / 2;
                const opCx = opX + barW / 2;

                const revM = q.revenue !== null ? q.revenue / 1e6 : null;
                const opM = q.operatingIncome !== null ? q.operatingIncome / 1e6 : null;

                return (
                  <g
                    key={q.end}
                    className="zg-ionq-bar-group"
                    tabIndex={0}
                    role="button"
                    aria-label={`${q.label} 분기 선택`}
                    onClick={() => setSelectedIndex(idx)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedIndex(idx);
                      }
                    }}
                  >
                    <rect
                      x={(cx - slotW / 2 + 2).toFixed(1)}
                      y={pad.top}
                      width={(slotW - 4).toFixed(1)}
                      height={plotH}
                      rx="6"
                      fill={selected ? 'rgba(109,174,209,0.08)' : 'transparent'}
                    />

                    {showRevBars && revM !== null && (
                      <>
                        <rect
                          x={revX.toFixed(1)}
                          y={(revM >= 0 ? toY(revM) : zeroY).toFixed(1)}
                          width={barW.toFixed(1)}
                          height={Math.max(3, Math.abs(toY(revM) - zeroY)).toFixed(1)}
                          rx="3"
                          fill={revM >= 0 ? 'url(#zg-rev-grad)' : 'url(#zg-op-neg-grad)'}
                          fillOpacity={selected ? '1' : '0.7'}
                        />
                        {selected && (
                          <text
                            x={revCx.toFixed(1)}
                            y={(revM >= 0
                              ? Math.max(14, toY(revM) - 7)
                              : Math.min(H - pad.bottom - 3, toY(revM) + 15)
                            ).toFixed(1)}
                            textAnchor="middle"
                            fill="#e1f2ff"
                            fontWeight="700"
                            fontSize="12"
                            style={{fontVariantNumeric: 'tabular-nums'}}
                          >
                            {revM >= 0 ? '+' : ''}
                            {revM.toFixed(1)}
                          </text>
                        )}
                      </>
                    )}

                    {showOpBars && opM !== null && (
                      <>
                        <rect
                          x={opX.toFixed(1)}
                          y={(opM >= 0 ? toY(opM) : zeroY).toFixed(1)}
                          width={barW.toFixed(1)}
                          height={Math.max(3, Math.abs(toY(opM) - zeroY)).toFixed(1)}
                          rx="3"
                          fill={opM >= 0 ? 'url(#zg-op-pos-grad)' : 'url(#zg-op-neg-grad)'}
                          fillOpacity={selected ? '1' : '0.68'}
                        />
                        {selected && (
                          <text
                            x={opCx.toFixed(1)}
                            y={(opM >= 0
                              ? Math.max(14, toY(opM) - 7)
                              : Math.min(H - pad.bottom - 3, toY(opM) + 15)
                            ).toFixed(1)}
                            textAnchor="middle"
                            fill={opM >= 0 ? '#86efac' : '#f87171'}
                            fontWeight="700"
                            fontSize="12"
                            style={{fontVariantNumeric: 'tabular-nums'}}
                          >
                            {opM >= 0 ? '+' : ''}
                            {opM.toFixed(1)}
                          </text>
                        )}
                      </>
                    )}

                    <text
                      x={cx.toFixed(1)}
                      y={H - 10}
                      textAnchor="middle"
                      fill={selected ? '#f8fafc' : '#98b2c4'}
                      fontWeight={selected ? '700' : '400'}
                      fontSize="12"
                    >
                      {q.label}
                    </text>
                  </g>
                );
              })}

              {rdLineCoords.length > 1 && (
                <g pointerEvents="none">
                  <path
                    d={rdLineCoords
                      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.cx.toFixed(1)},${pt.y.toFixed(1)}`)
                      .join(' ')}
                    fill="none"
                    stroke="#f5b942"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {rdLineCoords.map((pt) => (
                    <circle
                      key={pt.end}
                      cx={pt.cx.toFixed(1)}
                      cy={pt.y.toFixed(1)}
                      r={pt.selected ? '4.5' : '2.8'}
                      fill={pt.selected ? '#f5b942' : '#0a2033'}
                      stroke="#f5b942"
                      strokeWidth="1.8"
                    />
                  ))}
                </g>
              )}
            </svg>
          </div>

          {/* Right 5 Cols: Structure & Scale Snapshot */}
          <div className="zg-ionq-panel zg-ionq-stage-struct">
            <div className="zg-ionq-bars-block">
              <div className="zg-ionq-panel-head">
                <h2>{quarterNumber(headlinePeriod,history)===null?headlinePeriod:quarterNumber(headlinePeriod,history)+'분기'} 손익 · 투자 규모</h2>
                <span>{headlinePeriod}</span>
              </div>

              <div className="zg-ionq-bar-row">
                <div className="zg-ionq-bar-top">
                  <span className="zg-ionq-muted">매출</span>
                  <strong className="zg-ionq-sky">{formatMoney(headlineRevenue, unitMode)}</strong>
                </div>
                <div className="zg-ionq-bar-track">
                  <div
                    style={{
                      width: `${Math.min(100, (Math.abs(headlineRevenue ?? 0) / scaleMax) * 100)}%`,
                      backgroundColor: '#6daed1',
                      borderRadius: '9999px',
                    }}
                  />
                </div>
              </div>

              {railRd3m !== null && (
                <div className="zg-ionq-bar-row">
                  <div className="zg-ionq-bar-top">
                    <span className="zg-ionq-muted">연구개발비 (3개월)</span>
                    <strong className="zg-ionq-body">{formatMoney(railRd3m, unitMode)}</strong>
                  </div>
                  <div className="zg-ionq-bar-track">
                    <div
                      style={{
                        width: `${Math.min(100, (Math.abs(railRd3m) / scaleMax) * 100)}%`,
                        backgroundColor: '#2463eb',
                        borderRadius: '9999px',
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="zg-ionq-bar-row">
                <div className="zg-ionq-bar-top">
                  <span className="zg-ionq-muted">영업손익</span>
                  <strong
                    className={
                      railOpIncome !== null && railOpIncome >= 0 ? 'zg-ionq-pos' : 'zg-ionq-neg'
                    }
                  >
                    {formatMoney(railOpIncome, unitMode, true)}
                  </strong>
                </div>
                <div className="zg-ionq-bar-track">
                  <div
                    style={{
                      width: `${Math.min(100, (Math.abs(railOpIncome ?? 0) / scaleMax) * 100)}%`,
                      backgroundColor:
                        railOpIncome !== null && railOpIncome >= 0 ? '#10b981' : '#f87171',
                      borderRadius: '9999px',
                    }}
                  />
                </div>
              </div>

              <div className="zg-ionq-bar-row">
                <div className="zg-ionq-bar-top">
                  <span className="zg-ionq-muted">지배기업 순이익</span>
                  <strong
                    className={
                      railParentIncome !== null && railParentIncome >= 0
                        ? 'zg-ionq-pos'
                        : 'zg-ionq-neg'
                    }
                  >
                    {formatMoney(railParentIncome, unitMode, true)}
                  </strong>
                </div>
                <div className="zg-ionq-bar-track">
                  <div
                    style={{
                      width: `${Math.min(100, (Math.abs(railParentIncome ?? 0) / scaleMax) * 100)}%`,
                      backgroundColor:
                        railParentIncome !== null && railParentIncome >= 0 ? '#10b981' : '#f87171',
                      borderRadius: '9999px',
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="zg-ionq-struct-split">
              {equityPct !== null && debtPct !== null && (
                <div className="zg-ionq-bar-row">
                  <div className="zg-ionq-bar-top">
                    <span className="zg-ionq-muted">
                      자본 · 부채 비중 (총자산 {formatMoney(railAssets, 'compact')})
                    </span>
                    <strong className="zg-ionq-sky">
                      {equityPct.toFixed(1)}% / {debtPct.toFixed(1)}%
                    </strong>
                  </div>
                  <div className="zg-ionq-bar-track zg-ionq-bar-track-lg">
                    <div style={{width: `${Math.max(0, equityPct)}%`, backgroundColor: '#6daed1'}} />
                    <div style={{width: `${Math.max(0, debtPct)}%`, backgroundColor: '#f5b942'}} />
                  </div>
                  <div className="zg-ionq-bar-sub">
                    <span>
                      자본 <strong>{formatMoney(railTotalEquity, unitMode)}</strong>
                    </span>
                    <span>
                      부채 <strong>{formatMoney(railLiabilities, unitMode)}</strong>
                    </span>
                  </div>
                </div>
              )}

              {railCurrentAssets !== null &&
                railCurrentLiabilities !== null &&
                railCurrentRatio !== null && (
                  <div className="zg-ionq-bar-row">
                    <div className="zg-ionq-bar-top">
                      <span className="zg-ionq-muted">단기 유동자산 / 유동부채</span>
                      <strong className="zg-ionq-pos">{railCurrentRatio.toFixed(2)}배</strong>
                    </div>
                    <div className="zg-ionq-bar-track zg-ionq-bar-track-lg">
                      <div style={{width: `${currentAssetWidth}%`, backgroundColor: '#10b981'}} />
                      <div
                        style={{
                          width: `${100 - currentAssetWidth}%`,
                          backgroundColor: '#3d627a',
                        }}
                      />
                    </div>
                    <div className="zg-ionq-bar-sub">
                      <span>
                        유동자산 <strong>{formatMoney(railCurrentAssets, unitMode)}</strong>
                      </span>
                      <span>
                        유동부채 <strong>{formatMoney(railCurrentLiabilities, unitMode)}</strong>
                      </span>
                    </div>
                  </div>
                )}
            </div>
          </div>
        </section>
      )}

      {/* Multi-Quarter Growth Comparison Tables */}
      {tableRows.length >= 2 && lastTableCol && (
        <section aria-label="분기별 재무 추이 표" className="zg-ionq-tables">
          {/* Table 1: Income & Cash Flow */}
          <div className="zg-ionq-table-block">
            <div className="zg-ionq-table-head">
              <h2>실적 · 현금흐름 분기 추이</h2>
              <span>각 분기 공시 기준 · 누적 항목은 연초~해당분기 누적</span>
            </div>
            <div className="zg-ionq-table-wrap zg-ionq-scroll">
              <table className="zg-ionq-table">
                <thead>
                  <tr>
                    <th>항목</th>
                    {tableRows.map((col, i) => (
                      <th key={col.end} className={i === tableRows.length - 1 ? 'is-latest' : ''}>
                        {col.label}
                      </th>
                    ))}
                    <th>전년 동기</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    {
                      label: '매출',
                      get: (r: QuarterRow) => r.revenue,
                      kind: 'money' as const,
                      latestClass: 'zg-ionq-sky zg-ionq-strong',
                      yoyMode: 'standard' as const,
                    },
                    {
                      label: '영업손익',
                      get: (r: QuarterRow) => r.operatingIncome,
                      kind: 'moneyPlus' as const,
                      latestClass: (v: number | null) =>
                        v !== null && v >= 0 ? 'zg-ionq-pos' : 'zg-ionq-neg',
                      yoyMode: 'standard' as const,
                    },
                    {
                      label: '지배기업 귀속 순이익',
                      get: (r: QuarterRow) => r.parentIncome,
                      kind: 'moneyPlus' as const,
                      latestClass: (v: number | null) =>
                        v !== null && v >= 0 ? 'zg-ionq-pos' : 'zg-ionq-neg',
                      yoyMode: 'standard' as const,
                    },
                    {
                      label: '연결 순이익',
                      get: (r: QuarterRow) => r.consolidatedIncome,
                      kind: 'moneyPlus' as const,
                      latestClass: (v: number | null) =>
                        v !== null && v >= 0 ? 'zg-ionq-pos' : 'zg-ionq-neg',
                      yoyMode: 'standard' as const,
                    },
                    {
                      label: '기본 주당순이익 (EPS)',
                      get: (r: QuarterRow) => r.basicEps,
                      kind: 'eps' as const,
                      latestClass: 'zg-ionq-strong',
                      yoyMode: 'standard' as const,
                    },
                    ...(hasRdData
                      ? [
                          {
                            label: '연구개발비 (3개월)',
                            get: (r: QuarterRow) => r.researchDevelopment,
                            kind: 'money' as const,
                            latestClass: 'zg-ionq-body',
                            yoyMode: 'standard' as const,
                          },
                        ]
                      : []),
                    {
                      label: '영업현금흐름 (3개월)',
                      get: (r: QuarterRow) => r.operatingCashFlow,
                      kind: 'moneyPlus' as const,
                      latestClass: (v: number | null) =>
                        v !== null && v >= 0 ? 'zg-ionq-pos' : 'zg-ionq-neg',
                      yoyMode: 'cashflow' as const,
                    },
                    ...(tableRows.some((r) => r.stockCompensation !== null)
                      ? [
                          {
                            label: '주식보상비용 · 누적',
                            get: (r: QuarterRow) => r.stockCompensation,
                            kind: 'money' as const,
                            latestClass: 'zg-ionq-body',
                            yoyMode: 'standard' as const,
                          },
                        ]
                      : []),
                    ...(tableRows.some((r) => r.capitalExpenditure !== null)
                      ? [
                          {
                            label: '설비투자 (CapEx) · 누적',
                            get: (r: QuarterRow) => r.capitalExpenditure,
                            kind: 'money' as const,
                            latestClass: 'zg-ionq-body',
                            yoyMode: 'standard' as const,
                          },
                        ]
                      : []),
                  ].map((spec) => {
                    const lastVal = spec.get(lastTableCol);
                    const yoyTarget = findYearAgoRow(quarters, lastTableCol,history);
                    const yoy = computeYoy(
                      lastVal,
                      yoyTarget ? spec.get(yoyTarget) : null,
                      spec.yoyMode,
                    );
                    const lastCls =
                      typeof spec.latestClass === 'function'
                        ? spec.latestClass(lastVal)
                        : spec.latestClass;
                    return (
                      <tr key={spec.label}>
                        <td className="zg-ionq-body">{spec.label}</td>
                        {tableRows.map((col, idx) => {
                          const v = spec.get(col);
                          const isLast = idx === tableRows.length - 1;
                          const formatted =
                            spec.kind === 'eps'
                              ? formatEps(v)
                              : formatMoney(v, unitMode, spec.kind === 'moneyPlus');
                          return (
                            <td key={col.end} className={isLast ? lastCls : ''}>
                              {formatted}
                            </td>
                          );
                        })}
                        <td
                          className={
                            yoy.tone === 'pos'
                              ? 'zg-ionq-pos'
                              : yoy.tone === 'neg'
                                ? 'zg-ionq-neg'
                                : ''
                          }
                        >
                          {yoy.text}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 2: Balance Sheet & Shares */}
          <div className="zg-ionq-table-block">
            <div className="zg-ionq-table-head">
              <h2>재무상태 · 발행주식 분기 추이</h2>
              <span>분기말 결산 시점 잔액 기준</span>
            </div>
            <div className="zg-ionq-table-wrap zg-ionq-scroll">
              <table className="zg-ionq-table">
                <thead>
                  <tr>
                    <th>항목</th>
                    {tableRows.map((col, i) => (
                      <th key={col.end} className={i === tableRows.length - 1 ? 'is-latest' : ''}>
                        {col.label}
                      </th>
                    ))}
                    <th>전년 동기</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    {
                      label: '총자산',
                      get: (r: QuarterRow) => r.assets,
                      latestClass: 'zg-ionq-sky zg-ionq-strong',
                    },
                    {
                      label: '총부채',
                      get: (r: QuarterRow) => r.liabilities,
                      latestClass: 'zg-ionq-body',
                    },
                    {
                      label: '지배기업 주주자본',
                      get: (r: QuarterRow) => r.parentEquity,
                      latestClass: 'zg-ionq-body',
                    },
                    ...(tableRows.some((r) => r.currentAssets !== null)
                      ? [
                          {
                            label: '유동자산',
                            get: (r: QuarterRow) => r.currentAssets,
                            latestClass: 'zg-ionq-body',
                          },
                        ]
                      : []),
                    ...(tableRows.some((r) => r.currentLiabilities !== null)
                      ? [
                          {
                            label: '유동부채',
                            get: (r: QuarterRow) => r.currentLiabilities,
                            latestClass: 'zg-ionq-body',
                          },
                        ]
                      : []),
                    {
                      label: '현금 및 현금성 자산',
                      get: (r: QuarterRow) => r.cash,
                      latestClass: 'zg-ionq-strong',
                    },
                  ].map((spec) => {
                    const lastVal = spec.get(lastTableCol);
                    const yoyTarget = findYearAgoRow(quarters, lastTableCol,history);
                    const yoy = computeYoy(lastVal, yoyTarget ? spec.get(yoyTarget) : null);
                    return (
                      <tr key={spec.label}>
                        <td className="zg-ionq-body">{spec.label}</td>
                        {tableRows.map((col, idx) => {
                          const v = spec.get(col);
                          return (
                            <td
                              key={col.end}
                              className={idx === tableRows.length - 1 ? spec.latestClass : ''}
                            >
                              {formatMoney(v, unitMode)}
                            </td>
                          );
                        })}
                        <td
                          className={
                            yoy.tone === 'pos'
                              ? 'zg-ionq-pos'
                              : yoy.tone === 'neg'
                                ? 'zg-ionq-neg'
                                : ''
                          }
                        >
                          {yoy.text}
                        </td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td className="zg-ionq-body">
                      발행주식 수{fallback.sharesPeriod ? ` (${fallback.sharesPeriod} 표지)` : ''}
                    </td>
                    {tableRows.map((col, idx) => (
                      <td
                        key={col.end}
                        className={idx === tableRows.length - 1 ? 'zg-ionq-strong' : ''}
                      >
                        {idx === tableRows.length - 1 ? formatShares(fallback.shares, unitMode) : '-'}
                      </td>
                    ))}
                    <td>-</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
