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

// Plot bounds use screen coordinates, including axes/legend exclusion.
export function chartPointerInsidePlot(rect,clientX,clientY){
 return !!rect&&[rect.left,rect.top,rect.width,rect.height,clientX,clientY].every(Number.isFinite)&&
  rect.width>0&&rect.height>0&&clientX>=rect.left&&clientX<=rect.left+rect.width&&
  clientY>=rect.top&&clientY<=rect.top+rect.height;
}
