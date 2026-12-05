// Compact 9px market x-axis label. Conservative width leaves room for glyphs.
const textWidth=text=>String(text).length*6.5;
export function hoverAxisDatePlacement(x,width,date){
 if(typeof x!=='number'||!Number.isFinite(x)||typeof width!=='number'||!Number.isFinite(width)||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const half=textWidth(date)/2;
 if(width<2*half+4)return null;
 return {x:Math.max(half+2,Math.min(width-half-2,x)),half};
}
export function overlapsHoverAxisDate(tickX,tickText,placement){
 if(!placement||!Number.isFinite(tickX)||!tickText)return false;
 return Math.abs(tickX-placement.x)<placement.half+textWidth(tickText)/2+2;
}
