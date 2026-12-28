import fs from 'node:fs';
export function inspectSubmissionZipIndex(file){
 const fd=fs.openSync(file,'r');
 try{
 const size=fs.fstatSync(fd).size,n=Math.min(size,65557),b=Buffer.alloc(n);
 if(fs.readSync(fd,b,0,n,size-n)!==n)throw Error('ZIP_SHORT_READ');
 let e=-1;for(let i=n-22;i>=0;i--)if(b.readUInt32LE(i)===0x06054b50&&i+22+b.readUInt16LE(i+20)===n){e=i;break;}
 if(e<0)throw Error('ZIP_EOCD_MISSING');
 const count=b.readUInt16LE(e+10),diskCount=b.readUInt16LE(e+8),directoryBytes=b.readUInt32LE(e+12),directoryOffset=b.readUInt32LE(e+16),eocdOffset=size-n+e;
 const locator=Buffer.alloc(20);let zip64Locator=false;
 if(eocdOffset>=20&&fs.readSync(fd,locator,0,20,eocdOffset-20)===20)zip64Locator=locator.readUInt32LE(0)===0x07064b50;
 return {size,count,diskCount,disk:b.readUInt16LE(e+4),directoryDisk:b.readUInt16LE(e+6),directoryBytes,directoryOffset,eocdOffset,zip64Locator,directoryEndMatches:directoryOffset+directoryBytes===eocdOffset,publicationAllowed:false};
 }finally{fs.closeSync(fd);}
}
