// #2782 IONQ Golden Case (read-only research script).
// Never writes to E:\ZGmini or D1. Output is strictly publicationAllowed: false.
import fs from 'node:fs';
import nodePath from 'node:path';
import {convertCompanyFacts, classifySic, readMarketInputs} from './company-analysis-v4-readonly.mjs';
import {normalizeCompany} from '../../lib/company-analysis-v4/inputs.mjs';
import {evaluateCompany} from '../../lib/company-analysis-v4/engine.mjs';
import {calculateMetrics} from '../../lib/company-analysis-v4/metrics.mjs';
import {survival} from '../../lib/company-analysis-v4/survival.mjs';
import {calculateTargetPriceV4} from '../../lib/company-analysis-v4/target-price.mjs';

const IONQ_CIK = '0001824920';
const IONQ_SYMBOL = 'IONQ';
const USER_AGENT = 'ZGmini research@zgmini.kr';

async function fetchSecJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`SEC_HTTP_${res.status}: ${url}`);
  return res.json();
}

function loadLocalPeerBasket(mpBase, asOfIso, maxPeers = 40) {
  const incoming = nodePath.join(mpBase, 'manual-input', 'e1-r5', 'incoming');
  const subDir = nodePath.join(incoming, 'submissions');
  const cfDir = nodePath.join(incoming, 'companyfacts');
  const tickerPath = nodePath.join(incoming, 'company_tickers_exchange.json');
  if (!fs.existsSync(subDir) || !fs.existsSync(cfDir) || !fs.existsSync(tickerPath)) return [];

  const tickerDoc = JSON.parse(fs.readFileSync(tickerPath, 'utf8'));
  const tickerByCik = new Map();
  for (const row of tickerDoc?.data ?? []) {
    const cik = String(row[0]).padStart(10, '0');
    const ticker = String(row[2] ?? '').trim().toUpperCase();
    if (ticker && !tickerByCik.has(cik)) tickerByCik.set(cik, ticker);
  }

  const subFiles = fs.readdirSync(subDir).filter(f => /^CIK\d{10}\.json$/.test(f)).sort();
  const candidates = [];
  for (const f of subFiles) {
    if (candidates.length >= maxPeers) break;
    const cik = f.slice(3, 13);
    if (cik === IONQ_CIK) continue;
    const symbol = tickerByCik.get(cik);
    if (!symbol) continue;
    const cfPath = nodePath.join(cfDir, f);
    if (!fs.existsSync(cfPath)) continue;
    try {
      const submissions = JSON.parse(fs.readFileSync(nodePath.join(subDir, f), 'utf8').replace(/^\uFEFF/, ''));
      const metadata = classifySic(submissions.sic, submissions);
      if (metadata.profile !== 'GENERAL') continue;
      const companyfacts = JSON.parse(fs.readFileSync(cfPath, 'utf8').replace(/^\uFEFF/, ''));
      const rawFacts = convertCompanyFacts(companyfacts, submissions, cik, asOfIso);
      const normalized = normalizeCompany(rawFacts, asOfIso, cik, metadata);
      if (!Number.isFinite(normalized.revenue) || normalized.revenue <= 0) continue;
      candidates.push({ cik, symbol, metadata, normalized });
    } catch {
      // Skip malformed local peer file cleanly.
    }
  }
  return candidates;
}

export async function runIonqGoldenCase({
  asOfIso = new Date().toISOString(),
  mpBase = 'E:\\ZGmini\\data\\pc-writer',
  peerEvToSalesMedian = 15,
  maxPeers = 40,
} = {}) {
  const asOfDay = asOfIso.slice(0, 10);
  const [submissions, companyfacts] = await Promise.all([
    fetchSecJson(`https://data.sec.gov/submissions/CIK${IONQ_CIK}.json`),
    fetchSecJson(`https://data.sec.gov/api/xbrl/companyfacts/CIK${IONQ_CIK}.json`),
  ]);

  const metadata = classifySic(submissions.sic, submissions);
  const rawFacts = convertCompanyFacts(companyfacts, submissions, IONQ_CIK, asOfIso);
  const normalized = normalizeCompany(rawFacts, asOfIso, IONQ_CIK, metadata);

  // Use latest valid point-in-time shares_diluted directly from converted SEC facts if normalizeCompany date did not match revenue end.
  const latestShares = rawFacts
    .filter(f => f.metric_key === 'shares_diluted' && Number.isFinite(f.value_num) && f.value_num > 0)
    .sort((a, b) => String(b.period_end).localeCompare(String(a.period_end)))[0]?.value_num ?? null;
  if (!Number.isFinite(normalized.shares_diluted) && Number.isFinite(latestShares)) {
    normalized.shares_diluted = latestShares;
  }

  // Load real local GENERAL peer basket (read-only) so peerScore() has >= PEER_MIN=30 peers.
  const localPeers = loadLocalPeerBasket(mpBase, asOfIso, maxPeers);
  const allSymbols = [...new Set([IONQ_SYMBOL, ...localPeers.map(p => p.symbol)])];

  let marketBySymbol = new Map();
  let marketSource = 'UNAVAILABLE';
  try {
    marketBySymbol = readMarketInputs(mpBase, allSymbols, asOfIso);
    const ionqMkt = marketBySymbol.get(IONQ_SYMBOL);
    marketSource = Number.isFinite(ionqMkt?.volatility)
      ? 'MARKETPARQUET_PAID_READONLY_COMPLETE'
      : 'MARKETPARQUET_PAID_READONLY_PARTIAL';
  } catch (err) {
    marketSource = `MARKETPARQUET_SKIPPED:${err?.message ?? 'ERROR'}`;
  }

  const emptyMkt = { market_cap: null, ev: null, volatility: null, mdd: null, return_6m: null, return_1m: null };
  const ionqMarket = marketBySymbol.get(IONQ_SYMBOL) ?? emptyMkt;

  const peerRows = localPeers
    .map(p => {
      const mkt = marketBySymbol.get(p.symbol) ?? emptyMkt;
      const calc = calculateMetrics(p.normalized, mkt);
      return { profile: p.metadata.profile, sector: p.metadata.sector, values: calc.values, grade: survival(p.normalized, calc.fcf).grade };
    })
    .filter(p => p.grade !== 'Excluded')
    .map(({ profile, sector, values }) => ({ profile, sector, values }));

  const ionqCalc = calculateMetrics(normalized, ionqMarket);
  const evaluation = evaluateCompany(normalized, ionqMarket, peerRows);
  const target = calculateTargetPriceV4({
    facts: normalized,
    evaluation,
    peerMultiples: { evToSalesMedian: peerEvToSalesMedian },
    asOf: asOfDay,
  });

  return {
    publicationAllowed: false,
    symbol: IONQ_SYMBOL,
    cik: IONQ_CIK,
    asOfDay,
    sector: metadata.sector ?? null,
    profile: metadata.profile ?? null,
    marketSource,
    secFactCount: rawFacts.length,
    peerUniverseCount: peerRows.length,
    keyInputs: {
      revenue_ttm: normalized.revenue ?? null,
      gross_profit_ttm: normalized.gross_profit ?? null,
      operating_income_ttm: normalized.operating_income ?? null,
      da_ttm: normalized.da ?? null,
      ocf_ttm: normalized.ocf ?? null,
      capex_ttm: normalized.capex ?? null,
      cash: normalized.cash ?? null,
      short_term_investments: normalized.short_term_investments ?? null,
      total_debt: normalized.total_debt ?? null,
      stockholders_equity: normalized.stockholders_equity ?? null,
      shares_diluted: normalized.shares_diluted ?? null,
    },
    rawMetrics: ionqCalc.values,
    evaluation: {
      status: evaluation.status,
      coverageWeight: evaluation.coverageWeight,
      finalScore: Number.isFinite(evaluation.finalScore) ? Number(evaluation.finalScore.toFixed(2)) : null,
      peerFallback: evaluation.peerFallback,
      survivalGrade: evaluation.risk?.grade ?? null,
      survivalReasons: evaluation.risk?.reasons ?? [],
      axes: evaluation.axes,
      metricScores: evaluation.metricScores,
    },
    targetPrice: target,
    note: `Evaluated against ${peerRows.length} real local SEC+MarketParquet GENERAL peers (read-only). Target price uses research peer EV/Sales median=${peerEvToSalesMedian}; production must use PIT peer median >= PEER_MIN=30.`,
  };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  runIonqGoldenCase()
    .then(out => console.log(JSON.stringify(out, null, 2)))
    .catch(err => {
      console.error('IONQ_GOLDEN_FAILED:', err?.message ?? err);
      process.exit(1);
    });
}
