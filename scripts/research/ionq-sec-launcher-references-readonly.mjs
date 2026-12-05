// Read only the eight previously observed Core launcher-chain files.
// Static text observation only: never execute a launcher, disclose raw source,
// reveal an environment value, or infer live process settings from static text.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const keys=['ZGMINI_SEC_SHARED_GUARD_ENABLED','ZGMINI_SEC_SHARED_STATE_ROOT','sec-shared-reservations.json'];
const sha=b=>createHash('sha256').update(b).digest('hex');
export function observeSecLauncherReferences(...inputs){
 if(inputs.length!==8)throw Error('SEC_LAUNCHER_SCOPE_INVALID');
 const files=inputs.map((file,index)=>{
  const st=fs.lstatSync(file);
  if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>2000000)throw Error('SEC_LAUNCHER_FILE_INVALID');
  const bytes=fs.readFileSync(file);
  if(bytes.length!==st.size)throw Error('SEC_LAUNCHER_FILE_CHANGED');
  const text=bytes[0]===255&&bytes[1]===254?bytes.subarray(2).toString('utf16le'):bytes.toString('utf8');
  const mentions=keys.map(k=>text.toUpperCase().includes(k.toUpperCase()));
  return {index,sha256:sha(bytes),guardKeyMentioned:mentions[0],sharedRootKeyMentioned:mentions[1],ledgerFilenameMentioned:mentions[2]};
 });
 return {status:'CANDIDATE',evidence:'STATIC_PREVIOUSLY_OBSERVED_LAUNCHER_FILES_ONLY',files,liveEnvironmentVerified:false,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
