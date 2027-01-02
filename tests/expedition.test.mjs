import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {Campaign} from '../src/battle/tactics.mjs'
import {Battle,skills,S,cell} from '../src/battle/battle.mjs'
import {market,purchase,arrive,forge,chest,targets,loadParty,saveParty} from '../src/battle/expedition.mjs'
import {CaveBattle,newJourney} from '../src/opening/cave.mjs'
import {fieldParty,syncField,commitParty} from '../src/opening/journey.mjs'
import {linkedPlan,roll} from '../src/battle/affinities.mjs'
import {snapshot,restoreSnapshot} from '../src/battle/battle-save.mjs'
import {priority} from '../src/battle/enemy-arts.mjs'
const file=new URL('../docs/.local/p5-rules.json',import.meta.url)
const d=existsSync(file)?JSON.parse(readFileSync(file)):null
const check=(name,fn)=>test(name,{skip:!d&&'python -B tools/p5_catalog.py'},fn)
function start(){
 const g=new Battle({chapter:true,system:new Campaign(d,{level:55,trial:true}),explore:true})
 g.start(-1,true);g.gold=50000
 return g
}
function play(g){
 for(let i=0;i<300&&!g.result;i++){
  const m=g.actor.ap&&g.actor.hp&&g.decide()
  if(m)assert.ok(!g.apply(m.key,m.p,m.target).error)
  else g.end()
 }
}
check('field store gates, single-copy books and party round trip including an absent hero',()=>{
 const j=newJourney();j.magic=[1,1]
 const state={scene:'Q01/Q01',items:{3103:1},journey:j}
 syncField(d,state)
 const g=fieldParty(d,j),u=g.actor
 assert.equal(market(g).length,0)
 assert.ok(chest(g,'c1',{gold:500}))
 assert.ok(!chest(g,'c1',{gold:500}))
 assert.throws(()=>purchase(g,u,3,5000))
 arrive(g,'Q02/Q02')
 purchase(g,u,3,5000)
 assert.equal(g.gold,490)
 assert.equal(g.books.ice,1)
 assert.equal(g.system.party.read('101',5000).error,undefined)
 assert.equal(g.books.ice,0)
 commitParty(g,j)
 j.team=[1];j.levels[1]=2
 commitParty(fieldParty(d,j),j)
 j.team=[0,1]
 const h=fieldParty(d,JSON.parse(JSON.stringify(j)))
 assert.ok(h.units[0].known.includes('ice'))
 assert.ok(!h.units[1].known.includes('ice'))
 assert.equal(h.gold,490)
 assert.equal(h.books.ice,0)
 const bad=saveParty(h);bad.gold=-5
 assert.throws(()=>loadParty(h,bad))
 assert.equal(h.gold,490)
})
check('craft, forge, imbue and unequip are instance-specific, failed attempts never charge',()=>{
 const g=start(),u=g.system.party.units.find(v=>v.model==='101')
 const plan=+Object.keys(d.recipes).find(k=>d.recipes[k].product===3505)
 chest(g,'smith',{plans:[plan,8000,8051],materials:[[3131,8],[3169,4]]})
 const wallet=g.gold
 g.gold=79
 const before=saveParty(g)
 assert.throws(()=>forge(g,u,plan),/工费/)
 assert.deepEqual(saveParty(g),before)
 g.gold=wallet
 forge(g,u,plan);forge(g,u,plan)
 const [a,b]=u.gear.slice(-2)
 assert.notEqual(a.uid,b.uid)
 assert.ok(targets(g,u,8000).includes(a))
 forge(g,u,8000,a.uid)
 const cost=g.gold
 assert.throws(()=>forge(g,u,8051,a.uid))
 assert.equal(g.gold,cost)
 chest(g,'mat',{materials:d.recipes[8051].materials.map(m=>[m.id,m.count])})
 forge(g,u,8051,a.uid)
 assert.throws(()=>forge(g,u,8051,a.uid))
 assert.ok(g.system.equip(u,'gear:'+a.uid,true))
 assert.equal(u.mod.PAA_PHYSICAL_ADD,20)
 assert.deepEqual(u.runes,[8051])
 assert.deepEqual(g.system.skill(u,skills.hit).linked,[[7,.3]])
 const saved=snapshot(g)
 restoreSnapshot(g,saved)
 assert.equal(u.mod.PAA_PHYSICAL_ADD,20)
 assert.equal(g.treasury.plans.length,3)
 assert.ok(g.system.equip(u,'gear:'+b.uid,true))
 assert.equal(u.mod.PAA_PHYSICAL_ADD,undefined)
 assert.deepEqual(u.runes,[])
})
check('all 150 recipes craft from real ingredients and fit an eligible character',()=>{
 assert.equal(Object.keys(d.recipes).length,150)
 for(const [key,r] of Object.entries(d.recipes)){
  const g=start(),id=+key
  const users=i=>g.system.party.units.find(h=>d.gear[i].limits[h.model]>0&&d.gear[i].limits[h.model]<=h.level)
  const item=r.product||+Object.keys(d.gear).find(i=>users(i)&&targets(g,{gear:[{id:+i}]},id).length)
  const u=users(item)
  assert.ok(u,r.name)
  u.absent=false
  const gear=r.product?[]:[{id:item,uid:'base'}],materials=[]
  for(const m of r.materials){
   if(d.gear[m.id])for(let i=0;i<m.count;i++)gear.push({id:m.id,uid:'part-'+gear.length})
   else materials.push([m.id,m.count])
  }
  if(gear.length)assert.ok(g.system.award('parts',{heroes:[{model:u.model,gear}]}),r.name)
  chest(g,'smith',{plans:[id],materials})
  forge(g,u,id,'base')
  assert.equal(g.gold,49920)
  assert.deepEqual(g.treasury.materials,{})
  assert.ok(!u.gear.some(x=>x.uid.startsWith('part-')))
  const a=r.product?u.gear.at(-1):u.gear.find(x=>x.uid==='base')
  assert.equal(a.id,item)
  assert.ok(g.system.equip(u,'gear:'+a.uid,true),r.name)
  if(r.kind==='注灵')assert.ok(u.runes.includes(id),r.name)
  else if(!r.product)assert.deepEqual(a.forge,[id])
 }
})
check('normal-hit runes roll per action, follow spell terrain, and drain once at impact',()=>{
 const g=start()
 g.start(1,true);g.explore=false;g.spurs=[];g.cask=null;g.base.fill(1)
 g.index=g.order.findIndex(v=>v.model==='101')
 const u=g.actor,v=g.living.find(x=>x.enemy)
 for(const h of g.living)h.z=-5
 Object.assign(u,{x:-1,z:0,ap:6})
 Object.assign(v,{x:.27,z:0}) // near edge of the impact cell so steam does not obscure the approach
 const results=new Set()
 u.runes=[8051]
 for(g.actionNo=0;g.actionNo<100;g.actionNo++){
  const s=g.system.skill(u,skills.hit)
  results.add(linkedPlan(g,u,{...v,monsterId:null},s,100,0)[0].ok)
 }
 assert.equal(results.size,2)
 for(const [i,entry] of [[S.dry,S.ice],[S.dry,S.fire],[S.water,S.charge],[S.steam,S.dry],[S.dry,S.rubble]].entries()){
  u.runes=[8061+i]
  g.surface.kind.fill(0);g.surface.kind[cell(v.x,v.z)]=entry[0]
  for(g.actionNo=0;g.actionNo<200&&roll(g,u,v,8061+i)>=.3;g.actionNo++){}
  const plan=g.plan('hit',v,v)
  assert.equal(plan.error,undefined)
  assert.ok(plan.changes.some(c=>c.i===cell(v.x,v.z)&&c.to===entry[1]),String(i))
  assert.equal(g.kind(v),entry[0])
 }
 g.surface.kind.fill(0)
 u.runes=[8066];u.hp=Math.floor(u.max/2)
 for(g.actionNo=0;g.actionNo<200&&roll(g,u,v,8066)>=.3;g.actionNo++){}
 const plan=g.plan('hit',v,v),hp=u.hp
 const drain=plan.soulDrain[v.id]
 assert.ok(drain>0)
 assert.equal(g.apply('hit',v,v).error,undefined)
 assert.equal(u.hp,hp+Math.min(drain,plan.hits[v.id]))
})
check('reserve two AP for the last ten qi, then take the boss shot',()=>{
 const g=start()
 g.start(1,true);g.explore=false;g.spurs=[];g.cask=null;g.base.fill(1)
 g.index=g.order.findIndex(v=>v.model==='101')
 const u=g.actor,v=g.living.find(x=>x.enemy)
 for(const h of g.living)h.z=-5
 Object.assign(u,{x:-2,z:0,ap:2,qi:70,acted:true})
 Object.assign(v,{x:2,z:0})
 assert.equal(g.decide(),null)
 g.system.end(g,u,false)
 assert.equal(u.qi,80)
 u.ap=6
 const action=g.decide()
 assert.equal(action?.key,'5506')
 assert.ok(!g.apply(action.key,action.p,action.target).error)
 assert.ok(u.qi<80)
})
check('priority, guard response, team withdrawal, and a first-shot ambush respect the battle state',()=>{
 const g=start(),u=g.actor,v=g.living.find(a=>a.enemy)
 const initial=priority(g,v,u)
 u.hp=Math.floor(u.max*.3);u.memory.push('cure');u.hitter=v.id;u.hitRound=g.round
 assert.ok(priority(g,v,u)>initial)
 for(const a of g.living)a.x=a.enemy?5:-5
 g.spurs=[];g.cask=null;v.yaw=Math.PI/2;v.z=u.z
 g.engage(u)
 assert.equal(g.actor,u);assert.ok(g.ambushed)
 assert.ok(g.withdraw());assert.ok(g.explore)
 g.engage(u);g.index=g.order.indexOf(u)
 v.x=u.x+1
 assert.equal(g.withdraw(),false)
 u.ap=2;u.acted=true;u.qi=20;g.system.end(g,u,false)
 assert.equal(u.qi,30)
 assert.equal(u.ap,2)
 v.runes=[8082];v.resolve=0
 assert.equal(linkedPlan(g,u,v,{linked:[[1,1]]},20,0)[0].reason,'免疫')
})
check('M01 lesson migrates once, actual village and lake battles settle, rewards survive party changes',()=>{
 const j=newJourney()
 Object.assign(j,{team:[0,1],magic:[1,1],levels:{0:1,1:2},equipment:{0:[3501,3586],1:[3526,3604]},
  battles:[{id:2579},{id:2602}],rewards:['M01:26'],heroes:{0:{known:['fire'],bar:['move','hit','fire'],memory:['fire'],spirit:0,bag:[]},1:{known:['ice'],memory:['ice'],bar:['move','hit','ice'],spirit:0,bag:[]}}})
 const state={scene:'Q02/Q02',items:{3103:1},journey:j}
 syncField(d,state)
 const saved=structuredClone(j.travel)
 syncField(d,state);assert.deepEqual(j.travel,saved)
 for(const [arena,id,enemies] of [['Q02',2581,[[2581,1]]],['M03B',2582,[[2582,1],[2582,0]]]]){
  const g=new CaveBattle({id,arena,enemies,params:[true,0,0,0]},j,()=>0,d)
  assert.ok(g.units[0].formal)
  play(g)
  console.log(arena,g.result,g.round,g.units.map(u=>[u.name,u.hp,u.level]))
  assert.equal(g.result,'胜利')
  const gold=g.gold
  g.check();assert.equal(g.gold,gold)
  const hp=g.units[0].hp
  assert.ok(g.settle(j));assert.ok(!g.settle(j))
  assert.equal(g.system.recover(g),false)
  assert.equal(g.units[0].hp,Math.min(g.units[0].max,hp+Math.ceil(g.units[0].max*.25)))
  assert.equal(j.travel.gold,gold)
  assert.ok(j.heroes[0].known.includes('fire'))
 }
})
