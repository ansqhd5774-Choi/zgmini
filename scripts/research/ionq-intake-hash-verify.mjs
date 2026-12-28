import fs from 'node:fs';
import crypto from 'node:crypto';
export function verifyIonqIntake(source,target,expected){
 const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
 const a=fs.readFileSync(source),b=fs.readFileSync(target);
 const doc=JSON.parse(b.toString('utf8').replace(/^\uFEFF/,''));
 const sourceSha256=hash(a),targetSha256=hash(b);
 if(sourceSha256!==expected.toLowerCase()||targetSha256!==sourceSha256||!a.equals(b)||String(doc.cik).padStart(10,'0')!=='0001824920'||!doc.tickers?.includes('IONQ'))throw Error('IONQ_INTAKE_MISMATCH');
 return {symbol:'IONQ',cik:'0001824920',sourceSha256,targetSha256,bytes:b.length,verified:true,publicationAllowed:false};
}
