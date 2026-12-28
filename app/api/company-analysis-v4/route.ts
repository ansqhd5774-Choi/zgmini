import {env} from 'cloudflare:workers';
import {readCompanyV4, readTargetPriceSeriesV4, readTargetPriceV4} from '../../../lib/company-analysis-v4/public-read.mjs';
import {calculateFcfRunwayMonths, targetPriceBandV4} from '../../../lib/company-analysis-v4/target-price.mjs';

// Read-only public allowlisted API for #2782 Company Analysis V4.
// No external fetch(), no DB writes, no raw prices, no multiples, no weights, no metric codes.
const KNOWN_SYMBOLS: Record<string, string> = {
  IONQ: '0001824920',
};

const CIK_RE = /^\d{10}$/;
const SYMBOL_RE = /^[A-Z0-9.-]{1,12}$/;

function coreDb(): D1Database | undefined {
  const native = env as unknown as {DB?: D1Database; DB_CORE?: D1Database};
  return native.DB_CORE ?? native.DB;
}

async function resolveCik(db: D1Database, rawSymbol: string | null, rawCik: string | null): Promise<{symbol: string | null; cik: string | null}> {
  if (rawCik && CIK_RE.test(rawCik) && Number(rawCik) > 0) {
    const sym = Object.entries(KNOWN_SYMBOLS).find(([, v]) => v === rawCik)?.[0] ?? null;
    return {symbol: sym, cik: rawCik};
  }
  const sym = rawSymbol ? rawSymbol.trim().toUpperCase() : '';
  if (!sym || !SYMBOL_RE.test(sym)) return {symbol: null, cik: null};
  if (Object.hasOwn(KNOWN_SYMBOLS, sym)) {
    return {symbol: sym, cik: KNOWN_SYMBOLS[sym]};
  }
  try {
    const row = await db
      .prepare('SELECT cik, ticker FROM company_universe_v4 WHERE ticker=? LIMIT 1')
      .bind(sym)
      .first() as {cik?: string; ticker?: string} | null;
    if (row?.cik && CIK_RE.test(row.cik) && Number(row.cik) > 0) {
      return {symbol: sym, cik: row.cik};
    }
  } catch {
    // Table may not exist yet; fail closed below.
  }
  return {symbol: sym, cik: null};
}

export async function GET(request: Request) {
  const db = coreDb();
  if (!db) {
    return Response.json(
      {status: 'UNAVAILABLE', reason: 'DB_UNAVAILABLE'},
      {status: 503, headers: {'Cache-Control': 'no-store'}},
    );
  }

  const url = new URL(request.url);
  const {symbol, cik} = await resolveCik(db, url.searchParams.get('symbol'), url.searchParams.get('cik'));
  if (!cik) {
    return Response.json(
      {status: 'NOT_FOUND', symbol, reason: 'COMPANY_NOT_FOUND'},
      {status: 404, headers: {'Cache-Control': 'no-store'}},
    );
  }

  const asOf = new Date().toISOString().slice(0, 10);
  const [v4, target, targetSeries] = await Promise.all([
    readCompanyV4(db, cik, asOf),
    readTargetPriceV4(db, cik, asOf),
    readTargetPriceSeriesV4(db, cik, asOf),
  ]);

  if (!v4) {
    return Response.json(
      {status: 'MISSING', symbol, cik, as_of_date: asOf, target_price: target?.target_price ?? null, target_price_status: target?.status ?? 'MISSING', currency: 'USD'},
      {status: 404, headers: {'Cache-Control': 'no-store'}},
    );
  }

  const s = v4.tabs.summary;
  const readyTarget = target?.status === 'READY' ? target.target_price : null;
  const band = readyTarget !== null ? targetPriceBandV4(readyTarget) : null;
  const fcfRunwayMonths = calculateFcfRunwayMonths({
    ...v4.tabs.earnings,
    ...v4.tabs.cash,
    ...v4.tabs.financial,
  });
  const isOperatingLoss = typeof v4.tabs.earnings.operating_income === 'number' && v4.tabs.earnings.operating_income < 0;
  return Response.json(
    {
      status: v4.status,
      symbol,
      cik: v4.cik,
      as_of_date: v4.as_of_date,
      engine_version: v4.engine_version,
      coverage_level: s.coverage_level,
      final_score: s.final_score,
      raw_rank_pct: s.raw_rank_pct,
      survival_grade: s.survival_grade,
      axes: {
        G: s.axis_g,
        P: s.axis_p,
        C: s.axis_c,
        Q: s.axis_q,
        S: s.axis_s,
        V: s.axis_v,
        R: s.axis_r,
      },
      target_price: readyTarget,
      target_price_low: band?.low ?? null,
      target_price_mid: band?.base ?? null,
      target_price_high: band?.high ?? null,
      target_price_status: target?.status ?? 'MISSING',
      target_price_series: targetSeries,
      fcf_runway_months: fcfRunwayMonths,
      is_operating_loss: isOperatingLoss,
      currency: 'USD',
    },
    {status: 200, headers: {'Cache-Control': 'no-store'}},
  );
}
