import test from 'node:test';
import assert from 'node:assert/strict';
import {convertCompanyFacts} from '../scripts/research/company-analysis-v4-readonly.mjs';
import {calculateFcfRunwayMonths, calculateTargetPriceV4, targetPriceBandV4} from '../lib/company-analysis-v4/target-price.mjs';
import {serializeCompanyV4, serializeTargetPriceV4} from '../lib/company-analysis-v4/public-read.mjs';
import {attachInternalValuation, computePeerAxes, buildPublicD1Sql, extractFinancialPeriods} from '../scripts/research/ionq-v4-golden-case.mjs';

const IONQ_CIK = '0001824920';
const AS_OF = '2026-12-27T00:00:00Z';
const DAY = '2026-12-27';

test('IONQ golden: expanded US-GAAP aliases (D&A, LongTermDebt, derived gross_profit, shares_diluted)', () => {
  const accn = '0001193125-26-449829';
  const submissions = {
    cik: 1824920,
    filings: {
      recent: {
        accessionNumber: [accn],
        acceptanceDateTime: ['2026-11-05T21:00:00Z'],
        form: ['10-Q'],
        filingDate: ['2026-11-05'],
      },
    },
  };
  const doc = {
    cik: 1824920,
    facts: {
      'us-gaap': {
        RevenueFromContractWithCustomerExcludingAssessedTax: {
          units: { USD: [{ accn, form: '10-Q', filed: '2026-11-05', start: '2026-07-01', end: '2026-09-30', val: 173_831_000 }] },
        },
        CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization: {
          units: { USD: [{ accn, form: '10-Q', filed: '2026-11-05', start: '2026-07-01', end: '2026-09-30', val: 135_804_000 }] },
        },
        DepreciationAndAmortization: {
          units: { USD: [{ accn, form: '10-Q', filed: '2026-11-05', start: '2026-07-01', end: '2026-09-30', val: 127_642_000 }] },
        },
        LongTermDebt: {
          units: { USD: [{ accn, form: '10-Q', filed: '2026-11-05', end: '2026-09-30', val: 65_610_000 }] },
        },
        CommonStockSharesOutstanding: {
          units: { shares: [{ accn, form: '10-Q', filed: '2026-11-05', end: '2026-09-30', val: 408_947_279 }] },
        },
      },
    },
  };

  const facts = convertCompanyFacts(doc, submissions, IONQ_CIK, AS_OF);
  const byKey = Object.fromEntries(facts.map(f => [f.metric_key, f]));

  assert.equal(byKey.da.value_num, 127_642_000);
  assert.equal(byKey.total_debt.value_num, 65_610_000);
  assert.equal(byKey.gross_profit.value_num, 173_831_000 - 135_804_000);
  assert.equal(byKey.shares_diluted.unit, 'shares');
  assert.equal(byKey.shares_diluted.value_num, 408_947_279);
  assert.equal(byKey.cost_of_revenue, undefined);
});

test('calculateTargetPriceV4 supports V04 (NTM EV/Sales + burn adjustment) and V01 (NTM EV/EBITDA) plus 3-point band', () => {
  // V04 path (IONQ-style negative EBITDA, zero growth baseline -> gm defaults 0.40 -> fGm=0.86666 -> mV04=17.33 capped at 12.0!)
  const ionqTarget = calculateTargetPriceV4({
    facts: {
      cik: IONQ_CIK,
      revenue: 250_000_000,
      operating_income: -400_000_000,
      da: 100_000_000,
      cash: 200_000_000,
      short_term_investments: 800_000_000,
      total_debt: 65_000_000,
      shares_diluted: 400_000_000,
    },
    evaluation: { status: 'READY', finalScore: 50 },
    peerMultiples: { evToSalesMedian: 20 },
    asOf: DAY,
  });
  // mV04 capped at 12.0, impliedEv = 3.0B, burnEst = 280M, fwdNetCash = 935M - 140M = 795M, equity = 3.795B / 400M = 9.49
  assert.equal(ionqTarget.status, 'READY');
  assert.equal(ionqTarget.currency, 'USD');
  assert.equal(ionqTarget.target_price, 9.49);
  assert.deepEqual(targetPriceBandV4(ionqTarget.target_price), { intrinsic: 9.49, low: 11.59, base: 14.16, high: 17.29 });
  assert.equal(targetPriceBandV4(null), null);
  for (const forbidden of ['upside', 'currentPrice', 'peerMedian', 'evToSalesMedian', 'impliedEv', 'weights']) {
    assert.equal(Object.hasOwn(ionqTarget, forbidden), false);
  }

  // V01 path (profitable positive EBITDA)
  const profTarget = calculateTargetPriceV4({
    facts: {
      cik: '0000000001',
      revenue: 1_000_000_000,
      operating_income: 200_000_000,
      da: 50_000_000,
      cash: 100_000_000,
      short_term_investments: 0,
      total_debt: 100_000_000,
      shares_diluted: 100_000_000,
    },
    evaluation: { status: 'READY', finalScore: 100 },
    peerMultiples: { evToEbitdaMedian: 16, evToSalesMedian: 4 },
    asOf: DAY,
  });
  // qualityMult = 1.25, impliedEv = 250M * 16 * 1.25 = 5B, netCash = 0, /100M = 50.00
  assert.equal(profTarget.status, 'READY');
  assert.equal(profTarget.target_price, 50);

  // Fail-closed MISSING cases
  assert.equal(
    calculateTargetPriceV4({
      facts: { cik: IONQ_CIK, revenue: 100, shares_diluted: 0 },
      evaluation: { status: 'READY', finalScore: 50 },
      peerMultiples: { evToSalesMedian: 10 },
      asOf: DAY,
    }).status,
    'MISSING',
  );
  assert.equal(
    calculateTargetPriceV4({
      facts: { cik: IONQ_CIK, revenue: 100, shares_diluted: 10 },
      evaluation: { status: 'EXCLUDED', finalScore: null },
      peerMultiples: { evToSalesMedian: 10 },
      asOf: DAY,
    }).status,
    'MISSING',
  );
});

test('serializeCompanyV4 + serializeTargetPriceV4 enforce strict public allowlist for IONQ', () => {
  const row = {
    cik: IONQ_CIK,
    as_of_date: DAY,
    engine_version: 'v4.0.0',
    status: 'READY',
    coverage_level: 'MEDIUM',
    peer_fallback: 1,
    final_score: 52.4,
    raw_rank_pct: 48.2,
    survival_grade: 'Caution',
    axis_g: 85,
    axis_p: 20,
    axis_c: 30,
    axis_q: 25,
    axis_s: 60,
    axis_v: null,
    axis_r: 45,
    red_flag_summaries_json: JSON.stringify(['현금 소진 기간 조건 해당']),
    sec_public_facts_json: JSON.stringify({ revenue: 173_831_000, market_cap: 9999, ev: 9999, ev_to_sales: 99 }),
  };
  const pub = serializeCompanyV4(row, DAY);
  assert.equal(pub.cik, IONQ_CIK);
  assert.equal(pub.tabs.summary.final_score, 52.4);
  assert.equal(pub.tabs.earnings.revenue, 173_831_000);
  assert.equal(Object.hasOwn(pub.tabs.earnings, 'market_cap'), false);
  assert.equal(Object.hasOwn(pub.tabs.earnings, 'ev'), false);

  const tgt = serializeTargetPriceV4(
    { cik: IONQ_CIK, as_of_date: DAY, engine_version: 'v4.0.0', currency: 'USD', status: 'READY', target_price: 29.5, upside: 12 },
    IONQ_CIK,
    DAY,
  );
  assert.deepEqual(tgt, { target_price: 29.5, currency: 'USD', as_of_date: DAY, status: 'READY' });
});

test('attachInternalValuation, computePeerAxes, extractFinancialPeriods, and buildPublicD1Sql emit complete allowlisted SQL', () => {
  const mkt = attachInternalValuation(
    { shares_diluted: 100, total_debt: 50, cash: 20, short_term_investments: 10 },
    { volatility: 0.4, mdd: 0.2, return_6m: 0.1, return_1m: 0.05 },
    10,
  );
  assert.equal(mkt.market_cap, 1000);
  assert.equal(mkt.ev, 1020);

  const peerAxes = computePeerAxes([
    { axes: { G: 40, P: 50, C: 60, Q: 30, S: 70, V: 20, R: 80 } },
    { axes: { G: 60, P: 70, C: null, Q: 50, S: 50, V: 40, R: 60 } },
  ]);
  assert.deepEqual(peerAxes, {
    axis_g: 50, axis_p: 60, axis_c: 60, axis_q: 40, axis_s: 60, axis_v: 30, axis_r: 70,
  });

  const accn = '0001193125-26-449829';
  const submissions = {
    cik: 1824920,
    filings: { recent: { accessionNumber: [accn], acceptanceDateTime: ['2026-11-05T21:00:00Z'], form: ['10-Q'], filingDate: ['2026-11-05'] } },
  };
  const cf = {
    cik: 1824920,
    facts: {
      'us-gaap': {
        Revenues: { units: { USD: [{ accn, form: '10-Q', filed: '2026-11-05', start: '2026-07-01', end: '2026-09-30', val: 1000 }] } },
        OperatingIncomeLoss: { units: { USD: [{ accn, form: '10-Q', filed: '2026-11-05', start: '2026-07-01', end: '2026-09-30', val: -200 }] } },
      },
    },
  };
  const periods = extractFinancialPeriods(cf, submissions, IONQ_CIK, DAY);
  assert.equal(periods.length, 1);
  assert.equal(periods[0].period_kind, 'Q');

  const snapshot = {
    as_of_date: DAY, cik: IONQ_CIK, engine_version: 'v4.0.0', status: 'PARTIAL', coverage_level: 'MEDIUM',
    peer_group_label: '전체 일반기업 비교', peer_fallback: 1, final_score: 55, raw_rank_pct: 61,
    survival_grade: 'Caution', axis_g: 99, axis_p: 8, axis_c: null, axis_q: 1, axis_s: 99, axis_v: 42, axis_r: 2,
    red_flag_summaries_json: '[]', sec_public_facts_json: JSON.stringify({ revenue: 1000 }),
  };
  const sql = buildPublicD1Sql({
    cik: IONQ_CIK, ticker: 'IONQ', nameKo: '아이온큐', sic: '7370', sector: '기술', exchange: 'NYSE',
    snapshot, peerAxes,
    target: { cik: IONQ_CIK, as_of_date: DAY, engine_version: 'v4.0.0', currency: 'USD', status: 'READY', target_price: 5.77 },
    quarterSnapshots: [{ ...snapshot, as_of_date: '2026-09-30', final_score: 50 }],
    quarterTargets: [{ cik: IONQ_CIK, as_of_date: '2026-09-30', engine_version: 'v4.0.0', currency: 'USD', status: 'READY', target_price: 4.12 }],
    financialPeriods: periods,
    form4: { as_of_date: DAY, status: 'READY', buy_count: 1, sell_count: 2, buy_shares: 100, sell_shares: 200 },
    updatedAtIso: AS_OF,
  });

  // Ensure peerAxes row uses real averages (50,60,60,40,60,30,70), NOT IONQ's own (99,8,NULL,1,99,42,2).
  assert.match(sql, /INSERT OR REPLACE INTO company_peer_axes_v4[^;]+VALUES \('0001824920','2026-12-27','v4\.0\.0',50,60,60,40,60,30,70\);/);
  assert.match(sql, /INSERT OR REPLACE INTO company_financial_periods_v4/);
  assert.match(sql, /INSERT OR REPLACE INTO company_form4_v4/);
  assert.match(sql, /'2026-09-30'/);
  for (const forbidden of ['market_cap', 'ev_to_sales', 'ev_to_ebitda', 'upside', 'base_score', 'effective_weight', 'survival_cap', 'raw_value']) {
    assert.equal(sql.includes(forbidden), false, `forbidden leak: ${forbidden}`);
  }
});

test('SPEC v2.0 Phase 1 finish: V01 +25% cap, long_term_marketable_securities, dei cover shares fallback, and FCF runway', () => {
  // V01 +25% EBITDA growth cap (cyclical peak protection)
  const v01Capped = calculateTargetPriceV4({
    facts: {
      cik: '0000000001',
      revenue: 2_000_000_000,
      prior_revenue: 1_000_000_000,
      operating_income: 400_000_000,
      prior_operating_income: 200_000_000,
      da: 100_000_000,
      cash: 100_000_000,
      short_term_investments: 0,
      long_term_marketable_securities: 50_000_000,
      total_debt: 100_000_000,
      shares_diluted: 100_000_000,
    },
    evaluation: { status: 'READY', finalScore: 50 },
    peerMultiples: { evToEbitdaMedian: 10, evToSalesMedian: 4 },
    asOf: DAY,
  });
  // gYoY = +100% -> gFwd = +40%, opGrowth*0.40 = +40% -> V01 capped at +25%!
  // rawEbitda = 500M * 1.25 = 625M, qualityMult = 1.0, impliedEv = 6.25B, netCash = 100 + 50 - 100 = 50M
  // equity = 6.30B / 100M = 63.00
  assert.equal(v01Capped.status, 'READY');
  assert.equal(v01Capped.target_price, 63);

  // FCF runway (IONQ case: $932.3M / $688.5M * 12 = 16.25m, profitable case null)
  assert.equal(
    calculateFcfRunwayMonths({
      cash: 209_500_000,
      short_term_investments: 788_400_000,
      total_debt: 65_600_000,
      ocf: -600_000_000,
      capex: 88_500_000,
      operating_income: -1_200_000_000,
    }),
    16.25,
  );
  assert.equal(
    calculateFcfRunwayMonths({ cash: 100, ocf: 50, capex: 20, operating_income: 10 }),
    null,
  );
  assert.equal(
    calculateFcfRunwayMonths({ operating_income: -100 }),
    null,
  );

  // Non-current marketable securities + dei cover shares fallback in convertCompanyFacts
  const accn = '0001193125-26-449829';
  const submissions = {
    cik: 1824920,
    filings: { recent: { accessionNumber: [accn], acceptanceDateTime: ['2026-11-05T21:00:00Z'], form: ['10-Q'], filingDate: ['2026-11-05'] } },
  };
  const doc = {
    cik: 1824920,
    facts: {
      'us-gaap': {
        MarketableSecuritiesNoncurrent: {
          units: { USD: [{ accn, form: '10-Q', filed: '2026-11-05', end: '2026-09-30', val: 42_000_000 }] },
        },
        AvailableForSaleSecuritiesDebtMaturitiesAfterOneThroughFiveYearsFairValue: {
          units: { USD: [{ accn, form: '10-Q', filed: '2026-11-05', end: '2026-06-30', val: 671_522_000 }] },
        },
      },
      dei: {
        EntityCommonStockSharesOutstanding: {
          units: { shares: [{ accn, form: '10-Q', filed: '2026-11-05', end: '2026-09-30', val: 410_000_000 }] },
        },
      },
    },
  };
  const converted = convertCompanyFacts(doc, submissions, IONQ_CIK, AS_OF);
  const byKey = Object.fromEntries(converted.map(f => [f.metric_key, f]));
  const ltms2026q3 = converted.find(f => f.metric_key === 'long_term_marketable_securities' && f.period_end === '2026-09-30');
  const ltms2026q2 = converted.find(f => f.metric_key === 'long_term_marketable_securities' && f.period_end === '2026-06-30');
  assert.equal(ltms2026q3.value_num, 42_000_000);
  assert.equal(ltms2026q2.value_num, 671_522_000);
  assert.equal(byKey.shares_diluted.value_num, 410_000_000);
});
