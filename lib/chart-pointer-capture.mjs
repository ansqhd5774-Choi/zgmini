// Shared primary-pointer ownership for chart inspection.
export function beginChartPointer(owner,event){
 if(owner.current!==null||event.isPrimary===false||(event.pointerType==='mouse'&&event.button!==0))return false;
 owner.current=event.pointerId;
 try{event.currentTarget.setPointerCapture(event.pointerId);}catch{owner.current=null;return false;}
 return true;
}
export function endChartPointer(owner,event){
 if(owner.current!==event.pointerId)return false;
 owner.current=null;
 if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
 return true;
}
export function chartPointerMayLeave(owner){return owner.current===null;}
