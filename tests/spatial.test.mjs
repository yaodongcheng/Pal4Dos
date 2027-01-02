import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,S,cell,skills} from '../src/battle/battle.mjs'

function row(){
 const g=new Battle()
 g.stage=1;g.base=new Float32Array(g.base.length).fill(1);g.floor=()=>0;g.surface.kind.fill(0)
 for(const [i,x,z] of [[1,-1,0],[3,3,0],[5,7,0],[7,7,2.5]])Object.assign(g.units[i],{x,z})
 return g
}
function boss(id,points){
 const roster=[{monsterId:id,x:0,z:0},...points.map(([x,z],i)=>[['101','103','105','106'][i],'队员'+i,x,z,160,0,0,'近击','hit'])]
 const g=new Battle({roster,growth:'journey'})
 g.stage=1;g.base=new Float32Array(g.base.length).fill(1);g.floor=()=>0
 return g
}
const ids=p=>p.targets.map(v=>v.id)
test('Tianhe: same aim, distinct line / area / lock, no fire along the empty ray',()=>{
 const g=row(),v=g.units[5]
 assert.deepEqual(ids(g.plan('5502',v,v)),[5,7])
 assert.deepEqual(ids(g.plan('5504',v,v)),[5])
 assert.ok(g.plan('5504',{x:7,z:0}).error)
 assert.ok(g.plan('5506',g.actor).error)
 g.surface.set(cell(0,0),S.oil);g.surface.set(cell(3,0),S.oil)
 const p=g.plan('5506',{x:-2,z:0})
 assert.deepEqual(ids(p),[1,3,5])
 assert.equal(p.aim.x,10)
 assert.equal(g.actor.ap,4)
 assert.deepEqual(ids(g.apply('5506',{x:-2,z:0})),ids(p))
 assert.equal(g.actor.ap,0)
 assert.equal(g.kind({x:0,z:0}),S.oil)
 assert.equal(g.kind({x:3,z:0}),S.fire)
})
test('A pillar stops the piercing arrow. Cover and altitude are evaluated per victim',()=>{
 const g=row(),p={x:-2,z:0}
 g.floor=(x,z)=>x>2?-1:0
 const plan=g.plan('5506',p)
 assert.ok(plan.hits[3]>plan.hits[1])
 Object.assign(g.units[3],{z:1.01})
 assert.deepEqual(ids(g.plan('5506',p)),[1,5])
 g.surface.set(cell(1,0),S.stone)
 const clipped=g.plan('5506',p)
 assert.deepEqual(ids(clipped),[1])
 assert.ok(clipped.aim.x<1)
 assert.ok(clipped.region.every(i=>i%45<24))
})
test('Piercing hits land in depth order, once each. First hit does not consume distant fuel',()=>{
 const g=row(),p={x:-2,z:0},hp=()=>[1,3,5].map(i=>g.units[i].hp+g.units[i].armor)
 const before=hp(),loss=()=>hp().map((v,i)=>before[i]-v)
 g.surface.set(cell(7,0),S.oil)
 const plan=g.apply('5506',p,null,{stagger:true})
 assert.deepEqual(loss(),[60,0,0])
 assert.equal(g.kind(g.units[5]),S.oil)
 plan.nextHit()
 assert.deepEqual(loss(),[60,60,0])
 plan.nextHit()
 assert.deepEqual(loss(),[60,60,60])
 assert.equal(g.kind(g.units[5]),S.fire)
 assert.equal(plan.nextHit(),false)
 assert.equal(g.actor.ap,0)
})
test('Falling stars clear low rock but do not cross a tactical wall',()=>{
 const g=new Battle(),v=g.units[1]
 Object.assign(g.actor,{x:-6,z:-3.5});Object.assign(v,{x:-1,z:-3.5})
 assert.equal(g.plan('arrow',v,v).error,'视线受阻')
 assert.ok(g.plan('5502',v,v).targets.includes(v))
 g.surface.set(cell(-3.5,-3.5),S.stone)
 assert.equal(g.plan('5502',v,v).error,'视线受阻')
})
test('Xihe picks the bisector, misses rear and off-angle targets, leaves the caster safe',()=>{
 const g=boss(2599,[[5,-2],[5,2],[-2,0],[1,3]])
 g.actor.used=new Set(g.actor.arts.filter(k=>k!=='xihe'))
 const m=g.decide()
 assert.equal(m.key,'xihe')
 assert.equal(m.target,undefined)
 const p=g.plan(m.key,m.p)
 assert.deepEqual(ids(p),[1,2])
 assert.ok(p.changes.some(c=>c.i===cell(4,0)&&c.to===S.fire))
 assert.ok(!p.changes.some(c=>c.i===cell(0,0)))
})
test('Sword rain covers the disk in depth, with one charge, one hit and one contact per target',()=>{
 for(const [id,key,kind] of [[2598,'skySword',S.ice],[2599,'solarFlame',S.fire]]){
  const g=boss(id,[[0,5],[1.1,5],[-2.25,5],[0,7.2]])
  const t=g.units[1],before=g.units[2].hp
  const p=g.plan(key,t,t)
  const expected=key==='skySword'?33:9
  assert.ok(skills[key].desc.includes(' '+expected+' 柄剑'))
  assert.equal(p.impacts.length,expected)
  assert.equal(new Set(p.impacts.map(q=>[q.x,q.z].join())).size,expected)
  const core=p.impacts.slice(0,9)
  const [c,a,b]=core.filter(q=>q.delay<=.2)
  assert.ok(Math.abs((a.x-c.x)*(b.z-c.z)-(a.z-c.z)*(b.x-c.x))>2)
  assert.equal(new Set(core.map(q=>q.delay)).size,5)
  if(key==='skySword'){
   const radii=p.impacts.map(q=>Math.hypot(q.x-t.x,q.z-t.z))
   assert.equal(radii.filter(d=>d>0&&d<1.2).length,6)
   assert.equal(radii.filter(d=>d>=1.2&&d<2.1).length,10)
   assert.equal(radii.filter(d=>d>=2.1).length,16)
   for(let i=0;i<4;i++)assert.equal(p.impacts.slice(9).filter(q=>q.delay>i*.2&&q.delay<(i+1)*.2).length,6)
  }
  for(const q of p.impacts)assert.ok(Math.hypot(q.x-t.x,q.z-t.z)<=3)
  assert.ok(p.impacts.some(q=>q.z>t.z+1.5)&&p.impacts.some(q=>q.z<t.z-1.5))
  assert.ok(p.impacts.some(q=>q.x>t.x+1.5)&&p.impacts.some(q=>q.x<t.x-1.5))
  assert.deepEqual(ids(p),[1,2,3,4])
  assert.ok(!p.region.includes(cell(3.5,5)))
  assert.equal(p.contacts.filter(c=>c.id===2).length,1)
  assert.equal(p.region.length,new Set(p.region).size)
  assert.ok(p.changes.every(c=>c.to===kind))
  assert.deepEqual(ids(g.apply(key,t,t)),ids(p))
  assert.equal(g.units[2].hp,before-p.damage)
  assert.equal(g.actor.ap,4-skills[key].ap)
 }
})
test('Snow spreads across connected water without extra direct damage or crossing dry land',()=>{
 const g=boss(2598,[[4,0],[7,0]])
 for(const x of [6,6.5,7,8])g.surface.set(cell(x,0),S.water)
 const p=g.apply('snow',g.units[1],g.units[1])
 assert.deepEqual(ids(p),[1])
 assert.equal(g.kind({x:7,z:0}),S.ice)
 assert.equal(g.kind({x:8,z:0}),S.water)
})
