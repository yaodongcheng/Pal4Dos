import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,cell,S,point,dist,floor,rocks,bossArts,skills} from '../src/battle/battle.mjs'
import {changeRank,study} from '../src/battle/party.mjs'
test('M19 bosses select every assigned X action, including group recovery',()=>{
 for(const [stage,id] of [[1,1],[2,3],[2,5]]){
  const b=new Battle({chapter:true}),u=b.units[id],keys=bossArts[u.model]
  const seen=new Set()
  for(let round=1;round<=(id===5?4:3);round++){
   b.start(stage);b.index=b.order.indexOf(u);b.round=round
   // On the default clustered formation an area spell now beats the slash.
   // A deep file rewards a cone that can reach farther than a single disk.
   if(id===5&&round===4){
    const depth=[1.2,3.5,5.9,8.5]
    b.living.filter(t=>!t.enemy).forEach((t,i)=>Object.assign(t,{x:u.x-depth[i],z:u.z}))
    const sweep=b.decide()
    assert.equal(sweep.key,'xihe')
    assert.equal(b.plan(sweep.key,sweep.p,sweep.target).targets.length,4)
   }
   if(id===5&&round===3){u.hp-=50;b.units[3].hp-=50}
   for(let action=0;action<2;action++){
    const m=b.decide()
    assert.ok(m&&keys.includes(m.key),u.model+' '+m?.key)
    const result=b.apply(m.key,m.p,m.target)
    assert.ok(!result.error&&skills[m.key].boss)
    seen.add(m.key)
    if(m.key==='restore'){
     assert.ok(b.units[3].hp>b.units[3].max-50&&u.hp>u.max-50)
     assert.ok(u.cooldowns.restore)
    }
   }
  }
  assert.deepEqual(seen,new Set(keys))
 }
})
test('M19 chain keeps books and equipment, changes troops, resolves on defeating Suyao',()=>{
 const b=new Battle({chapter:true})
 b.start(-2)
 const hero=b.actor
 assert.equal(hero.model,'105')
 assert.deepEqual(b.living.map(u=>u.name),['慕容紫英','虚凉'])
 changeRank(hero,1,1)
 assert.ok(study(b,hero,'fire').equipped)
 const remaining=b.books.fire
 for(const phase of [-2,-1,1,2]){
  assert.equal(b.stage,phase)
  assert.equal(b.books.fire,remaining)
  assert.ok(hero.memory.includes('fire'))
  assert.equal(b.nextStage(),false)
  if(phase===-1)assert.deepEqual(b.living.filter(u=>u.enemy).map(u=>u.model),['487Z','487Z','486Z','485Z'])
  if(phase===2)assert.deepEqual(b.living.filter(u=>u.enemy).map(u=>u.model),['B19','B21'])
  b.engage()
  for(let i=0;!b.result&&i<200;i++){
   const a=b.decide()
   if(a)assert.ok(!b.apply(a.key,a.p,a.target).error,'valid move or attack')
   else b.end()
  }
  if(phase===2){
   assert.equal(b.result,'胜利');assert.ok(b.units[5].hp>0)
  }else assert.ok(b.nextStage())
 }
})
test('M19 setup can separate, choose a leader, enter fire and stop at an alarm',()=>{
 const b=new Battle({chapter:true})
 b.start(-1,true)
 const u=b.units[2]
 assert.ok(!b.lead(b.units[10]))
 assert.ok(b.lead(u))
 b.detached.add(2)
 const goal={x:-5.5,z:-4.5},plan=b.plan('move',goal)
 assert.equal(plan.danger.length,1)
 assert.equal(b.formation(plan.path).length,1)
 const {ward,hp}=u
 b.apply('move',goal)
 assert.equal(u.ward,ward);assert.equal(hp-u.hp,Math.round(u.max*.04))
 assert.equal(plan.contactLoss,hp-u.hp);assert.equal(u.elements.states[0].id,'burn')
 assert.ok(b.events[0].step>0)
 assert.equal(u.ap,4)
 assert.ok(!b.open(b.cask,u))
 const r=b.apply('move',{x:0,z:0})
 assert.ok(b.alarm(r.path.at(-1)))
 assert.equal(b.explore,false)
 assert.equal(b.actor,u)
 assert.equal(b.order[0],u)
 assert.equal(new Set(b.order).size,8)
})
function duel(){
 const b=new Battle()
 b.units.slice(2).forEach(u=>u.hp=0)
 assert.ok(changeRank(b.actor,2,1)&&study(b,b.actor,'bolt').equipped)
 assert.ok(changeRank(b.actor,3,1)&&changeRank(b.actor,3,1)&&study(b,b.actor,'wind').equipped)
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
 b.paint('earth',[cell(0,0)]);assert.equal(b.clear(u,v),false)
 b.end();b.end();assert.equal(b.clear(u,v),false)
 b.end();b.end();assert.ok(b.clear(u,v))
})
test('water + direct lightning breaks ward, subtracts 2 AP for one action turn',()=>{
 const [b,u,v]=duel()
 b.paint('water',[cell(v.x,v.z)]);assert.equal(b.kind(v),S.water)
 b.apply('bolt',v,v);assert.equal(b.kind(v),S.charge);assert.equal(v.stun,0)
 b.end();assert.equal(b.actor,v);assert.equal(v.ap,2)
 v.ap=0;b.end();assert.equal(b.actor,u);b.end();assert.equal(b.actor,v);assert.equal(v.ap,4)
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
test('wind knockback stops at obstruction and applies impact',()=>{
 const [b,u,v]=duel();Object.assign(v,{x:-2.5,z:0})
 b.surface.set(cell(-1,0),S.stone);b.apply('wind',v,v)
 assert.equal(v.x,-1.5);assert.equal(v.hp,67);assert.equal(v.armor,19)
})
test('same target set for area preview, friendly fire and heal',()=>{
 const b=new Battle(),v=b.units[1],friend=b.units[2]
 assert.ok(changeRank(b.actor,1,1)&&study(b,b.actor,'fire').equipped)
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

test('gate preview follows the direct segment and preserves surface boundaries',()=>{
 const b=new Battle({chapter:true})
 b.start(-2)
 const u=b.actor,goal={x:-1.5,z:4}
 const {path,cost}=b.route(u,goal),q=b.trace(path)
 assert.equal(cost,2)
 assert.equal(q.length,path.length)
 assert.deepEqual(q[0],path[0])
 assert.deepEqual(q.at(-1),goal)
 assert.ok(q.every(v=>Math.abs((v.x+3)*4-v.z*1.5)<1e-6))
 b.paint('fire',[cell(-2.5,1.5)])
 const r=b.trace(path)
 assert.deepEqual(r.map(v=>b.kind(v)),path.map(v=>b.kind(v)))
})

test('preview leaves the map untouched, fire melts ice and boils water on hit',()=>{
 const b=new Battle({chapter:true}),u=b.actor
 const goal={x:.5,z:-1},before=b.surface.kind.slice()
 assert.ok(changeRank(u,1,1)&&study(b,u,'fire').equipped)
 const plan=b.plan('fire',goal)
 assert.deepEqual(b.surface.kind,before)
 for(const [from,to] of [[S.ice,S.water],[S.water,S.steam]])assert.ok(plan.changes.some(c=>c.from===from&&c.to===to))
 const hit=b.apply('fire',goal)
 assert.deepEqual(hit.changes,plan.changes)
 for(const c of plan.changes){
  assert.equal(b.surface.kind[c.i],c.to)
  assert.equal(b.surface.sources.get(c.i),u.id)
 }
})
test('arrows ignite only connected fuel, distant pools stay intact',()=>{
 const [b,u,v]=duel()
 const p=cell(v.x,v.z)
 for(const i of [p,p+1,p+2,p+3,p+6])b.surface.set(i,i===p+1?S.poison:S.oil)
 assert.ok(!b.apply('arrow',v,v).error)
 for(const i of [p,p+1,p+2,p+3])assert.equal(b.surface.kind[i],S.fire)
 assert.equal(b.surface.kind[p+6],S.oil)
 assert.equal(b.surface.kind[p-1],S.dry)
})
test('single target lightning carries through linked water to friends, ice isolates them',()=>{
 const b=new Battle({chapter:true}),u=b.actor,v=b.units[1],ally=b.units[2]
 for(let i=0;i<3;i++)assert.ok(changeRank(u,2,1))
 assert.ok(study(b,u,'5017').equipped)
 Object.assign(ally,{x:5.5,z:0})
 for(let x=3.5;x<=5.5;x+=.5)b.surface.set(cell(x,0),S.water)
 assert.ok(b.plan('5017',v,v).targets.includes(ally))
 b.paint('ice',[cell(4.5,0)])
 const hit=b.apply('5017',v,v)
 assert.ok(!hit.targets.includes(ally))
 assert.equal(b.kind(v),S.charge);assert.equal(b.kind(ally),S.water)
})
test('poison and rubble interact with movement, clean and thaw have separate timers',()=>{
 const [b,u,v]=duel(),i=cell(v.x,v.z)
 b.paint('poison',[i]);v.ward=0;b.hazard(v)
 assert.equal(v.elements.states.find(e=>e.id==='poison').remaining,2)
 b.paint('clean',[i]);assert.equal(b.kind(v),S.dry)
 b.paint('rubble',[i]);assert.equal(b.kind(v),S.rubble)
 b.paint('ice',[i]);b.end();b.end();b.end();b.end()
 assert.equal(b.kind(v),S.water)
 b.end();b.end();assert.equal(b.kind(v),S.dry)
})
