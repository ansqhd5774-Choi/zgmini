import fs from 'node:fs';
import {verifiedCore8History} from '../../lib/market-score/fund-flow-core8-history-display.mjs';
function read(p){const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>20000000)throw Error('INVALID_READ_SCOPE');return JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));}
export function inspectCore8(receiptPath,marketPath){
 const r=read(receiptPath),m=read(marketPath);
 const candidates=[m,m.body,m.payload,m.result,m.market,m.marketScore,m.result?.body,m.result?.payload].filter(Boolean);
 const b=candidates.find(x=>x.fundFlowCore8);
 const c=b?.fundFlowCore8,h=b?.fundFlowCore8History;
 const points=verifiedCore8History(h,c),last=points.at(-1);
 const comparisons=[7,30,90,180,365].map(days=>{const cutoff=Date.parse(last?.date??'')-days*86400000;const p=points.filter(x=>Date.parse(x.date)<=cutoff&&Number.isFinite(x.score)).at(-1);return {days,date:p?.date??null,score:p?.score??null,delta:p&&last?last.score-p.score:null};});
 const d=b?.domains?.find(x=>x.id==='fundFlows');
 return {receipt:{at:r.at??null,status:r.status??null,coreCheckoutSourceSha:r.coreCheckoutSourceSha??null,collectionExit:r.collectionExit??null,publicationExit:r.publicationExit??null},market:{candidatePresent:!!c,historyPresent:!!h,score:c?.score??null,pointCount:points.length,first:points[0]??null,last:last??null,comparisons,r54Score:d?.score??null,r54Method:d?.methodology??d?.method??null,overallScore:b?.score??null},operationalWrites:0,providerCalls:0,publicationAllowed:false};
}
