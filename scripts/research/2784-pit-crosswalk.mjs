import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {parseSectorFearGreedR3PitCsv} from '../../lib/market-score/sector-fear-greed-r3-rolling.mjs';
import {extractFilingEvidence} from './2784-pit-peer-evidence.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const ticker=x=>String(x??'').trim().toUpperCase();
export function crosswalk(pit,issuers,cutoff){
 const ms=Date.parse(cutoff);
 if(!Number.isFinite(ms)||!Array.isArray(issuers))throw Error('CROSSWALK_SCOPE_INVALID');
 const day=new Date(ms).toISOString().slice(0,10),index=new Map();
 for(const issuer of issuers)for(const t of new Set((issuer.tickers??[]).map(ticker).filter(Boolean))){
  const list=index.get(t)??[];list.push(issuer);index.set(t,list);
 }
 const rows=[],ambiguous=[];
 for(const [t,intervals] of Object.entries(pit.byTicker)){
  const active=intervals.filter(x=>x.dateAdded<=day&&(!x.dateRemoved||day<x.dateRemoved));
  if(!active.length)continue;
  const matches=index.get(ticker(t))??[];
  if(active.length!==1||matches.length>1){ambiguous.push(t);continue;}
  if(matches.length!==1)continue;
  const issuer=matches[0],filing=issuer.filing;
  if(!filing?.latestFiling||Date.parse(filing.latestFiling.acceptedAt)>ms||issuer.cik==='0001824920')continue;
  rows.push({ticker:t,cik:issuer.cik,sectorId:active[0].sectorId,dateAdded:active[0].dateAdded,dateRemoved:active[0].dateRemoved,filing:filing.latestFiling,sourceSha256:filing.sourceSha256,historicalIdentityVerified:false,historicalListingVerified:false,historicalIndustryVerified:false});
 }
 const counts=new Map();for(const row of rows)counts.set(row.cik,(counts.get(row.cik)??0)+1);
 return {asOf:cutoff,candidates:rows.filter(r=>counts.get(r.cik)===1),ambiguous,duplicateCiks:[...counts].filter(([,n])=>n>1).map(([c])=>c),eligiblePeers:0};
}
function read(file,max){const s=fs.lstatSync(file);if(!s.isFile()||s.isSymbolicLink()||s.size>max)throw Error('CROSSWALK_SOURCE_INVALID');const b=fs.readFileSync(file);const a=fs.lstatSync(file);if(a.size!==s.size||a.mtimeMs!==s.mtimeMs||a.ino!==s.ino)throw Error('CROSSWALK_SOURCE_CHANGED');return b;}
export function runPitCrosswalk(base,{cutoffs,expectedCsvSha256}){
 if(!path.isAbsolute(base)||!Array.isArray(cutoffs)||cutoffs.length!==12)throw Error('CROSSWALK_SCOPE_INVALID');
 const csv=read(path.join(base,'local-sector-fear-greed-r1-pit-gics.csv'),33554432);
 if(hash(csv)!==expectedCsvSha256)throw Error('CROSSWALK_CSV_SHA_MISMATCH');
 const pit=parseSectorFearGreedR3PitCsv(csv.toString('utf8'));
 const dir=path.join(base,'manual-input','e1-r5','incoming','submissions');
 const names=fs.readdirSync(dir).filter(x=>/^CIK\d{10}\.json$/.test(x)).sort();
 const issuers=names.map(name=>{const raw=read(path.join(dir,name),33554432),doc=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,''));return {raw,cik:name.slice(3,13),tickers:Array.isArray(doc.tickers)?doc.tickers:[]};});
 const quarters=cutoffs.map(c=>crosswalk(pit,issuers.map(i=>({...i,filing:extractFilingEvidence(i.raw,i.cik,c)})),c));
 return {csvSha256:hash(csv),files:names.length,quarters,replayEligible:false,publicationAllowed:false,operationalWrites:0};
}
