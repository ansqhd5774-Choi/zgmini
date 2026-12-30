const REQUEST_TIMEOUT_MS=20_000;

async function fetchRedirect(url){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),REQUEST_TIMEOUT_MS);
  try{
    const response=await fetch(url,{cache:'no-store',redirect:'manual',headers:{'cache-control':'no-cache','user-agent':'zgmini-seo-canonical-edge-health-r1'},signal:controller.signal});
    return {status:response.status,location:response.headers.get('location')??''};
  }finally{
    clearTimeout(timeout);
  }
}

export function inspectEdgeRedirect(result,expectedLocation){
  const errors=[];
  if(result.status!==301 && result.status!==308) errors.push(`http_${result.status}`);
  if(result.location!==expectedLocation) errors.push(`location:${result.location||'missing'}`);
  return errors;
}

async function main(){
  const sha=process.env.GITHUB_SHA;
  if(!sha) throw new Error('SEO_EDGE_HEALTH_SHA_MISSING');
  const token=sha.slice(0,12);
  const cases=[
    [`https://www.zgmini.kr/?seo_edge=${token}`,`https://zgmini.kr/?seo_edge=${token}`],
    [`https://www.zgmini.kr/recession/?seo_edge=${token}`,`https://zgmini.kr/recession/?seo_edge=${token}`],
    [`http://www.zgmini.kr/recession/?seo_edge=${token}`,`https://zgmini.kr/recession/?seo_edge=${token}`],
  ];
  for(const [source,expected] of cases){
    const result=await fetchRedirect(source);
    const errors=inspectEdgeRedirect(result,expected);
    if(errors.length) throw new Error(`SEO_EDGE_REDIRECT_FAIL:${source}:${errors.join('|')}`);
    console.log(`SEO_EDGE_REDIRECT_PASS=${source}=>${expected} status=${result.status}`);
  }
  console.log(`SEO_EDGE_HEALTH_PASS=${cases.length}`);
}

if(import.meta.url===new URL(process.argv[1],'file:').href){
  main().catch(error=>{
    console.error(error?.stack??String(error));
    process.exitCode=1;
  });
}


export const guidePaths=Object.freeze(['/guides/fear-greed-buying/','/guides/cpi-pce-release/','/guides/fomc/','/guide/fear-greed/']);
export const guideAgents=Object.freeze({
 browser:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
 googlebot:'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
});
export function guideCases(){
 return guidePaths.flatMap(path=>['http','https'].flatMap(scheme=>[path,path.slice(0,-1)].flatMap(p=>Object.entries(guideAgents).map(([agent,userAgent])=>({url:scheme+'://zgmini.kr'+p,agent,userAgent,expected:'https://zgmini.kr'+(path===guidePaths[3]?guidePaths[0]:path)})))));
}
export async function traceGuide(test,fetcher=fetch){
 const hops=[],seen=new Set();let url=test.url;
 for(let i=0;i<8;i++){
  if(seen.has(url))return {...test,hops,error:'redirect_loop'};
  seen.add(url);
  const parsed=new URL(url);
  if(parsed.hostname!=='zgmini.kr'||!['http:','https:'].includes(parsed.protocol)||parsed.username||parsed.password||parsed.port)return {...test,hops,error:'unexpected_destination'};
  const response=await fetcher(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'user-agent':test.userAgent,'cache-control':'no-cache'}});
  const location=response.headers.get('location');
  const headers=Object.fromEntries(['content-type','x-robots-tag','cf-cache-status','x-zgmini-render-mode'].map(k=>[k,response.headers.get(k)]));
  hops.push({url,status:response.status,location,headers});
  if(response.status===200){const htmlBytes=Buffer.from(await response.arrayBuffer());const html=htmlBytes.toString('utf8');return {...test,hops,html,htmlBytes,error:url!==test.expected?'final_url_mismatch':!headers['content-type']?.includes('text/html')?'content_type':null};}
  await response.body?.cancel();
  if(![301,308].includes(response.status)||!location)return {...test,hops,error:'invalid_redirect'};
  url=new URL(location,url).href;
 }
 return {...test,hops,error:'hop_limit'};
}
