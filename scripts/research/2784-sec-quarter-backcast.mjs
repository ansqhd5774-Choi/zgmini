import {parseSectorFearGreedR3PitCsv} from '../../lib/market-score/sector-fear-greed-r3-rolling.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {acceptanceIndex,evaluateStoredInputs} from './company-analysis-v4-readonly.mjs';
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
const cik='0001824920',symbol='IONQ';
const stamp=s=>typeof s==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(s)?Date.parse(s):NaN;
export function filingCutoffs(submissions,from,through){
 if(String(submissions?.cik).padStart(10,'0')!==cik||!Number.isFinite(stamp(from))||!Number.isFinite(stamp(through))||stamp(from)>stamp(through))throw Error('BACKCAST_INPUT_INVALID');
 return [...acceptanceIndex(submissions)].filter(([,v])=>stamp(v.acceptance_at)>=stamp(from)&&stamp(v.acceptance_at)<=stamp(through)).sort((a,b)=>stamp(a[1].acceptance_at)-stamp(b[1].acceptance_at)||a[0].localeCompare(b[0]));
}
export function reconstructQuarters(base,document,submissions,{from,through,metadata}){
 if(String(document?.cik).padStart(10,'0')!==cik)throw Error('BACKCAST_IDENTITY_INVALID');
 return filingCutoffs(submissions,from,through).map(([accession,v])=>{
 const asOf=v.acceptance_at;
 const rows=evaluateStoredInputs(base,[{cik,symbol,document,submissions,metadata}],asOf);
 return {accession,filedDate:v.filed,asOf,provenance:'RECONSTRUCTED',scorePublicationVerified:false,peerUniverseVerified:false,rows};
 });
}
export function verifySubmissions(bytes,expectedSha256,from,through){
 if(!Buffer.isBuffer(bytes)||!/^[a-f0-9]{64}$/.test(expectedSha256??'')||createHash('sha256').update(bytes).digest('hex')!==expectedSha256)throw Error('BACKCAST_SUBMISSIONS_SHA_MISMATCH');
 const doc=JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
 if(!filingCutoffs(doc,from,through).length)throw Error('BACKCAST_NO_VALID_ACCEPTANCE');
 return doc;
}
export function runSecQuarterBackcast(base,{source='incoming',expectedSha256,from='2024-01-01T00:00:00Z',through='2026-12-24T23:59:59Z'}={}){
 if(!path.isAbsolute(base))throw Error('BACKCAST_BASE_INVALID');
 const incoming=path.join(base,'manual-input','e1-r5','incoming');
 if(!['incoming','intake'].includes(source))throw Error('BACKCAST_SOURCE_INVALID');
 const sourcePath=source==='intake'?path.join(base,'ionq-submissions-intake','CIK'+cik+'.json'):path.join(incoming,'submissions','CIK'+cik+'.json');
 const bytes=fs.readFileSync(sourcePath);
 const submissions=verifySubmissions(bytes,expectedSha256,from,through);
 const quarters=withCompanyFactsArchive(path.join(incoming,'companyfacts.zip'),read=>{
 const document=read(cik);
 if(!document)throw Error('BACKCAST_FACTS_MISSING');
 return reconstructQuarters(base,document,submissions,{from,through,metadata:{profile:'UNKNOWN',sector:null}});
 });
 return {symbol,source,quarters,submissionsSha256:createHash('sha256').update(bytes).digest('hex'),replayEligible:false,publicationAllowed:false,operationalWrites:0};
}

export function inspectPitMembership(csv){
 const pit=parseSectorFearGreedR3PitCsv(csv);
 const intervals=pit.byTicker.IONQ??[];
 return {intervals,memberCount:pit.entries.length,sourceUniverse:'SP500',v4PeerUniverseVerified:false,v4IndustryVerified:false};
}
export function runPitMembershipResearch(base){
 if(!path.isAbsolute(base))throw Error('BACKCAST_BASE_INVALID');
 const bytes=fs.readFileSync(path.join(base,'local-sector-fear-greed-r1-pit-gics.csv'));
 return {...inspectPitMembership(bytes.toString('utf8')),sourceSha256:createHash('sha256').update(bytes).digest('hex'),operationalWrites:0,publicationAllowed:false};
}
