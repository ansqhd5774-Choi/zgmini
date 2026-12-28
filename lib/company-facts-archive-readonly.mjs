// #1883: local SEC CompanyFacts archive audit; no extraction or network.
// File-index approach from zgmini/scripts/pc-writer/sec-dera-zip-r1.mjs.
// Bound reads/decompression, validate CIK/CRC and return counts only.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {inflateRawSync,crc32} from 'node:zlib';
const MAX_ENTRY=64*1024*1024,MAX_DIRECTORY=32*1024*1024;
const fields=Object.freeze({
 revenue:['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet','Revenue','InterestAndDividendIncomeOperating'],
 netIncome:['NetIncomeLoss','ProfitLoss'],operatingIncome:['OperatingIncomeLoss','ProfitLossFromOperatingActivities'],
 assets:['Assets'],liabilities:['Liabilities'],equity:['StockholdersEquity','Equity'],
 cash:['CashAndCashEquivalentsAtCarryingValue','CashAndCashEquivalents'],
 operatingCashFlow:['NetCashProvidedByUsedInOperatingActivities','CashFlowsFromUsedInOperatingActivities'],
 eps:['EarningsPerShareBasic','BasicEarningsLossPerShare'],shares:['EntityCommonStockSharesOutstanding','CommonStockSharesOutstanding','NumberOfSharesOutstanding']
});
const fieldNames=Object.keys(fields);
const fail=code=>{throw Error(code)};
const read=(fd,n,offset,size,limit=MAX_ENTRY)=>{
 if(!Number.isSafeInteger(n)||n<0||n>limit||!Number.isSafeInteger(offset)||offset<0||offset+n>size)fail('ZIP_READ_RANGE');
 const b=Buffer.alloc(n);let pos=0;while(pos<n){const got=fs.readSync(fd,b,pos,n-pos,offset+pos);if(!got)fail('ZIP_SHORT_READ');pos+=got;}return b;
};
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const same=(a,b)=>a.isFile()&&b.isFile()&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.ino===b.ino&&a.dev===b.dev;
function indexArchive(fd,size,kind){
 const n=Math.min(size,65557);if(n<22)fail('ZIP_TOO_SMALL');
 const t=read(fd,n,size-n,size);let e=-1;
 for(let i=n-22;i>=0;i--)if(t.readUInt32LE(i)===0x06054b50&&i+22+t.readUInt16LE(i+20)===n){e=i;break;}
 if(e<0)fail('ZIP_EOCD_MISSING');
 let count=t.readUInt16LE(e+10),len=t.readUInt32LE(e+12),off=t.readUInt32LE(e+16),directoryEnd=size-n+e;
 const directoryLimit=kind==='submissions'?128*1024*1024:MAX_DIRECTORY;
 if(t.readUInt16LE(e+4)!==0||t.readUInt16LE(e+6)!==0||t.readUInt16LE(e+8)!==count||!count)fail('ZIP_INDEX_UNSUPPORTED');
 if(kind==='submissions'&&count===65535){
  const loc=read(fd,20,directoryEnd-20,size);
  if(loc.readUInt32LE(0)!==0x07064b50||loc.readUInt32LE(4)!==0||loc.readUInt32LE(16)!==1)fail('ZIP64_LOCATOR_INVALID');
  const safe=v=>{if(v>BigInt(Number.MAX_SAFE_INTEGER))fail('ZIP64_RANGE');return Number(v);};
  const zoff=safe(loc.readBigUInt64LE(8)),z=read(fd,56,zoff,size);
  if(z.readUInt32LE(0)!==0x06064b50||z.readBigUInt64LE(4)<44n||zoff+12+safe(z.readBigUInt64LE(4))!==directoryEnd-20||z.readUInt32LE(16)!==0||z.readUInt32LE(20)!==0||z.readBigUInt64LE(24)!==z.readBigUInt64LE(32))fail('ZIP64_EOCD_INVALID');
  count=safe(z.readBigUInt64LE(32));len=safe(z.readBigUInt64LE(40));off=safe(z.readBigUInt64LE(48));directoryEnd=zoff;
 }
 if(!count||count>2000000||len>directoryLimit||count>Math.floor(len/46)||off+len!==directoryEnd||(kind!=='submissions'&&count===65535))fail('ZIP_INDEX_UNSUPPORTED');
 const dir=read(fd,len,off,size,directoryLimit),seen=new Set(),entries=[];let at=0,other=0;
 for(let i=0;i<count;i++){
  if(at+46>len||dir.readUInt32LE(at)!==0x02014b50)fail('ZIP_CENTRAL_INVALID');
  const flags=dir.readUInt16LE(at+8),method=dir.readUInt16LE(at+10),crc=dir.readUInt32LE(at+16),packed=dir.readUInt32LE(at+20),unpacked=dir.readUInt32LE(at+24);
  const nl=dir.readUInt16LE(at+28),xl=dir.readUInt16LE(at+30),cl=dir.readUInt16LE(at+32),offset=dir.readUInt32LE(at+42),end=at+46+nl+xl+cl;
  if(end>len||!nl||dir.readUInt16LE(at+34)!==0||offset>=off)fail('ZIP_CENTRAL_RANGE');
  const name=dir.subarray(at+46,at+46+nl).toString('utf8');at=end;
  const m=(kind==='submissions'?/^(?:submissions\/)?CIK(\d{10})\.json$/:/^(?:companyfacts\/)?CIK(\d{10})\.json$/).exec(name);
  if(!m){other++;continue;}
  if(seen.has(m[1]))fail('ZIP_DUPLICATE_CIK');seen.add(m[1]);
  entries.push({name,cik:m[1],flags,method,crc,packed,unpacked,offset});
 }
 if(at!==len)fail('ZIP_CENTRAL_TRAILING');
 entries.sort((a,b)=>a.offset-b.offset);
 return {entries,other,off};
}
function readDocument(fd,size,entry,boundary,kind,provenance=false){
 const e=entry;
 if(e.packed>MAX_ENTRY||e.unpacked>MAX_ENTRY||!e.unpacked||(e.flags&~0x080e)!==0||![0,8].includes(e.method))fail('ENTRY_UNSUPPORTED_OR_LIMIT');
 const h=read(fd,30,e.offset,size);
 if(h.readUInt32LE(0)!==0x04034b50||h.readUInt16LE(6)!==e.flags||h.readUInt16LE(8)!==e.method)fail('ENTRY_HEADER_MISMATCH');
 const nl=h.readUInt16LE(26),xl=h.readUInt16LE(28),start=e.offset+30+nl+xl;
 if(!nl||start+e.packed>boundary||read(fd,nl,e.offset+30,size).toString('utf8')!==e.name)fail('ENTRY_RANGE_OR_NAME');
 const packed=read(fd,e.packed,start,size);
 const raw=e.method===0?packed:inflateRawSync(packed,{maxOutputLength:e.unpacked});
 if(raw.length!==e.unpacked||crc32(raw)!==e.crc)fail('ENTRY_CRC_OR_LENGTH');
 const doc=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,''));
 if(!/^\d{1,10}$/.test(String(doc?.cik))||String(doc.cik).padStart(10,'0')!==e.cik||(kind==='submissions'?(!Array.isArray(doc.tickers)||!Array.isArray(doc.filings?.recent?.accessionNumber)):(!doc.facts||typeof doc.facts!=='object'||Array.isArray(doc.facts))))fail('ENTRY_CIK_OR_FACTS_INVALID');
 return provenance?{document:doc,entry:e.name,sha256:createHash('sha256').update(raw).digest('hex'),bytes:raw.length,crc32:e.crc}:doc;
}
export function observeCompanyFacts(doc,asOf,cutoff){
 const result={};
 for(const [key,tags] of Object.entries(fields)){
  let historical=false,recentPeriod=false;
  for(const ns of ['us-gaap','ifrs-full','dei'])for(const tag of tags){
   const units=doc.facts?.[ns]?.[tag]?.units;if(!units||typeof units!=='object')continue;
   for(const [unit,rows] of Object.entries(units)){
    const validUnit=key==='shares'?unit==='shares':key==='eps'?/^[A-Z]{3}\/shares$/.test(unit):/^[A-Z]{3}$/.test(unit);
    if(!validUnit||!Array.isArray(rows))continue;
    for(const row of rows){
     if(typeof row?.val!=='number'||!Number.isFinite(row.val)||!day(row.end)||!day(row.filed)||row.end>row.filed||row.filed>asOf)continue;
     historical=true;if(row.end>=cutoff)recentPeriod=true;
     if(recentPeriod)break;
    }
   }
  }
  result[key]={historical,recentPeriod};
 }
 return result;
}

// Research adapter: same verified index/CRC/CIK reader as PC-control #5674/#5675.
// This copy is pinned to Git blob 569d372cbe32adbe822e36b1fec2840d448626fa.
// No extraction, provider calls or operating writes.
function withSecArchive(file,consume,kind,provenance=false){
 if(!path.isAbsolute(file??'')||typeof consume!=='function')fail('ARCHIVE_INPUT_INVALID');
 const initial=fs.lstatSync(file);
 if(!initial.isFile()||initial.isSymbolicLink()||initial.size<22||initial.size>16*1024**3)fail('ARCHIVE_UNSAFE');
 const fd=fs.openSync(file,process.platform==='win32'?'r':fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0));
 try{
  const opened=fs.fstatSync(fd);if(!same(initial,opened))fail('ARCHIVE_CHANGED');
  const idx=indexArchive(fd,opened.size,kind);
  const entries=new Map(idx.entries.map((e,i)=>[e.cik,{entry:e,boundary:idx.entries[i+1]?.offset??idx.off}]));
  const result=consume(cik=>{
   if(!/^\d{10}$/.test(cik))fail('ARCHIVE_CIK_INVALID');
   const x=entries.get(cik);return x?readDocument(fd,opened.size,x.entry,x.boundary,kind,provenance):null;
  });
  if(result&&typeof result.then==='function')fail('ARCHIVE_CALLBACK_MUST_BE_SYNC');
  if(!same(opened,fs.fstatSync(fd))||!same(opened,fs.lstatSync(file)))fail('ARCHIVE_CHANGED');
  return result;
 }finally{fs.closeSync(fd)}
}

export function withCompanyFactsArchive(file,consume){return withSecArchive(file,consume,'companyfacts');}
export function withSubmissionsArchive(file,consume){return withSecArchive(file,consume,'submissions');}

export function withSubmissionsArchiveProvenance(file,consume){return withSecArchive(file,consume,'submissions',true);}
