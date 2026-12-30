import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,cell,S,point,dist,floor,rocks} from '../src/battle/battle.mjs'
function duel(){
 const b=new Battle()
 b.units.slice(2).forEach(u=>u.hp=0)
 return [b,b.actor,b.units[1]]
}
test('10 actors, ordered turns, terrain and bridge edges',()=>{
 const b=new Battle()
 assert.equal(b.living.filter(a=>a.enemy).length,6)
 for(const a of b.units)assert.ok(b.open(a,a),a.name)
 assert.ok(floor(0,0)>floor(0,2))
 assert.equal(b.open({x:0,z:1.5},b.actor),false)
 assert.equal(b.plan('move',{x:1,z:0}).cost,2)
 for(let i=0;i<10;i++){assert.equal(b.index,i);b.end()}
 assert.equal(b.round,2)
})
test('path preview, movement and AP agree; blocked goals do not spend AP',()=>{
 const b=new Battle(),u=b.actor
 for(const [x,z] of rocks)assert.ok(b.apply('move',{x,z}).error)
 assert.equal(u.ap,4)
 const p={x:-2,z:0},plan=b.plan('move',p)
 b.apply('move',p)
 assert.equal(u.ap,4-plan.cost);assert.equal(dist(u,p),0)
 const before=u.ap;assert.ok(b.apply('move',{x:11,z:8}).error);assert.equal(u.ap,before)
})
test('first shot, armour split, once per turn, invalid target',()=>{
 const [b,u,v]=duel()
 assert.ok(b.apply('arrow',u,u).error)
 assert.equal(b.apply('arrow',v,v).damage,38)
 assert.deepEqual([v.armor,v.ward,v.hp,u.ap],[0,12,67,2])
 assert.ok(b.apply('arrow',v,v).error)
 b.apply('bolt',v,v);assert.deepEqual([v.ward,v.hp,u.ap],[0,52,0])
 b.end();b.end();assert.equal(u.ap,4);assert.ok(!u.used.size)
})
test('height and behind checks are directional',()=>{
 const [b,u,v]=duel()
 Object.assign(u,{x:-7,z:4});Object.assign(v,{x:-2,z:4})
 assert.equal(b.plan('arrow',v,v).high,true)
 Object.assign(u,{x:-3.5,z:4});v.yaw=Math.PI/2
 assert.equal(b.plan('hit',v,v).damage,48)
 v.yaw=-Math.PI/2;assert.equal(b.plan('hit',v,v).damage,32)
})
test('boulders, tactical wall and steam block sight; wind can disperse steam',()=>{
 const [b,u,v]=duel()
 assert.equal(b.clear({x:-6,z:-3.5},{x:-1,z:-3.5}),false)
 b.surface.set(cell(0,0),S.steam)
 assert.ok(b.plan('arrow',v,v).error)
 assert.ok(!b.apply('wind',v,v).error)
 assert.equal(b.kind(point(cell(0,0))),0)
 b.apply('earth',{x:0,z:0});assert.equal(b.clear(u,v),false)
 b.end();b.end();assert.equal(b.clear(u,v),false)
 b.end();b.end();assert.ok(b.clear(u,v))
})
test('water + lightning breaks ward, stuns and skips exactly one enemy turn',()=>{
 const [b,u,v]=duel()
 b.apply('water',v,v);assert.equal(b.kind(v),S.water)
 b.apply('bolt',v,v);assert.equal(b.kind(v),S.charge);assert.equal(v.stun,1)
 b.end();assert.equal(b.actor,u);assert.equal(v.stun,0)
 b.end();assert.equal(b.actor,v)
})
test('ice insulates a connected stream; oil propagates and fire steams',()=>{
 const [b]=duel()
 for(let x=-3;x<=2;x+=.5)b.surface.set(cell(x,0),S.water)
 const p={x:-2,z:0}
 assert.ok(b.plan('bolt',p).region.includes(cell(2,0)))
 b.paint('ice',[cell(0,0)])
 assert.ok(!b.plan('bolt',p).region.includes(cell(2,0)))
 b.paint('fire',[cell(0,0)]);assert.equal(b.kind({x:0,z:0}),S.water)
 b.paint('fire',[cell(0,0)]);assert.equal(b.kind({x:0,z:0}),S.steam)
 b.paint('fire',[cell(4,-1)]);assert.equal(b.kind({x:4.5,z:-1}),S.fire)
})
test('opportunity strikes occur only on departure, once per round',()=>{
 const [b,u,v]=duel();Object.assign(v,{x:-2.5,z:0})
 const p={x:-5.5,z:0}
 assert.equal(b.plan('move',p).threats.length,1)
 b.apply('move',p);assert.equal(u.armor,23);assert.equal(v.react,false)
 b.apply('move',{x:-4,z:0});b.apply('move',p);assert.equal(u.armor,23)
})
test('shove stops at obstruction and applies impact',()=>{
 const [b,u,v]=duel();Object.assign(v,{x:-2.5,z:0})
 b.surface.set(cell(-1,0),S.stone);b.apply('shove',v,v)
 assert.equal(v.x,-1.5);assert.equal(v.hp,70)
})
test('same target set for area preview, friendly fire and heal',()=>{
 const b=new Battle(),v=b.units[1],friend=b.units[2]
 Object.assign(friend,{x:3,z:1})
 assert.ok(b.plan('fire',v,v).targets.includes(friend))
 const prev=friend.ward;b.apply('fire',v,v);assert.ok(friend.ward<prev)
 b.index=4;friend.hp-=20;friend.stun=1;Object.assign(friend,{x:-6,z:4})
 b.apply('cure',friend,friend);assert.equal(friend.hp,friend.max);assert.equal(friend.stun,0)
})
for(const auto of [true,false])test('full match '+(auto?'AI':'pass all player turns'),()=>{
 const b=new Battle();let hits=0
 for(let step=0;step<220&&!b.result;step++){
  const u=b.actor
  const order=(u.enemy||auto)&&u.ap?b.decide():null
  if(!order){b.end();continue}
  const plan=b.apply(order.key,order.p,order.target)
  assert.ok(!plan.error,plan.error)
  if(u.enemy&&b.events.length)hits++
  assert.ok(u.ap>=0)
  if(!u.hp)b.end()
 }
 assert.ok(hits>0)
 assert.equal(b.result,auto?'胜利':'败北')
})
