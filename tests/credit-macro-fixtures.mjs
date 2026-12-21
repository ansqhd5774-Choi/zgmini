import {utils,write} from '../scripts/pc-writer/vendor/sheetjs-0.20.3.mjs';
export const AS_OF='2026-12-21';
const title='The Treasury High Quality Market (HQM) Corporate Bond Yield Curve';
export function hqmFixture(kind='AVG',invalid=false){
 const subtitle=kind==='AVG'?'Monthly Average Par Yields, Percent':kind==='EOM'?'End of Month Par Yields, Percent':'Monthly Average Spot Rates, Percent';
 const rows=kind==='SPOT'?[[title],[subtitle],[],[null,null,'2026'],['Maturity',null,'Nov','Dec'],[],...[2,5,10,30].map(n=>[n,null,5+n/100,null])]:[[invalid?'WRONG WORKBOOK':title],[subtitle],[],['Date',null,'Maturity'],[null,null,'2 Years','5 Years','10 Years','30 Years'],[],['Nov 2026',null,4.4,4.7,5,5.3]];
 const wb=utils.book_new();utils.book_append_sheet(wb,utils.aoa_to_sheet(rows),'Sheet1');return write(wb,{type:'buffer',bookType:'biff8'});
}
export const ofrFixture='Date,OFR FSI,Credit,Equity valuation,Safe assets,Funding,Volatility,United States,Other advanced economies,Emerging markets\n2026-12-17,0,-0.1,0.2,0.3,-0.4,0,0.1,-0.2,0.1\n';
export const ebpFixture='date,gz_spread,ebp,est_prob\n2026-11-01,1.2,-0.1,0.2\n';
export function cmtFixture(date='2026-12-18'){
 return '<?xml version="1.0"?><feed><entry><m:properties><d:NEW_DATE m:type="Edm.DateTime">'+date+'T00:00:00</d:NEW_DATE>'+['3MONTH','2YEAR','5YEAR','10YEAR','30YEAR'].map((id,i)=>'<d:BC_'+id+' m:type="Edm.Double">'+(4+i/10)+'</d:BC_'+id+'>').join('')+'</m:properties></entry></feed>';
}
export function fixtureFetch({failure=null,invalidHqm=false,ofrDate='2026-12-17'}={}){
 const calls=[];const fetchImpl=async(input)=>{
  const u=new URL(input),path=u.pathname;calls.push({host:u.hostname,path,id:u.searchParams.get('series_id'),year:u.searchParams.get('field_tdr_date_value')});
  if(failure&&path.includes(failure))return new Response('unavailable',{status:503});
  if(path.endsWith('/fsi.csv'))return new Response(ofrFixture.replace('2026-12-17',ofrDate));
  if(path.endsWith('/ebp_csv.csv'))return new Response(ebpFixture);
  if(path.endsWith('/pages/xml'))return new Response(cmtFixture(u.searchParams.get('field_tdr_date_value')+'-12-18'));
  if(path.endsWith('/hqm_qh_pars.xls'))return new Response(hqmFixture('AVG',invalidHqm));
  if(path.endsWith('/hqmeom_qh_pars.xls'))return new Response(hqmFixture('EOM'));
  if(path.endsWith('/hqm_24_28.xls'))return new Response(hqmFixture('SPOT'));
  if(u.hostname==='api.stlouisfed.org'){
   const id=u.searchParams.get('series_id'),date=id==='DRTSCILM'?'2026-10-01':id.startsWith('TOTCI')?'2026-12-09':AS_OF;
   return Response.json({units:'lin',count:1,offset:0,limit:10000,observations:[{date,value:id==='IORB'?'0':'5'}]});
  }
  throw Error('UNEXPECTED_TEST_ROUTE');
 };return {fetchImpl,calls};
}
