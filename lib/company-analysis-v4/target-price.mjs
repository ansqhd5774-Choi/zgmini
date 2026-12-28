// #2782 V4.1 deterministic NTM target price calculator (zero industry exceptions).
// Returns public-allowlisted record only: NO multiples, NO current price, NO upside %.
import {VERSION} from './registry.mjs';

const day = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;
const identity = x => typeof x === 'string' && /^\d{10}$/.test(x) && Number(x) > 0;
const finite = Number.isFinite;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const round2 = v => Number(v.toFixed(2));

const GROWTH_DAMPING = 0.40;
const GROWTH_MIN = -0.30;
const GROWTH_MAX = 0.60;
const EBITDA_GROWTH_MAX = 0.25;
const V04_ALPHA = 3.5;
const V04_MULTIPLE_CAP = 12.0;
const V04_BURN_BETA = 0.50;
const SENTIMENT_BAND_K = 0.40;

/**
 * Returns deterministic 4-axis Fear & Greed reference band derived purely from intrinsic target_price.
 * P(0) = intrinsic target_price; P(FG) = target_price * exp(k * FG / 50).
 * low = FG 25 (저평가), base = FG 50 (기준), high = FG 75 (선반영).
 */
export function targetPriceBandV4(targetPrice, k = SENTIMENT_BAND_K) {
  if (!finite(targetPrice) || targetPrice <= 0 || !finite(k)) return null;
  const at = fg => round2(targetPrice * Math.exp((k * fg) / 50));
  return {
    intrinsic: round2(targetPrice),
    low: at(25),
    base: at(50),
    high: at(75),
  };
}

/**
 * Computes FCF-based cash runway in months from public SEC facts.
 * Returns null when self-funding (FCF >= 0) or inputs are insufficient.
 */
export function calculateFcfRunwayMonths(facts) {
  if (!facts || typeof facts !== 'object') return null;
  const cash = finite(facts.cash) ? facts.cash : 0;
  const sti = finite(facts.short_term_investments) ? facts.short_term_investments : 0;
  const ltms = finite(facts.long_term_marketable_securities) ? facts.long_term_marketable_securities : 0;
  const debt = finite(facts.total_debt) ? facts.total_debt : 0;
  const hasLiquidity = finite(facts.cash) || finite(facts.short_term_investments) || finite(facts.long_term_marketable_securities);
  if (!hasLiquidity) return null;
  const netCash = cash + sti + ltms - debt;
  let annualBurn = null;
  if (finite(facts.ocf) && finite(facts.capex)) {
    const fcf = facts.ocf - facts.capex;
    if (fcf >= 0) return null;
    annualBurn = -fcf;
  } else if (finite(facts.operating_income) && facts.operating_income < 0) {
    annualBurn = -facts.operating_income * 0.7;
  }
  if (!finite(annualBurn) || annualBurn <= 0) return null;
  return round2((Math.max(0, netCash) / annualBurn) * 12);
}

function missingRecord(cik, asOf) {
  return {
    cik,
    as_of_date: asOf,
    engine_version: VERSION,
    currency: 'USD',
    status: 'MISSING',
    target_price: null,
  };
}

export function calculateTargetPriceV4({ facts, evaluation, peerMultiples = {}, qRev = null, asOf }) {
  const cik = facts?.cik ?? evaluation?.cik ?? null;
  if (!identity(cik) || !day(asOf)) {
    return {
      cik,
      as_of_date: asOf,
      engine_version: VERSION,
      currency: 'USD',
      status: 'MISSING',
      target_price: null,
    };
  }

  if (!evaluation || ['EXCLUDED', 'MISSING'].includes(evaluation.status)) {
    return missingRecord(cik, asOf);
  }

  const finalScore = evaluation.finalScore;
  const shares = facts?.shares_diluted;
  if (!finite(finalScore) || finalScore < 0 || finalScore > 100 || !finite(shares) || shares <= 0) {
    return missingRecord(cik, asOf);
  }

  const revenue = finite(facts?.revenue) && facts.revenue > 0 ? facts.revenue : null;
  const priorRevenue = finite(facts?.prior_revenue) && facts.prior_revenue > 0 ? facts.prior_revenue : null;
  const gYoY = revenue && priorRevenue ? (revenue / priorRevenue) - 1 : 0;
  const gFwd = clamp(gYoY * GROWTH_DAMPING, GROWTH_MIN, GROWTH_MAX);

  const rawEbitda = finite(facts?.operating_income) && finite(facts?.da)
    ? facts.operating_income + facts.da
    : (finite(facts?.operating_income) && facts.operating_income > 0 ? facts.operating_income : null);

  const cash = finite(facts?.cash) ? facts.cash : 0;
  const sti = finite(facts?.short_term_investments) ? facts.short_term_investments : 0;
  const ltms = finite(facts?.long_term_marketable_securities) ? facts.long_term_marketable_securities : 0;
  const debt = finite(facts?.total_debt) ? facts.total_debt : 0;
  const currentNetCash = cash + sti + ltms - debt;

  let impliedEv = null;
  let fwdNetCash = currentNetCash;

  // Path A (V01): Profitable companies — NTM EV/EBITDA
  if (finite(rawEbitda) && rawEbitda > 0 && finite(peerMultiples?.evToEbitdaMedian) && peerMultiples.evToEbitdaMedian > 0) {
    const priorOp = finite(facts?.prior_operating_income) && facts.prior_operating_income > 0 ? facts.prior_operating_income : null;
    const opGrowth = priorOp && finite(facts?.operating_income) ? (facts.operating_income / priorOp) - 1 : gYoY;
    const gFwdEbitda = clamp(Math.min(gFwd, opGrowth * GROWTH_DAMPING), GROWTH_MIN, EBITDA_GROWTH_MAX);
    const ebitdaNtm = rawEbitda * (1 + gFwdEbitda);
    const qualityMult = clamp(0.75 + (finalScore / 100) * 0.50, 0.75, 1.25);
    impliedEv = ebitdaNtm * peerMultiples.evToEbitdaMedian * qualityMult;
  } else if (revenue && finite(peerMultiples?.evToSalesMedian) && peerMultiples.evToSalesMedian > 0) {
    // Path B (V04): Deficit / high-growth companies — smoothed run-rate NTM EV/Sales + capped growth multiple + burn adjustment
    const rr2q = finite(qRev?.q0) && qRev.q0 > 0 && finite(qRev?.q1) && qRev.q1 > 0 ? (qRev.q0 + qRev.q1) * 2 : null;
    const rr1q = finite(qRev?.q0) && qRev.q0 > 0 ? qRev.q0 * 4 : null;
    let baseRev = revenue;
    if (gYoY >= 0.30 && rr2q && rr2q > revenue) {
      baseRev = 0.50 * rr2q + 0.50 * Math.min(rr1q ?? rr2q, 1.5 * rr2q);
    }
    const revNtm = baseRev * (1 + gFwd);
    const gm = finite(facts?.gross_profit) ? facts.gross_profit / revenue : 0.40;
    const fGm = clamp(0.70 + (gm - 0.20) * 0.8333, 0.70, 1.20);
    const mPeer = peerMultiples.evToSalesMedian;
    const mGrowth = mPeer * (1 + V04_ALPHA * Math.max(0, gFwd)) * fGm;
    const mV04 = clamp(mGrowth, 0.5 * mPeer, V04_MULTIPLE_CAP);
    impliedEv = revNtm * mV04;

    const fcf = finite(facts?.ocf) && finite(facts?.capex) ? facts.ocf - facts.capex : null;
    const burnEst = fcf !== null
      ? Math.max(0, -fcf)
      : (finite(facts?.operating_income) ? Math.max(0, -facts.operating_income * 0.7) : 0);
    fwdNetCash = currentNetCash - V04_BURN_BETA * burnEst;
  }

  if (!finite(impliedEv)) {
    return missingRecord(cik, asOf);
  }

  const impliedEquity = impliedEv + fwdNetCash;
  const rawTarget = impliedEquity / shares;

  if (!finite(rawTarget) || rawTarget <= 0) {
    return missingRecord(cik, asOf);
  }

  return {
    cik,
    as_of_date: asOf,
    engine_version: VERSION,
    currency: 'USD',
    status: 'READY',
    target_price: round2(rawTarget),
  };
}
