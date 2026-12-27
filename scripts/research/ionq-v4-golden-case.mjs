// #2782 IONQ Golden Case (read-only research script).
// Never writes to E:\ZGmini. Public allowlisted SQL is only emitted when --emit-sql=<path> is passed.
import fs from 'node:fs';
import nodePath from 'node:path';
import {convertCompanyFacts, classifySic, readMarketInputs} from './company-analysis-v4-readonly.mjs';
import {paidDates, readPaidProjection} from '../pc-writer/marketparquet-paid-store.mjs';
import {normalizeCompany} from '../../lib/company-analysis-v4/inputs.mjs';
import {evaluateCompany} from '../../lib/company-analysis-v4/engine.mjs';
import {calculateMetrics} from '../../lib/company-analysis-v4/metrics.mjs';
import {survival} from '../../lib/company-analysis-v4/survival.mjs';
import {calculateTargetPriceV4} from '../../lib/company-analysis-v4/target-price.mjs';
import {publicSnapshot} from '../../lib/company-analysis-v4/public-guard.mjs';

const IONQ_CIK = '0001824920';
const IONQ_SYMBOL = 'IONQ';
const USER_AGENT = 'ZGmini research@zgmini.kr';

async function fetchSecJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`SEC_HTTP_${res.status}: ${url}`);
  return res.json();
}

function median(nums) {
  const sorted = nums.filter(v => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function sqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  return `'${String(v).replace(/'/g, "''")}'`;
}

function latestSharesFromFacts(rawFacts) {
  return rawFacts
    .filter(f => f.metric_key === 'shares_diluted' && Number.isFinite(f.value_num) && f.value_num > 0)
    .sort((a, b) => String(b.period_end).localeCompare(String(a.period_end)))[0]?.value_num ?? null;
}

function loadLocalPeerBasket(mpBase, asOfIso, maxPeers = 80) {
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
      if (!Number.isFinite(normalized.shares_diluted)) {
        normalized.shares_diluted = latestSharesFromFacts(rawFacts);
      }
      candidates.push({ cik, symbol, metadata, normalized });
    } catch {
      // Skip malformed local peer file cleanly.
    }
  }
  return candidates;
}

export function buildPublicD1Sql({ cik, ticker, nameKo, sic, sector, exchange, snapshot, target, updatedAtIso }) {
  const cols = [
    'as_of_date','cik','engine_version','status','coverage_level','peer_group_label','peer_fallback',
    'final_score','raw_rank_pct','survival_grade','axis_g','axis_p','axis_c','axis_q','axis_s','axis_v','axis_r',
    'red_flag_summaries_json','sec_public_facts_json',
  ];
  const stmts = [
    `INSERT OR REPLACE INTO company_universe_v4 (cik,ticker,company_name,sic,sector_code,exchange,profile_type,exclude_reason,updated_at) VALUES (${[
      sqlVal(cik), sqlVal(ticker), sqlVal(nameKo), sqlVal(sic), sqlVal(sector), sqlVal(exchange), sqlVal('GENERAL'), 'NULL', sqlVal(updatedAtIso),
    ].join(',')});`,
    `INSERT OR REPLACE INTO company_scores_v4 (${cols.join(',')}) VALUES (${cols.map(c => sqlVal(snapshot[c])).join(',')});`,
    `INSERT OR REPLACE INTO company_peer_axes_v4 (cik,as_of_date,engine_version,axis_g,axis_p,axis_c,axis_q,axis_s,axis_v,axis_r) VALUES (${[
      sqlVal(cik), sqlVal(snapshot.as_of_date), sqlVal(snapshot.engine_version),
      sqlVal(snapshot.axis_g), sqlVal(snapshot.axis_p), sqlVal(snapshot.axis_c), sqlVal(snapshot.axis_q),
      sqlVal(snapshot.axis_s), sqlVal(snapshot.axis_v), sqlVal(snapshot.axis_r),
    ].join(',')});`,
    `INSERT OR REPLACE INTO company_target_prices_v4 (cik,as_of_date,engine_version,currency,status,target_price) VALUES (${[
      sqlVal(target.cik), sqlVal(target.as_of_date), sqlVal(target.engine_version),
      sqlVal(target.currency), sqlVal(target.status), sqlVal(target.target_price),
    ].join(',')});`,
  ];
  return stmts.join('\n') + '\n';
}

export async function runIonqGoldenCase({
  asOfIso = new Date().toISOString(),
  mpBase = 'E:\\ZGmini\\data\\pc-writer',
  maxPeers = 80,
} = {}) {
  const asOfDay = asOfIso.slice(0, 10);
  const [submissions, companyfacts] = await Promise.all([
    fetchSecJson(`https://data.sec.gov/submissions/CIK${IONQ_CIK}.json`),
    fetchSecJson(`https://data.sec.gov/api/xbrl/companyfacts/CIK${IONQ_CIK}.json`),
  ]);

  const metadata = classifySic(submissions.sic, submissions);
  const rawFacts = convertCompanyFacts(companyfacts, submissions, IONQ_CIK, asOfIso);
  const normalized = normalizeCompany(rawFacts, asOfIso, IONQ_CIK, metadata);
  if (!Number.isFinite(normalized.shares_diluted)) {
    normalized.shares_diluted = latestSharesFromFacts(rawFacts);
  }

  // Load real local GENERAL peer basket (read-only) so peerScore() and internal peerMultiples use real PIT data (>= 30 peers).
  const localPeers = loadLocalPeerBasket(mpBase, asOfIso, maxPeers);
  const allSymbols = [...new Set([IONQ_SYMBOL, ...localPeers.map(p => p.symbol)])];

  let marketBySymbol = new Map();
  let latestCloseBySymbol = new Map();
  let marketSource = 'UNAVAILABLE';
  try {
    marketBySymbol = readMarketInputs(mpBase, allSymbols, asOfIso);
    const dates = paidDates(mpBase, 'stock_daily').filter(d => d < asOfDay).sort();
    const latestDate = dates.at(-1);
    if (latestDate) {
      const symSet = new Set(allSymbols);
      for (const r of readPaidProjection(mpBase, 'stock_daily', latestDate)) {
        if (symSet.has(r.symbol) && Number.isFinite(r.close) && r.close > 0) {
          latestCloseBySymbol.set(r.symbol, r.close);
        }
      }
    }
    const ionqMkt = marketBySymbol.get(IONQ_SYMBOL);
    marketSource = Number.isFinite(ionqMkt?.volatility)
      ? 'MARKETPARQUET_PAID_READONLY_COMPLETE'
      : 'MARKETPARQUET_PAID_READONLY_PARTIAL';
  } catch (err) {
    marketSource = `MARKETPARQUET_SKIPPED:${err?.message ?? 'ERROR'}`;
  }

  // Strictly internal PIT peer multiples (NEVER written to D1 or returned by public API).
  const peerEvToSales = [];
  const peerEvToEbitda = [];
  const emptyMkt = { market_cap: null, ev: null, volatility: null, mdd: null, return_6m: null, return_1m: null };
  for (const p of localPeers) {
    const px = latestCloseBySymbol.get(p.symbol);
    const f = p.normalized;
    if (!Number.isFinite(px) || !Number.isFinite(f.shares_diluted) || f.shares_diluted <= 0) continue;
    const mktCap = px * f.shares_diluted;
    const debt = Number.isFinite(f.total_debt) ? f.total_debt : 0;
    const cash = (Number.isFinite(f.cash) ? f.cash : 0) + (Number.isFinite(f.short_term_investments) ? f.short_term_investments : 0);
    const ev = mktCap + debt - cash;
    if (ev <= 0) continue;
    if (Number.isFinite(f.revenue) && f.revenue > 0) {
      const evs = ev / f.revenue;
      if (evs > 0 && evs < 100) peerEvToSales.push(evs);
    }
    if (Number.isFinite(f.operating_income) && Number.isFinite(f.da)) {
      const ebitda = f.operating_income + f.da;
      if (ebitda > 0) {
        const eve = ev / ebitda;
        if (eve > 0 && eve < 150) peerEvToEbitda.push(eve);
      }
    }
  }
  const realEvToSalesMedian = peerEvToSales.length >= 30 ? median(peerEvToSales) : null;
  const realEvToEbitdaMedian = peerEvToEbitda.length >= 30 ? median(peerEvToEbitda) : null;

  const peerRows = localPeers
    .map(p => {
      const mkt = marketBySymbol.get(p.symbol) ?? emptyMkt;
      const calc = calculateMetrics(p.normalized, mkt);
      return { profile: p.metadata.profile, sector: p.metadata.sector, values: calc.values, grade: survival(p.normalized, calc.fcf).grade };
    })
    .filter(p => p.grade !== 'Excluded')
    .map(({ profile, sector, values }) => ({ profile, sector, values }));

  const ionqMarket = marketBySymbol.get(IONQ_SYMBOL) ?? emptyMkt;
  const ionqCalc = calculateMetrics(normalized, ionqMarket);
  const evaluation = evaluateCompany(normalized, ionqMarket, peerRows);
  const target = calculateTargetPriceV4({
    facts: normalized,
    evaluation,
    peerMultiples: {
      evToSalesMedian: realEvToSalesMedian,
      evToEbitdaMedian: realEvToEbitdaMedian,
    },
    asOf: asOfDay,
  });

  // Compute IONQ's rank percentile across itself + peers? Use honest null if universe not yet ranked.
  const snapshot = publicSnapshot(
    { ...evaluation, rankPct: evaluation.rankPct ?? null },
    { cik: IONQ_CIK, as_of_date: asOfDay },
    normalized,
  );
  // Enforce non-reverse-engineering: remove shares_diluted from public sec_public_facts_json if present? Actually public-guard allowlist allows shares_diluted (public SEC 10-Q fact).
  const sql = buildPublicD1Sql({
    cik: IONQ_CIK,
    ticker: IONQ_SYMBOL,
    nameKo: '아이온큐',
    sic: String(submissions.sic ?? ''),
    sector: metadata.sector ?? '',
    exchange: 'NYSE',
    snapshot,
    target,
    updatedAtIso: asOfIso,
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
    peerMultipleSampleCounts: {
      evToSales: peerEvToSales.length,
      evToEbitda: peerEvToEbitda.length,
    },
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
    evaluation: {
      status: evaluation.status,
      coverageWeight: evaluation.coverageWeight,
      finalScore: Number.isFinite(evaluation.finalScore) ? Number(evaluation.finalScore.toFixed(2)) : null,
      peerFallback: evaluation.peerFallback,
      survivalGrade: evaluation.risk?.grade ?? null,
      axes: evaluation.axes,
    },
    targetPrice: target,
    snapshot,
    sql,
  };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const emitArg = process.argv.find(a => a.startsWith('--emit-sql='));
  runIonqGoldenCase()
    .then(out => {
      if (emitArg) {
        const dest = emitArg.slice('--emit-sql='.length);
        fs.writeFileSync(dest, out.sql, 'utf8');
      }
      const { sql, ...printable } = out;
      console.log(JSON.stringify(printable, null, 2));
    })
    .catch(err => {
      console.error('IONQ_GOLDEN_FAILED:', err?.message ?? err);
      process.exit(1);
    });
}
