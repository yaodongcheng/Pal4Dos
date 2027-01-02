// Durable PAL4 records shared by the party screen, story and campaign battles.
import {give,items,bookId,texts} from './party.mjs'
import {gearStats} from './imbue.mjs'
import {levelAt} from './progression.mjs'
import {roll} from './affinities.mjs'

export const models=['101','103','106','105']
export const fieldKeys=['joined','xp','trained','spirit','reservedSpirit','known','memory','bar','bag','gear','equipped','equip','paths','unlocks','props','hp','mp','qi','page']
const fields=u=>structuredClone(Object.fromEntries(fieldKeys.filter(k=>u[k]!==undefined).map(k=>[k,u[k]])))
const valid=n=>Number.isSafeInteger(n)&&n>=0
const need=(ok,msg)=>{if(!ok)throw Error(msg)}
export function treasury(){
 return {serial:0,materials:{},plans:[],visited:[],chests:[],ledger:[]}
}
export function arrive(g,scene,smith=false){
 const t=g.treasury??=treasury(),area=scene.split('/')[0]
 g.town=area;g.smith=smith
 if(g.system.data.stores?.[area]&&!t.visited.includes(area))t.visited.push(area)
}
function record(g,kind,label,amount){
 g.gold+=amount
 g.treasury.ledger.unshift({kind,label,amount,gold:g.gold})
 g.treasury.ledger.length=Math.min(100,g.treasury.ledger.length)
}
export function market(g){
 const d=g.system.data,t=g.treasury,offers=new Map()
 for(const zone of t.visited){
  for(const [kind,id] of d.stores[zone]||[]){
   const item=[d.gear,d.propsCatalog,d.recipes][kind][id]
   if(kind===2&&t.plans.includes(id)||!item||item.price<=0)continue
   // Story keys are not products. Only stock actual materials or usable items.
   if(kind===1&&!items[id]&&!Object.values(d.recipes).some(r=>r.materials.some(m=>m.id===id)))continue
   offers.set(kind+'-'+id,{kind,id,zone,name:item.name,price:item.price})
  }
 }
 const stage=Math.max(0,...t.visited.map(k=>d.access[k]||0))
 for(const {id} of texts){
  const rank=(id-5000)%6
  if(stage>=[6,11,16,26,37,49][rank])offers.set('3-'+id,{id,kind:3,zone:'书商',name:d.skills[id].name+'·仙术书',price:[10,90,220,450,800,1200][rank]})
 }
 return [...offers.values()]
}
function instance(g,u,id){
 const uid='p5-'+u.model+'-'+(g.treasury.serial+1)
 need(g.system.award('instance:'+uid,{heroes:[{model:u.model,gear:[{uid,id}]}]}),'装备已发放')
 g.treasury.serial++
}
function material(g,id,n){
 const bag=g.treasury.materials
 bag[id]=(bag[id]||0)+n
 if(!bag[id])delete bag[id]
}
function field(g,u){
 need(g.explore&&!g.result&&g.system.party.units.includes(u)&&!u.absent,'请在探索中选择在队成员')
}
export function purchase(g,u,kind,id){
 field(g,u)
 const row=market(g).find(r=>r.kind===kind&&r.id===id)
 need(row,'商品未开放或已持有图谱')
 need(valid(row.price)&&g.gold>=row.price,'金钱不足')
 if(kind===0){
  need(g.system.data.gear[id].limits[u.model]>0,'该角色不能装备')
  instance(g,u,id)
 }else if(kind===1){
  if(items[id]&&!Object.values(g.system.data.recipes).some(r=>r.materials.some(m=>m.id===id)))give(u,String(id),1)
  else material(g,id,1)
 }else if(kind===2)g.treasury.plans.push(id)
 else give(u,bookId(texts.find(s=>s.id===id).key),1)
 record(g,'购入',row.name,-row.price)
}
export function targets(g,u,id){
 const r=g.system.data.recipes[id]
 return u.gear.filter(a=>{
  const base=g.system.data.gear[a.id]
  return r.categories.includes(base.type)&&(r.kind==='注灵'?
   !a.rune&&base.capacity>=r.need:base.potential>0&&base.potential-(a.spent||0)>=r.need)
 })
}
export function forge(g,u,id,uid){
 field(g,u)
 const t=g.treasury,d=g.system.data,r=d.recipes[id]
 need(g.smith&&r&&t.plans.includes(id),'需要开启锻冶并取得图谱')
 need(g.gold>=80,'需工费 80')
 const a=targets(g,u,id).find(e=>e.uid===uid)
 if(r.product)need(d.gear[r.product].limits[u.model]>0,'请选择可装备此物的队员')
 else need(a,'装备部位、潜力或灵蕴不符')
 const use=[],cost={}
 for(const m of r.materials)cost[m.id]=(cost[m.id]||0)+m.count
 for(const [key,n] of Object.entries(cost)){
  if(d.gear[key]){
   const parts=u.gear.filter(x=>x.id===+key&&!u.equipped.includes(x.uid)&&x!==a&&!x.rune&&!x.spent)
   need(parts.length>=n,'需要未装备且未强化的 '+d.gear[key].name)
   use.push(...parts.slice(0,n))
  }else need(t.materials[key]>=n,'缺少 '+d.propsCatalog[key].name)
 }
 if(r.product)instance(g,u,r.product)
 else if(r.kind==='注灵')a.rune=id
 else{(a.forge??=[]).push(id);a.spent=(a.spent||0)+r.need}
 for(const [key,n] of Object.entries(cost))if(!d.gear[key])material(g,key,-n)
 u.gear=u.gear.filter(x=>!use.includes(x))
 u.bag=u.bag.filter(s=>!use.some(x=>s.key==='gear:'+x.uid))
 g.system.registerGear(u);g.system.refresh(u)
 record(g,r.kind,r.name,-80)
}
// Compress the two-row game's repeated battles into longer tactical encounters.
// Anchor the budget to enemy level, never the current party's XP.
export function spoils(g,defeated){
 const d=g.system.data
 const raw=defeated.reduce((n,e)=>n+d.foes[e.monsterId].xp,0)
 if(!raw||g.system.rawRewards||g.system.trial||!d.stores||g.system.strategy==='benchmark'||defeated.some(e=>e.boss))return {xp:raw,rate:1}
 const l=Math.max(...defeated.map(e=>d.foes[e.monsterId].level))
 const rows=d.heroes['101'].levels
 const span=rows[l].xp-(rows[l-1]?.xp||0)
 const weight=Math.min(1,defeated.length/(l<2?1:l<11?2:l<36?3:4))
 const xp=Math.max(raw,Math.round(span*.36*weight))
 return {xp,rate:xp/raw}
}
export function settleLoot(g,id,defeated,rate=1){
 const d=g.system.data
 if(!d.stores||!g.treasury||g.treasury.chests.includes(id))return
 const t=g.treasury,loot=[]
 let money=0
 for(const v of defeated){
  const m=d.foes[v.monsterId], [lo,hi]=m.money
  money+=lo+Math.floor(roll(g,v,v,81)*(hi-lo+1))
  for(const [i,[key,chance]] of m.drops.entries()){
   if(!d.propsCatalog[key]||roll(g,v,v,100+i)>=chance)continue
   loot.push(d.propsCatalog[key].name)
   if(items[key])give(g.system.party.units.find(h=>!h.absent&&h.hp),String(key),1)
   else material(g,key,1)
  }
 }
 t.chests.push(id)
 money=Math.round(money*rate)
 record(g,'战利品',loot.join('、')||id,money)
 g.say('战利品 · '+money+' 钱 '+loot.join('、'))
}
export function chest(g,id,{gold=0,books=[],plans=[],materials=[]}){
 const d=g.system.data,t=g.treasury
 if(!g.explore||g.result||!id||t.chests.includes(id))return false
 need(valid(gold)&&valid(g.gold+gold)&&plans.every(k=>d.recipes[k])&&materials.every(([k,n])=>d.propsCatalog[k]&&valid(n)),'宝箱清单无效')
 need(g.system.award('chest:'+id,{books}),'宝箱已开')
 for(const [k,n] of materials)material(g,k,n)
 t.plans=[...new Set([...t.plans,...plans])]
 t.chests.push(id);record(g,'宝箱',id,gold)
 return true
}
// Mirror the one XP counter onto hero records so the PAL growth tables and old saves still work.
// Returning members receive only the level crossings since their last projection.
export function alignParty(g,minimum=0){
 const xp=Math.max(minimum,g.system.teamXp)
 for(const u of g.system.party.units){
  projectXp(g.system.data,u,xp)
  g.system.refresh(u)
 }
}
function projectXp(data,u,xp,model=u.model){
 const rows=data.heroes[model].levels
 need(valid(xp)&&xp>=u.xp&&xp<=rows[98].xp,'队伍经验超出范围')
 if(u.trained)u.spirit+=levelAt(rows,xp)-levelAt(rows,u.xp)
 u.xp=xp
}
export function saveParty(g,previous={}){
 const heroes=structuredClone(previous.heroes??{}),teamXp=g.system.teamXp
 for(const u of g.system.party.units)heroes[u.model]=fields(u)
 for(const [model,u] of Object.entries(heroes))projectXp(g.system.data,u,teamXp,model)
 return structuredClone({version:1,teamXp,heroes,gold:g.gold,treasury:g.treasury,rewards:[...g.rewardIds]})
}
export function loadParty(g,save){
 if(!save)return
 need(save.version===1&&valid(save.gold)&&valid(save.treasury?.serial)&&Array.isArray(save.rewards),'旅程存档版本或金钱异常')
 const d=g.system.data,t=save.treasury
 need(t.plans.every(k=>d.recipes[k])&&Object.values(t.materials).every(valid)&&t.visited.every(k=>d.stores[k]),'旅程物品无效')
 const ids=new Set()
 for(const [model,u] of Object.entries(save.heroes)){
  need(models.includes(model)&&[u.xp,u.hp,u.mp,u.qi,u.spirit].every(valid)&&u.qi<=100&&u.xp<=d.heroes[model].levels[98].xp,'角色状态异常')
  for(const a of u.gear){
   const item=d.gear[a.id]
   need(item&&item.limits[model]>0&&typeof a.uid==='string'&&!ids.has(a.uid),'装备存档异常')
   ids.add(a.uid)
   let spent=0
   for(const k of a.forge||[]){
    const r=d.recipes[k]
    need(r?.kind==='锻冶'&&r.categories.includes(item.type),'锻冶记录异常')
    spent+=r.need
   }
   need(spent===(a.spent||0)&&spent<=item.potential,'潜力异常')
   const r=d.recipes[a.rune]
   if(a.rune)need(r?.kind==='注灵'&&r.categories.includes(item.type)&&r.need<=item.capacity,'注灵记录异常')
  }
  need(u.equipped.every(k=>u.gear.some(a=>a.uid===k))&&u.bag.every(a=>valid(a.n)&&a.n>0),'背包数据异常')
 }
 for(const u of g.system.party.units)if(save.heroes[u.model])Object.assign(u,fields(save.heroes[u.model]))
 g.gold=save.gold;g.treasury=structuredClone(t)
 g.rewardIds=new Set(save.rewards)
 const values=Object.values(save.heroes).map(u=>u.xp)
 if(save.teamXp!=null)need(valid(save.teamXp)&&values.every(x=>x===save.teamXp),'队伍经验与成员记录不一致')
 alignParty(g,save.teamXp??Math.max(0,...values))
 g.system.restore()
}

// Resale never clones a gear instance or transforms a quest grant into repeatable money.
export function consignment(g,u,buy=false){
 const t=g.treasury,d=g.system.data
 if(!t.visited.length)return []
 if(buy)return (t.sold||[]).filter(r=>!r.gear||d.gear[r.id].limits[u.model]>0)
 const list=[]
 for(const a of u.gear){
  if(!a.uid.startsWith('p5-')||u.equipped.includes(a.uid))continue
  const item=d.gear[a.id]
  if(item.price>0)list.push({name:item.name,id:a.id,gear:a,zone:item.slot,price:Math.max(1,Math.floor(item.price*.35))})
 }
 for(const [key,n] of Object.entries(t.materials)){
  const item=d.propsCatalog[key]
  if(n&&item?.price>0)list.push({id:+key,name:item.name,zone:'材料 × '+n,price:Math.max(1,Math.floor(item.price*.35))})
 }
 for(const s of u.bag){
  const item=d.propsCatalog[s.key]
  if(item?.price>0&&s.n>0)list.push({id:+s.key,name:item.name,bag:true,zone:'随身 × '+s.n,price:Math.max(1,Math.floor(item.price*.35))})
 }
 return list
}
export function exchange(g,u,row,buy=false){
 field(g,u)
 const valid=consignment(g,u,buy).find(r=>buy?r===row:r.id===row.id&&r.gear===row.gear&&r.bag===row.bag)
 need(valid,'此物已不在行囊或店铺')
 const {gear,bag,id,name,price}=valid,t=g.treasury
 if(buy){
  need(g.gold>=price,'金钱不足')
  if(gear){
   need(!g.system.party.units.some(h=>h.gear.some(a=>a.uid===gear.uid)),'装备编号重复')
   u.gear.push(gear);g.system.registerGear(u);give(u,'gear:'+gear.uid,1)
  }else if(bag)give(u,String(id),1)
  else material(g,id,1)
  t.sold.splice(t.sold.indexOf(valid),1)
 }else{
  if(gear){
   u.gear.splice(u.gear.indexOf(gear),1)
   u.bag=u.bag.filter(s=>s.key!=='gear:'+gear.uid)
  }else if(bag){
   const s=u.bag.find(s=>s.key===String(id))
   if(!--s.n)u.bag.splice(u.bag.indexOf(s),1)
  }else material(g,id,-1)
  ;(t.sold??=[]).unshift({...valid,zone:u.name})
 }
 record(g,buy?'回购':'出售',name,buy?-price:price)
}
export function passGear(g,from,to,s){
 const a=from.gear?.find(v=>'gear:'+v.uid===s?.key)
 if(!g.explore||!a||!a.uid.startsWith('p5-')||from===to||!from.bag.includes(s)||!g.system.party.units.includes(to)||
  to.absent||!g.system.data.gear[a.id].limits[to.model]||from.equipped.includes(a.uid))return false
 from.gear.splice(from.gear.indexOf(a),1);from.bag.splice(from.bag.indexOf(s),1)
 to.gear.push(a);to.bag.push(s);g.system.registerGear(to)
 return true
}
export function compareGear(g,u,id){
 const item=g.system.data.gear[id]
 const worn=u.gear.find(a=>u.equip[item.slot]==='gear:'+a.uid)
 const old=worn?gearStats(g.system.data,worn):null
 const names={hp:'精',mp:'神',wu:'武',defense:'防',speed:'速',luck:'运',ling:'灵',water:'水',fire:'火',wind:'风',thunder:'雷',earth:'土'}
 return '对比'+(old?.name||'空位')+'　'+Object.entries(names).map(([key,title])=>{
  const n=(item.stats[key]||0)-(old?.stats[key]||0)
  return n?title+(n>0?'+':'')+n:''
 }).filter(Boolean).join('　')
}
