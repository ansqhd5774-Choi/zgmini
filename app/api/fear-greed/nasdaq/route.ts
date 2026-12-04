import {env} from 'cloudflare:workers';
import {publicFeedStore} from '../../../../worker/public-feed-store.mjs';
import {NASDAQ_FG_PUBLIC_KEY,projectNasdaqStoredScore,readPreferredEtfScore} from '../../../../worker/nasdaq-fg-public-r1.mjs';

export async function GET(){
 const headers={'cache-control':'no-store','x-data-source':'STORED','x-content-type-options':'nosniff','x-robots-tag':'noindex'};
 const body=await readPreferredEtfScore(publicFeedStore(env.DB),'nasdaq',NASDAQ_FG_PUBLIC_KEY,projectNasdaqStoredScore);
 return Response.json(body,{status:body.status==='READY'?200:503,headers});
}
