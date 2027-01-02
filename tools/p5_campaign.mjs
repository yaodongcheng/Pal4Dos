// A continuous synthetic itinerary, never writes player saves or story flags.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Battle} from '../src/battle/battle.mjs'
import {Campaign} from '../src/battle/tactics.mjs'
import {enemyProfile} from '../src/battle/enemy-balance.mjs'
import {market,purchase,targets,forge,chest,saveParty,models} from '../src/battle/expedition.mjs'
import {newJourney} from '../src/opening/cave.mjs'
import {hydrate,fieldParty,commitParty,campaign} from '../src/opening/journey.mjs'
import {texts} from '../src/battle/party.mjs'
const path=k=>new URL('../docs/.local/'+k,import.meta.url)
const read=k=>JSON.parse(readFileSync(path(k)))
const d=read('p5-rules.json'),{events}=read('P4-ROUTES.json').supply
const regular=Object.keys(d.foes).map(Number).filter(i=>enemyProfile(i,d.foes[i]).tier==='normal'&&d.foes[i].xp>0)
const baseline=process.argv.includes('--raw')
const hybrid=process.argv.includes('--hybrid')
const variant=hybrid||process.argv.includes('--alternate')
const noForge=process.argv.includes('--unforged')
const checks=[],legs=[],bosses=[],visits=new Set()
let j=newJourney(),count=0,study=0,shopping=0,forged=0
j.stunts=[];j.bows=[]
function log(g,label){
 const row={label,count,gold:g.gold,party:g.system.party.units.map(u=>({name:u.name,level:u.level,xp:u.xp,stats:u.values,
  gear:u.equipped.length,spells:u.known.filter(k=>texts.some(t=>t.key===k)).length,paths:u.paths.slice()}))}
 checks.push(row);console.log(label,count,row.gold,row.party.map(u=>u.level).join('/'))
}
function levelUp(l){
 for(const {args:[i,id],sid} of events.filter(e=>e.level===l)){
  if(sid===108){
   if(!j.team.includes(i))j.team.push(i)
   j.levels[i]=id
  }
  if(sid===109)(j.equipment[i]??=[]).push(id)
  if(sid===98&&d.props[i])j.bows.push(i)
  if(sid===145)j.stunts.push(id)
 }
 if(l===2)j.magic=[1,1]
 j.area=Object.keys(d.access).find(k=>d.access[k]===l)??'road'
 const g=fieldParty(d,j),sys=g.system
 if(l===2){
  for(const u of sys.party.units){u.spirit=5;u.trained=true}
  chest(g,'lesson',{books:[5000,5006,5012,5018,5024].map(id=>({id,n:1}))})
 }
 const stock=market(g)
 for(const u of sys.party.units){
  const idx=models.indexOf(u.model)
  const main=(variant?[1,0,3,2]:[2,3,0,4])[idx]*6,second=[2,3,0,4][idx]*6
  const syllabus=Array.from({length:6},(_,r)=>main+r)
  if(hybrid)syllabus.splice(3,0,second,second+1)
  for(const offset of syllabus){
   const id=5000+offset,k=texts.find(t=>t.id===id).key
   if(u.known.includes(k))continue
   if(!g.books[k]){
    const row=stock.find(a=>a.id===id&&a.kind===3)
    if(!row||row.price>g.gold)break
    purchase(g,u,3,id)
   }
   if(sys.party.read(u.model,id).error)break
   sys.refresh(u);study++
  }
  for(const branch of (variant?[[2,1,0],[0,2,1],[2,1,0],[0,1,2]]:[[0,2,1],[1,0,2],[0,1,2],[2,0,1]])[idx]){
   for(let n;(n=sys.node(u,branch))&&sys.invest(u,branch,n.name);){}
   if(variant&&u.paths[branch]<3)break
  }
 }
 // Rotate first buyer at each settlement. Never exceed the actual treasury.
 if(d.access[j.area]){
  visits.add(j.area)
  const party=sys.party.units.slice()
  party.push(...party.splice(0,visits.size%party.length))
  for(const u of party){
   const rating=item=>Object.values(item.stats).reduce((s,v)=>s+v,0)
   for(const slot of ['武器','身体','头部','足部','饰品']){
    const worn=u.gear.find(a=>u.equipped.includes(a.uid)&&d.gear[a.id].slot===slot)
    const row=stock.filter(a=>a.kind===0&&a.price<=g.gold&&d.gear[a.id].slot===slot&&
     d.gear[a.id].limits[u.model]>0&&d.gear[a.id].limits[u.model]<=u.level)
     .sort((a,b)=>rating(d.gear[b.id])-rating(d.gear[a.id]))[0]
    if(!row||worn&&rating(d.gear[row.id])<=rating(d.gear[worn.id]))continue
    purchase(g,u,0,row.id);shopping++
    assert.ok(sys.equip(u,'gear:'+u.gear.at(-1).uid,true))
   }
  }
 }
 // Late-game forge pass. Buy from visited stores only, never invent rare drops.
 if(l===55&&!noForge){
  g.smith=true
  for(const u of sys.party.units){
   for(const id of [8004,8003,8002,8001,8000,8019,8008,8007,8006,8012,8051,8052,8053,8054,8055]){
    const a=targets(g,u,id).find(e=>u.equipped.includes(e.uid))
    if(!a||!stock.some(r=>r.kind===2&&r.id===id))continue
    const parts=d.recipes[id].materials.map(m=>({offer:stock.find(r=>r.kind===1&&r.id===m.id),n:Math.max(0,m.count-(g.treasury.materials[m.id]||0))}))
    if(parts.some(m=>m.n&&!m.offer)||g.gold<80+d.recipes[id].price+parts.reduce((n,m)=>n+(m.n?m.offer.price*m.n:0),0))continue
    if(!g.treasury.plans.includes(id))purchase(g,u,2,id)
    for(const {offer,n} of parts)for(let i=0;i<n;i++)purchase(g,u,1,offer.id)
    forge(g,u,id,a.uid);forged++
   }
  }
 }
 if(l===1||l===2||d.access[j.area]||[36,39,55,60].includes(l))log(g,j.area+' · '+l)
 commitParty(g,j)
 const restored=fieldParty(d,JSON.parse(JSON.stringify(j)))
 assert.deepEqual(saveParty(restored),saveParty(g))
}
function play(g,label){
 const before=g.gold
 for(let i=0;!g.result&&i<500&&g.round<21;i++){
  const m=g.actor.hp&&g.actor.ap&&g.decide()
  if(m)assert.ok(!g.apply(m.key,m.p,m.target).error)
  else g.end()
 }
 const row={label,result:g.result||'超时',rounds:g.round,income:g.gold-before,hp:g.system.party.units.map(u=>u.hp)}
 if(typeof label==='number')legs.push(row)
 else bosses.push(row)
 return ['前山告捷','冰封已破','胜利'].includes(g.result)
}
function field(l){
 const candidates=regular.filter(i=>d.foes[i].level<=l).sort((a,b)=>d.foes[b].level-d.foes[a].level||d.foes[b].xp-d.foes[a].xp)
 const party=j.team.map((i,n)=>[models[i],d.heroes[models[i]].name,-3,n*1.5,1,0,0,'近击','hit'])
 for(let n=party.length;n>0;n--){
  const enemy=Array.from({length:n},(_,i)=>({monsterId:candidates[i%Math.min(2,candidates.length)],x:2,z:i*1.5}))
  const system=campaign(d,j,'road-'+count)
  if(baseline)system.rawRewards=true
  const g=new Battle({system,chapter:true,explore:true,roster:party.concat(enemy)})
  g.stage=3;g.cask=null;hydrate(g,j)
  if(n<party.length)for(const u of system.party.units){u.hp=u.max;u.mp=u.maxMp}
  g.engage()
  if(!play(g,l))continue
  system.recover(g)
  assert.ok(g.rewardIds.has('encounter:road-'+count))
  commitParty(g,j);count++
  return true
 }
 return false
}
let last=0
while(last<55&&count<2600){
 const current=j.levels[0]
 while(last<current)levelUp(++last)
 if(last>=55)break
 if(!field(last)){console.log('stalled',last);break}
}
if(last>=55){
 for(const stage of [-2,-1,1,2]){
  const system=new Campaign(d,{level:1,encounterId:'summit-'+stage})
  const g=new Battle({system,chapter:true,explore:true})
  g.start(stage,true);hydrate(g,j)
  for(const u of system.party.units){u.hp=u.absent?0:u.max;u.mp=u.maxMp}
  g.engage()
  if(!play(g,'琼华 '+stage))break
  system.recover(g)
  for(const u of system.party.units)if(u.absent)u.hp=j.travel.heroes[u.model].hp
  commitParty(g,j);log(g,'琼华 '+stage)
 }
}
const report={hybrid,variant,baseline,noForge,last,count,study,shopping,forged,visits:[...visits],checks,bosses,legs}
writeFileSync(path(baseline?'P5-RAW.json':hybrid?'P5-HYBRID.json':variant?'P5-ALTERNATE.json':noForge?'P5-UNFORGED.json':'P5-CAMPAIGN.json'),JSON.stringify(report))
console.log({last,count,study,shopping,forged,attempts:legs.length,bosses})
assert.equal(last>=55,true)
if(!variant&&!noForge&&!baseline)assert.equal(bosses.length===4&&bosses.at(-1).result==='胜利',true)
