export function selectFairRpoWork({
 pending=[],
 normal=[],
 cursors={pending:null,normal:null},
 nextGroup='pending',
 limit=20
}={}){
 if(!Number.isSafeInteger(limit)||
    limit<1||limit>20)
  throw Error('RPO_LIMIT_INVALID');

 if(!['pending','normal'].includes(nextGroup))
  throw Error('RPO_GROUP_INVALID');

 const seen=new Set();

 function rotate(items,cursor){
  if(!Array.isArray(items)||
     (cursor!==null&&typeof cursor!=='string'))
   throw Error('RPO_SCOPE_INVALID');

  for(const item of items){
   if(typeof item?.key!=='string'||
      !item.key.length||seen.has(item.key))
    throw Error('RPO_KEY_INVALID');

   seen.add(item.key);
  }

  const ordered=[...items].sort(
   (a,b)=>a.key<b.key?-1:a.key>b.key?1:0
  );

  if(cursor===null)return ordered;

  const index=ordered.findIndex(
   x=>x.key>cursor
  );

  return index<0?ordered:[
   ...ordered.slice(index),
   ...ordered.slice(0,index)
  ];
 }

 const queues={
  pending:rotate(pending,cursors.pending),
  normal:rotate(normal,cursors.normal)
 };

 const selected=[];
 let group=nextGroup;

 while(selected.length<limit){
  const other=group==='pending'?
   'normal':'pending';

  if(!queues[group].length)
   group=other;

  if(!queues[group].length)break;

  selected.push({
   ...queues[group].shift(),
   group,
   recoveryOnly:group==='pending'
  });

  group=group==='pending'?
   'normal':'pending';
 }

 return {
  selected,
  remaining:seen.size-selected.length
 };
}

export function advanceRpoState(state,item){
 if(!['pending','normal'].includes(item?.group)||
    typeof item.key!=='string'||
    !item.key.length)
  throw Error('RPO_STATE_ITEM_INVALID');

 return {
  cursors:{
   ...state.cursors,
   [item.group]:item.key
  },
  nextGroup:item.group==='pending'?
   'normal':'pending'
 };
}

export function recoveryOnlyRemote(remote){
 return {
  query:(...args)=>remote.query(...args),
  request:async()=>{
   throw Error('RPO_RECOVERY_WRITE_FORBIDDEN');
  }
 };
}
