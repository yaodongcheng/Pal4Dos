import {Campaign} from '../battle/tactics.mjs'
import {Battle} from '../battle/battle.mjs'
import {models,arrive,chest,saveParty,loadParty,alignParty} from '../battle/expedition.mjs'
import {texts} from '../battle/party.mjs'

// Story player indices, render slots and PAL model numbers are distinct identities.
export function campaign(d,j,id=null){
 const roster={}
 for(const i of j.team){
  const model=models[i],old=j.heroes[i],stored=j.travel?.heroes[model]
  roster[model]={level:stored?.joined||j.levels[i]||1,trained:!!j.magic?.[0],
   gear:stored?[]:(j.equipment[i]||[]).filter(k=>d.gear[k]?.limits[model]>0),
   spirit:old?.spirit??(j.magic?.[0]?5:0)}
 }
 return new Campaign(d,{encounterId:id,roster,safe:!id})
}
export function hydrate(g,j){
 const d=g.system.data
 loadParty(g,j.travel)
 for(const u of g.system.party.units){
  const i=models.indexOf(u.model),legacy=j.heroes[i],stored=j.travel?.heroes[u.model]
  if(!stored&&legacy){
   for(const k of ['bag','bar','known','memory','spirit','reservedSpirit'])if(legacy[k]!=null){
    if(k==='bag')u.bag.push(...structuredClone(legacy.bag.filter(s=>!s.key.startsWith('gear:'))))
    else u[k]=structuredClone(legacy[k])
   }
  }
  for(const k of j.equipment[i]||[]){
   if(!d.gear[k]?.limits[u.model])continue
   if(!u.gear.some(a=>a.id===k))g.system.award('script:'+i+':'+k,{heroes:[{model:u.model,gear:[{id:k,uid:u.model+'-'+k}]}]})
  }
  if(j.levels[i]>u.level)g.system.award('level:'+i+':'+j.levels[i],{heroes:[{model:u.model,minLevel:j.levels[i]}]})
  if(i===0)u.props=[...j.bows||[]]
  for(const id of j.stunts||[])if(d.arts[id]?.owner===u.model&&!d.arts[id].level&&!u.unlocks.includes(id))
   g.system.award('art:'+id,{heroes:[{model:u.model,stunts:[id]}]})
  if(j.magic?.[0]&&!u.trained){u.trained=true;u.spirit=Math.max(5,u.spirit)}
  g.system.refresh(u)
  if(!stored)for(const a of u.gear)g.system.equip(u,'gear:'+a.uid,true,true)
  if(!stored||j.fullHP)u.hp=u.max
  if(!stored||j.fullMP)u.mp=u.maxMp
 }
 alignParty(g)
 arrive(g,j.area||'Q01',!!j.smith?.[0])
 // The survival lesson has no defeated-enemy XP. Award training only once after settlement.
 if(j.battles.some(b=>b.id===2602)&&!g.rewardIds.has('M01:practice')){
  for(const u of g.system.party.units){
   const legacy=j.heroes[models.indexOf(u.model)]
   if(legacy&&j.travel?.heroes[u.model]){
    const spells=new Set(texts.map(t=>t.key))
    for(const key of ['known','memory','bar','spirit','reservedSpirit'])if(legacy[key]!=null)u[key]=structuredClone(legacy[key])
    u.bag=u.bag.filter(s=>!s.key.startsWith('book:')).concat(structuredClone(legacy.bag.filter(s=>s.key.startsWith('book:')&&spells.has(s.key.slice(5)))))
   }
   // Tutorial books are charged against the initial five points. Restore level
   // crossings that occurred before magic opened, including pre-lesson exploration.
   if(legacy?.spirit!=null)u.spirit=legacy.spirit+Math.max(0,u.level-u.joined)
   u.trained=true
  }
  for(const id of j.rewards)g.rewardIds.add(id)
  g.system.award('M01:practice',{teamXp:900})
  for(const u of g.system.party.units){u.hp=u.max;u.mp=u.maxMp}
 }
}
export function commitParty(g,j){
 j.travel=saveParty(g,j.travel)
 for(const [model,record] of Object.entries(j.travel.heroes)){
  const i=models.indexOf(model)
  j.levels[i]=g.system.party.units[0].level
  j.heroes[i]=structuredClone(record)
 }
 j.rewards=[...g.rewardIds]
 j.fullHP=false;j.fullMP=false
}
export function fieldParty(d,j){
 const roster=j.team.map((i,k)=>[models[i],d.heroes[models[i]].name,-3,k*1.5,1,0,0,'近击','hit'])
 const g=new Battle({chapter:true,explore:true,system:campaign(d,j),roster})
 hydrate(g,j)
 g.index=Math.max(0,g.order.findIndex(u=>u.hp))
 return g
}
export function syncField(d,state){
 const j=state.journey
 j.area=state.scene
 j.bows=Object.keys(d.props).map(Number).filter(id=>state.items[id]>0)
 // M01 has its own two-stage tutorial and an inventory checkpoint between battles.
 if(!j.team.length||j.battles.some(b=>b.id===2579)&&!j.battles.some(b=>b.id===2602))return
 const game=fieldParty(d,j)
 if(j.battles.some(b=>b.id===2602))chest(game,'M01:exit',{gold:260,materials:[[3131,3],[3169,2]]})
 commitParty(game,j)
}
