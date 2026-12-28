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

export const COMPOSITE_ARCHIVE_READ = "SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key LIKE 'composite-observed:%' ORDER BY snapshot_key ASC";
// Calculation archive does not contain per-point public delivery receipts.
// Preserve the observed calculation timestamp without promoting it to publication.
export async function readCompositeArchive(db,cutoff){
 if(!Number.isFinite(stamp(cutoff)))throw Error('HISTORICAL_CONTRACT_INVALID');
 const {results}=await db.prepare(COMPOSITE_ARCHIVE_READ).all();
 if(!Array.isArray(results))throw Error('ARCHIVE_READ_INVALID');
 const observations=[];
 for(const row of results){
  const body=JSON.parse(row.body);
  if(body.version!=='COMPOSITE_CALCULATED_SCORES_R1'||row.snapshot_key!=='composite-observed:'+body.date||!Array.isArray(body.points)||!Number.isSafeInteger(row.stored_at))throw Error('ARCHIVE_ROW_INVALID');
  let previous=-Infinity;
  for(const p of body.points){
   const t=stamp(p.calculatedAt);
   if(!Number.isFinite(t)||t<=previous||p.calculatedAt.slice(0,10)!==body.date||t>row.stored_at||typeof p.score!=='number'||!Number.isFinite(p.score)||p.score<0||p.score>100)throw Error('ARCHIVE_POINT_INVALID');
   previous=t;
   if(t<=stamp(cutoff))observations.push({category:'marketSignal',symbol:'IONQ',provenance:'OBSERVED_CALCULATION',calculatedAt:p.calculatedAt,value:p.score,source:row.snapshot_key,sourceSha256:sha(row.body)});
  }
 }
 return {observations,historicalPublicationVerified:false,publicationAllowed:false,operationalWrites:0};
}

 // Latest filing receipt proves filing publication only, never a V4 score.
export function inspectFilingReceipt(bytes,cutoff){
 if(!Buffer.isBuffer(bytes)||!Number.isFinite(stamp(cutoff)))throw Error('FILING_RECEIPT_INVALID');
 const r=JSON.parse(bytes.toString('utf8'));
 const verified=r.status==='VERIFIED'&&Number.isSafeInteger(r.storedAt)&&r.storedAt>0&&r.storedAt<=stamp(cutoff)&&typeof r.body==='string';
 return {status:verified?'FILING_READBACK_VERIFIED':'UNVERIFIED',sourceSha256:sha(bytes),bodySha256:verified?sha(r.body):null,storedAt:verified?new Date(r.storedAt).toISOString():null,scorePublicationVerified:false};
}
export function inspectRotationReceipt(bytes,cutoff){
 if(!Buffer.isBuffer(bytes)||!Number.isFinite(stamp(cutoff)))throw Error('ROTATION_RECEIPT_INVALID');
 const r=JSON.parse(bytes.toString('utf8'));
 const verified=r.rotationActivity?.status==='VERIFIED'&&Number.isFinite(stamp(r.at))&&stamp(r.at)<=stamp(cutoff);
 return {status:verified?'LATEST_WRITER_VERIFIED':'UNVERIFIED',sourceSha256:sha(bytes),at:verified?r.at:null,historicalPublicationVerified:false};
}
