import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Battle,skills} from '../src/battle/battle.mjs'
import {skillIcon,region} from '../src/battle/art.mjs'
import {allocate,craft,remember,transfer,wear,entries,items,texts,study,changeRank} from '../src/battle/party.mjs'
import {readFileSync} from 'node:fs'
import {assignSpirit,studyDetails} from '../src/battle/party.mjs'

test('journey keeps independent, JSON-stable school balances even before the first allocation',()=>{
 const game=new Battle({growth:'journey',explore:true})
 const heroes=game.units.filter(u=>!u.enemy)
 const snapshot=()=>heroes.map(({model,spirit,reservedSpirit})=>({model,spirit,reservedSpirit}))
 const check=()=>assert.deepEqual(JSON.parse(JSON.stringify(snapshot())),snapshot())
 check()
 const [a,b]=heroes
 assert.deepEqual(a.reservedSpirit,[0,0,0,0,0])
 assert.notEqual(a.reservedSpirit,b.reservedSpirit)
 a.studyByBook=true;a.spirit=1
 assert.ok(assignSpirit(game,a,3,1))
 check()
 assert.deepEqual(b.reservedSpirit,[0,0,0,0,0])
})

test('five schools reserve points, refund only unused credit and preserve learned point requirements',()=>{
 const g=new Battle({growth:'qionghua',chapter:true,explore:true})
 const [a,b]=g.units.filter(x=>!x.enemy)
 for(let i=0;i<6;i++)assert.ok(assignSpirit(g,b,0,1))
 assert.ok(assignSpirit(g,b,0,-1))
 assert.ok(assignSpirit(g,b,1,1))
 assert.equal(assignSpirit(g,b,2,-1),false)
 assert.equal(assignSpirit(g,b,5,1),false)
 assert.match(studyDetails(b,'5001').missing.join(''),/水系尚差 5 点/)
 assert.deepEqual([b.spirit,studyDetails(b,'ice').due,a.spirit],[4,0,10])
 g.explore=false
 assert.equal(assignSpirit(g,b,1,-1),false)
 assert.ok(study(g,b,'ice').error)
 g.explore=true
 assert.ok(!study(g,b,'ice').error)
 assert.deepEqual(studyDetails(b,'ice').allocated,[5,1,0,0,0])
 assert.equal(b.spirit,4)
 assert.equal(assignSpirit(g,b,0,-1),false)
 const fire=texts.find(t=>t.school===1)
 assert.equal(studyDetails(b,fire.key).due,4)
 assert.ok(!study(g,b,fire.key).error)
 assert.deepEqual([b.spirit,...studyDetails(b,'ice').allocated],[0,5,5,0,0,0])
 assert.equal(assignSpirit(g,b,1,1),false)
})

test('inventory and command sprites match the painted atlas bounds',()=>{
 const ids=Object.values(items).filter(item=>item[2]!==5).map(item=>item[1])
 assert.equal(Object.values(items).filter(item=>item[2]===5).length,30)
 assert.equal(ids.length,29) // base items, seven incense variants, ten consumables
 assert.deepEqual([...new Set(ids)].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i))
 for(const [sheet,count] of [['items',12],['commands',9],['silver',16]]){
  const png=readFileSync(new URL('../assets/battle/'+sheet+'.png',import.meta.url))
  for(let i=0;i<count;i++){
   const {left,top,width,height,w,h}=region(sheet,i)
   assert.equal(png.readUInt32BE(16),w)
   assert.equal(png.readUInt32BE(20),h)
   assert.ok(left>=0&&top>=0&&width>0&&height>0&&left+width<=w&&top+height<=h)
  }
 }
})

test('each Pal4 skill and tactical action has a distinct in-bounds illustration',()=>{
 const icons=[5500,...Object.entries(skills).filter(([,s])=>!s.item).map(([key,s])=>s.id??key)].map(skillIcon)
 const images=icons.map(html=>html.match(/data-sprite="([^"]+)"/)[1])
 assert.equal(new Set(images).size,70)
 for(const id of images){
  const [sheet,n]=id.split('-')
  const {left,top,width,height,w,h}=region(sheet,Number(n))
  assert.ok(left>=0&&top>=0&&width>0&&height>0&&left+width<=w&&top+height<=h)
 }
 assert.match(skillIcon(5504),/techniques-3"/)
 assert.match(skillIcon(5017),/spells-17"/)
 assert.throws(()=>skillIcon(9999))
})

test('heroes start with six exclusive techniques and no magic',()=>{
 const b=new Battle()
 for(const u of b.units.filter(v=>!v.enemy)){
  assert.equal(u.known.length,6)
  assert.equal(u.known.filter(k=>skills[k].school===5).length,6)
  assert.deepEqual(u.ranks,[0,0,0,0,0])
  assert.equal(u.spirit,3)
  assert.equal(u.memory.length,6)
  assert.deepEqual(u.bar,['move','hit',...u.memory])
  b.index=b.order.indexOf(u)
  for(const key of ['water','earth','shove','guard']){
   assert.ok(!remember(u,key))
   assert.ok(b.plan(key,u,u).error)
  }
  for(const t of texts){
   assert.ok(!u.bar.includes(t.key))
   assert.ok(!remember(u,t.key))
   assert.ok(study(b,u,t.key).error)
   assert.equal(b.books[t.key],4)
  }
  for(const s of entries)if(!s.eligibleHeroes.includes(u.model))assert.equal(remember(u,s.key),false)
 }
 b.index=0
 assert.ok(b.plan('stab',b.units[1],b.units[1]).error)
 assert.ok(b.plan('5009',b.units[1],b.units[1]).error)
 assert.ok(!b.units[2].memory.includes('arrow'))
})
test('schools cost independent points and only uncommitted ranks can be refunded',()=>{
 const b=new Battle(),u=b.actor,v=b.units[2]
 assert.equal(texts.length,30)
 for(let i=0;i<5;i++)assert.deepEqual(texts.filter(t=>t.school===i).map(t=>t.rank),[1,1,2,2,3,3])
 assert.ok(!changeRank(u,5,1)&&!changeRank(u,0,2)&&!changeRank(u,1,-1))
 for(const i of [0,1,2])assert.ok(changeRank(u,i,1))
 assert.ok(!changeRank(u,3,1))
 assert.ok(study(b,u,'5002').error)
 assert.ok(changeRank(u,1,-1)&&changeRank(u,0,1))
 assert.ok(study(b,u,'5002').equipped)
 assert.ok(!changeRank(u,0,-1))
 assert.equal(u.points,2)
 assert.ok(study(b,u,'5002').error)
 assert.equal(b.books['5002'],3)
 assert.equal(v.spirit,3)
 assert.ok(!v.known.includes('5002'))
 assert.ok(study(b,b.units[1],'5002').error)
 assert.ok(study(b,u,'stab').error)
 assert.ok(remember(u,'5002',false))
 assert.ok(!changeRank(u,0,-1))
 assert.ok(remember(u,'5002'))
 assert.equal(b.books['5002'],3)
 for(const v of b.units)v.bag=v.bag.filter(s=>s.key!=='book:ice')
 assert.ok(study(b,u,'ice').error)
 assert.ok(!u.known.includes('ice'))
})
test('a learned book is retained when memory is full and never bypasses preparation',()=>{
 const b=new Battle(),u=b.actor,v=b.units[1]
 u.capacity=u.memory.length
 assert.ok(changeRank(u,1,1))
 assert.equal(study(b,u,'fire').equipped,false)
 assert.ok(b.plan('fire',v,v).error)
 assert.ok(!u.bar.includes('fire'))
 assert.ok(allocate(u,4)&&remember(u,'fire'))
 assert.ok(!b.plan('fire',v,v).error)
 assert.equal(b.books.fire,3)
})
test('all 24 techniques and 4 × 30 spells execute via the same planning and payment path',()=>{
 let count=0
 for(const e of entries)for(const model of e.eligibleHeroes){
  const b=new Battle()
  b.index=b.units.findIndex(v=>v.model===model)
  const u=b.actor,v=b.units[1],friend=b.units.find(w=>!w.enemy&&w!==u),s=skills[e.key]
  Object.assign(u,{x:-1,z:0,ap:6})
  Object.assign(v,{x:.5,z:0})
  Object.assign(friend,{x:-2.5,z:0,hp:s.effect==='revive'?0:30})
  if(s.effect==='sword')u.status.sword=2
  if(e.kind==='Magic'){
   const t=texts.find(t=>t.key===e.key)
   for(let i=0;i<t.rank;i++)assert.ok(changeRank(u,t.school,1))
   assert.ok(study(b,u,e.key).equipped)
  }
  const target=s.type==='self'?u:s.type==='heal'?friend:v
  const plan=b.plan(e.key,target,target)
  assert.equal(plan.error,undefined,e.name+' '+model+' '+plan.error)
  assert.ok(plan.targets.includes(target))
  const cast=b.apply(e.key,target,target)
  assert.equal(cast.error,undefined)
  assert.equal(u.ap,6-s.ap);assert.equal(u.cooldowns[e.key],s.cooldown)
  assert.ok(b.units.every(a=>Number.isFinite(a.hp+a.armor+a.ward)))
  if(s.effect==='revive')assert.equal(friend.hp,40)
  if(s.effect==='escape')assert.equal(b.result,'撤离')
  count++
 }
 assert.equal(count,144)
})
test('AP bank, cooldown and memory removal do not reset an attack',()=>{
 const b=new Battle(),u=b.actor,v=b.units[1]
 b.end();assert.equal(b.actor.ap,4)
 while(b.actor!==u)b.end()
 assert.equal(u.ap,6)
 assert.equal(b.apply('5502',v,v).cost,3)
 remember(u,'5502',false);remember(u,'5502')
 assert.ok(b.plan('5502',v,v).error)
 b.end();while(b.actor!==u)b.end()
 assert.equal(u.ap,6)
 assert.equal(u.cooldowns['5502'],1)
 assert.ok(b.plan('5502',v,v).error)
})
test('craft, split, trade, equip and use update actual combat state',()=>{
 const b=new Battle(),u=b.actor,v=b.units[2]
 const s=u.bag.find(t=>t.key==='herb')
 assert.ok(!transfer(u,v,s,6));assert.equal(s.n,5)
 assert.ok(transfer(u,v,s,3));assert.equal(s.n,2)
 assert.ok(craft(u,'tonic'));assert.ok(!craft(u,'tonic'))
 const t=u.bag.find(x=>x.key==='tonic')
 assert.equal(t.n,4)
 assert.ok(!b.consume(u,t));u.hp-=40
 assert.ok(b.consume(u,t));assert.deepEqual([t.n,u.hp,u.ap],[3,110,3])
 const orig=u.capA
 assert.ok(wear(u,'coat',true));assert.ok(!wear(u,'coat',true))
 assert.equal(u.capA,orig+12);assert.ok(wear(u,'coat',false));assert.equal(u.capA,orig)
})
test('special requirements, escape and non-transferable cooldowns',()=>{
 const b=new Battle();b.index=6
 const u=b.actor,v=b.units[1]
 assert.ok(b.plan('5523',v,v).error)
 assert.ok(!b.apply('5522',u,u).error);assert.ok(u.status.sword)
 assert.ok(!b.apply('5523',v,v).error)
 b.index=2;b.gold=0
 assert.ok(b.plan('5510',v,v).error)
 assert.ok(!b.apply('5509',b.actor,b.actor).error);assert.equal(b.result,'撤离')
})

test('Qionghua stores actual tomes in bags and the coffer, only the selected reader learns',()=>{
 const g=new Battle({growth:'qionghua',chapter:true,explore:true})
 const [a,b]=g.units.filter(x=>!x.enemy)
 assert.equal(Object.values(g.books).reduce((n,t)=>n+t,0),5)
 assert.deepEqual(g.loot.bag.filter(x=>x.key.startsWith('book:')).map(x=>x.key),['book:5001','book:5019'])
 const ice=a.bag.find(x=>x.key==='book:ice')
 assert.equal(b.spirit,10)
 assert.equal(changeRank(b,0,1),false)
 g.explore=false
 assert.ok(study(g,b,'ice',a,ice).error)
 g.explore=true
 assert.equal(g.books.ice,1)
 assert.ok(transfer(a,b,ice,1))
 assert.ok(study(g,b,'ice',a,ice).error)
 assert.equal(g.books.ice,1)
 assert.ok(study(g,b,'ice',b,b.bag.find(x=>x.key==='book:ice')).equipped)
 assert.equal(g.books.ice,0)
 assert.equal(b.spirit,5)
 assert.ok(!a.known.includes('ice')&&b.known.includes('ice'))
 const rain=g.loot.bag.find(x=>x.key==='book:5001')
 assert.ok(transfer(g.loot,a,rain,1))
 assert.equal(g.books['5001'],1)
 assert.match(study(g,a,'5001').error,/水系尚差 5 点/)
 assert.equal(a.spirit,10)
 assert.ok(study(g,b,'5001',a,a.bag.find(x=>x.key==='book:5001')).equipped)
 assert.equal(g.books['5001'],0)
 assert.equal(b.spirit,0)
 assert.match(study(g,b,'fire').error,/还差 5 仙灵点/)
 assert.equal(g.books.fire,1)
})

test('original costs and prerequisites cover all five schools without cross-credit',()=>{
 for(let i=0;i<5;i++){
  const g=new Battle({growth:'qionghua',chapter:true,explore:true}),u=g.actor
  const series=entries.filter(e=>e.kind==='Magic'&&e.source.element===i).sort((a,b)=>a.id-b.id)
  u.spirit=36
  for(const e of series.slice(1))u.bag.push({key:'book:'+e.key,n:1})
  assert.match(study(g,u,series[2].key).error,/尚差 10 点/)
  if(series[2].source.parent)assert.match(study(g,u,series[2].key).error,/需先学会/)
  for(const e of series){
   const before=u.spirit
   assert.equal(study(g,u,e.key).error,undefined)
   assert.equal(u.spirit,before-e.source.points)
   assert.equal(g.books[e.key],0)
  }
  assert.equal(u.spirit,0)
 }
})
test('full memory still learns once, duplicate copies survive and elemental costs stay separate',()=>{
 const g=new Battle({growth:'qionghua',chapter:true,explore:true}),u=g.actor
 u.capacity=u.memory.length
 u.bag.push({key:'book:5001',n:1})
 u.bag.find(s=>s.key==='book:fire').n=2
 assert.equal(study(g,u,'fire').equipped,false)
 assert.equal(study(g,u,'fire').error,'已学会')
 assert.equal(g.books.fire,1)
 assert.equal(u.spirit,5)
 assert.ok(u.known.includes('fire')&&!u.bar.includes('fire'))
 assert.match(study(g,u,'5001').error,/水系尚差 5 点/)
})
