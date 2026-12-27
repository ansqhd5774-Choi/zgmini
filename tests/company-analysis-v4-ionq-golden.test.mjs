import test from 'node:test';
import assert from 'node:assert/strict';
import {convertCompanyFacts} from '../scripts/research/company-analysis-v4-readonly.mjs';
import {calculateTargetPriceV4} from '../lib/company-analysis-v4/target-price.mjs';
import {serializeCompanyV4, serializeTargetPriceV4} from '../lib/company-analysis-v4/public-read.mjs';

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

test('calculateTargetPriceV4 supports V04 (EV/Sales) unprofitable growth path and V01 (EV/EBITDA) profitable path', () => {
  // V04 path (IONQ-style negative EBITDA)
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
  // qualityMult = 1.0, impliedEv = 5B, netCash = 935M, impliedEquity = 5.935B / 400M = 14.84
  assert.equal(ionqTarget.status, 'READY');
  assert.equal(ionqTarget.currency, 'USD');
  assert.equal(ionqTarget.target_price, 14.84);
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
