import { useEffect, useMemo, useRef, useState } from 'react';
import { Gauge } from 'lucide-react';
import {fearGreedStateColor} from '../lib/fear-greed-state-color.mjs';
import {clampedAnimationProgress} from '../lib/animation-progress.mjs';
import {useScoreArrows} from '../components/score-arrow-provider';
import {LiveScoreValue} from '../components/live-score-value';

type ScoreVariant = 'compact' | 'hero';
type ScoreComparisonItem = {label:string;value?:number|null};

const GAUGE_CENTER_X = 110;
const GAUGE_CENTER_Y = 112;

function numericScore(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : null;
}

function gaugePoint(score: number, radius: number) {
  const angle = Math.PI - (score / 100) * Math.PI;
  return {
    x: GAUGE_CENTER_X + Math.cos(angle) * radius,
    y: GAUGE_CENTER_Y - Math.sin(angle) * radius,
  };
}

function gaugeArcPath(start: number, end: number, radius = 84) {
  const from = gaugePoint(start, radius);
  const to = gaugePoint(end, radius);
  return `M ${from.x} ${from.y} A ${radius} ${radius} 0 0 1 ${to.x} ${to.y}`;
}

const CNN_GAUGE_BANDS = [
  { key: 'extreme-fear', start: 0, end: 25, color: '#9f2233' },
  { key: 'fear', start: 25, end: 45, color: '#f2555a' },
  { key: 'neutral', start: 45, end: 55, color: '#9aa8b6' },
  { key: 'greed', start: 55, end: 75, color: '#58c88a' },
  { key: 'extreme-greed', start: 75, end: 100, color: '#15865e' },
] as const;

// Presentation-only dashboard bands; the CNN gauge remains the default for existing risk pages.
const MARKET_SCORE_GAUGE_BANDS = [
  { key: 'market-danger', start: 0, end: 25, color: '#ef4444' },
  { key: 'market-caution', start: 25, end: 40, color: '#f59e0b' },
  { key: 'market-neutral', start: 40, end: 60, color: '#94a3b8' },
  { key: 'market-positive', start: 60, end: 75, color: '#22c55e' },
  { key: 'market-stable', start: 75, end: 100, color: '#10b981' },
] as const;


function formatDelta(value?: number | null) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const rounded = Math.abs(value) < 0.05 ? 0 : value;
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}`;
}

function deltaDirection(value?: number | null) {
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) < 0.05) return 'flat';
  return value > 0 ? 'up' : 'down';
}


function useAnimatedNumber(
  targetValue: number | null | undefined,
  {
    enabled = true,
    duration = 650,
    startFromZero = false,
  }: {
    enabled?: boolean;
    duration?: number;
    startFromZero?: boolean;
  } = {},
) {
  const target = typeof targetValue === 'number' && Number.isFinite(targetValue) ? targetValue : null;
  const [display, setDisplay] = useState<number | null>(null);
  const displayRef = useRef<number | null>(null);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (!enabled || target === null) {
      displayRef.current = target;
      const frame = requestAnimationFrame(() => setDisplay(target));
      return () => cancelAnimationFrame(frame);
    }

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduceMotion) {
      displayRef.current = target;
      hasAnimatedRef.current = true;
      const frame = requestAnimationFrame(() => setDisplay(target));
      return () => cancelAnimationFrame(frame);
    }

    const firstAnimation = !hasAnimatedRef.current;
    const start =
      firstAnimation && startFromZero
        ? 0
        : displayRef.current ?? target;

    hasAnimatedRef.current = true;

    if (Math.abs(target - start) < 0.0001) {
      displayRef.current = target;
      const frame = requestAnimationFrame(() => setDisplay(target));
      return () => cancelAnimationFrame(frame);
    }

    let frame = 0;
    let startedAt: number | null = null;

    const tick = (now: number) => {
      if (startedAt === null) startedAt = now;
      const progress = clampedAnimationProgress(now,startedAt,duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = start + (target - start) * eased;

      displayRef.current = next;
      setDisplay(next);

      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        displayRef.current = target;
        setDisplay(target);
      }
    };

    displayRef.current = start;
    frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [duration, enabled, startFromZero, target]);

  // Important for async-loaded data:
  // on the first render where a verified target appears, render 0 immediately
  // instead of briefly flashing the final value before the effect starts.
  if (enabled && target !== null && display === null && startFromZero) {
    return 0;
  }

  return display ?? target;
}

function ScoreComparisonCell({item}:{item:ScoreComparisonItem}){
  const animated=useAnimatedNumber(item.value,{enabled:true,duration:520,startFromZero:true});
  return <div className={`cnn-score-comparison is-${deltaDirection(animated)}`}>
    <span aria-label={`${item.label} 변화폭`}>{item.label}</span>
    <strong>{formatDelta(animated)}</strong>
  </div>;
}


export function MarketScoreOrb({
  score,
  state,
  caption,
  variant = 'compact',
  dayDelta,
  periodDelta,
  periodLabel,
  metaDate,
  dayLabel = '전일 대비',
  comparisonAriaLabel = 'CNN 공포탐욕 변화량',
  comparisonItems,
  arrowId,
  marketScoreBands = false,
  inlineDayDelta = false,
  mobileInlineDayDelta = false,
  dashboardDayBadge = false,
  startScoreFromZero = true,
}: {
  score: string;
  state: string;
  caption?: string;
  variant?: ScoreVariant;
  dayDelta?: number | null;
  periodDelta?: number | null;
  periodLabel?: string;
  metaDate?: string;
  dayLabel?: string;
  comparisonAriaLabel?: string;
  comparisonItems?: readonly ScoreComparisonItem[];
  arrowId?: string;
  marketScoreBands?: boolean;
  inlineDayDelta?: boolean;
  mobileInlineDayDelta?: boolean;
  dashboardDayBadge?: boolean;
  startScoreFromZero?: boolean;
}) {
  const arrows=useScoreArrows(),showArrows=arrowId?arrows(arrowId,numericScore(score)):false;
  const tone = state.includes('공포') ? 'is-fear' : state.includes('탐욕') ? 'is-greed' : '';
  const stateColor=fearGreedStateColor(state);
  const stateBadgeStyle={color:stateColor,backgroundColor:stateColor+'24',borderColor:stateColor+'80'};
  const ariaLabel = [caption, `${score}점`, state].filter(Boolean).join(' ');
  const targetScore = useMemo(() => numericScore(score), [score]);
  const animatedScore = useAnimatedNumber(targetScore, {
    enabled: variant === 'hero',
    duration: 950,
    startFromZero: startScoreFromZero,
  });
  const animatedDayDelta = useAnimatedNumber(dayDelta, {
    enabled: variant === 'hero',
    duration: 650,
    startFromZero: true,
  });
  const animatedPeriodDelta = useAnimatedNumber(periodDelta, {
    enabled: variant === 'hero',
    duration: 520,
    startFromZero: true,
  });

  const displayScore = animatedScore === null ? score : animatedScore.toFixed(1);
  const [wholeScore, decimalScore = ''] = displayScore.includes('.') ? displayScore.split('.', 2) : [displayScore, ''];
  const showMetaDate = Boolean(metaDate) && comparisonAriaLabel !== '인플레이션 안정성 점수 변화' && !inlineDayDelta;
  const hasComparisonItems=Array.isArray(comparisonItems)&&comparisonItems.length>0;

  const badgeValue = dashboardDayBadge && targetScore !== null && typeof dayDelta === 'number' && Number.isFinite(dayDelta) ? formatDelta(dayDelta) : null;
  const previousBadge = useRef<string | null>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const dialBadgeRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const previous = previousBadge.current;
    previousBadge.current = badgeValue;
    const element = badgeRef.current;
    if (!element || previous === null || badgeValue === null || previous === badgeValue) return;
    element.classList.remove('is-updated');
    void element.offsetWidth;
    element.classList.add('is-updated');
    const timer = setTimeout(() => element.classList.remove('is-updated'), 450);
    return () => { clearTimeout(timer); element.classList.remove('is-updated'); };
  }, [badgeValue]);
  const dialBadgeValue = (arrowId === 'korea' || arrowId === 'usa') && targetScore !== null && typeof dayDelta === 'number' && Number.isFinite(dayDelta) ? formatDelta(dayDelta) : null;
  const previousDialBadge = useRef<string | null>(null);
  useEffect(() => {
    const previous = previousDialBadge.current;
    previousDialBadge.current = dialBadgeValue;
    const element = dialBadgeRef.current;
    if (!element || previous === null || dialBadgeValue === null || previous === dialBadgeValue) return;
    element.classList.remove('is-updated');
    void element.offsetWidth;
    element.classList.add('is-updated');
    const timer = setTimeout(() => element.classList.remove('is-updated'), 450);
    return () => { clearTimeout(timer); element.classList.remove('is-updated'); };
  }, [dialBadgeValue]);

  if (variant === 'hero') {
    const value = animatedScore;
    const marker = value === null ? null : gaugePoint(value, 84);

    const gaugeBands = marketScoreBands ? MARKET_SCORE_GAUGE_BANDS : CNN_GAUGE_BANDS;
    const ticks = (marketScoreBands ? [0, 25, 40, 50, 60, 75, 100] : [0, 25, 45, 50, 55, 75, 100]).map((tick) => ({
      tick,
      inner: gaugePoint(tick, tick === 50 ? 70 : 72),
      outer: gaugePoint(tick, 96),
      label: gaugePoint(tick, 58),
    }));

    return (
      <div className={`cnn-score-orb cnn-score-orb-hero ${tone}`} role="group" aria-live="polite" aria-label={ariaLabel}>
        {(arrowId === 'korea' || arrowId === 'usa') ? <div className="kr-desktop-dial" aria-hidden="true">
          <svg viewBox="0 0 188.8 142">
            {CNN_GAUGE_BANDS.map(b=>{const point=(v:number,r:number)=>{const t=(150+v*2.4)*Math.PI/180;return [94.4+r*Math.cos(t),82+r*Math.sin(t)]};return <path key={b.start} d={`M ${point(b.start===0?0:b.start+.45,74).join(' ')} A 74 74 0 0 1 ${point(b.end===100?100:b.end-.45,74).join(' ')}`} fill="none" stroke={b.color} strokeWidth="8.5"/>})}
            {Array.from(new Set([...Array.from({length:51},(_,i)=>i*2),...CNN_GAUGE_BANDS.map(b=>b.start),100])).sort((a,b)=>a-b).map(v=>{const t=(150+v*2.4)*Math.PI/180,major=v===100||CNN_GAUGE_BANDS.some(b=>b.start===v);return <g key={v}><line x1={94.4+Math.cos(t)*65} y1={82+Math.sin(t)*65} x2={94.4+Math.cos(t)*(major?57:62)} y2={82+Math.sin(t)*(major?57:62)} stroke={major?"#94a3b8":"#3e596d"} strokeWidth={major?1.4:.7}/>{major&&<text x={94.4+Math.cos(t)*49} y={82+Math.sin(t)*49} textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="8" fontWeight="600">{v}</text>}</g>})}
            {value!==null&&<g transform={`rotate(${150+value*2.4} 94.4 82)`}><circle cx="168.4" cy="82" r="8" fill="#facc15" opacity=".55" className="kr-dial-halo"/><circle cx="168.4" cy="82" r="4.5" fill="#fbbf24" className="kr-dial-marker"/><circle cx="168.4" cy="82" r="2.5" fill="#fff"/><path d="M 154 82 L 147 78 L 147 86 Z" fill="#e5edf4"/></g>}
          </svg>
          <div className="kr-dial-center"><strong><span>{wholeScore}</span>{decimalScore&&<small>.{decimalScore}</small>}</strong><div><span style={arrowId==='usa'||arrowId==='korea'?stateBadgeStyle:{color:stateColor}}>{state}</span><span ref={dialBadgeRef} className={`kr-dial-delta is-${deltaDirection(dayDelta)}`}>{formatDelta(animatedDayDelta)} <i className="kr-dial-arrow">{deltaDirection(animatedDayDelta)==='up'?'▲':deltaDirection(animatedDayDelta)==='down'?'▼':''}</i></span></div></div>
        </div>:null}
        <div className="cnn-spectrum-gauge">
          <div className="cnn-linear-gauge" aria-hidden="true">
            {gaugeBands.map((band) => <div key={band.key} className="cnn-linear-band" style={{width:`${band.end-band.start}%`,background:band.color}}/>)}
            {value !== null ? <div className="cnn-linear-marker" style={{left:`${Math.max(0,Math.min(100,value))}%`}}/> : null}
          </div>
          <svg viewBox="0 0 220 142" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <defs>
              <linearGradient id="cnn-spectrum-gradient" x1="26" y1="0" x2="194" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#9f2233"/>
                <stop offset="25%" stopColor="#9f2233"/>
                <stop offset="25%" stopColor="#f2555a"/>
                <stop offset="45%" stopColor="#f2555a"/>
                <stop offset="45%" stopColor="#9aa8b6"/>
                <stop offset="55%" stopColor="#9aa8b6"/>
                <stop offset="55%" stopColor="#58c88a"/>
                <stop offset="75%" stopColor="#58c88a"/>
                <stop offset="75%" stopColor="#15865e"/>
                <stop offset="100%" stopColor="#15865e"/>
              </linearGradient>
            </defs>

            <path className="cnn-spectrum-backdrop" d="M 26 112 A 84 84 0 0 1 194 112"/>
            {gaugeBands.map((band) => (
              <path
                key={band.key}
                className={`cnn-spectrum-band is-${band.key}`}
                d={gaugeArcPath(band.start, band.end)}
                fill="none"
                stroke={band.color}
                strokeWidth={18}
                strokeLinecap="butt"
              />
            ))}
            <path className="cnn-spectrum-inner-guide" d="M 45 112 A 65 65 0 0 1 175 112"/>

            {ticks.map(({tick, inner, outer, label}) => (
              <g key={tick}>
                <line
                  className={`cnn-spectrum-tick ${tick === 0 || tick === 50 || tick === 100 ? 'is-major' : ''}`}
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                />
                {(tick === 0 || tick === 50 || tick === 100) ? (
                  <text
                    className={`cnn-spectrum-scale-label ${tick === 50 ? 'is-center' : ''}`}
                    x={tick === 0 ? 18 : tick === 100 ? 202 : label.x}
                    y={tick === 0 || tick === 100 ? 126 : label.y + 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                  >
                    {tick}
                  </text>
                ) : null}
              </g>
            ))}

            {marker ? (
              <circle
                className="cnn-dot-marker"
                cx={marker.x}
                cy={marker.y}
                r="5.2"
              />
            ) : null}
          </svg>

          <div className="cnn-spectrum-center">
            {dashboardDayBadge ? <div className="usa-market-score-row"><LiveScoreValue value={targetScore} className="cnn-score-value" style={{color:fearGreedStateColor(state)}}>
              <span className="cnn-score-whole">{wholeScore}</span>
              {decimalScore ? <span className="cnn-score-fraction">.{decimalScore}</span> : null}
            </LiveScoreValue>{badgeValue !== null ? <span ref={badgeRef} className={`usa-score-delta ${deltaDirection(dayDelta)}`} aria-label={`전일 대비 ${badgeValue}점`}>{badgeValue}<span className="delta-arrow" aria-hidden="true">{deltaDirection(dayDelta)==='up'?'▲':deltaDirection(dayDelta)==='down'?'▼':'—'}</span></span>:null}</div> : <LiveScoreValue value={targetScore} className="cnn-score-value" style={{color:fearGreedStateColor(state)}}>
              <span className="cnn-score-whole">{wholeScore}</span>
              {decimalScore ? <span className="cnn-score-fraction">.{decimalScore}</span> : null}
            </LiveScoreValue>}

            <span style={arrowId==='usa'||arrowId==='korea'?stateBadgeStyle:{color:stateColor}}>{state}</span>
            {(inlineDayDelta || mobileInlineDayDelta) ? <span className={`cnn-score-inline-day${mobileInlineDayDelta && !inlineDayDelta ? ' cnn-score-inline-day-mobile' : ''}`} aria-label={`${dayLabel} ${formatDelta(animatedDayDelta)}점`}>
              <span>{dayLabel}</span>
              <strong className={`is-${deltaDirection(animatedDayDelta)}`}>
                {formatDelta(animatedDayDelta)}
                {showArrows && (deltaDirection(animatedDayDelta) === 'up' ? <i aria-hidden="true">▲</i> : deltaDirection(animatedDayDelta) === 'down' ? <i aria-hidden="true">▼</i> : null)}
              </strong>
            </span> : null}
            {caption ? <small>{caption}</small> : null}
          </div>
        </div>

        {!inlineDayDelta ? <div className={`cnn-score-comparisons${hasComparisonItems?' is-multi':''}`} aria-label={comparisonAriaLabel} title={hasComparisonItems||showArrows?undefined:'화살표는 최근 24시간 내 확인된 점수 변동이 있을 때 표시합니다.'}>
          {hasComparisonItems ? comparisonItems!.map(item=><ScoreComparisonCell key={item.label} item={item}/>) : <>
            <div className={`cnn-score-comparison is-${deltaDirection(animatedDayDelta)}`}>
              <span aria-label={dayLabel}>{dayLabel.replace(/ 대비$/, "")}</span>
              <strong>
                {formatDelta(animatedDayDelta)}
                {showArrows&&(deltaDirection(animatedDayDelta) === 'up' ? <i aria-hidden="true">▲</i> : deltaDirection(animatedDayDelta) === 'down' ? <i aria-hidden="true">▼</i> : null)}
              </strong>
            </div>
            <div className="cnn-score-comparison-divider" aria-hidden="true"/>
            <div className={`cnn-score-comparison is-${deltaDirection(animatedPeriodDelta)}`}>
              <span aria-label={periodLabel ?? '기간 대비'}>{(periodLabel ?? '기간 대비').replace(/ 대비$/, '')}</span>
              <strong>
                {formatDelta(animatedPeriodDelta)}
                {showArrows&&(deltaDirection(animatedPeriodDelta) === 'up' ? <i aria-hidden="true">▲</i> : deltaDirection(animatedPeriodDelta) === 'down' ? <i aria-hidden="true">▼</i> : null)}
              </strong>
            </div>
          </>}
        </div> : null}
        {showMetaDate ? <div className="cnn-score-observed-date">{metaDate}</div> : null}
      </div>
    );
  }

  return (
    <div className={`cnn-score-orb ${tone}`} role="group" aria-live="polite" aria-label={ariaLabel}>
      <Gauge size={22} aria-hidden="true"/>
      <strong style={{color:fearGreedStateColor(state)}}>{score}</strong>
      <span style={arrowId==='usa'||arrowId==='korea'?stateBadgeStyle:{color:stateColor}}>{state}</span>
      {caption ? <small>{caption}</small> : null}
    </div>
  );
}
