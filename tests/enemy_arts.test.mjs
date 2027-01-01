import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,skills,abilities,S,cell} from '../src/battle/battle.mjs'
import {monsters,arts} from '../src/battle/enemy-data.mjs'
import {artsFor,enemySkills,artKey} from '../src/battle/enemy-arts.mjs'
import {CaveBattle,newJourney} from '../src/opening/cave.mjs'

function duel(monsterId,x=1.5){
 const b=new Battle({growth:'journey',roster:[
  ['101','云天河',0,0,160,0,0,'近击','hit'],{monsterId,x,z:0,hp:120,ward:30,armor:30}
 ]})
 b.floor=()=>0;b.ford=()=>false;b.base.fill(1)
 b.index=1
 return b
}
test('All original bindings from both sources can execute using the normal planner and AP',()=>{
 let pairs=0,extra=0,empty=0,active=0
 const unique=new Set()
 for(const [mid,m] of Object.entries(monsters)){
  const ids=Object.keys(m.bindings)
  if(!ids.length)empty++
  for(const id of ids){
   pairs++;if(!m.bindings[id].slot)extra++
   const b=duel(+mid),u=b.actor,key=artKey(id),s=skills[key]
   if(arts[id].disabled){
    assert.equal(+id,5749);assert.ok(!u.arts.includes(key));continue
   }
   active++;unique.add(+id)
   assert.equal(s.source,+id)
   assert.ok(u.enemy&&abilities(u).includes(key))
   const target=s.ally?u:b.units[0]
   u.hp-=50;u.ward=0;u.armor=0
   const before=u.ap,plan=b.plan(key,target,target)
   assert.ok(!plan.error,mid+'/'+id+' '+plan.error)
   assert.ok(plan.targets.includes(target))
   assert.equal(plan.cost,s.ap)
   assert.ok(s.ap>=1&&s.ap<=4&&s.school>=0&&s.school<=5)
   assert.ok(s.power>0||s.effect)
   const result=b.apply(key,target,target)
   assert.ok(!result.error)
   assert.equal(u.ap,before-s.ap)
   assert.ok(b.plan(key,target,target).error)
   if(s.cooldown)assert.equal(u.cooldowns[key],s.cooldown)
  }
 }
 assert.deepEqual([Object.keys(monsters).length,pairs,extra,empty,active,unique.size,Object.keys(enemySkills).length],
  [126,234,7,8,233,184,184])
})
test('An empty slot is not permission to use a hero spell or a different form',()=>{
 const b=duel(2579),target=b.units[0]
 assert.deepEqual(abilities(b.actor),['move','hit'])
 for(const k of ['fire','caveGust','sealFire','guard','enemy5749'])assert.ok(b.apply(k,target,target).error)
 assert.equal(b.actor.ap,4)
 assert.equal(b.decide().key,'hit')
 assert.deepEqual(artsFor(2602),['caveGust'])
 assert.throws(()=>duel(9999),/未知怪物/)
 const q=new Battle({chapter:true})
 q.start(-2);assert.equal(q.units[10].monsterId,2726)
 q.start(-1);assert.equal(q.units[10].monsterId,2572)
})
test('AI can choose each non-disabled binding when competing actions are unavailable',()=>{
 const missed=[]
 for(const mid of Object.keys(monsters))for(const key of artsFor(mid)){
  const b=duel(+mid,Math.min(4,skills[key].range||4)),u=b.actor
  u.hp=30;u.armor=0;u.ward=0
  u.used=new Set(['hit',...u.arts.filter(k=>k!==key)])
  const m=b.decide()
  if(m?.key!==key)missed.push([mid,key])
  else assert.ok(!b.apply(m.key,m.p,m.target).error)
 }
 assert.deepEqual(missed,[])
})
test('Drain uses actual HP loss, cold edge is consumed once and respects target teams',()=>{
 const b=duel(2597),u=b.actor,t=b.units[0]
 u.hp=20;t.ward=10
 assert.ok(b.plan('coldSword',t,t).error)
 assert.ok(!b.apply('coldSword',u,u).error)
 assert.ok(b.plan('waterDraw',u,u).error)
 assert.ok(!b.apply('waterDraw',t,t).error)
 assert.equal(u.hp,26);assert.equal(t.hp,t.max-25)
 assert.equal(b.kind(t),S.water)
 assert.equal(u.status.coldSword,undefined)
 assert.equal(t.elements.states.find(e=>e.id==='chill').remaining,1)
})
test('Formation shift changes legal attacks and summon adds real turn-order members',()=>{
 const b=duel(2592),u=b.actor
 assert.ok(!b.apply('enemy5715',u,u).error)
 assert.equal(u.monsterId,2603)
 assert.ok(b.plan('enemy5722',b.units[0],b.units[0]).error)
 assert.ok(b.plan('enemy5716',u,u).error)
 assert.ok(!b.plan('enemy5723',b.units[0],b.units[0]).error)
 const g=duel(2521)
 assert.ok(!g.apply('enemy15023',g.actor,g.actor).error)
 assert.deepEqual(g.order.slice(2).map(x=>x.monsterId),[2518,2518])
 assert.equal(g.summonSites(g.actor,skills.enemy15023).length,0)
 g.end();assert.equal(g.actor.monsterId,2518)
})
test('AI avoids starting a ground fire beneath itself',()=>{
 const b=duel(2599)
 b.actor.used=new Set(['hit','xihe','solarFlame','restore'])
 b.round=2
 assert.ok(!b.decide())
 b.actor.x=4
 assert.equal(b.decide().key,'burn')
})
test('Water conducts, enemy healing avoids healthy targets and cooldown survives the turn',()=>{
 const b=duel(2573,4),t=b.units[0]
 b.paint('water',[cell(0,0),cell(.5,0)])
 assert.ok(!b.apply('lightning',t,t).error)
 assert.equal(b.kind(t),S.charge);assert.equal(t.stun,0)
 const incoming=Math.min(6,4+t.ap)
 b.end();assert.equal(b.actor,t);assert.equal(t.ap,incoming-2);b.end();assert.equal(b.actor.monsterId,2573)
 assert.match(b.plan('lightning',t,t).error,/冷却/)
 const g=duel(2574,4)
 assert.notEqual(g.decide().key,'breeze')
 g.actor.hp=10
 assert.equal(g.decide().key,'breeze')
})
test('M01 real AP loop, both survival limits and defeat without guard',()=>{
 function simulate(id,guard){
  const first=id===2579,limit=first?4:7
  const journey=newJourney();journey.team.push(1)
  const b=new CaveBattle({params:[first,limit,id,2],enemies:[[id,1],[2580,0],[2580,2]]},journey)
  const seen=new Set()
  for(let i=0;!b.result&&i<50;i++){
   const u=b.actor
   if(!u.enemy&&guard)assert.ok(!b.apply('guard',u,u).error)
   while(u.enemy&&u.hp&&u.ap&&!b.result){
    const m=b.decide(),before=u.ap
    if(!m)break
    assert.ok(!b.apply(m.key,m.p,m.target).error)
    assert.ok(u.ap<before)
    if(skills[m.key].source)seen.add(skills[m.key].source)
   }
   b.end()
  }
  assert.deepEqual([...seen].sort(),first?[5702]:[5701,5702])
  if(guard){assert.equal(b.round,limit);assert.equal(b.code,2)}
  else assert.equal(b.result,'败北')
 }
 simulate(2579,true);simulate(2602,true);simulate(2602,false)
})
