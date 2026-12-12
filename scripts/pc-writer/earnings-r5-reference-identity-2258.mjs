// Reference-only calculator identity; no production writes.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
export const REFERENCE_MODULES=Object.freeze([
  "lib/market-score/earnings-e1-r5-cfo-survey-r1.mjs",
  "lib/market-score/earnings-e1-r5-fiscal-inputs.mjs",
  "lib/market-score/earnings-e1-r5-fiscal-reuse-2258.mjs",
  "lib/market-score/earnings-e1-r5-forward-r2.mjs",
  "lib/market-score/earnings-e1-r5-guidance-native-2258.mjs",
  "lib/market-score/earnings-e1-r5-input-contract.mjs",
  "lib/market-score/earnings-e1-r5-raw.mjs",
  "lib/market-score/earnings-e1-r5-reference-history.mjs",
  "lib/market-score/earnings-e1-r5.mjs",
  "scripts/pc-writer/earnings-r5-guidance-reuse-2258.mjs",
  "scripts/pc-writer/earnings-r5-production-source-helpers.mjs",
  "scripts/pc-writer/earnings-r5-reference-cache-store.mjs",
  "scripts/pc-writer/earnings-r5-reference-cache.mjs",
  "scripts/pc-writer/earnings-r5-reference-corpus.mjs",
  "scripts/pc-writer/earnings-r5-reference-forward-2258.mjs",
  "scripts/pc-writer/earnings-r5-reference-identity-2258.mjs",
  "scripts/pc-writer/earnings-r5-reference-research-2258.mjs"
]);
const hash=b=>createHash('sha256').update(b).digest('hex');
export function referenceCalculatorIdentity2258(root=fileURLToPath(new URL('../../',import.meta.url))){
 const modules=REFERENCE_MODULES.map(file=>({file,sha256:hash(fs.readFileSync(path.join(root,file)))}));
 return {modules,calculatorSha256:hash(JSON.stringify({version:'E1-R5-REFERENCE-CLOSURE-R1',node:process.version,modules}))};
}
