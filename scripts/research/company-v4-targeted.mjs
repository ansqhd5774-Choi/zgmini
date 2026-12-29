// #2782 IONQ Golden Case (read-only research script).
// Never writes to E:\ZGmini. Public allowlisted SQL is only emitted when --emit-sql=<path> is passed.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {withCompanyFactsArchive,withSubmissionsArchiveProvenance} from '../../lib/company-facts-archive-readonly.mjs';
import nodePath from 'node:path';
import {convertCompanyFacts, classifySic, readMarketInputs, acceptanceIndex} from './company-analysis-v4-readonly.mjs';
import {paidDates, readPaidProjection} from '../pc-writer/marketparquet-paid-store.mjs';
import {normalizeCompany} from '../../lib/company-analysis-v4/inputs.mjs';
import {evaluateUniverse} from '../../lib/company-analysis-v4/engine.mjs';
import {calculateTargetPriceV4} from '../../lib/company-analysis-v4/target-price.mjs';
import {publicSnapshot} from '../../lib/company-analysis-v4/public-guard.mjs';
import {quarterEndsV4, serializeFinancialPeriodV4} from '../../lib/company-analysis-v4/public-read.mjs';
import {parseForm4Xml, aggregateForm4V4} from '../../lib/company-analysis-v4/form4.mjs';

export function resolveCompanyIdentity(tickerDoc, symbol) {
  if (typeof symbol !== 'string' || !/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol)) throw Error('V4_SYMBOL_INVALID');
  const rows = (tickerDoc?.data ?? []).filter(r => r[2] === symbol);
  if (rows.length !== 1) throw Error('V4_SYMBOL_IDENTITY_AMBIGUOUS');
  const [rawCik, name, , exchange] = rows[0];
  const cik = String(rawCik).padStart(10, '0');
  if (!/^\d{10}$/.test(cik) || Number(cik) <= 0 || !name || !['NYSE','Nasdaq','NASDAQ','NYSE American'].includes(exchange)) throw Error('V4_SYMBOL_IDENTITY_INVALID');
  // SEC registrants may list multiple securities. The requested symbol must remain unique.
  // The caller independently checks the SEC submissions ticker and CIK.
  return {cik, symbol, name, exchange};
}
export function readStoredSubmission(incoming, cik, symbol) {
  const file = nodePath.join(incoming,'submissions','CIK'+cik+'.json');
  let doc;
  try { doc = JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')); }
  catch (err) {
    if (err.code !== 'ENOENT') throw err;
    try { doc = withSubmissionsArchiveProvenance(nodePath.join(incoming,'submissions.zip'), read => read(cik))?.document; }
    catch (archiveErr) { if (archiveErr.code === 'ENOENT') throw Error('V4_SUBMISSION_MISSING'); throw archiveErr; }
    if (!doc) throw Error('V4_SUBMISSION_MISSING');
  }
  if (String(doc.cik).padStart(10,'0') !== cik || !doc.tickers?.includes(symbol)) throw Error('V4_SUBMISSION_IDENTITY_MISMATCH');
  return doc;
}
export function parseSymbolArg(args) {
  const matches = args.filter(a => a.startsWith('--symbol='));
  if (matches.length !== 1 || !/^[A-Z][A-Z0-9.-]{0,14}$/.test(matches[0].slice(9))) throw Error('V4_SYMBOL_REQUIRED');
  return matches[0].slice(9);
}
const USER_AGENT = 'ZGmini research@zgmini.kr';
const EMPTY_MKT = { market_cap: null, ev: null, volatility: null, mdd: null, return_6m: null, return_1m: null };
const AXIS_KEYS = ['G', 'P', 'C', 'Q', 'S', 'V', 'R'];
const AXIS_COLS = { G: 'axis_g', P: 'axis_p', C: 'axis_c', Q: 'axis_q', S: 'axis_s', V: 'axis_v', R: 'axis_r' };

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fetchSec(url, accept = 'application/json') {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: accept } });
  if (!res.ok) throw new Error(`SEC_HTTP_${res.status}: ${url}`);
  return accept === 'application/json' ? res.json() : res.text();
}

function median(nums) {
  const sorted = nums.filter(v => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function average(nums) {
  const valid = nums.filter(v => Number.isFinite(v) && v >= 0 && v <= 100);
  if (!valid.length) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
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

function latestTwoQRev(rawFacts, cutoffIso) {
  const cutoffMs = Date.parse(cutoffIso);
  const qRows = rawFacts
    .filter(f => f.metric_key === 'revenue' && f.frame_duration_days >= 70 && f.frame_duration_days <= 110 && Number.isFinite(f.value_num) && f.value_num > 0 && Date.parse(f.acceptance_at) <= cutoffMs)
    .sort((a, b) => b.period_end.localeCompare(a.period_end) || Date.parse(b.acceptance_at) - Date.parse(a.acceptance_at));
  const seen = new Map();
  for (const r of qRows) {
    if (!seen.has(r.period_end)) seen.set(r.period_end, r.value_num);
    if (seen.size >= 2) break;
  }
  const vals = [...seen.values()];
  return { q0: vals[0] ?? null, q1: vals[1] ?? null };
}

/**
 * Strictly internal valuation attachment (market_cap / ev are NEVER emitted to D1 or public API).
 */
export function attachInternalValuation(normalized, mkt, closePrice) {
  const base = { ...EMPTY_MKT, ...(mkt ?? {}), market_cap: null, ev: null };
  if (!Number.isFinite(closePrice) || closePrice <= 0) return base;
  if (!Number.isFinite(normalized?.shares_diluted) || normalized.shares_diluted <= 0) return base;
  const marketCap = closePrice * normalized.shares_diluted;
  if (!Number.isFinite(marketCap) || marketCap <= 0) return base;
  const debt = Number.isFinite(normalized.total_debt) ? normalized.total_debt : 0;
  const cash = (Number.isFinite(normalized.cash) ? normalized.cash : 0)
    + (Number.isFinite(normalized.short_term_investments) ? normalized.short_term_investments : 0);
  const ev = marketCap + debt - cash;
  return {
    ...base,
    market_cap: marketCap,
    ev: Number.isFinite(ev) && ev > 0 ? ev : null,
  };
}

/**
 * Computes average 7-axis peer scores across evaluated peers (excluding the target company).
 */
export function computePeerAxes(peerEvaluations) {
  const out = {};
  for (const k of AXIS_KEYS) {
    const col = AXIS_COLS[k];
    const avg = average(peerEvaluations.map(e => e?.axes?.[k]));
    out[col] = Number.isFinite(avg) ? avg : null;
  }
  return out;
}

function readLatestCloseBySymbol(mpBase, symbols, beforeDay) {
  const out = new Map();
  const dates = paidDates(mpBase, 'stock_daily').filter(d => d < beforeDay).sort();
  const latestDate = dates.at(-1);
  if (!latestDate) return out;
  const symSet = new Set(symbols);
  for (const r of readPaidProjection(mpBase, 'stock_daily', latestDate)) {
    if (symSet.has(r.symbol) && Number.isFinite(r.close) && r.close > 0) {
      out.set(r.symbol, r.close);
    }
  }
  return out;
}

function loadLocalPeerBasket(mpBase, asOfIso, targetCik, maxPeers = 80) {
  const incoming = nodePath.join(mpBase, 'manual-input', 'e1-r5', 'incoming');
  const subDir = nodePath.join(incoming, 'submissions');
  const cfArchive = nodePath.join(incoming, 'companyfacts.zip');
  const tickerPath = nodePath.join(incoming, 'company_tickers_exchange.json');

  const tickerDoc = JSON.parse(fs.readFileSync(tickerPath, 'utf8'));
  const tickerByCik = new Map();
  for (const row of tickerDoc?.data ?? []) {
    const cik = String(row[0]).padStart(10, '0');
    const ticker = String(row[2] ?? '').trim().toUpperCase();
    if (ticker && !tickerByCik.has(cik)) tickerByCik.set(cik, ticker);
  }

  // Enumerate mapped CIKs in the same filename order; only existing individual files qualify.
  const subFiles = [...tickerByCik.keys()].filter(cik => /^\d{10}$/.test(cik)).map(cik => `CIK${cik}.json`).sort();
  return withCompanyFactsArchive(cfArchive, read => {
  const candidates = [];
  let metadataComplete = true;
  for (const f of subFiles) {
    if (candidates.length >= maxPeers) break;
    const cik = f.slice(3, 13);
    if (cik === targetCik) continue;
    const symbol = tickerByCik.get(cik);
    if (!symbol) continue;
    try {
      const submissions = JSON.parse(fs.readFileSync(nodePath.join(subDir, f), 'utf8').replace(/^\uFEFF/, ''));
      const metadata = classifySic(submissions.sic, submissions);
      if (metadata.profile !== 'GENERAL') continue;
      const companyfacts = read(cik);
      if (!companyfacts) continue;
      const rawFacts = convertCompanyFacts(companyfacts, submissions, cik, asOfIso);
      const normalized = normalizeCompany(rawFacts, asOfIso, cik, metadata);
      if (!Number.isFinite(normalized.revenue) || normalized.revenue <= 0) continue;
      if (!Number.isFinite(normalized.shares_diluted)) {
        normalized.shares_diluted = latestSharesFromFacts(rawFacts);
      }
      candidates.push({ cik, symbol, metadata, rawFacts, normalized });
    } catch (error) {
      if (error?.code === 'ERR_ACCESS_DENIED' || error?.code === 'EACCES' || error?.code === 'EPERM') throw error;
      // Skip absent or malformed local peer file cleanly.
    }
  }
  return candidates;
  });
}

const PERIOD_FLOW_TAGS = {
  revenue: ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet'],
  cost_of_revenue: ['CostOfRevenue', 'CostOfGoodsAndServicesSold', 'CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization'],
  gross_profit: ['GrossProfit'],
  operating_income: ['OperatingIncomeLoss'],
  net_income: ['NetIncomeLoss'],
  pretax_income: ['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest'],
  income_tax: ['IncomeTaxExpenseBenefit'],
  research_and_development: ['ResearchAndDevelopmentExpense'],
  selling_general_administrative: ['SellingGeneralAndAdministrativeExpense'],
  ocf: ['NetCashProvidedByUsedInOperatingActivities'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment'],
  da: ['DepreciationDepletionAndAmortization', 'DepreciationAndAmortization'],
  interest_expense: ['InterestExpense'],
  stock_based_compensation: ['ShareBasedCompensation'],
  dividends_paid: ['PaymentsOfDividends', 'PaymentsOfDividendsCommonStock'],
  share_repurchases: ['PaymentsForRepurchaseOfCommonStock'],
  debt_issued: ['ProceedsFromIssuanceOfLongTermDebt', 'ProceedsFromDebtNetOfIssuanceCosts'],
  debt_repaid: ['RepaymentsOfLongTermDebt', 'RepaymentsOfDebt'],
};

const PERIOD_STOCK_TAGS = {
  cash: ['CashAndCashEquivalentsAtCarryingValue'],
  short_term_investments: ['ShortTermInvestments'],
  total_debt: ['DebtCurrentAndNoncurrent', 'DebtLongtermAndShorttermCombinedAmount', 'LongTermDebt'],
  debt_current: ['DebtCurrent', 'LongTermDebtCurrent'],
  debt_noncurrent: ['LongTermDebtNoncurrent'],
  current_assets: ['AssetsCurrent'],
  current_liabilities: ['LiabilitiesCurrent'],
  total_assets: ['Assets'],
  stockholders_equity: ['StockholdersEquity'],
};

const PERIOD_SHARE_TAGS = ['WeightedAverageNumberOfDilutedSharesOutstanding', 'CommonStockSharesOutstanding'];

/**
 * Extracts validated 8Q + 4Y SEC financial period snapshots for company_financial_periods_v4.
 */
export function extractFinancialPeriods(companyfacts, submissions, cik, asOfDay) {
  const index = acceptanceIndex(submissions);
  const usGaap = companyfacts?.facts?.['us-gaap'] ?? {};
  const flowsByPeriod = new Map();
  const stocksByPeriodEnd = new Map();

  for (const [metric, aliases] of Object.entries(PERIOD_FLOW_TAGS)) {
    for (const tag of aliases) {
      const rows = usGaap?.[tag]?.units?.USD;
      if (!Array.isArray(rows)) continue;
      for (const r of rows) {
        const meta = index.get(r.accn);
        if (!meta || meta.form_type !== r.form || meta.filed !== r.filed || r.filed > asOfDay) continue;
        if (!r.start || !r.end || r.start > r.end || r.end > r.filed || !Number.isFinite(r.val)) continue;
        const duration = Math.round((Date.parse(r.end) - Date.parse(r.start)) / 86400000) + 1;
        const kind = (duration >= 70 && duration <= 110) ? 'Q' : (duration >= 350 && duration <= 380) ? 'Y' : null;
        if (!kind) continue;
        const pk = `${kind}|${r.start}|${r.end}|${r.filed}|${r.accn}`;
        const bucket = flowsByPeriod.get(pk) ?? { cik, period_kind: kind, period_start: r.start, period_end: r.end, filed_date: r.filed, accession: r.accn, facts: {} };
        if (!Object.hasOwn(bucket.facts, metric)) bucket.facts[metric] = r.val;
        flowsByPeriod.set(pk, bucket);
      }
    }
  }

  for (const [metric, aliases] of Object.entries(PERIOD_STOCK_TAGS)) {
    for (const tag of aliases) {
      const rows = usGaap?.[tag]?.units?.USD;
      if (!Array.isArray(rows)) continue;
      for (const r of rows) {
        const meta = index.get(r.accn);
        if (!meta || meta.form_type !== r.form || meta.filed !== r.filed || r.filed > asOfDay) continue;
        if (r.start != null || !r.end || r.end > r.filed || !Number.isFinite(r.val)) continue;
        const sk = `${r.end}|${r.accn}`;
        const s = stocksByPeriodEnd.get(sk) ?? {};
        if (!Object.hasOwn(s, metric)) s[metric] = r.val;
        stocksByPeriodEnd.set(sk, s);
      }
    }
  }

  for (const tag of PERIOD_SHARE_TAGS) {
    const rows = usGaap?.[tag]?.units?.shares;
    if (!Array.isArray(rows)) continue;
    for (const r of rows) {
      const meta = index.get(r.accn);
      if (!meta || meta.form_type !== r.form || meta.filed !== r.filed || r.filed > asOfDay) continue;
      if (r.start != null || !r.end || r.end > r.filed || !Number.isFinite(r.val) || r.val <= 0) continue;
      const sk = `${r.end}|${r.accn}`;
      const s = stocksByPeriodEnd.get(sk) ?? {};
      if (!Object.hasOwn(s, 'shares_diluted')) s.shares_diluted = r.val;
      stocksByPeriodEnd.set(sk, s);
    }
  }

  const pickByKind = kind => {
    const candidates = [...flowsByPeriod.values()]
      .filter(p => p.period_kind === kind && Number.isFinite(p.facts.revenue))
      .sort((a, b) => b.period_end.localeCompare(a.period_end) || b.filed_date.localeCompare(a.filed_date) || b.accession.localeCompare(a.accession));
    const unique = new Map();
    for (const p of candidates) {
      if (unique.has(p.period_end)) continue;
      const stock = stocksByPeriodEnd.get(`${p.period_end}|${p.accession}`) ?? {};
      const facts = { ...p.facts };
      for (const [k, v] of Object.entries(stock)) {
        if (['debt_current', 'debt_noncurrent'].includes(k)) continue;
        if (!Object.hasOwn(facts, k) && Number.isFinite(v)) facts[k] = v;
      }
      if (!Object.hasOwn(facts, 'total_debt') && Number.isFinite(stock.debt_current) && Number.isFinite(stock.debt_noncurrent) && stock.debt_current >= 0 && stock.debt_noncurrent >= 0) {
        facts.total_debt = stock.debt_current + stock.debt_noncurrent;
      }
      if (!Object.hasOwn(facts, 'gross_profit') && Number.isFinite(facts.revenue) && Number.isFinite(facts.cost_of_revenue)) {
        facts.gross_profit = facts.revenue - facts.cost_of_revenue;
      }
      const row = {
        cik: p.cik,
        period_kind: kind,
        period_start: p.period_start,
        period_end: p.period_end,
        filed_date: p.filed_date,
        accession: p.accession,
        sec_public_facts_json: JSON.stringify(facts),
      };
      if (serializeFinancialPeriodV4(row, cik, asOfDay, kind)) {
        unique.set(p.period_end, row);
      }
    }
    return [...unique.values()].slice(0, kind === 'Q' ? 8 : 4).reverse();
  };

  return [...pickByKind('Q'), ...pickByKind('Y')];
}

/**
 * Fetches SEC Form 4 XML filings within the last ~105 days and runs strict aggregateForm4V4().
 */
export async function fetchForm4Aggregate(submissions, cik, asOfDay, maxFilings = 40, readXml = null) {
  const recent = submissions?.filings?.recent;
  if (!Array.isArray(recent?.accessionNumber)) {
    return { as_of_date: asOfDay, status: 'MISSING', buy_count: null, sell_count: null, buy_shares: null, sell_shares: null, fetchedCount: 0 };
  }
  const windowStart = new Date(Date.parse(asOfDay) - 105 * 86400000).toISOString().slice(0, 10);
  const candidates = [];
  let metadataComplete = true;
  for (let i = 0; i < recent.accessionNumber.length; i++) {
    const form = recent.form?.[i];
    const filed = recent.filingDate?.[i];
    const accn = recent.accessionNumber?.[i];
    const acceptedAt = recent.acceptanceDateTime?.[i];
    const primaryDoc = recent.primaryDocument?.[i];
    if (!['4', '4/A'].includes(form) || !filed || filed > asOfDay || filed < windowStart) continue;
    if (!/^\d{10}-\d{2}-\d{6}$/.test(accn??'') || !acceptedAt || !primaryDoc) {metadataComplete=false;continue;}
    const rawFile = String(primaryDoc).split('/').pop();
    if (!/^[A-Za-z0-9_.-]+\.xml$/.test(rawFile??'')) {metadataComplete=false;continue;}
    candidates.push({ accn, acceptedAt, form, filed, rawFile });
  }
  const selected = candidates.slice(0, maxFilings);
  const coverageComplete = metadataComplete && candidates.length <= maxFilings;
  const cikNum = String(Number(cik));
  const parsedFilings = [];
  let fetchOk = true;
  for (const item of selected) {
    const adshNoDash = item.accn.replace(/-/g, '');
    const url = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${adshNoDash}/${item.rawFile}`;
    try {
      const xml = readXml ? await readXml({cik,accession:item.accn,file:item.rawFile}) : await fetchSec(url, 'application/xml,text/xml,*/*');
      if(typeof xml!=='string'||!xml.length||Buffer.byteLength(xml)>8*1024*1024)throw Error('V4_FORM4_XML_INVALID');
      const parsed = parseForm4Xml(xml);
      parsedFilings.push({ accession: item.accn, acceptedAt: item.acceptedAt, parsed });
      if(!readXml)await sleep(120);
    } catch {
      fetchOk = false;
      break;
    }
  }
  const agg = aggregateForm4V4({
    issuerCik: cik,
    asOf: asOfDay,
    filings: parsedFilings,
    coverageComplete: coverageComplete && fetchOk,
  });
  return {
    as_of_date: asOfDay,
    status: agg.status,
    buy_count: agg.status === 'READY' ? agg.buy_count : null,
    sell_count: agg.status === 'READY' ? agg.sell_count : null,
    buy_shares: agg.status === 'READY' ? agg.buy_shares : null,
    sell_shares: agg.status === 'READY' ? agg.sell_shares : null,
    fetchedCount: parsedFilings.length,
  };
}

export function buildPublicD1Sql({
  cik,
  ticker,
  nameKo,
  sic,
  sector,
  exchange,
  snapshot,
  peerAxes,
  target,
  quarterSnapshots = [],
  quarterTargets = [],
  financialPeriods = [],
  form4 = null,
  updatedAtIso,
}) {
  const scoreCols = [
    'as_of_date','cik','engine_version','status','coverage_level','peer_group_label','peer_fallback',
    'final_score','raw_rank_pct','survival_grade','axis_g','axis_p','axis_c','axis_q','axis_s','axis_v','axis_r',
    'red_flag_summaries_json','sec_public_facts_json',
  ];
  const insertScore = s => `INSERT OR REPLACE INTO company_scores_v4 (${scoreCols.join(',')}) VALUES (${scoreCols.map(c => sqlVal(s[c])).join(',')});`;
  const effectivePeerAxes = peerAxes ?? {
    axis_g: null, axis_p: null, axis_c: null, axis_q: null, axis_s: null, axis_v: null, axis_r: null,
  };

  const stmts = [
    `INSERT OR REPLACE INTO company_universe_v4 (cik,ticker,company_name,sic,sector_code,exchange,profile_type,exclude_reason,updated_at) VALUES (${[
      sqlVal(cik), sqlVal(ticker), sqlVal(nameKo), sqlVal(sic), sqlVal(sector), sqlVal(exchange), sqlVal('GENERAL'), 'NULL', sqlVal(updatedAtIso),
    ].join(',')});`,
    ...quarterSnapshots.map(insertScore),
    insertScore(snapshot),
    `INSERT OR REPLACE INTO company_peer_axes_v4 (cik,as_of_date,engine_version,axis_g,axis_p,axis_c,axis_q,axis_s,axis_v,axis_r) VALUES (${[
      sqlVal(cik), sqlVal(snapshot.as_of_date), sqlVal(snapshot.engine_version),
      sqlVal(effectivePeerAxes.axis_g), sqlVal(effectivePeerAxes.axis_p), sqlVal(effectivePeerAxes.axis_c), sqlVal(effectivePeerAxes.axis_q),
      sqlVal(effectivePeerAxes.axis_s), sqlVal(effectivePeerAxes.axis_v), sqlVal(effectivePeerAxes.axis_r),
    ].join(',')});`,
    `INSERT OR REPLACE INTO company_target_prices_v4 (cik,as_of_date,engine_version,currency,status,target_price) VALUES (${[
      sqlVal(target.cik), sqlVal(target.as_of_date), sqlVal(target.engine_version),
      sqlVal(target.currency), sqlVal(target.status), sqlVal(target.target_price),
    ].join(',')});`,
    ...quarterTargets.map(qt => `INSERT OR REPLACE INTO company_target_prices_v4 (cik,as_of_date,engine_version,currency,status,target_price) VALUES (${[
      sqlVal(qt.cik), sqlVal(qt.as_of_date), sqlVal(qt.engine_version),
      sqlVal(qt.currency), sqlVal(qt.status), sqlVal(qt.target_price),
    ].join(',')});`),
    ...financialPeriods.map(p => `INSERT OR REPLACE INTO company_financial_periods_v4 (cik,period_kind,period_start,period_end,filed_date,accession,sec_public_facts_json) VALUES (${[
      sqlVal(p.cik), sqlVal(p.period_kind), sqlVal(p.period_start), sqlVal(p.period_end),
      sqlVal(p.filed_date), sqlVal(p.accession), sqlVal(p.sec_public_facts_json),
    ].join(',')});`),
  ];

  if (form4 && ['READY', 'MISSING'].includes(form4.status)) {
    stmts.push(
      `INSERT OR REPLACE INTO company_form4_v4 (cik,as_of_date,status,buy_count,sell_count,buy_shares,sell_shares) VALUES (${[
        sqlVal(cik), sqlVal(form4.as_of_date), sqlVal(form4.status),
        sqlVal(form4.buy_count), sqlVal(form4.sell_count), sqlVal(form4.buy_shares), sqlVal(form4.sell_shares),
      ].join(',')});`,
    );
  }

  return stmts.join('\n') + '\n';
}

export async function runTargetedCompanyV4({
  symbol,
  storedOnly = true,
  asOfIso = new Date().toISOString(),
  mpBase = 'E:\\ZGmini\\data\\pc-writer',
  maxPeers = 120,
  readForm4Xml = null,
} = {}) {
  const asOfDay = asOfIso.slice(0, 10);
  if (!Number.isFinite(Date.parse(asOfIso))) throw Error('V4_CUTOFF_INVALID');
  const incoming = nodePath.join(mpBase,'manual-input','e1-r5','incoming');
  const identity = resolveCompanyIdentity(JSON.parse(fs.readFileSync(nodePath.join(incoming,'company_tickers_exchange.json'),'utf8').replace(/^\uFEFF/,'')), symbol);
  const {cik, name, exchange} = identity;
  const submissions = readStoredSubmission(incoming,cik,symbol);
  const companyfacts = withCompanyFactsArchive(nodePath.join(incoming,'companyfacts.zip'), read => read(cik));
  if (!companyfacts) throw Error('V4_COMPANYFACTS_MISSING');

  const metadata = classifySic(submissions.sic, submissions);
  if (metadata.profile !== 'GENERAL') throw Error('V4_PROFILE_UNSUPPORTED');
  const rawFacts = convertCompanyFacts(companyfacts, submissions, cik, asOfIso);
  const normalized = normalizeCompany(rawFacts, asOfIso, cik, metadata);
  if (!Number.isFinite(normalized.shares_diluted)) {
    normalized.shares_diluted = latestSharesFromFacts(rawFacts);
  }

  // Load real local GENERAL peer basket (read-only) once and reuse across current + 8Q PIT snapshots.
  const localPeers = loadLocalPeerBasket(mpBase, asOfIso, cik, maxPeers);
  const allSymbols = [...new Set([symbol, ...localPeers.map(p => p.symbol)])];

  let marketBySymbol = new Map();
  let latestCloseBySymbol = new Map();
  let marketSource = 'UNAVAILABLE';
  try {
    marketBySymbol = readMarketInputs(mpBase, allSymbols, asOfIso);
    latestCloseBySymbol = readLatestCloseBySymbol(mpBase, allSymbols, asOfDay);
    const ionqMkt = marketBySymbol.get(symbol);
    marketSource = Number.isFinite(ionqMkt?.volatility)
      ? 'MARKETPARQUET_PAID_READONLY_COMPLETE'
      : 'MARKETPARQUET_PAID_READONLY_PARTIAL';
  } catch (err) {
    marketSource = `MARKETPARQUET_SKIPPED:${err?.message ?? 'ERROR'}`;
  }

  // Strictly internal PIT peer multiples (NEVER written to D1 or returned by public API).
  const peerEvToSales = [];
  const peerEvToEbitda = [];
  const peerUniverseEntries = [];
  for (const p of localPeers) {
    const px = latestCloseBySymbol.get(p.symbol);
    const mkt = attachInternalValuation(p.normalized, marketBySymbol.get(p.symbol), px);
    if (Number.isFinite(mkt.ev) && mkt.ev > 0) {
      if (Number.isFinite(p.normalized.revenue) && p.normalized.revenue > 0) {
        const evs = mkt.ev / p.normalized.revenue;
        if (evs > 0 && evs < 100) peerEvToSales.push(evs);
      }
      if (Number.isFinite(p.normalized.operating_income) && Number.isFinite(p.normalized.da)) {
        const ebitda = p.normalized.operating_income + p.normalized.da;
        if (ebitda > 0) {
          const eve = mkt.ev / ebitda;
          if (eve > 0 && eve < 150) peerEvToEbitda.push(eve);
        }
      }
    }
    peerUniverseEntries.push({ facts: p.normalized, market: mkt });
  }
  const realEvToSalesMedian = peerEvToSales.length >= 30 ? median(peerEvToSales) : null;
  const realEvToEbitdaMedian = peerEvToEbitda.length >= 30 ? median(peerEvToEbitda) : null;

  const ionqMarket = attachInternalValuation(normalized, marketBySymbol.get(symbol), latestCloseBySymbol.get(symbol));
  const evaluated = evaluateUniverse([{ facts: normalized, market: ionqMarket }, ...peerUniverseEntries]);
  const evaluation = evaluated.find(r => r.cik === cik);
  const peerEvaluations = evaluated.filter(r => r.cik !== cik && r.status !== 'EXCLUDED' && r.status !== 'MISSING');
  const peerAxes = computePeerAxes(peerEvaluations);

  const target = calculateTargetPriceV4({
    facts: normalized,
    evaluation,
    peerMultiples: {
      evToSalesMedian: realEvToSalesMedian,
      evToEbitdaMedian: realEvToEbitdaMedian,
    },
    qRev: latestTwoQRev(rawFacts, asOfIso),
    asOf: asOfDay,
  });

  const snapshot = publicSnapshot(evaluation, { cik: cik, as_of_date: asOfDay }, normalized);

  // Compute PIT 8-quarter score series & target price history (strictly < asOfDay).
  const quarterSnapshots = [];
  const quarterTargets = [];
  for (const qe of quarterEndsV4(asOfDay)) {
    if (qe >= asOfDay) continue;
    const qeIso = `${qe}T23:59:59Z`;
    let qeMarket = new Map();
    let qeClose = new Map();
    try {
      qeMarket = readMarketInputs(mpBase, allSymbols, qeIso);
      qeClose = readLatestCloseBySymbol(mpBase, allSymbols, qe);
    } catch {
      // Leave empty if stock_daily window doesn't cover this quarter.
    }
    const qRaw = convertCompanyFacts(companyfacts, submissions, cik, qeIso);
    const qNorm = normalizeCompany(qRaw, qeIso, cik, metadata);
    if (!Number.isFinite(qNorm.shares_diluted)) qNorm.shares_diluted = latestSharesFromFacts(qRaw);
    if (!Number.isFinite(qNorm.revenue) || !Number.isFinite(qNorm.total_assets) || qNorm.total_assets <= 0) continue;

    const qPeerEntries = [];
    const qEvs = [];
    const qEve = [];
    for (const p of localPeers) {
      const pNorm = normalizeCompany(p.rawFacts, qeIso, p.cik, p.metadata);
      if (!Number.isFinite(pNorm.revenue) || pNorm.revenue <= 0) continue;
      if (!Number.isFinite(pNorm.shares_diluted)) pNorm.shares_diluted = latestSharesFromFacts(p.rawFacts.filter(f => Date.parse(f.acceptance_at) <= Date.parse(qeIso) && f.period_end <= qe));
      const pMkt = attachInternalValuation(pNorm, qeMarket.get(p.symbol), qeClose.get(p.symbol));
      if (Number.isFinite(pMkt.ev) && pMkt.ev > 0) {
        const evs = pMkt.ev / pNorm.revenue;
        if (evs > 0 && evs < 100) qEvs.push(evs);
        if (Number.isFinite(pNorm.operating_income) && Number.isFinite(pNorm.da)) {
          const ebitda = pNorm.operating_income + pNorm.da;
          if (ebitda > 0) {
            const eve = pMkt.ev / ebitda;
            if (eve > 0 && eve < 150) qEve.push(eve);
          }
        }
      }
      qPeerEntries.push({ facts: pNorm, market: pMkt });
    }
    const qIonqMkt = attachInternalValuation(qNorm, qeMarket.get(symbol), qeClose.get(symbol));
    const qEval = evaluateUniverse([{ facts: qNorm, market: qIonqMkt }, ...qPeerEntries]).find(r => r.cik === cik);
    if (qEval && ['READY', 'PARTIAL'].includes(qEval.status) && Number.isFinite(qEval.finalScore)) {
      quarterSnapshots.push(publicSnapshot(qEval, { cik: cik, as_of_date: qe }, qNorm));
      const qt = calculateTargetPriceV4({
        facts: qNorm,
        evaluation: qEval,
        peerMultiples: {
          evToSalesMedian: qEvs.length >= 30 ? median(qEvs) : null,
          evToEbitdaMedian: qEve.length >= 30 ? median(qEve) : null,
        },
        qRev: latestTwoQRev(qRaw, qeIso),
        asOf: qe,
      });
      if (qt.status === 'READY' && Number.isFinite(qt.target_price) && qt.target_price > 0) {
        quarterTargets.push(qt);
      }
    }
  }

  // Extract validated 8Q + 4Y SEC financial periods & Form 4 90-day insider summary.
  const financialPeriods = extractFinancialPeriods(companyfacts, submissions, cik, asOfDay);
  const form4 = storedOnly && !readForm4Xml ? {as_of_date:asOfDay,status:'MISSING',buy_count:null,sell_count:null,buy_shares:null,sell_shares:null,fetchedCount:0} : await fetchForm4Aggregate(submissions, cik, asOfDay,40,readForm4Xml);

  const sql = buildPublicD1Sql({
    cik: cik,
    ticker: symbol,
    nameKo: name,
    sic: String(submissions.sic ?? ''),
    sector: metadata.sector ?? '',
    exchange,
    snapshot,
    peerAxes,
    target,
    quarterSnapshots,
    quarterTargets,
    financialPeriods,
    form4,
    updatedAtIso: asOfIso,
  });

  return {
    publicationAllowed: false,
    symbol: symbol,
    cik: cik,
    asOfDay,
    sector: metadata.sector ?? null,
    profile: metadata.profile ?? null,
    marketSource,
    secFactCount: rawFacts.length,
    peerUniverseCount: peerEvaluations.length,
    peerMultipleSampleCounts: {
      evToSales: peerEvToSales.length,
      evToEbitda: peerEvToEbitda.length,
    },
    evaluation: {
      status: evaluation.status,
      coverageWeight: evaluation.coverageWeight,
      finalScore: Number.isFinite(evaluation.finalScore) ? Number(evaluation.finalScore.toFixed(2)) : null,
      rawRankPct: Number.isFinite(evaluation.rankPct) ? Number(evaluation.rankPct.toFixed(2)) : null,
      peerFallback: evaluation.peerFallback,
      survivalGrade: evaluation.risk?.grade ?? null,
      axes: evaluation.axes,
    },
    peerAxes,
    quarterSeriesCount: quarterSnapshots.length,
    quarterSeriesDates: quarterSnapshots.map(q => ({ as_of_date: q.as_of_date, final_score: Number(q.final_score?.toFixed?.(2)) })),
    quarterTargetCount: quarterTargets.length,
    quarterTargetDates: quarterTargets.map(qt => ({ as_of_date: qt.as_of_date, target_price: qt.target_price })),
    financialPeriodCounts: {
      Q: financialPeriods.filter(p => p.period_kind === 'Q').length,
      Y: financialPeriods.filter(p => p.period_kind === 'Y').length,
    },
    form4,
    targetPrice: target,
    snapshot,
    sql,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const emitArg = process.argv.find(a => a.startsWith('--emit-sql='));
  runTargetedCompanyV4({symbol:parseSymbolArg(process.argv.slice(2))})
    .then(out => {
      if (emitArg) {
        const dest = emitArg.slice('--emit-sql='.length);
        fs.writeFileSync(dest, out.sql, 'utf8');
      }
      const { sql, ...printable } = out;
      console.log(JSON.stringify(printable, null, 2));
    })
    .catch(err => {
      console.error('TARGETED_COMPANY_FAILED:', err?.message ?? err);
      process.exit(1);
    });
}
