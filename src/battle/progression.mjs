// PAL4 campaign progression. Combat and script services own encounter results,
// prop qualification, and timed effects. This module never infers a victory.
import {gearStats} from './imbue.mjs'
import {grant,setupGrowth} from './growth.mjs'
import {texts,study,studyDetails,bookId,remember} from './party.mjs'

export const elements=['water','fire','thunder','wind','earth']
export const attributes=['hp','mp','wu','defense','speed','luck','ling',...elements]
const spells=new Map(texts.map(t=>[t.id,t]))
const bookKeys=new Set(texts.map(t=>bookId(t.key)))
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
const insightAt=level=>Math.min(12,Math.floor(level/5))
function requireValue(ok,reason){if(!ok)throw Error(reason)}
function natural(n){
 requireValue(Number.isSafeInteger(n)&&n>=0,'无效的数量或经验')
 return n
}
function unique(values){
 requireValue(Array.isArray(values)&&new Set(values).size===values.length,'记录重复')
 return values
}
export function levelAt(rows,xp){
 // UpgradeData stores cumulative upper bounds. The last two rows share a cap.
 let level=1
 while(level<99&&xp>=rows[level].xp)level++
 return level
}

// Rate inputs are signed percentage points. Same family takes strongest of
// each sign. Different families stack. Effective values are never persisted.
export function projectStats(base,equipment,spent,effects=[]){
 const result={}
 for(const [i,key] of attributes.entries()){
  const gear=equipment.reduce((n,g)=>n+(g.stats[key]??0),0)
  const learned=i<7?0:Math.floor(spent[i-7]*100/36)
  const fixed=(base[key]??0)+gear+learned
  const groups=new Map()
  for(const {group,percent} of effects){
   const p=percent[key]??0
   if(!p)continue
   requireValue(group&&Number.isSafeInteger(p),'状态缺少分组或百分比无效')
   const id=group+Math.sign(p)
   if(Math.abs(groups.get(id)??0)<Math.abs(p))groups.set(id,p)
  }
  const rate=clamp([...groups.values()].reduce((a,b)=>a+b,0),-50,75)
  const value=Math.round(fixed*(100+rate)/100)
  result[key]={base:base[key]??0,gear,learned,fixed,rate,value:i<7?Math.max(1,value):clamp(value,0,100)}
 }
 return result
}

export class Progression {
 constructor(data,roster){
  this.data=data
  requireValue(roster.length>0,'缺少入队角色')
  unique(roster.map(r=>r.model))
  this.units=roster.map(({model,level,spirit,trained=false})=>{
   const def=data.heroes[model]
   requireValue(typeof model==='string'&&def&&Number.isInteger(level)&&level>=1&&level<=99,'入队角色或等级无效')
   const row=def.levels[level]
   requireValue(typeof trained==='boolean','教学记录无效')
   return {model,name:def.name,joined:level,trained,xp:def.levels[level-1]?.xp??0,
    hp:row.base.hp,mp:row.base.mp,qi:0,gear:[],equipped:[],unlocks:[],spirit:natural(spirit),
    bag:[],known:[],memory:[],bar:['move','hit'],capacity:Infinity,points:0,ranks:[0,0,0,0,0]}
  })
  setupGrowth(this,'journey')
  this.explore=true
  for(const u of this.units)u.studyByBook=true
 }
 say(message){this.message=message}
 hero(model){
  const u=this.units.find(v=>v.model===model)
  requireValue(u,'角色未入队')
  return u
 }
 // activeProps must come from the story/equipment service, not a guessed
 // equivalence between a sword's stats and a story bow.
 panel(model,{effects=[],activeProps=[],statuses=[]}={}){
  const u=this.hero(model),rows=this.data.heroes[model].levels,level=levelAt(rows,u.xp)
  const gear=u.equipped.map(uid=>gearStats(this.data,u.gear.find(g=>g.uid===uid)))
  const {spent,allocated}=studyDetails(u,texts[0].key)
  const stats=projectStats(rows[level].base,gear,allocated,effects)
  const next=level<99?projectStats(rows[level+1].base,gear,allocated,effects):null
  const arts=[]
  for(const [key,art] of Object.entries(this.data.arts)){
   if(art.owner!==model)continue
   const id=Number(key),missing=[]
   const known=art.level>0?level>=art.level:u.unlocks.includes(id)
   if(!known)missing.push(art.level?art.level+' 级':'剧情授权')
   if(art.prop&&!activeProps.includes(art.prop))missing.push(this.data.props[art.prop])
   if(art.status&&!statuses.includes(art.status))missing.push('状态 '+art.status)
   arts.push({id,name:art.name,known,passive:art.passive,missing,ready:!missing.length&&!art.passive})
  }
  return {level,insight:insightAt(level),nextXp:next?rows[level].xp:null,spent,allocated,stats,next,arts}
 }
 // One immutable event ID per settlement. Validate the entire party and all
 // instances before the existing grant() writes books, points or rewardIds.
 award(id,{heroes=[],books=[]}){
  if(this.rewardIds.has(id))return false
  const jobs=[],uids=new Set(this.units.flatMap(u=>u.gear.map(g=>g.uid)))
  const rewards=heroes.map(({model,xp=0,minLevel=1,spirit=0,spiritFloor=0,stunts=[],gear=[]})=>{
   const u=this.hero(model),rows=this.data.heroes[model].levels
   requireValue(Number.isInteger(minLevel)&&minLevel>=1&&minLevel<=99,'等级不在 1–99')
   const total=Math.min(rows[98].xp,Math.max(natural(u.xp+natural(xp)),rows[minLevel-1]?.xp??0))
   const before=levelAt(rows,u.xp),after=levelAt(rows,total)
   for(const key of stunts){
    const art=this.data.arts[key]
    requireValue(Number.isSafeInteger(key)&&art?.owner===model&&art.level===0,'只能授权本人的剧情特技')
   }
   const instances=gear.map(({uid,id})=>{
    requireValue(typeof uid==='string'&&uid.trim()&&!uids.has(uid)&&Number.isSafeInteger(id)&&this.data.gear[id],'装备实例无效或重复')
    uids.add(uid)
    return {uid,id}
   })
   jobs.push({u,xp:total,trained:u.trained||spiritFloor>0,unlocks:[...new Set([...u.unlocks,...stunts])],gear:u.gear.concat(instances)})
   return {model,spirit:natural(spirit)+(u.trained?after-before:0),spiritFloor}
  })
  grant(this,id,{heroes:rewards,books})
  for(const {u,...changes} of jobs)Object.assign(u,changes)
  return true
 }
 equip(model,uid,on=true){
  const u=this.hero(model)
  const slotOf=k=>this.data.gear[u.gear.find(g=>g.uid===k).id].slot
  const instance=u.gear.find(g=>g.uid===uid)
  requireValue(instance,'未持有装备')
  const gear=this.data.gear[instance.id],limit=gear.limits[model]
  if(on){
   requireValue(limit>0&&limit<=this.panel(model).level,'人物或等级不符合装备条件')
   u.equipped=u.equipped.filter(k=>slotOf(k)!==gear.slot).concat(uid)
  }else u.equipped=u.equipped.filter(k=>k!==uid)
  const {stats}=this.panel(model)
  u.hp=Math.min(u.hp,stats.hp.value)
  u.mp=Math.min(u.mp,stats.mp.value)
 }
 read(model,id){
  const spell=spells.get(id)
  requireValue(spell,'仙术编号无效')
  return study(this,this.hero(model),spell.key)
 }
 save(){
  return structuredClone({version:1,rewards:[...this.rewardIds],
   heroes:this.units.map(({model,joined,trained,xp,hp,mp,qi,gear,equipped,unlocks,bag,known,spirit,reservedSpirit})=>
    ({model,joined,trained,xp,hp,mp,qi,gear,equipped,unlocks,bag,known,spirit,reservedSpirit}))})
 }
 static restore(data,snapshot){
  const {version,rewards,heroes}=structuredClone(snapshot)
  requireValue(version===1,'不支持的成长存档')
  const game=new Progression(data,heroes.map(h=>({model:h.model,level:h.joined,spirit:h.spirit,trained:h.trained})))
  requireValue(unique(rewards).every(r=>typeof r==='string'&&r.trim()),'奖励来源无效')
  // Reuse settlement checks for gear ownership, script unlocks and XP floors.
  game.award('restore',{heroes:heroes.map(h=>{
   const start=game.hero(h.model).xp
   requireValue(natural(h.xp)>=start&&h.xp<=data.heroes[h.model].levels[98].xp,'经验超出等级范围')
   return {model:h.model,xp:h.xp-start,stunts:unique(h.unlocks),gear:h.gear}
  })})
  game.rewardIds=new Set(rewards)
  for(const h of heroes){
   const u=game.hero(h.model)
   u.spirit=h.spirit
   for(const k of unique(h.known)){
    requireValue(texts.some(t=>t.key===k)&&!studyDetails({...u,spirit:999},k).missing.length,'仙术记录无效')
    u.known.push(k)
    remember(u,k)
   }
   if(h.reservedSpirit!==undefined){
    const {spent}=studyDetails(u,texts[0].key)
    requireValue(Array.isArray(h.reservedSpirit)&&h.reservedSpirit.length===5&&
     spent.every((n,i)=>n+natural(h.reservedSpirit[i])<=36),'五灵分配无效')
    u.reservedSpirit=h.reservedSpirit
   }
   for(const {key,n} of h.bag){
    requireValue(bookKeys.has(key)&&natural(n)>0&&!u.bag.some(s=>s.key===key),'书册存档无效')
    u.bag.push({key,n})
   }
   for(const uid of unique(h.equipped))game.equip(u.model,uid)
   requireValue(h.equipped.length===u.equipped.length,'装备栏冲突')
   const {stats}=game.panel(u.model)
   u.hp=Math.min(natural(h.hp),stats.hp.value)
   u.mp=Math.min(natural(h.mp),stats.mp.value)
   u.qi=Math.min(natural(h.qi),100)
  }
  return game
 }
}
