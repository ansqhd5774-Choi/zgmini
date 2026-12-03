// Keep the original stylish output, with an ephemeral report from the same CLI invocation.
import {writeFileSync} from 'node:fs';
import {ESLint} from 'eslint';
export default async function format(results){
 const output=await (await new ESLint().loadFormatter('stylish')).format(results);
 try{
  const files=results.map(({filePath,messages,errorCount,fatalErrorCount})=>({filePath,messages,errorCount,fatalErrorCount}));
  const raw=JSON.stringify({schema:1,files});
  if(process.env.ZG_CI_LINT_REPORT&&Buffer.byteLength(raw)<=1024*1024)writeFileSync(process.env.ZG_CI_LINT_REPORT,raw,{flag:'wx',mode:0o600});
 }catch{/* No report means the original lint exit remains authoritative. */}
 return output;
}
