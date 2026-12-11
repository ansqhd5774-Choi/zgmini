import fs from 'node:fs';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {collectBlsSatelliteInputCandidates,selectBlsSatelliteInputCandidates,selectBlsPpiOutputObservations,parseBlsSatelliteInputWorkbook,parseBlsNetOutputSeries,parseBlsPpiOutputData} from './earnings-r5-production-source-helpers.mjs';
export function inspectBlsReuse2258({base,dates}={}){
 if(!base||!Array.isArray(dates)||!dates.length||dates.length>40||!dates.every(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d))throw Error('BLS_VERIFY_ARGUMENT_INVALID');
 const root=path.join(base,'manual-input','e1-r5','incoming');
 const input=fs.readFileSync(path.join(root,'bls-satellite-input-to-industry-indexes.xlsx'));
 const text=fs.readFileSync(path.join(root,'pc.data.0.Current'),'utf8');
 const meta=parseBlsNetOutputSeries(fs.readFileSync(path.join(root,'pc.series'),'utf8'));
 if(meta.status!=='PASS')throw Error('BLS_META_NOT_READY');
 const t0=performance.now();
 const original=dates.map(asOf=>({input:parseBlsSatelliteInputWorkbook(input,{asOf}),output:parseBlsPpiOutputData(text,{series:meta.series,asOfMonth:asOf.slice(0,7)+'-01'})}));
 const originalMs=performance.now()-t0,t1=performance.now();
 const candidates=collectBlsSatelliteInputCandidates(input),observations=parseBlsPpiOutputData(text,{series:meta.series}).series;
 const reused=dates.map(asOf=>({input:selectBlsSatelliteInputCandidates(candidates,{asOf}),output:selectBlsPpiOutputObservations(observations,{asOfMonth:asOf.slice(0,7)+'-01'})}));
 const reusedMs=performance.now()-t1;
 const checks=dates.map((date,i)=>({date,input:isDeepStrictEqual(original[i].input,reused[i].input),output:isDeepStrictEqual(original[i].output,reused[i].output),inputSeries:original[i].input.series.length,outputSeries:original[i].output.series.length}));
 return {status:checks.every(x=>x.input&&x.output)?'PASS':'FAIL',checks,originalMs,reusedMs,operationalWrites:0};
}
