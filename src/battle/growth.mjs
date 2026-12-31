// PAL4 rewards are authored by encounter/event id. No implicit XP curve or
// generic skill grant. Item drops never teach a spell on their own.
import {entries,texts,initialPoints,remember} from './party.mjs'

const catalog=new Map(entries.map(e=>[e.id,e]))
function count(n){
 if(!Number.isSafeInteger(n)||n<0)throw Error('投放数量必须是非负整数')
 return n
}
export function setupGrowth(game,mode){
 if(!['sample','journey'].includes(mode))throw Error('未知成长配置')
 game.rewardIds=new Set()
 const party=game.units.filter(u=>!u.enemy)
 game.books=Object.fromEntries(texts.map(t=>[t.key,0]))
 if(mode==='sample'){
  grant(game,'sample:initial',{
   heroes:party.map(u=>({model:u.model,attributes:2,spirit:initialPoints,
    stunts:entries.filter(e=>e.kind==='Stunt'&&e.eligibleHeroes.includes(u.model)).map(e=>e.id)})),
   books:entries.filter(e=>e.kind==='Magic').map(e=>({id:e.id,n:party.length}))
  })
 }
}
export function grant(game,id,{heroes=[],books=[]}){
 if(typeof id!=='string'||!id.trim())throw Error('缺少奖励来源')
 if(game.rewardIds.has(id))return false
 const stock={...game.books},jobs=new Map()
 for(const {id,n} of books){
  const e=catalog.get(id)
  if(e?.kind!=='Magic')throw Error('仙术书编号无效 '+id)
  stock[e.key]=count(stock[e.key]+count(n))
 }
 for(const {model,attributes=0,spirit=0,stunts=[]} of heroes){
  const u=game.units.find(v=>!v.enemy&&v.model===model)
  if(!u||jobs.has(u))throw Error('角色不存在或重复 '+model)
  const next={points:count(u.points+count(attributes)),spirit:count(u.spirit+count(spirit)),
   known:[...u.known],memory:[...u.memory],bar:[...u.bar],capacity:u.capacity}
  const arts=stunts.map(id=>{
   const e=catalog.get(id)
   if(e?.kind!=='Stunt'||!e.eligibleHeroes.includes(model))throw Error('特技归属错误 '+id)
   return e.key
  })
  if(arts.includes(u.special))arts.unshift(u.special)
  for(const key of arts){
   if(next.known.includes(key))continue
   next.known.push(key);remember(next,key)
  }
  jobs.set(u,next)
 }
 // All validation completes before changing inventory, attributes or skills.
 for(const [u,next] of jobs)Object.assign(u,next)
 game.books=stock
 game.rewardIds.add(id)
 return true
}
