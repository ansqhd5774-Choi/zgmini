// Reference-only cache identity; independent of approved E1-R5 production normalization.
import {createHash} from 'node:crypto';
import {verifyEarningsReferenceHistory} from '../../lib/market-score/earnings-e1-r5-reference-history.mjs';
export const EARNINGS_REFERENCE_CACHE_VERSION='E1-R5-REFERENCE-CACHE-R1';
const hashOk=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const dateOk=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
export function earningsReferenceCacheIdentity({productionFingerprint,r3LedgerSha256,documentCorpusSha256,calculatorSha256,asOf,dates}={}){
 if(![productionFingerprint,r3LedgerSha256,documentCorpusSha256,calculatorSha256].every(hashOk)||!dateOk(asOf)||!Array.isArray(dates)||!dates.length||dates.length>400||!dates.every(d=>dateOk(d)&&d<asOf))return null;
 const canonical={version:EARNINGS_REFERENCE_CACHE_VERSION,productionFingerprint,r3LedgerSha256,documentCorpusSha256,calculatorSha256,asOf,dates:[...new Set(dates)].sort()};
 return {...canonical,sourceFingerprint:createHash('sha256').update(JSON.stringify(canonical)).digest('hex')};
}
export function readEarningsReferenceCache(cache,input){
 const identity=earningsReferenceCacheIdentity(input);
 if(!identity||cache?.version!==EARNINGS_REFERENCE_CACHE_VERSION||cache.sourceFingerprint!==identity.sourceFingerprint)return null;
 const reference=verifyEarningsReferenceHistory(cache.reference,identity);
 if(!reference||JSON.stringify(reference.points.map(p=>p.date))!==JSON.stringify(identity.dates))return null;
 return reference;
}
export function buildEarningsReferenceCache(reference,input){
 const identity=earningsReferenceCacheIdentity(input);
 if(!identity)return null;
 const cache={version:EARNINGS_REFERENCE_CACHE_VERSION,sourceFingerprint:identity.sourceFingerprint,reference};
 return readEarningsReferenceCache(cache,input)?cache:null;
}
