import { createHash } from 'node:crypto';
import { ETF_GF_PUBLIC_CONTRACTS } from '../../worker/nasdaq-fg-public-r1.mjs';
import { PAID_THEME_KEY } from '../../worker/theme-paid-contract.mjs';
import { acceptanceIndex, convertCompanyFacts } from './company-analysis-v4-readonly.mjs';

export const THEME_READ = Object.freeze({
 sql: "SELECT body, stored_at FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key=?",
 bind: Object.freeze(['output', PAID_THEME_KEY, 'current'])
});
export const CATEGORIES = Object.freeze(['themeFg','sectorFg','marketFg','quarters','marketSignal','apiHealth','sectorRotation']);
const stamp = s => typeof s === 'string' && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(s) ? Date.parse(s) : NaN;
const sha = b => createHash('sha256').update(b).digest('hex');

// Current snapshots are diagnostic only: stored_at is not historical publication evidence.
export async function readCurrentTheme(db) {
 const row = await db.prepare(THEME_READ.sql).bind(...THEME_READ.bind).first();
 return { status: row ? 'CURRENT_ONLY' : 'MISSING', historicalPublicationVerified: false,
 sourceSha256: typeof row?.body === 'string' ? sha(row.body) : null };
}

// SEC acceptance is evidence of filing availability, not of score publication.
export function extractSecFacts(companyFacts, submissions, asOf) {
 const cik = '0001824920';
 return { provenance: 'RECONSTRUCTED', scorePublicationVerified: false,
 filings: [...acceptanceIndex(submissions).entries()].filter(([,v]) => stamp(v.acceptance_at) <= stamp(asOf)),
 facts: convertCompanyFacts(companyFacts, submissions, cik, asOf) };
}

// Caller supplies authenticated archival bytes and an independently pinned hash.
// No current snapshot, reconstructed score, or future observation may pass.
export function extractObserved(bytes, expectedSha256, category, cutoff) {
 if (!CATEGORIES.includes(category) || !Number.isFinite(stamp(cutoff))) throw Error('HISTORICAL_CONTRACT_INVALID');
 if (!Buffer.isBuffer(bytes) || !/^[a-f0-9]{64}$/.test(expectedSha256 ?? '') || sha(bytes) !== expectedSha256) throw Error('HISTORICAL_HASH_MISMATCH');
 const records = JSON.parse(bytes.toString('utf8'));
 if (!Array.isArray(records)) throw Error('HISTORICAL_RECORDS_INVALID');
 return records.filter(r => r?.category === category && r.symbol === 'IONQ' &&
 r.provenance === 'OBSERVED_PUBLICATION' && typeof r.source === 'string' && r.source.trim() &&
 /^[a-f0-9]{64}$/.test(r.sourceSha256 ?? '') &&
 Number.isFinite(stamp(r.publishedAt)) && Number.isFinite(stamp(r.availableAt)) &&
 stamp(r.publishedAt) <= stamp(r.availableAt) && stamp(r.availableAt) <= stamp(cutoff));
}

const feedRead = key => Object.freeze({sql:THEME_READ.sql,bind:Object.freeze(['output',key,'current'])});
export const CURRENT_READS = Object.freeze({
 themeFg:THEME_READ,
 sectorFg:feedRead('sector-fear-greed-r3'),
 marketFg:feedRead(ETF_GF_PUBLIC_CONTRACTS.nasdaq.key),
 marketSignal:Object.freeze({sql:"SELECT body, stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?",bind:Object.freeze(['current'])}),
 apiHealth:feedRead('api-connection-health'),
 sectorRotation:feedRead('sector-rotation-index-r2')
});
// Diagnostic inventory only. Current records cannot prove historical availability.
export async function inspectCurrentStores(db) {
 const out={};
 for(const [category,contract] of Object.entries(CURRENT_READS)){
  const row=await db.prepare(contract.sql).bind(...contract.bind).first();
  out[category]={status:row?'CURRENT_ONLY':'MISSING',historicalPublicationVerified:false,sourceSha256:typeof row?.body==='string'?sha(row.body):null};
 }
 return {publicationAllowed:false,operationalWrites:0,stores:out};
}
