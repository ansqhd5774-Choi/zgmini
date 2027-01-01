import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createCompanyIdentityResolver,normalizeCompanyCik,normalizeCompanyExchange} from '../../lib/company-security-identity.mjs';
import {identifySubmissionFiscalCalendar} from '../../lib/company-fiscal-calendar.mjs';
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
import {buildCompanyFilingCandidate,buildIonqFilingCandidate} from '../../lib/ionq-filing-candidate.mjs';
import {isDeepStrictEqual} from 'node:util';
export function inspectExistingIonqSubmission(file,zip,asOf,expectedSha256){
 const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>33554432)throw Error('SUBMISSION_INVALID');
 const raw=fs.readFileSync(file),d=JSON.parse(raw.toString('utf8')),after=fs.lstatSync(file);
 if(st.size!==after.size||st.mtimeMs!==after.mtimeMs||st.ino!==after.ino)throw Error('SUBMISSION_CHANGED');
 const cik=normalizeCompanyCik(d.cik),ex=[...new Set((d.exchanges??[]).map(normalizeCompanyExchange))];
 if(cik!=='0001824920'||ex.length!==1||!ex[0]||!Array.isArray(d.tickers)||!d.filings)throw Error('SUBMISSION_IDENTITY_INVALID');
 const observedDate=new Date().toISOString().slice(0,10);
 const sha256=createHash('sha256').update(raw).digest('hex');
 if(!/^[a-f0-9]{64}$/.test(expectedSha256??'')||sha256!==expectedSha256)throw Error('SUBMISSION_SHA_MISMATCH');
 if(asOf>observedDate)throw Error('FUTURE_ANALYSIS_DATE');
 const identity=createCompanyIdentityResolver({fields:['cik','ticker','exchange'],data:d.tickers.map(t=>[cik,t,ex[0]])},{asOf:observedDate}).resolve({ticker:'IONQ',exchange:'NYSE'});
 const calendar=identifySubmissionFiscalCalendar(d,identity,{observedDate,asOf:observedDate});
 return withCompanyFactsArchive(zip,read=>{const doc=read(cik),out=buildCompanyFilingCandidate(doc,asOf,identity,calendar),legacy=buildIonqFilingCandidate(doc,asOf);return {observedDate,asOf,historicalMetadataVerified:false,replayEligible:false,bytes:raw.length,sha256,receiptHashMatch:sha256==='242a63b0cadcbe56c64288b0e9ea8475344dcf77b5742d35e7472a76cd30ce55',identityStatus:identity.status,fiscalYearEnd:calendar.fiscalYearEnd??null,status:out.status,periodEnd:out.periodEnd??null,availableFields:out.availableFields??0,legacyParity:isDeepStrictEqual(out,legacy),checks:[{availableFields:out.availableFields??0,identityResolved:Number(identity.status==='RESOLVED'),legacyParity:Number(isDeepStrictEqual(out,legacy))}],providerCalls:0,operationalWrites:0,publicationAllowed:false};});
}
