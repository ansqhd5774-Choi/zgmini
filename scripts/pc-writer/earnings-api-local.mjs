// Retired by owner decision: no vendor fetch, cached replay, or store mutation.
const KEY='release-calendar';
export const FORWARD_STATUS_KEY=`${KEY}:earnings-api:forward-30-status`;
export const FORWARD_JOB_KEY=`${KEY}:earnings-api-forward-30`;
const retired=()=>({status:'SKIPPED_PROVIDER_RETIRED',providerRequests:0});
export async function replayCachedEarningsDisplay(){return retired();}
export async function collectEarningsApiLocal(){return retired();}
export async function collectEarningsApiForwardLocal(){return retired();}
