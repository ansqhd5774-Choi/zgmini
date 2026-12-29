import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
export function readRetainedAudit(base){
 const file=path.join(base,'manual-input/e1-r5/reports/e1-r5-sec-cross-filing-audit-last.json');
 const bytes=fs.readFileSync(file);
 const report=JSON.parse(bytes.toString('utf8'));
 const a=report.audit;
 if(!a||!Array.isArray(a.detail)||!Array.isArray(a.issuerPairs))throw Error('AUDIT_SCHEMA_INVALID');
 return {sourceSha256:createHash('sha256').update(bytes).digest('hex'),version:report.version,status:report.status,asOf:report.asOf,report,counts:{detail:a.detail.length,pairs:a.issuerPairs.length,current:a.currentIssuerCount,comparable:a.comparableIssuerCount,coverage:a.comparableIssuerCoverage},operationalWrites:0,providerCalls:0};
}
