import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {readConfiguredAumRevision,aumRevisionApprovalMatches,configuredPublicationSchemaMatches} from '../scripts/pc-writer/theme-paid-registry.mjs';
import {hasDailyThemeInput,PAID_DAILY_MODE,PAID_HOURLY_MODE} from '../worker/theme-paid-contract.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const H='a'.repeat(64);
const oldRows=[{ticker:'EBIZ',aumUsd:100,aumAsOf:'2024-04-30',sourceUrl:'https://www.sec.gov/old'}];
const newRows=[{ticker:'EBIZ',aumUsd:28408463.82,aumAsOf:'2026-07-31',sourceUrl:'https://www.sec.gov/files/dera/data/form-n-port-data-sets/2026q3_nport.zip'}];
function fixture(run){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'theme-aum-revision-'));
 const registration={sha256:H,definition:{id:'ecommerce',etfs:['EBIZ'],aumEvidence:{path:'original.json',sha256:H}}};
 const file=path.join(root,'theme-config','aum-revisions','ecommerce.json');fs.mkdirSync(path.dirname(file),{recursive:true});
 const evidence={schema:'ZGMINI_THEME_AUM_EVIDENCE_V1',themeId:'ecommerce',datedOfficialAumApproved:true,rows:structuredClone(newRows)};
 const revision={schema:'ZGMINI_CONFIGURED_AUM_REVISION_V1',themeId:'ecommerce',definitionSha256:H,authorized:true,approvalReference:'USER_REQUEST',aumEvidence:{path:'revision.json',sha256:'b'.repeat(64)}};
 const readEvidence=(_root,ref)=>ref.path==='original.json'?{rows:oldRows}:evidence;
 const write=()=>fs.writeFileSync(file,JSON.stringify(revision));
 try{return run({root,registration,file,evidence,revision,readEvidence,write});}
 finally{fs.rmSync(root,{recursive:true,force:true});}
}
test('existing definitions and approvals remain valid with no AUM revision',()=>fixture(({root,registration,readEvidence})=>{
 assert.deepEqual(readConfiguredAumRevision({dataRoot:root,registration,readEvidence}),{rows:oldRows,revisionSha256:null});
 assert.equal(aumRevisionApprovalMatches({},null),true);
}));
test('new AUM binds the exact immutable definition and separate public approval hash',()=>fixture(({root,registration,file,readEvidence,write})=>{
 const before=structuredClone(registration);write();const result=readConfiguredAumRevision({dataRoot:root,registration,readEvidence});
 assert.deepEqual(result.rows,newRows);assert.equal(result.revisionSha256,hash(fs.readFileSync(file)));
 assert.equal(aumRevisionApprovalMatches({aumRevisionSha256:result.revisionSha256},result.revisionSha256),true);
 assert.equal(aumRevisionApprovalMatches({},result.revisionSha256),false);
 assert.equal(aumRevisionApprovalMatches({aumRevisionSha256:H},result.revisionSha256),false);
 assert.deepEqual(registration,before);
}));
test('wrong definition or missing authorization cannot revise AUM',()=>{
 for(const change of [r=>r.definitionSha256='c'.repeat(64),r=>r.authorized=false,r=>r.themeId='existing-published'])
  fixture(({root,registration,revision,readEvidence,write})=>{change(revision);write();assert.throws(()=>readConfiguredAumRevision({dataRoot:root,registration,readEvidence}),/AUM_REVISION_BINDING/);});
});
test('revision rejects duplicate/foreign tickers, non-numeric AUM and false dates',()=>{
 for(const change of [e=>e.rows.push(e.rows[0]),e=>e.rows[0].ticker='SPY',e=>e.rows[0].aumUsd='28408463.82',e=>e.rows[0].aumAsOf='2026-02-30',e=>e.rows[0].sourceUrl='http://unverified'])
  fixture(({root,registration,evidence,readEvidence,write})=>{change(evidence);write();assert.throws(()=>readConfiguredAumRevision({dataRoot:root,registration,readEvidence}),/AUM_REVISION_EVIDENCE/);});
});
test('V8 expands two themes only; 98 research ETFs are not 98 new themes',()=>{
 const plan=JSON.parse(fs.readFileSync(new URL('../config/theme-v8-expansion-20261231.json',import.meta.url)));
 assert.equal(plan.researchETFCount,98);assert.equal(plan.existingPublicThemes,38);assert.equal(plan.themes.length,2);
 assert.deepEqual(plan.themes.map(t=>t.label).sort(),['AI·소프트웨어','전자상거래']);
 assert.equal(plan.researchLedgerSha256,'8d84fd221e8220ebf9d2701205dc5b204cbedf8a31f511aa842cbd8198b2fa4c');
 for(const t of plan.themes){assert.ok(hasDailyThemeInput({...t,etfs:t.etfs.map(e=>e.ticker)}));assert.ok(t.etfs.every(e=>Number.isFinite(e.aumUsd)&&e.aumUsd>0));}
 assert.equal(hasDailyThemeInput({id:'ai-software-etf',etfs:['SPY']}),false);
 assert.equal(hasDailyThemeInput({id:'data-center-liquid-cooling',etfs:['COOL']}),false);
});
test('new publication format binds daily input without changing existing V1 registrations',()=>{
 const theme={id:'ecommerce',etfs:['EBIZ']},v2={schema:'ZGMINI_CONFIGURED_PUBLIC_APPROVAL_V2',sourcePriceMode:PAID_DAILY_MODE};
 assert.equal(configuredPublicationSchemaMatches(v2,theme),true);
 assert.equal(configuredPublicationSchemaMatches({...v2,sourcePriceMode:PAID_HOURLY_MODE},theme),false);
 assert.equal(configuredPublicationSchemaMatches(v2,{id:'existing-hourly',etfs:['EBIZ']}),false);
 assert.equal(configuredPublicationSchemaMatches({schema:'ZGMINI_CONFIGURED_PUBLIC_APPROVAL_V1'},{id:'existing-hourly'}),true);
 assert.notEqual(v2.schema,'ZGMINI_CONFIGURED_PUBLIC_APPROVAL_V1');
});
