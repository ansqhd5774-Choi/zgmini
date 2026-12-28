import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../scripts/research/company-v4-targeted.mjs',import.meta.url),'utf8');
test('peer basket uses declared input reads without existence preflight',()=>{
 const body=source.slice(source.indexOf('function loadLocalPeerBasket('),source.indexOf('const PERIOD_FLOW_TAGS'));
 assert.ok(body.startsWith('function loadLocalPeerBasket('));
 assert.doesNotMatch(body,/fs\.existsSync\(/);
 assert.match(body,/fs\.readFileSync\(tickerPath,/);
 assert.match(body,/fs\.readdirSync\(subDir\)/);
 assert.match(body,/withCompanyFactsArchive\(cfArchive,/);
});
