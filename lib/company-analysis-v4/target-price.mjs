// #2782 V4 deterministic target price calculator.
// Returns public-allowlisted record only: NO multiples, NO current price, NO upside %.
import {VERSION} from './registry.mjs';

const day = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;
const identity = x => typeof x === 'string' && /^\d{10}$/.test(x) && Number(x) > 0;
const finite = Number.isFinite;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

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

export function calculateTargetPriceV4({ facts, evaluation, peerMultiples = {}, asOf }) {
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

  const ebitda = finite(facts?.operating_income) && finite(facts?.da)
    ? facts.operating_income + facts.da
    : null;
  const revenue = finite(facts?.revenue) ? facts.revenue : null;

  let baseMetric = null;
  let peerMedian = null;
  if (finite(ebitda) && ebitda > 0 && finite(peerMultiples?.evToEbitdaMedian) && peerMultiples.evToEbitdaMedian > 0) {
    baseMetric = ebitda;
    peerMedian = peerMultiples.evToEbitdaMedian;
  } else if (finite(revenue) && revenue > 0 && finite(peerMultiples?.evToSalesMedian) && peerMultiples.evToSalesMedian > 0) {
    baseMetric = revenue;
    peerMedian = peerMultiples.evToSalesMedian;
  }

  if (!finite(baseMetric) || !finite(peerMedian)) {
    return missingRecord(cik, asOf);
  }

  const qualityMult = clamp(0.75 + (finalScore / 100) * 0.50, 0.75, 1.25);
  const impliedEv = baseMetric * peerMedian * qualityMult;
  const cash = finite(facts?.cash) ? facts.cash : 0;
  const sti = finite(facts?.short_term_investments) ? facts.short_term_investments : 0;
  const debt = finite(facts?.total_debt) ? facts.total_debt : 0;
  const netCash = cash + sti - debt;
  const impliedEquity = impliedEv + netCash;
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
    target_price: Number(rawTarget.toFixed(2)),
  };
}
