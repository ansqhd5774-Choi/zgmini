import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runSectorProvisional} from '../scripts/pc-writer/sector-provisional-cycle.mjs';
import {createQuotaFetch} from '../scripts/pc-writer/quota-fetch.mjs';

const now=Date.parse('2026-10-19T18:00:00Z');
const alpacaUrl='https://data.alpaca.markets/v2/stocks/bars?symbols=TEST';
const inputs={
 diagnostics:{stockLastDate:'2026-10-16'},
 pitCsv:['symbol,sector,date_added,date_removed',
  ...Array.from({length:500},(_,i)=>`TEST${i},Energy,2020-01-01,`)].join('\n'),
 stockRows:[],series:{},
};
const loadInputs=()=>inputs;

function withBase(fn){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-sector-provisional-quota-'));
 fs.writeFileSync(path.join(base,'providers.env'),'APCA_API_KEY_ID=MOCK_ONLY\nAPCA_API_SECRET_KEY=MOCK_ONLY\n');
 return Promise.resolve().then(()=>fn(base)).finally(()=>fs.rmSync(base,{recursive:true,force:true}));
}

for(const write of [false,true])test('retired sector live collector preserves data: '+write,()=>withBase(async base=>{
 let calls=0;const raw=path.join(base,'local-sector-provisional-input.json');
 fs.writeFileSync(raw,'previous');const before=fs.readdirSync(base).sort();
 const result=await runSectorProvisional(base,{now,write,fetchImpl:async()=>{calls++;throw Error('unexpected network');},loadInputs:()=>{throw Error('unexpected input load');}});
 assert.equal(result.status,'EXCLUDED_BY_USER');assert.equal(result.providerCalls,0);assert.equal(calls,0);
 assert.equal(fs.readFileSync(raw,'utf8'),'previous');assert.deepEqual(fs.readdirSync(base).sort(),before);
}));
