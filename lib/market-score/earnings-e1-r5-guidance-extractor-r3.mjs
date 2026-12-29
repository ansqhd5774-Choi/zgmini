import {createHash} from "node:crypto";
// #2783 M2: isolated, conservative explicit-text extraction. No I/O.
export const VERSION = "E1-R5-GUIDANCE-EXTRACTOR-R3";
export const CONTRACT = Object.freeze({productionActivation:false, status:"SHADOW_ONLY"});
const grammar = /^(?:guidance|outlook|forecast)\s+(FY20\d{2}(?:Q[1-4])?)\s+(GAAP|ADJUSTED|NON-GAAP)\s+(EPS|REVENUE|SALES|EBITDA|FREE CASH FLOW|OPERATING MARGIN|GROSS MARGIN)\s*\((USD\/SHARE|USD|USD MILLION|USD BILLION|PERCENT)\)\s*:\s*(.+)$/i;
const numeric = /^(-?\d+(?:\.\d+)?)(?:\s+(?:to|through)\s+(-?\d+(?:\.\d+)?))?$/i;

// Accept only fully explicit prose or a self-contained table row; no inferred headers.
const prose = /^(?:we|the company)\s+(?:expect[s]?|forecast[s]?|project[s]?)\s+(FY20\d{2}(?:Q[1-4])?)\s+(GAAP|ADJUSTED|NON-GAAP)\s+(EPS|REVENUE|SALES|EBITDA|FREE CASH FLOW|OPERATING MARGIN|GROSS MARGIN)\s+(?:of|to be)\s+(-?\d+(?:\.\d+)?(?:\s+(?:to|through)\s+-?\d+(?:\.\d+)?)?)\s+(USD\/SHARE|USD|USD MILLION|USD BILLION|PERCENT)\.?$/i;
function explicitMatch(raw) {
  const s=raw.trim();
  const direct=grammar.exec(s);
  if(direct) return direct;
  const p=prose.exec(s);
  if(p) return [p[0],p[1],p[2],p[3],p[5],p[4]];
  const cells=s.replace(/^\||\|$/g,"").split("|").map(x=>x.trim());
  if(cells.length===6 && /^(guidance|outlook|forecast)$/i.test(cells[0])) {
    return grammar.exec(cells.slice(0,4).join(" ")+" ("+cells[4]+"): "+cells[5]);
  }
  return null;
}

const validText = x => typeof x === "string" && x.trim().length > 0;
export function extractGuidanceR3(input) {
  const records = [], unresolved = [], duplicates = [];
  const source = input && typeof input === "object" ? input : {};
  const provenance = {cik:source.cik ?? null, accession:source.accession ?? null,
    document:source.document ?? null, sourceHash:source.sourceHash ?? null,
    acceptedAt:source.acceptedAt ?? null, version:VERSION};
  const reject = (reason, evidence=null) => unresolved.push({...provenance,reason,evidence});
  const result = () => ({...CONTRACT,records,unresolved,duplicates});
  if (!/^\d{10}$/.test(source.cik ?? "") || !/^\d{10}-\d{2}-\d{6}$/.test(source.accession ?? "") ||
      !validText(source.document) || !/^[a-f0-9]{64}$/i.test(source.sourceHash ?? "") ||
      !["8-K","8-K/A"].includes(source.form)) { reject("SOURCE_METADATA_INVALID"); return result(); }
  const timestamp = x => typeof x === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(x) &&
    Number.isFinite(Date.parse(x)) && new Date(x).toISOString() === x.replace(/Z$/,x.includes(".")?"Z":".000Z");
  if (!timestamp(source.acceptedAt) || !timestamp(source.asOf)) { reject("PIT_TIMESTAMP_INVALID"); return result(); }
  if (Date.parse(source.acceptedAt)>Date.parse(source.asOf)) { reject("PIT_FUTURE"); return result(); }
  if (!validText(source.text)) { reject("DOCUMENT_TEXT_MISSING"); return result(); }
  // Verify original UTF-8 bytes before extracting; never trust a supplied digest alone.
  const bytes = Buffer.from(source.text,"utf8");
  if (createHash("sha256").update(bytes).digest("hex") !== source.sourceHash.toLowerCase()) {
    reject("SOURCE_HASH_MISMATCH"); return result();
  }
  const groups = new Map();
  let offset = 0;
  for (const raw of source.text.split("\n")) {
    const evidence = {start:offset,end:offset+raw.length,text:raw};
    offset += raw.length+1;
    if (!raw.trim()) continue;
    const match = explicitMatch(raw);
    if (!match) { reject("EXPLICIT_CONTEXT_UNRESOLVED",evidence); continue; }
    const [,period,basisRaw,metricRaw,unitRaw,value] = match;
    const metric=metricRaw.toUpperCase(), unit=unitRaw.toUpperCase();
    const basis=basisRaw.toUpperCase()==="NON-GAAP"?"ADJUSTED":basisRaw.toUpperCase();
    const periodKey=period.toUpperCase();
    const key=JSON.stringify([source.cik,periodKey,metric,basis,unit]);
    const row={...provenance,evidence,key,periodKey,metric,basis,unit,low:null,high:null};
    const group=groups.get(key)??[]; groups.set(key,group);
    const compatible = metric==="EPS"?unit==="USD/SHARE":metric.endsWith("MARGIN")?unit==="PERCENT":["USD","USD MILLION","USD BILLION"].includes(unit);
    if (!compatible) { reject("UNIT_METRIC_MISMATCH",evidence); group.push(null); continue; }
    if (/^withdrawn$/i.test(value)) row.kind="WITHDRAWN";
    else if (/^qualitative:\s*[a-z][a-z ,'-]*$/i.test(value)) { row.kind="QUALITATIVE"; row.qualitative=value.slice(value.indexOf(":")+1).trim(); }
    else {
      const n=numeric.exec(value);
      if (!n) { reject("VALUE_UNRESOLVED",evidence); group.push(null); continue; }
      row.low=Number(n[1]); row.high=Number(n[2]??n[1]); row.kind=n[2]===undefined?"POINT":"RANGE";
      if (!Number.isFinite(row.low)||!Number.isFinite(row.high)||row.low>row.high) { reject("RANGE_INVALID",evidence); group.push(null); continue; }
    }
    group.push(row);
  }
  for (const group of groups.values()) {
    const signature = r => JSON.stringify([r.kind,r.low,r.high,r.qualitative??null]);
    const first=group.find(Boolean);
    if (!first) continue;
    if (group.some(r=>!r||signature(r)!==signature(first))) {
      for (const r of group.filter(Boolean)) reject("SAME_KEY_CONFLICT",r.evidence);
      continue;
    }
    records.push(first);
    for (const r of group.slice(1)) duplicates.push({...r,reason:"DUPLICATE_SAME_KEY_VALUE"});
  }
  return result();
}
