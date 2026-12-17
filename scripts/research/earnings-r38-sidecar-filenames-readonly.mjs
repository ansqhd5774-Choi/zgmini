import fs from 'node:fs';
export function inspectNames(...files){
return {files:files.map(p=>{const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>2000000)return {status:'SKIPPED'};const t=fs.readFileSync(p,'utf8');return {names:[...new Set(t.match(/[A-Za-z0-9_-]+\.(?:jsonl?|ndjson)/gi)||[])].filter(n=>/earnings|r2[012]|r3[138]|ledger|observation|result|receipt/i.test(n)).slice(0,100)};}),operationalWrites:0,providerCalls:0};
}
