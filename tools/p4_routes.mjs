// Research only. All pacing, build choices and budgets below are scenarios.
import {readFileSync} from 'node:fs'
import {Progression} from '../src/battle/progression.mjs'
import {Campaign} from '../src/battle/tactics.mjs'
import {studyDetails,texts} from '../src/battle/party.mjs'

const data=JSON.parse(readFileSync(0,'utf8'))
const {models,events,offers,income}=data.supply
const profiles=[
 {name:'低投入',rate:16,books:2,depth:1,craft:false,visits:[11,26,40,53,60]},
 {name:'正常培养',rate:52,books:8,depth:3,craft:false,visits:[6,11,16,21,26,31,37,40,44,49,53,56,60]},
 {name:'充分培养',rate:100,books:18,depth:3,craft:true,visits:[6,11,16,21,26,31,37,40,44,49,53,54,56,60]}
]
const at=[6,11,16,26,37,49],prices=[10,90,220,450,800,1200]
const schools={'101':[2,1,4],'103':[3,0,2],'106':[0,3,1],'105':[4,2,0]}
// P4.3 sensitivity run: reprioritize existing books with identical prices and budget.
const fireFirst=process.argv.includes('--fire-first')
if(fireFirst)schools['101']=[1,2,4]
const join={101:1}
for(const e of events)if(e.level&&e.sid===108){
 const [person,level]=e.args
 if(level!==e.level)throw Error('脚本等级和情景节点需要重新对照 '+e.event)
 join[models[person]]??=level
}
if(models.some(m=>!join[m]))throw Error('缺少入队依据')
for(const e of events)if(e.sid===145&&e.level){
 const art=data.arts[e.args[1]]
 if(!art||art.owner!==models[e.args[0]]||!events.some(v=>v.event===e.event&&v.sid===98&&v.args[0]===art.prop))
  throw Error('需复核技能与道具授权 '+e.event)
}
const weights={wu:1,defense:.85,speed:.5,ling:.6,luck:.18,hp:.065,mp:.24}
function value(model,id){
 const stats=data.gear[id]?.stats??{}
 return Object.entries(weights).reduce((a,[k,w])=>a+(stats[k]||0)*
  (model==='106'&&k==='ling'?1.8:model==='106'&&k==='wu'?.55:w),0)
}
function merchant(stock,id,n=1){
 const g=stock.get(id)
 return g&&{item:id,count:n,row:g.row,gold:g.price*n}
}
function plan(recipe,stock,known,u,loot=new Map()){
 const r=data.recipes[recipe],parts=[],used=[],drops=[]
 if(!known.has(recipe))parts.push(merchant(stock,recipe))
 for(const m of r.materials){
  let count=m.count
  for(const g of u.gear)if(g.id===m.id&&count>0&&!used.includes(g.uid)){
   used.push(g.uid);count--
  }
  const found=Math.min(count,loot.get(m.id)||0)
  if(found){drops.push({item:m.id,count:found});count-=found}
  if(count)parts.push(merchant(stock,m.id,count))
 }
 if(parts.some(p=>!p))return null
 return {recipe,used,drops,parts,fee:80,gold:80+parts.reduce((a,v)=>a+v.gold,0)}
}
function simulate(profile){
 const party=new Progression(data,models.map(model=>({model,level:1,spirit:0})))
 const system=new Campaign(data)
 system.party=party;system.game={explore:true,stage:0}
 const loot=new Map()
 const levels=[null],ledger=[],stock=new Map(),designs=new Set(),source=new Map(),bonus=new Map()
 let cash=0,gross=0,level=0,serial=0
 const log=(u,kind,id,gold,extra={})=>{
  if(!Number.isSafeInteger(gold)||gold>cash)throw Error('预算不足')
  cash-=gold
  ledger.push({level,model:u?.model,kind,id,gold,...extra})
 }
 const award=reward=>party.award('route-'+(++serial),reward)
 const gear=(u,id,kind,cost,extra)=>{
  const uid='g'+(++serial)
  award({heroes:[{model:u.model,gear:[{uid,id}]}]})
  source.set(uid,ledger.length)
  log(u,kind,id,cost,{uid,...extra})
 }
 function wearBest(u){
  const best=new Map()
  for(const g of u.gear){
   const {limits,slot}=data.gear[g.id]
   if(!limits[u.model]||limits[u.model]>level)continue
   if(!best.has(slot)||value(u.model,g.id)>value(u.model,best.get(slot).id))best.set(slot,g)
  }
  for(const g of best.values())if(!u.equipped.includes(g.uid))party.equip(u.model,g.uid)
 }
 function prepare(u){
  const list=schools[u.model].flatMap(i=>Array.from({length:6},(_,j)=>5000+i*6+j))
  for(const id of list.slice(0,profile.books)){
   const t=texts.find(x=>x.id===id),rank=(id-5000)%6
   if(u.known.includes(t.key))continue
   if(studyDetails(u,t.key).missing.length)break
   const purchase=!party.books[t.key],price=purchase?prices[rank]:0
   if(purchase&&(level<at[rank]||cash<price))break
   if(purchase)award({books:[{id,n:1}]})
   const result=party.read(u.model,id)
   if(result.error)throw Error(result.error)
   log(u,'学书',id,price,{via:purchase?'拟定书商':'教学书箱'})
  }
  system.refresh(u)
  for(let i=0;i<3;i++)while(u.paths[i]<profile.depth){
   const next=system.node(u,i)
   if(!next||!system.invest(u,i,next.name))break
   log(u,'感悟',next.name,0,{points:next.n})
  }
 }
 function upgrade(active){
  // One shared wallet. Re-evaluate after each purchase, including reused blueprints.
  const changed=new Set()
  for(;;){
   let best
   for(const u of active){
    const worn=new Map(u.gear.filter(g=>u.equipped.includes(g.uid)).map(g=>[data.gear[g.id].slot,g.id]))
    for(const [key,g] of Object.entries(data.gear)){
     const id=Number(key),limit=g.limits[u.model],slot=u.model+g.slot
     if(!limit||limit>level||changed.has(slot))continue
     const delta=value(u.model,id)-value(u.model,worn.get(g.slot))
     if(delta<=0)continue
     const sale=merchant(stock,id)
     let offer=sale&&{parts:[sale],gold:sale.gold}
     if(profile.craft)for(const rid of g.madeBy){
      const craft=plan(rid,stock,designs,u)
      if(craft&&(!offer||offer.gold>craft.gold))offer=craft
     }
     if(!offer||offer.gold>cash)continue
     const score=delta/Math.pow(offer.gold+150,.5)
     if(!best||score>best.score)best={u,id,slot,offer,score}
    }
   }
   if(!best)break
   const {u,id,slot,offer}=best
   if(offer.recipe){
    designs.add(offer.recipe)
    for(const uid of offer.used){
     if(u.equipped.includes(uid))party.equip(u.model,uid,false)
     u.gear=u.gear.filter(g=>g.uid!==uid)
    }
   }
   gear(u,id,offer.recipe?'制作':'购买',offer.gold,offer)
   wearBest(u);changed.add(slot)
  }
 }
 function finishWeapons(active){
  // Budget these separately. Do not inject physical add or enchantment into wu.
  for(const u of active){
   const w=u.gear.find(g=>u.equipped.includes(g.uid)&&data.gear[g.id].slot==='武器')
   if(!w||bonus.has(w.uid))continue
   const extra=[]
   for(const kind of ['注灵','锻冶']){
    const options=[]
    for(const [rid,match] of Object.entries(data.gear[w.id].recipes)){
     const r=data.recipes[rid]
     if(r.kind!==kind||match.includes('风险'))continue
     const p=plan(+rid,stock,designs,u,loot)
     if(!p||p.used.length||p.gold>cash)continue
     const strength=kind==='锻冶'?r.fields.PAA_PHYSICAL_ADD:r.need
     if(strength)options.push({p,strength})
    }
    const selected=options.sort((a,b)=>b.strength-a.strength||a.p.gold-b.p.gold)[0]?.p
    if(!selected)continue
    for(const {item,count} of selected.drops)loot.set(item,loot.get(item)-count)
    designs.add(selected.recipe)
    extra.push(selected.recipe)
    log(u,kind,selected.recipe,selected.gold,{uid:w.uid,...selected})
   }
   bonus.set(w.uid,extra)
  }
 }
 for(level=1;level<=99;level++){
  const active=party.units.filter(u=>level>=join[u.model])
  const old=gross;gross+=income[level].gold
  const credit=Math.floor(gross*profile.rate/100)-Math.floor(old*profile.rate/100)
  cash+=credit
  for(const g of offers)if(g.stage===level&&!stock.has(g.item))stock.set(g.item,g)
  for(const u of active)if(level===join[u.model])Object.assign(u,{formal:true,paths:[0,0,0],status:{},props:[]})
  award({heroes:active.map(u=>({model:u.model,minLevel:level,spiritFloor:level===Math.max(2,join[u.model])?5:0}))})
  for(const event of events.filter(v=>v.level===level)){
   const {sid,args:[a,b],event:via,vm}=event
   const u=party.units[a]
   if(sid===109)gear(u,b,'剧情',0,{via,vm})
   if(sid===98&&data.props[a]){
    party.units[0].props.push(a);log(party.units[0],'弓',a,0,{via,vm})
   }
   if(sid===145){
    award({heroes:[{model:u.model,stunts:[b]}]})
    log(u,'授权',b,0,{via,vm})
   }
   if(sid===160&&a){
    award({books:[5000,5006,5012,5018,5024].map(id=>({id,n:1}))})
    log(null,'教学书箱',null,0,{via,vm})
   }
  }
  for(const u of active){wearBest(u);prepare(u)}
  if(profile.visits.includes(level))upgrade(active)
  if(profile.optional&&level===56){
   if(!Object.values(data.foes).some(m=>m.drops.some(([k,p])=>k===3175&&p>0)))throw Error('缺少掉落来源')
   loot.set(3175,2)
   log(null,'假设收集',3175,0,{via:'独立假设，朱蛤涎 × 2'})
  }
  if(profile.craft&&[40,56].includes(level))finishWeapons(active)
  const snapshot={}
  for(const u of active){
   system.refresh(u)
   snapshot[u.model]={stats:u.values,spirit:u.spirit,available:u.available,talents:[...u.talents],
    books:texts.filter(t=>u.known.includes(t.key)).map(t=>t.id),
    arts:u.artInfo.filter(x=>x.known).map(x=>({id:x.id,missing:x.missing})),
    gear:u.equipped.map(uid=>({index:source.get(uid),extra:bonus.get(uid)??[]}))}
  }
  levels.push({credit,cash,gross,party:snapshot})
 }
 return {...profile,prices,at,join,levels,ledger}
}
const demo={...profiles[2],optional:true,name:'充分培养 · 含条件掉落'}
process.stdout.write(JSON.stringify((fireFirst?[{...profiles[2],name:'充分 · 天河先火'}]:[...profiles,demo]).map(simulate)))
