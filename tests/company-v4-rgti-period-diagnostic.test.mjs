import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../scripts/research/company-v4-rgti-period-diagnostic.mjs',import.meta.url),'utf8');
test('RGTI diagnostic uses stored SEC facts, PIT accession and submitted dates',()=>{
 assert.match(source,/withCompanyFactsArchive/);
 assert.match(source,/acceptanceIndex/);
 assert.match(source,/meta\.form_type!==r\.form\|\|meta\.filed!==r\.filed/);
 assert.match(source,/r\.filed>asOf/);
 assert.match(source,/extractFinancialPeriods/);
 assert.match(source,/eligibleButNotDelivered/);
});
test('Form 4 diagnostic reports evidence without network or invented buys',()=>{
 assert.match(source,/storedOnlyForm4Status:'MISSING'/);
 assert.match(source,/recentFilings:0,eligibleXml:0,missingPrimaryXml:0/);
 for(const forbidden of ['fetch(', 'fetchSec(', 'writeFileSync(', 'INSERT OR REPLACE','publicationAllowed:true'])assert.equal(source.includes(forbidden),false);
});
