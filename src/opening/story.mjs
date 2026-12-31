// PAL4 compiled routes use exact preconditions. Unknown flag combinations never
// fall through to the first entry for a matching scene.
export function sameFlags(a,b){
 return Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,v])=>b[k]===v)
}
export function options(pack,state){
 return pack.routes.filter(edge=>edge.scene===state.scene&&sameFlags(edge.before,state.flags)
  &&edge.targets.some(t=>enabled(t,state)))
}
function enabled(t,state){
 return t.kind==='gob'?(state.objects[t.name]??t.enabled)&&(state.research[t.name]??true)
                       :(state.volumes[t.name]??t.enabled)
}
export function nearby(routes,state){
 let best,range=Infinity
 for(const edge of routes)for(const target of edge.targets){
  if(!enabled(target,state))continue
  for(const [x,y,z] of target.points){
   const d=Math.hypot(x-state.x,z-state.z)
   if(d<range&&d<(target.kind==='gob'?85:75)&&Math.abs(state.y-y)<90){
    range=d;best=edge
   }
  }
 }
 return best
}
export function commitEvent(state,event){
 if(state.finished||state.event!==event.id||!sameFlags(state.flags,event.before||{}))
  throw Error('剧情状态不一致 '+event.id)
 const items={...state.items},equip=[...state.equip]
 for(const {name,args} of event.steps){
  if(name==='giAddProperty'){
   const [id,n]=args
   items[id]=(items[id]||0)+n
   if(!Number.isSafeInteger(items[id])||items[id]<0)throw Error('物品数量异常 '+id)
  }
  if(name==='giAddPlayerEquip'&&!equip.includes(args[1]))equip.push(args[1])
 }
 Object.assign(state,{flags:{...event.after},story:event.after[0],items,equip,
  finished:true,locked:false,unlocked:true,explore:true})
}
