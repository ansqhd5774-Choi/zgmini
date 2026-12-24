import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCore8} from '../lib/market-score/fund-flow-core8-r1.mjs';
import {attachCore8Candidate,projectCore8Candidate,CORE8_FIELDS} from '../lib/market-score/fund-flow-core8-publication.mjs';
test('unapproved Core8 never modifies official R54 response',()=>{
 const official=Object.freeze({method:'FUND_FLOW_R54_1',overall:Object.freeze({score:42}),domains:Object.freeze([])});
 const candidate=buildCore8({}, {asOf:'2026-12-22',mode:'phase1'});
 assert.equal(attachCore8Candidate(official,candidate),official);
 const projected=projectCore8Candidate(candidate);
 for(const row of Object.values(projected.rows))assert.deepEqual(Object.keys(row),CORE8_FIELDS);
 const next=attachCore8Candidate(official,candidate,{publicationAllowed:true});
 assert.equal(next.overall,official.overall);assert.equal(next.domains,official.domains);assert.equal(next.method,official.method);
 assert.equal(Object.hasOwn(official,'fundFlowCore8'),false);
 candidate.rows.C1_NET_LIQ.previous_raw=0;
 assert.equal(attachCore8Candidate(official,candidate,{publicationAllowed:true}),official);
});

test('approved projection preserves the complete official payload',()=>{
 const official={overall:{score:52.25},domains:[{id:'fundFlows',methodologyVersion:'FUND_FLOW_R54_1',score:58.01}]};
 const before=structuredClone(official);
 const candidate=buildCore8({}, {asOf:'2026-12-22',mode:'phase1'});
 const next=attachCore8Candidate(official,candidate,{publicationAllowed:true});
 const {fundFlowCore8,...rest}=next;
 assert.deepEqual(rest,before);
 assert.deepEqual(official,before);
 assert.equal(Object.keys(fundFlowCore8.rows).length,8);
});
