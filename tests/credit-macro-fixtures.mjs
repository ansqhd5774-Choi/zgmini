// Independent tiny CFB/BIFF8 writer for tests; does not use the production reader.
const record=(id,body=Buffer.alloc(0))=>{const h=Buffer.alloc(4);h.writeUInt16LE(id);h.writeUInt16LE(body.length,2);return Buffer.concat([h,body]);};
const bof=type=>{const b=Buffer.alloc(16);b.writeUInt16LE(0x0600);b.writeUInt16LE(type,2);return record(0x0809,b);};
const rk=n=>{const x=Math.round(n*100);if(Math.abs(x)>=2**29)throw Error('TEST_RK_RANGE');return ((x<<2)|3)>>>0;};
export function biff8Fixture(rows,{numericRecord='NUMBER',inlineLabels=false,segmentLimit=8224,miniStream=false}={}){
 const strings=[...new Set(rows.flat().filter(v=>typeof v==='string'))],lookup=new Map(strings.map((s,i)=>[s,i]));
 const pieces=[];let parts=[],size=0;
 const add=b=>{parts.push(b);size+=b.length;};
 const flush=()=>{pieces.push(record(pieces.length?0x003c:0x00fc,Buffer.concat(parts)));parts=[];size=0;};
 const totals=Buffer.alloc(8);totals.writeUInt32LE(strings.length);totals.writeUInt32LE(strings.length,4);add(totals);
 for(const s of strings){
  if(size+3>segmentLimit)flush();const h=Buffer.alloc(3);h.writeUInt16LE(s.length);h[2]=1;add(h);
  const text=Buffer.from(s,'utf16le');let p=0;
  while(p<text.length){let take=Math.min(text.length-p,Math.floor((segmentLimit-size)/2)*2);if(!take){flush();add(Buffer.from([1]));take=Math.min(text.length-p,Math.floor((segmentLimit-size)/2)*2);}add(text.subarray(p,p+take));p+=take;}
 }
 flush();
 const cells=[];
 rows.forEach((row,r)=>row.forEach((value,c)=>{
  if(value===null||value===undefined)return;
  const head=Buffer.alloc(6);head.writeUInt16LE(r);head.writeUInt16LE(c,2);
  if(typeof value==='string'){
   if(inlineLabels){const s=Buffer.from(value,'utf16le'),h=Buffer.alloc(3);h.writeUInt16LE(value.length);h[2]=1;cells.push(record(0x0204,Buffer.concat([head,h,s])));}
   else{const i=Buffer.alloc(4);i.writeUInt32LE(lookup.get(value));cells.push(record(0x00fd,Buffer.concat([head,i])));}
  }else if(typeof value==='boolean')cells.push(record(0x0205,Buffer.concat([head,Buffer.from([Number(value),0])])));
  else if(numericRecord==='RK_FLOAT'){const n=Buffer.alloc(8);n.writeDoubleLE(value);if(n.readUInt32LE(0)!==0||(n.readUInt32LE(4)&3)!==0)throw Error('TEST_RK_FLOAT_RANGE');cells.push(record(0x027e,Buffer.concat([head,n.subarray(4)])));}
  else if(numericRecord==='RK'){const n=Buffer.alloc(4);n.writeUInt32LE(rk(value));cells.push(record(0x027e,Buffer.concat([head,n])));}
  else if(numericRecord==='MULRK'){const p=Buffer.alloc(12);head.copy(p,0,0,4);p.writeUInt32LE(rk(value),6);p.writeUInt16LE(c,10);cells.push(record(0x00bd,p));}
  else{const n=Buffer.alloc(8);n.writeDoubleLE(value);cells.push(record(numericRecord==='FORMULA'?0x0006:0x0203,Buffer.concat([head,n,...(numericRecord==='FORMULA'?[Buffer.alloc(8)]:[])])));}
 }));
 const bound=Buffer.alloc(14);bound[6]=6;Buffer.from('Sheet1').copy(bound,8);
 const before=bof(5),sst=Buffer.concat(pieces),end=record(0x000a);
 bound.writeUInt32LE(before.length+4+bound.length+sst.length+end.length);
 const workbook=Buffer.concat([before,record(0x0085,bound),sst,end,bof(0x10),...cells,end]);
 const streamSize=miniStream?workbook.length:Math.max(4096,workbook.length),count=Math.ceil(streamSize/512),miniCount=Math.ceil(streamSize/64);
 if(count>120||miniStream&&streamSize>=4096)throw Error('TEST_CFB_RANGE');
 const header=Buffer.alloc(512);Buffer.from('d0cf11e0a1b11ae1','hex').copy(header);header.writeUInt16LE(0x3e,24);header.writeUInt16LE(3,26);header.writeUInt16LE(0xfffe,28);header.writeUInt16LE(9,30);header.writeUInt16LE(6,32);header.writeUInt32LE(1,44);header.writeUInt32LE(1,48);header.writeUInt32LE(4096,56);header.writeUInt32LE(miniStream?2+count:0xfffffffe,60);header.writeUInt32LE(miniStream?1:0,64);header.writeUInt32LE(0xfffffffe,68);header.fill(0xff,76);header.writeUInt32LE(0,76);
 const fat=Buffer.alloc(512,0xff);fat.writeUInt32LE(0xfffffffd);fat.writeUInt32LE(0xfffffffe,4);
 for(let i=0;i<count;i++)fat.writeUInt32LE(i===count-1?0xfffffffe:3+i,(2+i)*4);
 if(miniStream)fat.writeUInt32LE(0xfffffffe,(2+count)*4);
 const directory=Buffer.alloc(512);
 const entry=(index,name,type,start,size)=>{const p=index*128,s=Buffer.from(name+'\0','utf16le');s.copy(directory,p);directory.writeUInt16LE(s.length,p+64);directory[p+66]=type;directory[p+67]=1;directory.fill(0xff,p+68,p+80);directory.writeUInt32LE(start,p+116);directory.writeUInt32LE(size,p+120);};
 entry(0,'Root Entry',5,miniStream?2:0xfffffffe,miniStream?miniCount*64:0);directory.writeUInt32LE(1,76);
 entry(1,'Workbook',2,miniStream?0:2,streamSize);
 const padded=Buffer.alloc(count*512);workbook.copy(padded);
 const minifat=Buffer.alloc(miniStream?512:0,0xff);if(miniStream)for(let i=0;i<miniCount;i++)minifat.writeUInt32LE(i===miniCount-1?0xfffffffe:i+1,i*4);
 return Buffer.concat([header,fat,directory,padded,minifat]);
}
export const AS_OF='2026-12-21';
const title='The Treasury High Quality Market (HQM) Corporate Bond Yield Curve';
export function hqmFixture(kind='AVG',invalid=false){
 const subtitle=kind==='AVG'?'Monthly Average Par Yields, Percent':kind==='EOM'?'End of Month Par Yields, Percent':'Monthly Average Spot Rates, Percent';
 const rows=kind==='SPOT'?[[title],[subtitle],[],[null,null,'2026'],['Maturity',null,'Nov','Dec'],[],...[2,5,10,30].map(n=>[n,null,5+n/100,null])]:[[invalid?'WRONG WORKBOOK':title],[subtitle],[],['Date',null,'Maturity'],[null,null,'2 Years','5 Years','10 Years','30 Years'],[],['Nov 2026',null,4.4,4.7,5,5.3]];
 return biff8Fixture(rows);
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
