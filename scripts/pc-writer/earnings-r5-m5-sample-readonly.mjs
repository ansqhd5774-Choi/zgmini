import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
export function readM5Sample(base){
 const bytes=fs.readFileSync(path.join(base,'manual-input/e1-r5/research/m5/guidance-candidates.json'));
 const sha256=createHash('sha256').update(bytes).digest('hex');
 if(sha256!=='65e5f656a9884006b8c6543ec692be5f33d4c22892b2b46deb912b91c3343d7a'||bytes.length!==58884)throw Error('SAMPLE_INTEGRITY_MISMATCH');
 const original=JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
 return {sha256,bytes:bytes.length,original,operationalWrites:0,providerCalls:0};
}
