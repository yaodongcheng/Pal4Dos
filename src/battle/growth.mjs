// PAL4 rewards are authored by encounter/event id. No implicit XP curve or
// generic skill grant. Item drops never teach a spell on their own.
import {entries,texts,initialPoints,remember,give,bookId} from './party.mjs'

const catalog=new Map(entries.map(e=>[e.id,e]))
function count(n){
 if(!Number.isSafeInteger(n)||n<0)throw Error('投放数量必须是非负整数')
 return n
}
export function setupGrowth(game,mode){
 if(!['sample','journey','qionghua'].includes(mode))throw Error('未知成长配置')
 game.rewardIds=new Set()
 const party=game.units.filter(u=>!u.enemy)
 game.growth=mode
 for(const u of party){
  u.studyByBook=mode==='qionghua'
  // A JSON round trip must preserve the hero shape before the first allocation.
  u.reservedSpirit??=[0,0,0,0,0]
 }
 // Books live only in bag stacks. Keep the party-wide counts as a read-only view.
 game.books={}
 for(const {key} of texts)Object.defineProperty(game.books,key,{enumerable:true,get(){
  return party.reduce((sum,u)=>sum+u.bag.reduce((n,s)=>n+(s.key===bookId(key)?s.n:0),0),0)
 }})
 if(mode!=='journey'){
  grant(game,mode+':initial',{
   heroes:party.map(u=>({model:u.model,attributes:2,spirit:mode==='qionghua'?10:initialPoints,
    stunts:entries.filter(e=>e.kind==='Stunt'&&e.eligibleHeroes.includes(u.model)).map(e=>e.id)})),
   books:mode==='qionghua'?[5000,5006,5012,5018,5024].map(id=>({id,n:1})):entries.filter(e=>e.kind==='Magic').map(e=>({id:e.id,n:party.length}))
  })
 }
}
export function grant(game,id,{heroes=[],books=[]}){
 if(typeof id!=='string'||!id.trim())throw Error('缺少奖励来源')
 if(game.rewardIds.has(id))return false
 const stock={...game.books},jobs=new Map(),incoming=new Map()
 for(const {id,n} of books){
  const e=catalog.get(id)
  if(e?.kind!=='Magic')throw Error('仙术书编号无效 '+id)
  stock[e.key]=count(stock[e.key]+count(n))
  if(n)incoming.set(e.key,(incoming.get(e.key)||0)+n)
 }
 for(const {model,attributes=0,spirit=0,spiritFloor=0,stunts=[]} of heroes){
  const u=game.units.find(v=>!v.enemy&&v.model===model)
  if(!u||jobs.has(u))throw Error('角色不存在或重复 '+model)
  const next={points:count(u.points+count(attributes)),spirit:Math.max(count(spiritFloor)-(u.reservedSpirit?.reduce((sum,n)=>sum+n,0)??0),count(u.spirit+count(spirit))),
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
 const holder=game.units.find(u=>!u.enemy)
 for(const [key,n] of incoming)give(holder,bookId(key),n)
 game.rewardIds.add(id)
 return true
}
