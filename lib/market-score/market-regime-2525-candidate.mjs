// Research candidate only. Thresholds are hypotheses, not validated predictions.
export function classifyRegime({l,c,spread,dl,dc,ds,al,ac,di,up,down},t=1){
 if(![l,c,spread,dl,dc,ds,al,ac,di,up,down,t].every(Number.isFinite)||t<=0)return null;
 if(dl<=-t&&dc<=-t&&al<=-t&&ac<=-t)return 1;
 if(spread<=0&&spread-ds>0)return 5;
 if(spread>=0&&spread-ds<0)return 11;
 if(dl>=t&&dc>=t&&al>=t&&ac>=t)return 16;
 if(l<50&&c<50&&dl<=-t&&dc<=-t)return 2;
 if(dl<=-t&&dc<=-t&&di<=-t&&down>=.5)return 3;
 if(spread<=-5&&ds<=-t&&dl<=-t)return 4;
 if(dl<=-t&&ds<=-t&&spread>=0)return 6;
 if(spread>0&&ds<=-t)return 7;
 if(l<50&&dl<0&&al>=t)return 9;
 if(spread<0&&ds>=t&&dl>=t)return 10;
 if(l>=50&&c>=50&&dl>=t&&dc>=t&&ds>=t)return 15;
 if(l>=50&&c>=50&&dl>=t&&dc>=t)return 14;
 if(dl>=t&&dc>=t&&di<=-t&&up>=.5)return 13;
 if(spread>=0&&ds>=t&&dl>=t)return 12;
 return 8;
}
export function evaluateRegimeSeries(points,{threshold=1,lag=5,requireLineage=true}={}){
 const counts=Array(16).fill(0),out=[];let prior=null,run=0,transitions=0;
 for(let i=2*lag;i<points.length;i++){
 const a=points[i],b=points[i-lag],c=points[i-2*lag];
 if(requireLineage&&(!a.lineage||points.slice(i-2*lag,i+1).some(p=>p.lineage!==a.lineage))){prior=null;run=0;continue}
 if(points.slice(i-2*lag+1,i+1).some((p,j)=>Date.parse(p.date)-Date.parse(points[i-2*lag+j].date)!==86400000)){prior=null;run=0;continue}
 const delta=(x,y)=>x-y,dl=delta(a.l,b.l),dc=delta(a.c,b.c);
 const changes=a.scores.map((s,j)=>s-b.scores[j]);
 const state=classifyRegime({l:a.l,c:a.c,spread:a.l-a.c,dl,dc,ds:dl-dc,al:dl-(b.l-c.l),ac:dc-(b.c-c.c),di:a.iqr-b.iqr,up:changes.filter(x=>x>=threshold).length/12,down:changes.filter(x=>x<=-threshold).length/12},threshold);
 if(state===null)continue;
 counts[state-1]++;if(prior!==null&&prior!==state)transitions++;run=prior===state?run+1:1;prior=state;out.push({date:a.date,state,run});
 }
 return {counts,transitions,points:out,eligible:out.length,requireLineage,threshold,lag};
}
