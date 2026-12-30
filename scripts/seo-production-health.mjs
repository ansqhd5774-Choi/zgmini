import {readFileSync} from 'node:fs';
import {parseSitemap,waitForCloudflare} from './indexnow-notify.mjs';

const SITE_ORIGIN='https://zgmini.kr';
const REQUEST_TIMEOUT_MS=20_000;
const EXPECTED_PUBLIC_URLS=36;
const BUYING_GUIDE_PATH='/guides/fear-greed-buying/';
const GUIDE_LINK_SOURCES=new Set(['/', '/fear-greed/usa/', '/fear-greed/korea/']);
const GUIDE_DIRECT_CHECK_PATHS=['/guides/fear-greed-buying/','/guides/cpi-pce-release/','/guides/fomc/'];

export const SEO_RUNTIME_MARKERS=new Map([
  [`${SITE_ORIGIN}/risk-indicators/`,{descriptionIncludes:'미국 경제 위기 신호를 8대 위험 지표의 안정 점수로 비교하세요.'}],
  [`${SITE_ORIGIN}/economic-indicators/`,{descriptionIncludes:'12개 시장 평가 점수와 저장 추이'}],
  [`${SITE_ORIGIN}/theme-fear-greed/`,{descriptionIncludes:'공개된 ETF 기반 공포탐욕지수(공탐 지수)'}],
  [`${SITE_ORIGIN}/`,{titleIncludes:'미국 주식·한국 증시 공포탐욕지수·경제지표',htmlIncludes:['공포·탐욕 지수는 투자자의 시장 심리를 보여줍니다.','공탐 지수']}],
  [`${SITE_ORIGIN}/outbreak/`,{titleIncludes:'아웃브레이크 | 금리 심리·이란 전쟁',descriptionIncludes:'미국 시장금리 심리, 이란 전쟁 종전 진전 신호',htmlIncludes:['큰 이벤트의 가능성과 시장의 기대를 함께 관찰합니다.','아웃브레이크']}],
  [`${SITE_ORIGIN}/market-calendar/`,{titleIncludes:'미국 경제지표 발표 일정·주식 실적 캘린더',descriptionIncludes:'미국 경제지표 발표 일정과 미국 주식 실적 발표 일정을 주간·월간 시장 캘린더',htmlIncludes:['경제지표 · 기업 실적 발표 일정을 한눈에','미국 현지 발표일 기준']}],
  [`${SITE_ORIGIN}/about/`,{descriptionIncludes:'ZGMINI를 소개합니다'}],
  [`${SITE_ORIGIN}/usage/`,{descriptionIncludes:'5단계로 알아보세요'}],
  [`${SITE_ORIGIN}/data-sources/`,{descriptionIncludes:'관측일·발표일·갱신 시각 및 잠정치 기준'}],
  [`${SITE_ORIGIN}/investment-notice/`,{descriptionIncludes:'투자 판단 시 확인할 사항'}],
  [`${SITE_ORIGIN}/fear-greed/korea/`,{descriptionIncludes:'전일 상장시가총액 비중',htmlIncludes:['한국 공탐지수라고도 부르며','코스피·코스닥·코넥스']}],
  [`${SITE_ORIGIN}/fear-greed/usa/`,{descriptionIncludes:'미국 CNN 공포탐욕지수의 점수·관측일·기간별 차트와 7개 구성요소를 확인하세요.',htmlIncludes:['미국 공탐 지수는 CNN이 제공하는']}],
  [`${SITE_ORIGIN}/sector-fear-greed/`,{descriptionIncludes:'5개 핵심 신호와 252거래일 데이터'}],
  [`${SITE_ORIGIN}/inflation/`,{descriptionIncludes:'미국 인플레이션 압력과 재가속·지속성 위험',htmlIncludes:['기조 물가의 재가속·지속 압력','미국 소비자물가(CPI) 원문','미국 PCE 물가 원문']}],
  [`${SITE_ORIGIN}/recession/`,{htmlIncludes:['침체 신호는?','경기침체 확률 아님']}],
  [`${SITE_ORIGIN}/stagflation-risk/`,{descriptionIncludes:'미국의 고물가와 성장·고용 둔화가 겹치는 위험',htmlIncludes:['스태그플레이션','월별 재구성']}],
  [`${SITE_ORIGIN}/credit-risk/`,{htmlIncludes:['미국 회사채 시장의 신용 위험과 기업 자금조달 환경을 확인하세요.']}],
  [`${SITE_ORIGIN}/earnings-recession/`,{descriptionIncludes:'12대 기업 실적 지표와 점수·차트를 구분합니다.',htmlIncludes:['미국 기업 실적,','침체 신호는?','8대 위험 지표의 실적 침체 방어 진단입니다. 12대 기업 실적 점수·차트와 구분해 확인하세요.']}],
  [`${SITE_ORIGIN}/asset-bubble/`,{htmlIncludes:['미국 자산시장의 버블 위험을 밸류에이션 압력']}],
  [`${SITE_ORIGIN}/debt-risk/`,{htmlIncludes:['미국 가계와 기업의 부채 부담을 DSR, 부채/GDP']}],
  [`${SITE_ORIGIN}/supply-shock/`,{htmlIncludes:['미국 공급 충격 위험을 공급망 압력과 유가·원자재 변화로 살펴봅니다.']}],
  [`${SITE_ORIGIN}/economic-indicators/inflation/`,{titleIncludes:"미국 물가지표 | CPI·PCE·기대인플레이션",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/employment/`,{titleIncludes:"미국 고용지표 | 비농업고용·실업률·실업수당",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/rates/`,{titleIncludes:"미국 기준금리·국채금리 | 연준 금리·실질금리",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/credit/`,{titleIncludes:"미국 회사채 지표 | 하이일드·신용시장·채권 변동성",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/growth/`,{titleIncludes:"미국 경기지표 | 산업생산·신규주문·경기 둔화",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/consumption/`,{titleIncludes:"미국 소비지표 | 개인소비지출·실질소비·소득",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/earnings/`,{titleIncludes:"미국 기업 실적 | EPS·매출·영업이익률·현금흐름",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/liquidity/`,{titleIncludes:"미국 유동성 지표 | M2 통화량·은행 준비금·TGA",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/fund-flows/`,{titleIncludes:"미국 펀드 자금흐름 | 자금 유입·유출·환매 압력",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/breadth/`,{titleIncludes:"미국 증시 수급·시장 폭 | 상승종목·거래비중",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/dollar-fx/`,{titleIncludes:"미국 달러지수 | 달러 강세·약세·환율 환경",descriptionIncludes:"저장된 0~100점과 과거 추이"}],
  [`${SITE_ORIGIN}/economic-indicators/commodities/`,{titleIncludes:"국제유가·원자재 지표 | 25개 품목·5개 섹터",descriptionIncludes:"시장 우호점수와 5개 섹터 과열도"}],
  [`${SITE_ORIGIN}/guides/fear-greed-buying/`,{descriptionIncludes:'공포탐욕지수로 주식 매수 타이밍을 판단하기 전에 확인할 3가지',htmlIncludes:['매수 전 판단 3단계','상황별 확인 포인트','내용 확인일 2026-10-25']} ],
  [`${SITE_ORIGIN}/guides/cpi-pce-release/`,{descriptionIncludes:'CPI·PCE 공식 발표 일정의 한국시간',htmlIncludes:['확인 당시 다음 공식 일정']}],
  [`${SITE_ORIGIN}/guides/fomc/`,{descriptionIncludes:'FOMC 공식 일정과 한국시간 발표 시각',htmlIncludes:['확인 당시 다음 공식 일정']}],
]);

function attrs(tag){
  const result={};
  for(const match of tag.matchAll(/([:\w-]+)\s*=\s*(["'])(.*?)\2/gs)) result[match[1].toLowerCase()]=match[3];
  return result;
}

function tags(html,name){
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(match=>match[0]);
}

function meta(html,key){
  const needle=key.toLowerCase();
  for(const tag of tags(html,'meta')){
    const a=attrs(tag);
    if((a.name??'').toLowerCase()===needle || (a.property??'').toLowerCase()===needle) return a.content??'';
  }
  return '';
}

function canonicalLinks(html){
  const out=[];
  for(const tag of tags(html,'link')){
    const a=attrs(tag);
    const rel=(a.rel??'').toLowerCase().split(/\s+/);
    if(rel.includes('canonical') && a.href) out.push(a.href);
  }
  return out;
}

function stripTags(value){
  return value.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
}

function firstTextElement(html,name){
  const match=html.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`,'i'));
  return match?stripTags(match[1]):'';
}

export function jsonLdTypes(html){
  const found=new Set();
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    const a=attrs(match[1]);
    if((a.type??'').toLowerCase()!=='application/ld+json') continue;
    let value;
    try{ value=JSON.parse(match[2]); }catch{ continue; }
    const walk=node=>{
      if(Array.isArray(node)){ for(const item of node) walk(item); return; }
      if(!node || typeof node!=='object') return;
      const type=node['@type'];
      if(Array.isArray(type)) for(const item of type) found.add(String(item));
      else if(type) found.add(String(type));
      if(Array.isArray(node['@graph'])) walk(node['@graph']);
    };
    walk(value);
  }
  return found;
}

function includesOrError(errors,label,value,needle){
  if(needle && !value.includes(needle)) errors.push(`${label}_stale:${needle}`);
}

export function inspectHtml(html,expectedUrl){
  const title=firstTextElement(html,'title');
  const description=meta(html,'description');
  const robots=meta(html,'robots').toLowerCase();
  const canonical=canonicalLinks(html);
  const ogTitle=meta(html,'og:title');
  const ogDescription=meta(html,'og:description');
  const twitterTitle=meta(html,'twitter:title');
  const twitterDescription=meta(html,'twitter:description');
  const h1=firstTextElement(html,'h1');
  const types=jsonLdTypes(html);
  const path=new URL(expectedUrl).pathname;
  const errors=[];

  if(!title) errors.push('title_missing');
  if(!description) errors.push('description_missing');
  const directives=new Set(robots.split(/[,\s]+/).filter(Boolean));
  if(!directives.has('index') || !directives.has('follow') || directives.has('noindex') || directives.has('nofollow')) errors.push(`robots_invalid:${robots||'missing'}`);
  if(canonical.length!==1) errors.push(`canonical_count:${canonical.length}`);
  else if(canonical[0]!==expectedUrl) errors.push(`canonical_mismatch:${canonical[0]}`);
  if(!ogTitle) errors.push('og_title_missing');
  else if(ogTitle!==title) errors.push(`og_title_mismatch:${ogTitle}`);
  if(!ogDescription) errors.push('og_description_missing');
  else if(ogDescription!==description) errors.push('og_description_mismatch');
  if(meta(html,'og:url')!==expectedUrl) errors.push(`og_url_mismatch:${meta(html,'og:url')||'missing'}`);
  if(!twitterTitle) errors.push('twitter_title_missing');
  else if(twitterTitle!==title) errors.push(`twitter_title_mismatch:${twitterTitle}`);
  if(!twitterDescription) errors.push('twitter_description_missing');
  else if(twitterDescription!==description) errors.push('twitter_description_mismatch');
  if(!h1) errors.push('h1_missing');

  const contract=SEO_RUNTIME_MARKERS.get(expectedUrl);
  if(!contract){
    errors.push('runtime_contract_missing');
  }else{
    includesOrError(errors,'title',title,contract.titleIncludes);
    includesOrError(errors,'description',description,contract.descriptionIncludes);
    for(const marker of contract.htmlIncludes??[]) includesOrError(errors,'html',html,marker);
  }

  if(path==='/'){
    if(!types.has('WebSite')) errors.push('jsonld_website_missing');
    if(!types.has('Organization')) errors.push('jsonld_organization_missing');
  }else{
    if(!types.has('WebPage')) errors.push('jsonld_webpage_missing');
    if(!types.has('BreadcrumbList')) errors.push('jsonld_breadcrumb_missing');
    if(path.startsWith('/guides/') && !types.has('Article')) errors.push('jsonld_article_missing');
  }

  return {title,description,robots,canonical,h1,types:[...types],errors};
}

export function inspectCrawlResponse(response,expectedUrl,{requireOriginalUrl=false}={}){
  const errors=[];
  if(response.status!==200) errors.push(`http_${response.status}`);
  if(!(response.contentType??'').toLowerCase().includes('text/html')) errors.push(`content_type:${response.contentType||'missing'}`);
  const header=response.xRobotsTag??'';
  if(/(?:^|[\s,;:])(?:noindex|nofollow|none)(?=$|[\s,;])/i.test(header)) errors.push(`x_robots_tag_blocked:${header}`);
  if(requireOriginalUrl && response.finalUrl!==expectedUrl) errors.push(`url_redirected:${response.finalUrl||'missing'}`);
  return errors;
}

export function inspectGuideInboundLink(html){
  const found=tags(html,'a').some(tag=>attrs(tag).href===BUYING_GUIDE_PATH);
  return found?[]:['guide_inbound_link_missing'];
}

export function liveSitemapEntries(xml){
  const result=new Map();
  for(const match of xml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/g)){
    const block=match[1];
    const loc=block.match(/<loc>(https:\/\/zgmini\.kr\/[^<]*)<\/loc>/);
    if(!loc) continue;
    const lastmod=block.match(/<lastmod>([^<]+)<\/lastmod>/);
    result.set(loc[1],lastmod?.[1]??null);
  }
  return result;
}

async function fetchText(url){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),REQUEST_TIMEOUT_MS);
  try{
    const response=await fetch(url,{cache:'no-store',headers:{'cache-control':'no-cache','user-agent':'zgmini-seo-production-health-r2'},signal:controller.signal});
    const text=await response.text();
    return {status:response.status,contentType:response.headers.get('content-type')??'',xRobotsTag:response.headers.get('x-robots-tag')??'',finalUrl:response.url,text};
  }finally{
    clearTimeout(timeout);
  }
}

async function fetchRedirect(url){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),REQUEST_TIMEOUT_MS);
  try{
    const response=await fetch(url,{cache:'no-store',redirect:'manual',headers:{'cache-control':'no-cache','user-agent':'zgmini-seo-production-health-r2'},signal:controller.signal});
    return {status:response.status,location:response.headers.get('location')??''};
  }finally{
    clearTimeout(timeout);
  }
}

export function inspectCanonicalRedirect(result,expectedLocation){
  const errors=[];
  if(result.status!==301 && result.status!==308) errors.push(`http_${result.status}`);
  if(result.location!==expectedLocation) errors.push(`location:${result.location||'missing'}`);
  return errors;
}

async function checkPage(url,sha,{bare=false}={}){
  const live=new URL(url);
  if(!bare) live.searchParams.set('seo_health',sha.slice(0,12));
  const response=await fetchText(live.href);
  const errors=inspectCrawlResponse(response,url,{requireOriginalUrl:bare});
  const inspected=inspectHtml(response.text,url);
  errors.push(...inspected.errors);
  if(GUIDE_LINK_SOURCES.has(new URL(url).pathname)) errors.push(...inspectGuideInboundLink(response.text));
  return {url,errors};
}

async function main(){
  const repository=process.env.GITHUB_REPOSITORY;
  const sha=process.env.GITHUB_SHA;
  const token=process.env.SEO_HEALTH_GITHUB_TOKEN;
  if(!repository || !sha || !token) throw new Error('SEO_HEALTH_ENV_MISSING');

  const localSitemap=readFileSync('public/sitemap.xml','utf8');
  const publicUrls=parseSitemap(localSitemap);
  if(publicUrls.length!==EXPECTED_PUBLIC_URLS) throw new Error(`SEO_HEALTH_PUBLIC_URL_COUNT:${publicUrls.length}`);
  if(SEO_RUNTIME_MARKERS.size!==EXPECTED_PUBLIC_URLS) throw new Error(`SEO_HEALTH_RUNTIME_CONTRACT_COUNT:${SEO_RUNTIME_MARKERS.size}`);
  for(const url of publicUrls) if(!SEO_RUNTIME_MARKERS.has(url)) throw new Error(`SEO_HEALTH_RUNTIME_CONTRACT_MISSING:${url}`);

  const check=await waitForCloudflare({repository,sha,token});
  console.log(`SEO_HEALTH_CLOUDFLARE_PASS=${check.id}`);

  const redirectToken=sha.slice(0,12);
  const redirectCases=[
    [`https://zgmini.kr/liquidity-crisis/`,`https://zgmini.kr/stagflation-risk/`],
    [`${SITE_ORIGIN}/?view=scenarios`,`${SITE_ORIGIN}/outbreak/`],
    [`${SITE_ORIGIN}/?view=scenarios&event=iran`,`${SITE_ORIGIN}/outbreak/?event=iran`],
    [`http://zgmini.kr/?seo_redirect=${redirectToken}`,`https://zgmini.kr/?seo_redirect=${redirectToken}`],
    [`http://zgmini.kr/recession/?seo_redirect=${redirectToken}`,`https://zgmini.kr/recession/?seo_redirect=${redirectToken}`],
  ];
  for(const [source,expected] of redirectCases){
    const result=await fetchRedirect(source);
    const errors=inspectCanonicalRedirect(result,expected);
    if(errors.length) throw new Error(`SEO_HEALTH_REDIRECT_FAIL:${source}:${errors.join('|')}`);
    console.log(`SEO_HEALTH_REDIRECT_PASS=${source}=>${expected} status=${result.status}`);
  }

  const sitemapResponse=await fetchText(`${SITE_ORIGIN}/sitemap.xml?seo_health=${sha.slice(0,12)}`);
  if(sitemapResponse.status!==200) throw new Error(`SEO_HEALTH_SITEMAP_HTTP_${sitemapResponse.status}`);
  const liveEntries=liveSitemapEntries(sitemapResponse.text);
  const sitemapErrors=[];
  for(const url of publicUrls){
    if(!liveEntries.has(url)){
      sitemapErrors.push(`url_missing:${url}`);
      continue;
    }
    const lastmod=liveEntries.get(url);
    if(!lastmod) sitemapErrors.push(`lastmod_missing:${url}`);
    else if(!/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) sitemapErrors.push(`lastmod_invalid:${url}:${lastmod}`);
  }
  if(liveEntries.size!==EXPECTED_PUBLIC_URLS) sitemapErrors.push(`url_count:${liveEntries.size}`);
  if(sitemapErrors.length) throw new Error(`SEO_HEALTH_SITEMAP_FAIL:${sitemapErrors.join(',')}`);
  console.log(`SEO_HEALTH_SITEMAP_PASS=${liveEntries.size}`);

  const failures=[];
  for(let offset=0;offset<publicUrls.length;offset+=4){
    const batch=publicUrls.slice(offset,offset+4);
    const results=await Promise.all(batch.map(url=>checkPage(url,sha).catch(error=>({url,errors:[`fetch:${error?.name??'Error'}:${error?.message??String(error)}`]}))));
    for(const result of results){
      if(result.errors.length){
        failures.push(`${result.url}=>${result.errors.join('|')}`);
        console.error(`SEO_HEALTH_URL_FAIL=${result.url} ${result.errors.join('|')}`);
      }else{
        console.log(`SEO_HEALTH_URL_PASS=${result.url}`);
      }
    }
  }

  // The new independently indexable page must also pass a query-free crawl check.
  const outbreakUrl=`${SITE_ORIGIN}/outbreak/`;
  const outbreakResult=await checkPage(outbreakUrl,sha,{bare:true}).catch(error=>({url:outbreakUrl,errors:[`fetch:${error?.name??'Error'}:${error?.message??String(error)}`]}));
  if(outbreakResult.errors.length)failures.push(`bare:${outbreakUrl}=>${outbreakResult.errors.join('|')}`);
  else console.log(`SEO_HEALTH_OUTBREAK_BARE_PASS=${outbreakUrl}`);

  // Repeat the guide checks without a cache-busting query: this is the URL Google discovers.
  for(const path of GUIDE_DIRECT_CHECK_PATHS){
    const url=`${SITE_ORIGIN}${path}`;
    const result=await checkPage(url,sha,{bare:true}).catch(error=>({url,errors:[`fetch:${error?.name??'Error'}:${error?.message??String(error)}`]}));
    if(result.errors.length){
      failures.push(`bare:${url}=>${result.errors.join('|')}`);
      console.error(`SEO_HEALTH_GUIDE_BARE_FAIL=${url} ${result.errors.join('|')}`);
    }else console.log(`SEO_HEALTH_GUIDE_BARE_PASS=${url}`);
  }

  if(failures.length) throw new Error(`SEO_HEALTH_FAILED=${failures.length}\n${failures.join('\n')}`);
  console.log(`SEO_HEALTH_PASS=${publicUrls.length}`);
}

if(import.meta.url===new URL(process.argv[1], 'file:').href){
  (process.argv.includes('--guide-audit')?runGuideAudit().then(report=>{if(report.agentDifferences.length||report.results.some(r=>r.error||r.seo?.errors.length||r.crawlErrors?.length||r.legacyLinks?.length)||report.documents.some(d=>d.error||d.status!==200||!d.equal)||report.riskPages.some(r=>r.errors?.length))process.exitCode=1;}):main()).catch(error=>{
    console.error(error?.stack??String(error));
    process.exitCode=1;
  });
}


export function inspectRiskLinkTargets(html,baseUrl){
 const links=tags(html,'a').map(tag=>attrs(tag).href).filter(Boolean);
 const inPath=(href,path)=>{
  try{return new URL(href,baseUrl).pathname.replace(/\/$/,'')===path;}catch{return false;}
 };
 const legacyLinks=links.filter(href=>inPath(href,'/liquidity-crisis'));
 const replacementLinks=links.filter(href=>inPath(href,'/stagflation-risk'));
 const errors=[];
 if(legacyLinks.length)errors.push('retired_link_present:'+legacyLinks.length);
 if(replacementLinks.length===0)errors.push('replacement_link_missing');
 return {legacyLinks,replacementLinks,errors};
}

export async function runGuideAudit({directory='seo-audit-results',fetcher=fetch}={}){
 const {mkdir,writeFile,readFile}=await import('node:fs/promises');
 const {createHash}=await import('node:crypto');
 const {join}=await import('node:path');
 const {guideCases,traceGuide}=await import('./seo-canonical-edge-health.mjs');
 await mkdir(directory,{recursive:true});
 const files=[],results=[];
 const hash=b=>createHash('sha256').update(b).digest('hex');
 async function save(name,bytes){await writeFile(join(directory,name),bytes);files.push({name,sha256:hash(bytes)});}
 for(const [i,test] of guideCases().entries()){
  try{
   const {html,htmlBytes,userAgent,...result}=await traceGuide(test,fetcher);
   if(typeof html==='string'){
    await save('guide-'+i+'.html',htmlBytes);
    result.htmlFile='guide-'+i+'.html';
    result.seo=inspectHtml(html,test.expected);
    result.links=tags(html,'a').map(t=>attrs(t).href).filter(Boolean);
    result.legacyLinks=result.links.filter(h=>{try{return new URL(h,test.expected).pathname.replace(/\/$/,'')==='/guide/fear-greed'}catch{return false}});
    result.crawlErrors=inspectCrawlResponse({status:result.hops.at(-1).status,contentType:result.hops.at(-1).headers['content-type'],xRobotsTag:result.hops.at(-1).headers['x-robots-tag'],finalUrl:result.hops.at(-1).url},test.expected,{requireOriginalUrl:true});
   }
   results.push(result);
  }catch(e){results.push({url:test.url,agent:test.agent,expected:test.expected,error:String(e)});}
 }
 const riskPages=[];
 const riskHeaders={
  browser:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
  googlebot:'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/131.0.0.0 Mobile Safari/537.36'
 };
 for(const path of ['/credit-risk/','/debt-risk/']){
  for(const [agent,userAgent] of Object.entries(riskHeaders)){
   const url=SITE_ORIGIN+path;
   const requestUrl=url+'?seo_risk_audit='+encodeURIComponent((process.env.GITHUB_SHA??'manual').slice(0,12));
   const result={url,requestUrl,agent};
   try{
    const response=await fetcher(requestUrl,{
     redirect:'manual',signal:AbortSignal.timeout(20000),
     headers:{'cache-control':'no-cache','pragma':'no-cache','user-agent':userAgent}
    });
    const bytes=Buffer.from(await response.arrayBuffer());
    const name='risk-'+path.slice(1,-1)+'-'+agent+'.html';
    await save(name,bytes);
    const html=bytes.toString('utf8');
    const inspected=inspectRiskLinkTargets(html,url);
    result.status=response.status;
    result.contentType=response.headers.get('content-type')??'';
    result.cfRay=response.headers.get('cf-ray')??null;
    result.htmlFile=name;
    result.htmlBytes=bytes.length;
    result.sha256=hash(bytes);
    result.legacyLinks=inspected.legacyLinks;
    result.replacementLinks=inspected.replacementLinks;
    result.errors=[...inspected.errors];
    if(response.status!==200)result.errors.push('http_status:'+response.status);
    if(!result.contentType.toLowerCase().includes('text/html'))result.errors.push('content_type:'+result.contentType);
    const seo=inspectHtml(html,url);
    result.canonicalErrors=seo.errors.filter(error=>error.startsWith('canonical_'));
    result.errors.push(...result.canonicalErrors);
   }catch(error){result.errors=['fetch_error:'+String(error)];}
   riskPages.push(result);
  }
 }
 const documents=[];
 for(const name of ['sitemap.xml','robots.txt']){
  try{
   const response=await fetcher(SITE_ORIGIN+'/'+name,{redirect:'manual',signal:AbortSignal.timeout(20000)});
   const bytes=Buffer.from(await response.arrayBuffer());
   const local=await readFile('public/'+name);
   await save(name,bytes);await save('source-'+name,local);
   documents.push({name,status:response.status,sha256:hash(bytes),sourceSha256:hash(local),equal:bytes.equals(local)});
  }catch(e){documents.push({name,error:String(e)});}
 }
 const agentDifferences=compareGuideAgents(results);
 const report={agentDifferences,observedAt:new Date().toISOString(),sourceSha:process.env.GITHUB_SHA??null,results,riskPages,documents,files};
 await save('report.json',JSON.stringify(report,null,2));
 await writeFile(join(directory,'SHA256SUMS'),files.map(f=>f.sha256+'  '+f.name).join('\n')+'\n');
 return report;
}

export function compareGuideAgents(results){
 const differences=[];
 for(const browser of results.filter(r=>r.agent==='browser')){
  const bot=results.find(r=>r.url===browser.url&&r.agent==='googlebot');
  if(!bot){differences.push({url:browser.url,fields:['missing_googlebot']});continue;}
  const fields=[];
  const signature=r=>(r.hops??[]).map(h=>({url:h.url,status:h.status,location:h.location,contentType:h.headers?.['content-type'],robots:h.headers?.['x-robots-tag']}));
  for(const [key,a,b] of [['redirects',signature(browser),signature(bot)],['error',browser.error,bot.error],['seo',browser.seo,bot.seo],['crawlErrors',browser.crawlErrors,bot.crawlErrors],['legacyLinks',browser.legacyLinks,bot.legacyLinks]])if(JSON.stringify(a)!==JSON.stringify(b))fields.push(key);
  if(fields.length)differences.push({url:browser.url,fields});
 }
 return differences;
}
