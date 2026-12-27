import {fearGreedStateColor} from '../lib/fear-greed-state-color.mjs';
import {compactMarketState} from '../lib/compact-market-state.mjs';
import {ContentHelp} from './content-help';
import {HELP,HelpText,type HelpCopy} from './help-copy';
import type { ReactNode } from 'react';
import {ArrowUpRight} from 'lucide-react';
import { MarketCardHeader } from './market-card-header';
import { MarketCardFooter } from './market-card-footer';
import { MarketScoreOrb } from './market-score-orb';
import { MarketTrendFrame } from './market-trend-frame';

type FearGreedCardShellProps = {
  className?: string;
  layoutVariant?: 'legacy' | 'shared';
  testId: string;
  marketState: string;
  busy: boolean;
  detailHref?: string;
  showHeaderDate?: boolean;
  titleLink?: boolean;
  helpCopy?: HelpCopy;
  header: { flag: string; eyebrow: string; title: string; description: string; dateLabel: string; date: string; source: string; rightContent?: ReactNode };
  score: { arrowId?: string; value: string; state: string; caption?: string; variant?: 'compact' | 'hero'; dayDelta?: number | null; periodDelta?: number | null; periodLabel?: string; metaDate?: string; dayLabel?: string; comparisonAriaLabel?: string; inlineDayDelta?: boolean; mobileInlineDayDelta?: boolean; dashboardDayBadge?: boolean };
  scoreAside?: ReactNode;
  scoreOverride?: ReactNode;
  desktopHeaderAside?: ReactNode;
  period: ReactNode;
  chart: ReactNode;
  breadth?: ReactNode;
  footer: { href?: string; label?: string; ariaLabel?: string; children: ReactNode };
};

/** The only owner of Fear & Greed card geometry. Renderers receive the chart slot. */
export function FearGreedCardShell({className='',layoutVariant='legacy',testId,marketState,busy,detailHref,showHeaderDate=false,titleLink=true,helpCopy,header,score,scoreAside,scoreOverride,desktopHeaderAside,period,chart,breadth,footer}:FearGreedCardShellProps){
  const layoutClass = layoutVariant === 'shared' ? 'fg-shared-shell' : '';
  return <section className={`cnn-reference-panel fg-card ${layoutClass} ${className}`.trim()} data-testid={testId} data-market-state={marketState} aria-busy={busy}>
    <div className="fg-header-slot"><MarketCardHeader {...header} descriptionPrefix={className.includes('usa-target-card')?<span className="usa-mobile-state" title={score.state} aria-label={score.state} style={{color:fearGreedStateColor(score.state)}}>{compactMarketState(score.state)}</span>:className.includes('korea-target-card')&&!showHeaderDate?<span className="korea-mobile-state" title={score.state} aria-label={score.state} style={{color:fearGreedStateColor(score.state)}}>{compactMarketState(score.state)}</span>:undefined} titleHref={titleLink ? detailHref??footer.href : undefined} titleAction={<>{titleLink && (detailHref??footer.href) ? <a className="fg-market-detail-link" href={detailHref??footer.href} aria-label={detailHref?`${header.title} 상세페이지 열기`:footer.ariaLabel??`${header.title} 상세페이지 열기`}><ArrowUpRight size={14}/></a> : null}<span className="zg-market-title-help"><ContentHelp label={`${header.title} 공포·탐욕 도움말`}><HelpText copy={helpCopy??(header.title.includes('한국')?HELP.korea:HELP.usa)}/></ContentHelp></span></>} rightContent={showHeaderDate ? <time className="fg-card-header-date">{header.date}</time> : layoutVariant==='shared'?<>{desktopHeaderAside}</>:header.rightContent}/></div>
    <div className="fg-content-slot">
      <div className="fg-score-slot">{scoreOverride??<MarketScoreOrb arrowId={score.arrowId} score={score.value} state={score.state} caption={score.caption} variant={score.variant} dayDelta={score.dayDelta} periodDelta={score.periodDelta} periodLabel={score.periodLabel} metaDate={score.metaDate} dayLabel={score.dayLabel} comparisonAriaLabel={score.comparisonAriaLabel} inlineDayDelta={score.inlineDayDelta} mobileInlineDayDelta={score.mobileInlineDayDelta} dashboardDayBadge={score.dashboardDayBadge}/>}{scoreAside}</div>
      <MarketTrendFrame className="fg-analysis-slot"><div className="fg-period-slot">{period}</div><div className="fg-chart-slot"><div className="fg-renderer">{chart}</div></div></MarketTrendFrame>
    </div>
    {breadth ? <div className="fg-breadth-slot" style={{gridColumn:"1 / -1",gridRow:3}}>{breadth}</div> : null}
    <div className="fg-footer-slot" style={breadth && layoutVariant === "shared" ? {gridRow:4} : undefined}><MarketCardFooter {...footer} date={score.metaDate}/></div>
  </section>;
}
