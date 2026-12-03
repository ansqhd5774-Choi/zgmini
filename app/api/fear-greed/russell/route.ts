import {env} from 'cloudflare:workers';
import {publicFeedStore} from '../../../../worker/public-feed-store.mjs';
import {RUSSELL_FG_PUBLIC_KEY,projectRussellStoredScore} from '../../../../worker/nasdaq-fg-public-r1.mjs';

export async function GET(){
 const headers={'cache-control':'no-store','x-data-source':'STORED','x-content-type-options':'nosniff','x-robots-tag':'noindex'};
 let row=null;
 try{row=await publicFeedStore(env.DB).readOutput(RUSSELL_FG_PUBLIC_KEY);}catch{}
 const body=projectRussellStoredScore(row);
 return Response.json(body,{status:body.status==='READY'?200:503,headers});
}
