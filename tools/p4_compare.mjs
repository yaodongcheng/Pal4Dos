// Use live P3 rules with no learned talents. Comparing two coefficient columns
// alone is invalid: original callback counts and the damage functions differ.
import {readFileSync} from 'node:fs'
import {Campaign,computeHit} from '../src/battle/tactics.mjs'
import {skills} from '../src/battle/battle.mjs'
import {Progression,projectStats} from '../src/battle/progression.mjs'

const data=JSON.parse(readFileSync(0,'utf8'))
const system=new Campaign(data)
system.game={stage:0}
const actions={}
for(const s of Object.values(skills)){
 const id=s.source??s.id
 if(!id||!data.skills[id]||data.skills[id].group==='废除')continue
 const r=system.skill({talents:[]},s)
 actions[id]={ap:r.ap,k:r.k,cut:r.cut,type:r.type,beats:r.beats??1,range:r.range,radius:r.radius,
   qi:r.qi??0,mp:r.mp??0,ground:r.ground,desc:r.desc}
}
// Separate attribute ceilings. Do not combine mutually exclusive pieces or
// infer any shop, ownership or story eligibility from an equipment level.
const bounds={}
for(const [id,h] of Object.entries(data.heroes)){
 bounds[id]=h.levels.map((row,level)=>{
  if(!row)return null
  const candidates=Object.entries(data.gear).filter(([,e])=>e.limits[id]>0&&e.limits[id]<=level)
  const out={}
  for(const stat of ['wu','defense','speed','luck','ling']){
   const slots=new Map()
   for(const [key,e] of candidates){
    const best=slots.get(e.slot)
    if((e.stats[stat]??0)>(best?.e.stats[stat]??0))slots.set(e.slot,{key,e})
   }
   const pieces=[...slots.values()]
   const {value,gear}=projectStats(row.base,pieces.map(x=>x.e),[0,0,0,0,0])[stat]
   out[stat]={value,gear,ids:pieces.map(x=>Number(x.key))}
  }
  return out
 })
}
const target=data.foes[2512].base,model='101'
system.party=new Progression(data,[{model,level:10,spirit:0}])
system.party.award('example',{heroes:[{model,gear:[{uid:'example',id:3503}]}]})
const hero=system.party.hero(model)
Object.assign(hero,{formal:true,props:[data.skills[5501].prop],paths:[0,0,0],status:{}})
const example=[0,1,2].map(i=>{
 if(i===1)system.party.equip(model,'example')
 if(i===2)hero.status.might=2
 system.refresh(hero)
 if(!hero.artInfo.find(a=>a.id===5501)?.ready)throw Error('飞羽箭条件不满足')
 const {wu}=hero.values
 const ref=data.effects[data.skills[5501].root]
 const base=Math.max(0,wu*data.formula[1].VALUE-target.defense)
 return {wu,referenceCore:Math.trunc(base*ref.coefficient),
   tactical:computeHit(hero.values,target,{type:actions[5501].type,level:hero.level,k:actions[5501].k})}
})
process.stdout.write(JSON.stringify({actions,bounds,example}))
