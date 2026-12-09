import test from 'node:test';
import assert from 'node:assert/strict';
import {companyDetailHref,resolveCompanyDetailRoute} from '../lib/company-detail-route.mjs';
import {companyHistoryPeriodLabel,companySecFilingUrl} from '../lib/company-history-display.mjs';
import {buildTtmFromCanonical} from '../lib/ionq-ttm.mjs';
import {compareIonqHistoryPoint} from '../lib/ionq-history-comparison.mjs';
const ionq={ticker:'IONQ',exchange:'NYSE',cik:'0001824920'},adp={ticker:'ADP',exchange:'NASDAQ',cik:'0000008670'};
test('single route resolves only unique verified directory identities',()=>{
 assert.equal(companyDetailHref(ionq),'/companies/ionq/');
 assert.equal(companyDetailHref(adp),'/companies/nasdaq-adp-0000008670/');
 assert.equal(resolveCompanyDetailRoute([ionq,adp],'nasdaq-adp-0000008670').identity.cik,adp.cik);
 assert.equal(resolveCompanyDetailRoute([ionq,adp,adp],'nasdaq-adp-0000008670'),null);
 assert.equal(resolveCompanyDetailRoute([ionq],'nasdaq-adp-0000008670'),null);
 assert.equal(companyDetailHref({ticker:'ADP'}),null);
 assert.equal(resolveCompanyDetailRoute([adp],'../bad'),null);
});
const history={schema:'ZGMINI_COMPANY_PUBLIC_HISTORY_V1',ticker:'ADP',cik:adp.cik,fiscalYearEnd:'0630',reportedPeriods:null};
const pt=(start,end,value)=>({start,end,value,method:'REPORTED',sources:[{accession:'0000000001-26-000001',value}]});
const s=(quarterly,annual=[])=>({id:'revenue',unit:'USD',kind:'flow',quarterly,annual,points:[],cumulative:[]});
test('June fiscal labels, TTM and annual reconciliation',()=>{
 const q=[pt('2025-07-01','2025-09-30',10),pt('2025-10-01','2025-12-31',20),pt('2026-01-01','2026-03-31',30),pt('2026-04-01','2026-06-30',40)];
 assert.equal(companyHistoryPeriodLabel(history,q[0],'quarterly'),'2026 Q1');
 assert.equal(companyHistoryPeriodLabel(history,q[3],'annual'),'2026');
 const h={...history,series:[s(q,[pt('2025-07-01','2026-06-30',100)])]};
 assert.equal(buildTtmFromCanonical(h).series[0].points[0].value,100);
 h.series[0].annual[0].value=99;assert.equal(buildTtmFromCanonical(h).series[0].points[0].value,null);
});
test('week-based comparison uses fiscal year and quarter, not same calendar date',()=>{
 const prev=pt('2025-05-04','2025-08-02',10),curr=pt('2026-05-03','2026-08-01',20);
 const h={...history,fiscalYearEnd:'1031',reportedPeriods:[{fiscalYear:2025,quarter:3,fyStart:'2024-11-03',quarterStart:prev.start,end:prev.end},{fiscalYear:2026,quarter:3,fyStart:'2025-11-02',quarterStart:curr.start,end:curr.end}]};
 assert.equal(compareIonqHistoryPoint(s([prev,curr]),'quarterly',curr,h).percent,100);
 assert.equal(compareIonqHistoryPoint(s([prev,curr]),'quarterly',curr,{...h,reportedPeriods:[h.reportedPeriods[1]]}),null);
 assert.equal(companySecFilingUrl('0000006281','0000000001-26-000001'),'https://www.sec.gov/Archives/edgar/data/6281/000000000126000001/0000000001-26-000001-index.htm');
});
