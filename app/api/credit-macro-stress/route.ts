import {env} from 'cloudflare:workers';
import {publicProjectionStore,storedProjectionResponse} from '../../../worker/market-public-projection-store.mjs';
import {CREDIT_MACRO_KEY} from '../../../lib/credit-macro-registry.mjs';

// Existing D1 public snapshots only. GET never fetches providers or calculates.
export async function GET(request:Request){
 return storedProjectionResponse(request,{store:publicProjectionStore(env.DB),key:CREDIT_MACRO_KEY,maxAgeMs:3*86400000});
}
