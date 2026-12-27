import test from 'node:test';
import assert from 'node:assert/strict';
import {parseForm4Xml,aggregateForm4V4} from '../lib/company-analysis-v4/form4.mjs';
const xml=(code='P',direction='A',shares='12.5',form='4')=>`<ownershipDocument><documentType>${form}</documentType><periodOfReport>2026-12-01</periodOfReport><issuer><issuerCik>123</issuerCik></issuer><reportingOwner><reportingOwnerId><rptOwnerCik>456</rptOwnerCik></reportingOwnerId></reportingOwner><nonDerivativeTable><nonDerivativeTransaction><transactionDate><value>2026-12-01</value></transactionDate><transactionCoding><transactionCode>${code}</transactionCode></transactionCoding><transactionAmounts><transactionShares><value>${shares}</value></transactionShares><transactionAcquiredDisposedCode><value>${direction}</value></transactionAcquiredDisposedCode></transactionAmounts></nonDerivativeTransaction></nonDerivativeTable></ownershipDocument>`;
test('purchase identity and fractional shares',()=>{const p=parseForm4Xml(xml());assert.equal(p.issuerCik,'0000000123');assert.deepEqual(p.owners,['0000000456']);assert.deepEqual(p.transactions,[{index:0,code:'P',date:'2026-12-01',shares:12.5,direction:'A'}]);});
test('amended sale',()=>{const p=parseForm4Xml(xml('S','D','20','4/A'));assert.equal(p.form,'4/A');assert.equal(p.transactions[0].shares,20);});
test('invalid direction and quantity',()=>{for(const x of [xml('P','D'),xml('S','A'),xml('P','A',''),xml('P','A','-1')])assert.throws(()=>parseForm4Xml(x));});
test('reject DTD and malformed XML',()=>{assert.throws(()=>parseForm4Xml('<!DOCTYPE ownershipDocument>'+xml()));assert.throws(()=>parseForm4Xml(xml().replace('</issuer>','</bad>')));});
test('derivative transactions excluded',()=>{const x=xml().replaceAll('nonDerivative','derivative');assert.deepEqual(parseForm4Xml(x).transactions,[]);});

const filing=(n,code='P',direction='A',shares='10',form='4')=>({accession:'0000000123-26-'+String(n).padStart(6,'0'),acceptedAt:'2026-12-02T12:00:00Z',parsed:parseForm4Xml(xml(code,direction,shares,form))});
const aggregate=filings=>aggregateForm4V4({issuerCik:'0000000123',asOf:'2026-12-27',filings,coverageComplete:true});
test('PIT counts, deduplication and future exclusion',()=>{const a=filing(1),b=filing(2,'S','D','30');assert.deepEqual(aggregate([a,a,b,{...filing(3),acceptedAt:'2026-12-28T00:00:00Z'}]),{status:'READY',buy_count:1,sell_count:1,buy_shares:10,sell_shares:30,buy_pct:25});});
test('verified amendment replaces original; unresolved fails closed',()=>{const a=filing(1),b={...filing(2,'P','A','20','4/A'),acceptedAt:'2026-12-03T00:00:00Z',replacesAccession:a.accession,replacementVerified:true};assert.equal(aggregate([a,b]).buy_shares,20);assert.equal(aggregate([a,{...b,replacementVerified:false}]).status,'MISSING');});
test('empty verified coverage differs from missing coverage',()=>{assert.equal(aggregate([]).buy_count,0);assert.equal(aggregateForm4V4({issuerCik:'0000000123',asOf:'2026-12-27',filings:[]}).status,'MISSING');});
