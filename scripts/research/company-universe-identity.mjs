// #1883: source-only exchange-directory/SEC identity intake for full US equity research.
// No production data changes, no scheduling, no raw-data publication.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export function parseSymbolDirectory(text,kind){
 const lines=String(text).replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 const header=lines.shift()?.split('|')??[],footer=lines.pop()?.split('|')[0]??'';
 const get=k=>header.indexOf(k);
 const idx={ticker:get(kind==='nasdaq'?'Symbol':'ACT Symbol'),name:get('Security Name'),test:get('Test Issue'),etf:get('ETF'),exchange:kind==='nasdaq'?-1:get('Exchange')};
 if(!['nasdaq','other'].includes(kind)||Object.entries(idx).some(([k,v])=>v<0&&!(k==='exchange'&&kind==='nasdaq'))||new Set(header).size!==header.length||!/^File Creation Time:\s*\d{10}:\d{2}$/.test(footer)||!lines.length)throw Error('DIRECTORY_CONTRACT_INVALID');
 const stamp=footer.match(/\d{10}:\d{2}$/)[0],date=stamp.slice(4,8)+'-'+stamp.slice(0,2)+'-'+stamp.slice(2,4);
 if(!Number.isFinite(Date.parse(date))||new Date(Date.parse(date)).toISOString().slice(0,10)!==date||Number(stamp.slice(8,10))>23||Number(stamp.slice(11,13))>59)throw Error('DIRECTORY_DATE_INVALID');
 const exchanges={N:'NYSE',A:'NYSE AMERICAN',P:'NYSE ARCA',Z:'CBOE BZX',V:'IEX',U:'MEMX',L:'LTSE'};
 const rows=lines.map(line=>{
  const r=line.split('|');
  if(r.length!==header.length||!r[idx.ticker]||!r[idx.name]||!['Y','N'].includes(r[idx.test])||!['Y','N'].includes(r[idx.etf]))throw Error('DIRECTORY_ROW_INVALID');
  const exchange=kind==='nasdaq'?'NASDAQ':exchanges[r[idx.exchange]]??'OTHER_UNRESOLVED';
  return {ticker:r[idx.ticker].trim(),exchange,test:r[idx.test]==='Y',etf:r[idx.etf]==='Y'};
 });
 return {date,creation:stamp,rows};
}
export function combineDirectories(nasdaq,other){
 if(nasdaq.date!==other.date)throw Error('DIRECTORY_SNAPSHOT_DATE_MISMATCH');
 const rows=[...nasdaq.rows,...other.rows],counts={raw:rows.length,test:0,etf:0,nonEtf:0},byExchange={},seen=new Set(),duplicates=0;
 for(const row of rows){
  const key=row.exchange+'\0'+row.ticker;
  if(seen.has(key))duplicates++;seen.add(key);
  const k=row.test?'test':row.etf?'etf':'nonEtf';
  counts[k]++;byExchange[row.exchange]??={test:0,etf:0,nonEtf:0};byExchange[row.exchange][k]++;
 }
 return {date:nasdaq.date,scope:'SECURITY_DIRECTORY_NOT_FINAL_COMMON_STOCK_UNIVERSE',counts,byExchange,duplicateExchangeTickerRows:duplicates,rows};
}
export function summarizeSecMapping(directory,sec){
 if(!Array.isArray(sec?.fields)||!Array.isArray(sec?.data))throw Error('SEC_MAP_INVALID');
 const fields=sec.fields.map(x=>String(x).toLowerCase()),ix=['cik','ticker','exchange'].map(k=>fields.indexOf(k));if(ix.some(i=>i<0))throw Error('SEC_MAP_FIELDS_MISSING');
 const normal=x=>String(x??'').trim().toUpperCase(),symbol=x=>normal(x).replace(/\./g,'-');
 const ex=x=>({'AMEX':'NYSE AMERICAN','NYSE MKT':'NYSE AMERICAN','NYSEAMERICAN':'NYSE AMERICAN','NYSEARCA':'NYSE ARCA'})[normal(x)]??normal(x);
 const index=new Map();
 for(const r of sec.data){if(!Array.isArray(r))throw Error('SEC_MAP_ROW_INVALID');const c=String(r[ix[0]]),t=symbol(r[ix[1]]),e=ex(r[ix[2]]);if(!/^\d{1,10}$/.test(c)||Number(c)===0||!t||!e)continue;const k=e+'\0'+t;const s=index.get(k)??new Set();s.add(c.padStart(10,'0'));index.set(k,s);}
 const total={candidateSecurities:0,uniqueMatch:0,missing:0,ambiguous:0},byExchange={},uniqueIssuers=new Set(),frequency=new Map();
 const candidates=directory.rows.filter(r=>!r.test&&!r.etf);
 for(const r of candidates){const k=ex(r.exchange)+'\0'+symbol(r.ticker);frequency.set(k,(frequency.get(k)??0)+1);}
 for(const r of candidates){const k=ex(r.exchange)+'\0'+symbol(r.ticker);const m=index.get(k);byExchange[r.exchange]??={candidateSecurities:0,uniqueMatch:0,missing:0,ambiguous:0};const a=byExchange[r.exchange];a.candidateSecurities++;total.candidateSecurities++;const status=frequency.get(k)>1?'ambiguous':m?.size===1?'uniqueMatch':m?.size>1?'ambiguous':'missing';a[status]++;total[status]++;if(status==='uniqueMatch')uniqueIssuers.add([...m][0]);}
 return {scope:'NON_ETF_NON_TEST_SECURITIES_INCLUDING_OTHER_SECURITY_TYPES',total,byExchange,uniqueMappedIssuers:uniqueIssuers.size};
}
export const IDENTITY_SOURCES=Object.freeze({
 nasdaq:'https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt',
 other:'https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt',
 sec:'https://www.sec.gov/files/company_tickers_exchange.json'
});
const digest=b=>createHash('sha256').update(b).digest('hex');
export function inspectIdentityFiles({nasdaqFile,otherFile,secFile}){
 const read=f=>{const st=fs.statSync(f);if(!st.isFile()||st.size<1||st.size>16*1024*1024)throw Error('IDENTITY_FILE_SIZE');return fs.readFileSync(f)};
 const n=read(nasdaqFile),o=read(otherFile),s=read(secFile);
 const dirs=combineDirectories(parseSymbolDirectory(n.toString('utf8'),'nasdaq'),parseSymbolDirectory(o.toString('utf8'),'other'));
 const {rows,...summary}=dirs;
 return {schema:'ZGMINI_COMPANY_IDENTITY_RESEARCH_V1',...summary,secMapping:summarizeSecMapping(dirs,JSON.parse(s.toString('utf8'))),sourceHashes:{nasdaq:digest(n),other:digest(o),sec:digest(s)}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const [nasdaqFile,otherFile,secFile]=process.argv.slice(2);
 if(process.argv.length!==5)throw Error('Usage: node company-universe-identity.mjs nasdaqlisted.txt otherlisted.txt company_tickers_exchange.json');
 console.log(JSON.stringify(inspectIdentityFiles({nasdaqFile,otherFile,secFile}),null,2));
}
