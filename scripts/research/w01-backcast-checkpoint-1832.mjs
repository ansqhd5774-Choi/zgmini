// #1832 read-only checkpoint projection. No provider, DB or publication writes.
import {readFileSync} from 'node:fs';
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const code=v=>typeof v==='string'&&/^[A-Z0-9_:-]{1,100}$/.test(v)?v:null;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v)?v:null;
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const finite=v=>typeof v==='number'&&Number.isFinite(v);
export function observeW01BackcastCheckpoint(writerFile,marketFile,cycleFile,expectedSource,notBefore){
 const w=read(writerFile),m=read(marketFile),c=read(cycleFile);
 const d=m.domains?.find(x=>x.id==='inflation'),b=d?.inflationBackcast;
 const wSource=sha(w.source?.sha??w.source?.commitSha??w.source);
 const wAt=iso(w.at),fresh=!!wAt&&Date.parse(wAt)>=Date.parse(notBefore);
 const actual=(d?.trend??[]).filter(p=>finite(p.score??p.value));
 const reconstructed=(b?.points??[]).filter(p=>finite(p.value));
 return {writer:{at:wAt,source:wSource,expectedSourceMatches:wSource===expectedSource,fresh,status:code(w.status),mode:code(w.mode),marketStatus:code(w.market?.status),inflationStatus:code(w.inflation30?.status),error:code(w.error)},cycle:{at:iso(c.at??c.finishedAt??c.startedAt),status:code(c.status)},local:{asOf:d?.asOfDate??null,score:finite(d?.score)?d.score:null,method:code(d?.methodologyVersion),factorCount:d?.indicators?.length??0,pitFiniteCount:actual.length,backcastMode:code(b?.historyMode),backcastCalculatedAt:iso(b?.calculatedAt),backcastAsOf:b?.asOfDate??null,backcastFiniteCount:reconstructed.length,first:reconstructed[0]?.label??null,last:reconstructed.at(-1)?.label??null,lookAheadSafe:b?.lookAheadSafe??null},checks:[1],operationalWrites:0};
}
