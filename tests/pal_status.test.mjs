import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,skills} from '../src/battle/battle.mjs'
import {arts,monsters} from '../src/battle/enemy-data.mjs'
import {artKey} from '../src/battle/enemy-arts.mjs'
import {canReact,venom,settle,contact,palIds,has} from '../src/battle/affinities.mjs'
import {give} from '../src/battle/party.mjs'
import {snapshot,restoreSnapshot} from '../src/battle/battle-save.mjs'

function duel(id){
 const monsterId=Number(Object.keys(monsters).find(k=>monsters[k].bindings[id]))
 const g=new Battle({roster:[['101','云天河',0,0,500,0,0,'飞羽箭','arrow'],{monsterId,x:1.5,z:0}]})
 g.floor=()=>0;g.base.fill(1);g.index=1
 const [v,u]=g.units
 Object.assign(u,{ap:6,hp:500,max:500,ward:0,armor:0,capW:70,capA:70})
 v.memory.push('ice');v.known.push('ice')
 const key=artKey(id),target=skills[key].ally?u:v
 return {g,u,v,key,target,cast:()=>g.apply(key,target,target)}
}

test('Every linked enemy art resolves on a legal, unarmoured non-immune target',()=>{
 assert.equal(palIds.filter(Boolean).length,27)
 const linked=Object.entries(arts).filter(([,a])=>a.linked)
 assert.equal(linked.length,56)
 assert.equal(linked.filter(([,a])=>a.linked.some(([,p])=>p===.2)).length,10)
 for(const [id,a] of linked){
  const {g,key,target,cast}=duel(id)
  const p=g.plan(key,target,target)
  assert.ok(!p.error,id+' '+p.error)
  assert.deepEqual(p.linked[target.id].map(r=>[r.id,r.chance]),a.linked)
  cast()
  for(const row of p.linked[target.id]){
   const present=row.id>=7&&row.id<=11?venom(target)===row.id:!!target.status[row.key]
   assert.equal(present,row.ok,id+' '+row.name)
  }
 }
})
test('封 and 禁 lock different actions, both lock items, neither prevents attacking',()=>{
 for(const id of [5565,5568]){
  const {g,u,v,cast}=duel(id)
  cast();g.end()
  v.hp-=50
  assert.equal(g.actor,v)
  assert.equal(!!g.plan('ice',u,u).error,id===5565)
  assert.equal(!!g.plan('arrow',u,u).error,id===5568)
  assert.ok(!g.plan('hit',u,u).error)
  const tonic=v.bag.find(t=>t.key==='tonic')
  assert.ok(!g.consume(v,tonic))
  g.end();g.end()
  assert.ok(g.consume(v,tonic))
 }
})
test('Control gates on ward, skips exactly one activation and prevents reactions',()=>{
 for(const id of [15030,15042]){
  const {g,u,v,cast,key}=duel(id)
  v.ward=50
  assert.equal(g.plan(key,v,v).linked[v.id][0].reason,'法甲抵抗')
  v.ward=0
  cast();assert.ok(!canReact(v));g.end()
  assert.equal(g.actor,u);assert.ok(v.awake);assert.ok(canReact(v))
  g.end();assert.equal(g.actor,v);assert.ok(v.ap>0)
 }
})
test('琼浆醉 combines 眠 and 水毒. 雷壁, 雷界, 定气 and 风归云隐 are distinct',()=>{
 const {v,cast}=duel(5808)
 cast();assert.equal(venom(v),7);assert.equal(v.status.sleep,1)
 for(const [id,key] of [[15094,'wall'],[15095,'spellGuard'],[15101,'absorb'],[13034,'hide'],[5744,'dull'],[5745,'slow'],[5837,'seal']]){
  const d=duel(id);d.cast();assert.ok(d.target.status[key],key)
 }
})
test('狂 can hit an ally for twice the damage. 乱 picks legal repeatable actions, never changes factions',()=>{
 const {g,u,v,cast}=duel(15016)
 cast();g.end()
 assert.ok(g.forced);assert.ok(!canReact(v))
 const ally=new Battle({roster:[['103','韩菱纱',1.5,0,500,0,0,'','']]}).actor
 ally.id=2;g.units.push(ally);u.x=6
 const action=g.decide()
 assert.equal(action.key,'hit');assert.equal(action.target,ally)
 assert.equal(g.plan(action.key,ally,ally).damage,skills.hit.power*3)
 ally.yaw=-Math.PI/2
 const p=g.apply(action.key,ally,ally)
 assert.equal(p.damage,skills.hit.power*2)
 assert.equal(ally.max-ally.hp,p.damage);assert.ok(!ally.enemy)
 const d=duel(15052);d.cast();d.g.end()
 assert.ok(d.g.forced)
 for(let i=0;i<8;i++){
  const next=d.g.decide()
  if(!next)break
  assert.deepEqual(next,d.g.decide())
  assert.ok(!d.g.apply(next.key,next.p,next.target).error)
  assert.ok(i<7)
 }
 d.g.end();d.g.end()
 assert.ok(!d.g.forced)
})
test('Typed venom travels through Astra save and tick, correct medicine only, no free HP/MP',()=>{
 for(const [id,toxin] of [[15001,7],[15015,8],[15025,9],[15073,10],[15019,11]]){
  const {g,u,v,cast}=duel(id)
  cast();g.end()
  assert.equal(venom(v),toxin)
  const hp=v.hp,mp=v.mp
  settle(g,v)
  assert.equal(hp-v.hp,toxin===8?30:15)
  assert.equal(mp-v.mp,toxin===10?40:0)
  if(toxin===7)assert.ok(!g.consume(v,v.bag.find(t=>t.key==='tonic')))
  if(toxin===9){
   const before=v.hp
   assert.ok(!g.apply('hit',u,u).error)
   assert.equal(before-v.hp,15)
  }
  if(toxin===11){
   v.mp=0;give(v,'3006',1)
   assert.ok(!g.consume(v,v.bag.at(-1)))
  }
  give(v,String(3035+(toxin-6)%5),1)
  assert.ok(!g.consume(v,v.bag.at(-1)))
  give(v,String(3035+toxin-7),1)
  assert.ok(g.consume(v,v.bag.at(-1)))
  assert.ok(!has(v,'poison'))
 }
})
test('Five poisons, immunity, spell cost, opening turn recovery and old saves',()=>{
 for(const monsterId of [2507,2598]){
  const g=new Battle({roster:[['103','韩菱纱',0,0,250,0,0,'',''],{monsterId,x:4,z:0}]})
  g.floor=()=>0;g.base.fill(1)
  const [u,v]=g.units
  const plan=g.plan('5511',v,v)
  assert.deepEqual(plan.linked,g.plan('5511',v,v).linked)
  assert.ok(!g.apply('5511',v,v).error)
  if(monsterId===2598)assert.ok(!has(v,'poison'))
  else assert.equal(venom(v),plan.linked[v.id][0].id)
 }
 const {g,u,v}=duel(5565);g.index=0;v.mp=14
 assert.equal(g.plan('ice',u,u).error,'神不足')
 v.mp=15
 assert.ok(!g.apply('ice',u,u).error);assert.equal(v.mp,0)
 g.end();g.end();assert.equal(v.mp,13)
 const q=new Battle({chapter:true,growth:'qionghua'})
 for(const e of q.units.filter(v=>v.enemy))assert.equal(e.mp,monsters[e.monsterId].mp)
 q.units[1].mp-=30
 q.actionNo=21;q.actor.mp=32;q.actor.elements=contact(q.actor,{toxin:10,source:1}).next
 const raw=snapshot(q)
 restoreSnapshot(q,raw);assert.equal(q.units[1].mp,monsters[2598].mp-30);assert.equal(q.actionNo,21);assert.equal(q.actor.mp,32);assert.equal(venom(q.actor),10)
 delete raw.state.actionNo;delete raw.units[q.actor.id].mp;delete raw.units[q.actor.id].maxMp
 restoreSnapshot(q,raw);assert.equal(q.actor.mp,266);assert.equal(q.actionNo,0)
})
test('Backpack throws require stock and never become learned skills',()=>{
 const {g,u,v}=duel(5565);g.index=0
 u.monsterId=2507
 for(const [id,k] of [[3060,'mad'],[3061,'confuse'],[3082,'jinx']]){
  const key='item'+id
  assert.ok(g.plan(key,u,u).error)
  give(v,String(id),1)
  const before=v.ap
  assert.ok(!g.apply(key,u,u).error)
  assert.ok(u.status[k]);assert.equal(v.ap,before-1)
  assert.ok(!v.known.includes(key));assert.ok(g.plan(key,u,u).error)
 }
})

test('武降 and 灵降 affect different attacks, 运 changes a stable critical roll',()=>{
 const {g,u,v}=duel(5565);g.index=0
 v.status.weaken=2
 assert.equal(g.plan('arrow',u,u).damage,30)
 assert.equal(g.plan('ice',u,u).damage,21)
 v.status={dull:2}
 assert.equal(g.plan('arrow',u,u).damage,38)
 assert.equal(g.plan('ice',u,u).damage,17)
 v.status={focus:2}
 assert.equal(g.plan('ice',u,u).damage,25)
 v.status={}
 give(v,'3047',1);assert.ok(g.consume(v,v.bag.at(-1)))
 let hits=0
 for(g.actionNo=0;g.actionNo<64;g.actionNo++){
  const plan=g.plan('arrow',u,u)
  if(!plan.critical[u.id])continue
  hits++
  assert.equal(plan.hits[u.id],51)
  u.status.fortune=2
  assert.ok(!g.plan('arrow',u,u).critical[u.id])
  u.status={}
 }
 assert.ok(hits>0&&hits<64)
})

test('Linked probability can succeed or fail. Preview remains deterministic and ward blocks a physical rider',()=>{
 const seen=new Set()
 for(let i=0;i<40;i++){
  const {g,key,v,cast}=duel(15086)
  g.actionNo=i
  v.ward=1;assert.equal(g.plan(key,v,v).linked[v.id][0].reason,'法甲抵抗')
  v.ward=0
  const plan=g.plan(key,v,v)
  assert.deepEqual(plan.linked,g.plan(key,v,v).linked)
  const ok=plan.linked[v.id][0].ok
  seen.add(ok);cast();assert.equal(!!v.status.bind,ok)
 }
 assert.equal(seen.size,2)
})

test('熏檀净衣 clears both clocks and leaves beneficial statuses intact',()=>{
 const g=new Battle({roster:[['106','柳梦璃',0,0,200,0,0,'',''],['101','云天河',1,0,200,0,0,'',''],{monsterId:2507,x:5,z:0}]})
 const [,v]=g.units
 v.status={bind:1,seal:2,forbid:2,dull:2,jinx:2,weaken:2,wall:2}
 v.elements=contact(v,{toxin:7,source:2}).next
 assert.ok(!g.apply('5515',v,v).error)
 assert.deepEqual(v.status,{wall:2})
 assert.ok(!has(v,'poison'))
})
