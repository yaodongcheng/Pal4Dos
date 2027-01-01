import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,skills,S,cell} from '../src/battle/battle.mjs'
import {incense} from '../src/battle/party.mjs'
import {monsters} from '../src/battle/enemy-data.mjs'
import {canReact} from '../src/battle/affinities.mjs'
import {snapshot,restoreSnapshot} from '../src/battle/battle-save.mjs'

function pair(model='101',monsterId=2507){
 const g=new Battle({roster:[[model,'主角',-1,0,300,0,0,'',''],{monsterId,x:.5,z:0}]})
 const [u,v]=g.units
 g.floor=()=>0;g.base.fill(1)
 Object.assign(u,{ap:6})
 Object.assign(v,{hp:500,max:500,armor:0,ward:0})
 for(const key of ['5003','5008','5016','5028','5015','5009','5020']){
  u.memory.push(key);u.known.push(key)
 }
 return {g,u,v}
}

test('Hunt uses the source race, level and individual victims, not a nearby beast or an animation model',()=>{
 const {g,u,v}=pair()
 assert.equal(monsters[v.monsterId].beast,true)
 u.level=1
 assert.deepEqual(g.plan('arrow',v,v).hunting,{})
 u.level=2
 const p=g.plan('arrow',v,v)
 assert.equal(p.hunting[v.id],4);assert.equal(p.hits[v.id],42)
 v.monsterId=2500
 assert.deepEqual(g.plan('arrow',v,v).hunting,{})
})
test('Staggered hits and fast resolution agree, one AP payment, one reflection, one block',()=>{
 for(const [model,key,count] of [['101','5504',5],['103','stab',8],['105','5523',7],['105','5524',3],['105','5521',2],['101','5502',5],['101','5008',5]]){
  const setup=()=>{
   const x=pair(model)
   x.v.x=1.5 // avoid catching the caster in friendly fire during the reflection test
   x.u.status.sword=2
   x.v.status={reflect:2,block:2}
   return x
  }
  const {g,u,v}=setup(),fast=setup()
  const p=g.apply(key,v,v,{stagger:true})
  assert.ok(!p.error,key)
  const damage=p.hits[v.id]??p.damage
  assert.equal(500-v.hp,Math.floor(damage/count))
  const after=u.hp
  for(let i=1;i<count;i++)assert.equal(p.nextHit(),true)
  assert.equal(p.nextHit(),false);assert.equal(500-v.hp,damage)
  assert.equal(u.ap,6-skills[key].ap)
  assert.equal(u.hp,after)
  fast.g.apply(key,fast.v,fast.v)
  assert.deepEqual([v.hp,u.hp,v.status,g.kind(v)],[fast.v.hp,fast.u.hp,fast.v.status,fast.g.kind(fast.v)])
 }
})
test('Wall screens an entire volley, preserves block, and absorbs no environmental damage',()=>{
 const {g,u,v}=pair()
 v.status={wall:2,block:2}
 g.lose(v,10,'true')
 assert.equal(g.plan('5504',v,v).hits[v.id],0);assert.equal(v.status.wall,2)
 const p=g.apply('5504',v,v,{stagger:true})
 while(p.nextHit()){}
 assert.equal(v.hp,490);assert.deepEqual(v.status,{block:2})
 g.apply('arrow',v,v)
 assert.equal(v.hp,469)
 assert.ok(!v.status.block)
})
test('Absorb precedes spell guard, heals once, permits ground and blocks hostile attachment',()=>{
 const {g,u,v}=pair()
 v.status={absorb:2,spellGuard:2};v.hp=100
 const p=g.apply('5008',v,v)
 assert.equal(v.hp,100+p.damage);assert.equal(g.kind(v),S.fire)
 assert.equal(v.elements,undefined);assert.deepEqual(v.status,{spellGuard:2})
 g.apply('5015',v,v);assert.deepEqual(v.status,{})
 assert.equal(u.ap,1)
})
test('Sleep checks source immunity, ends on a direct hit, never from a DoT, and denies one turn only',()=>{
 const {g,v}=pair('106')
 v.ward=4
 assert.equal(g.plan('5517',v,v).sleep[v.id],'法甲抵抗')
 v.ward=0
 g.apply('5517',v,v);assert.equal(v.status.sleep,1);assert.ok(!canReact(v))
 g.lose(v,5,'true');assert.equal(v.status.sleep,1)
 g.apply('hit',v,v);assert.ok(!v.status.sleep)
 const b=pair('106')
 b.g.apply('5517',b.v,b.v);b.g.end()
 assert.equal(b.g.actor,b.u);assert.ok(b.v.awake)
 b.g.end();assert.equal(b.g.actor,b.v)
 const immune=pair('106',+Object.keys(monsters).find(k=>monsters[k].sleepImmune))
 immune.g.apply('5517',immune.v,immune.v)
 assert.ok(!immune.v.status.sleep)
})
test('Incense belongs to Mengli. Preview and invalid casts spend nothing, restore never replenishes',()=>{
 const g=new Battle({chapter:true,growth:'qionghua'})
 g.index=g.order.findIndex(u=>u.model==='106')
 const u=g.actor
 const stock=()=>incense(u,skills['5516']).casts
 assert.equal(stock(),4)
 assert.ok(g.apply('5516',{x:10,z:8}).error)
 assert.ok(!g.plan('5516',u,u).error);assert.equal(stock(),4)
 g.apply('5516',u,u);assert.equal(stock(),3)
 restoreSnapshot(g,snapshot(g),()=>{});assert.equal(stock(),3)
 g.lose(u,999,'true');assert.ok(g.events.at(-1).reborn)
 assert.equal(u.hp,Math.ceil(u.max*.3));assert.ok(!u.status.rebirth)
 u.bag=u.bag.filter(x=>x.key!=='3098')
 const before=JSON.stringify(u)
 assert.match(g.apply('cure',u,u).error,/没药/)
 assert.equal(JSON.stringify(u),before)
})
test('Five notes is one timed buff, strongest wins. Berserk reduces defence while active',()=>{
 const {g,u,v}=pair('106')
 g.apply('5514',u,u);assert.deepEqual(u.status,{inspire:2})
 assert.equal(g.plan('hit',v,v).damage,35)
 u.status.might=2;u.status.rage=2
 assert.equal(g.plan('hit',v,v).damage,43)
 assert.equal(g.defense(u,85,'phy').resisted,-15)
 g.end();g.end();g.end();g.end()
 assert.deepEqual(u.status,{})
})
test('Hidden allies are excluded from targeting, remain present for hazards and reveal before attacks',()=>{
 const {g,u,v}=pair()
 u.memory.push('5023');u.known.push('5023')
 g.apply('5023',u,u)
 g.end()
 assert.equal(g.actor,v)
 assert.match(g.plan('hit',u,u).error,/隐匿/)
 assert.ok(g.living.includes(u))
 g.lose(u,10,'true')
 assert.equal(u.hp,290)
 g.end()
 assert.equal(u.status.hide,1)
 g.apply('hit',v,v)
 assert.equal(u.status.hide,undefined)
})
test('Execute checks health before impact and honours boss and source immunity flags',()=>{
 for(const id of [2507,+Object.keys(monsters).find(k=>monsters[k].boss),+Object.keys(monsters).find(k=>monsters[k].deathImmune)]){
  const {g,v}=pair('106',id)
  v.hp=126
  assert.equal(g.plan('5518',v,v).execute,undefined)
  v.hp=125
  const p=g.apply('5518',v,v)
  assert.equal(p.execute===v.id,id===2507)
  assert.equal(v.hp,id===2507?0:87)
 }
})
test('Sword waves break only the ice at a recipient. Healing incense never floods ground',()=>{
 const {g,u,v}=pair('105')
 const tile=cell(v.x,v.z)
 u.status.sword=2
 g.paint('ice',[tile,tile+1]);g.apply('5523',v,v)
 assert.equal(g.kind(v),S.water);assert.equal(g.surface.kind[tile+1],S.ice)
 const b=pair('106')
 b.g.apply('cure',b.u,b.u);assert.equal(b.g.kind(b.u),S.dry)
})
