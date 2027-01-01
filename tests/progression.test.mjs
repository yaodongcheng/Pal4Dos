import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {Progression,projectStats} from '../src/battle/progression.mjs'
import {texts,assignSpirit} from '../src/battle/party.mjs'

const path=new URL('../docs/.local/progression.json',import.meta.url)
const db=existsSync(path)?JSON.parse(readFileSync(path)):null
const local=(name,fn)=>test(name,{skip:db?false:'先运行 python -B tools/build_progression.py'},fn)
const models=['101','103','106','105']
const start=(level=1,spirit=0,trained=false)=>new Progression(db,models.map(model=>({model,level,spirit,trained})))

local('reserved points affect the projected school, survive restore and cannot inflate a teaching grant',()=>{
 const g=start(10,5),u=g.hero('101')
 const base=g.panel('101').stats.water.value
 assert.ok(assignSpirit(g,u,0,1))
 assert.equal(g.panel('101').stats.water.value,base+2)
 g.award('intro',{heroes:[{model:'101',spiritFloor:5}]})
 const fresh=Progression.restore(db,g.save())
 assert.deepEqual(fresh.panel('101').allocated,[1,0,0,0,0])
 assert.equal(fresh.hero('101').spirit,4)
 const corrupt=g.save()
 corrupt.heroes[0].reservedSpirit[0]=37
 assert.throws(()=>Progression.restore(db,corrupt))
})

test('growth, teaching and replay are testable without local game assets',()=>{
 const model='101'
 const levels=[null,...Array.from({length:99},(_,i)=>({xp:(i+1)*10,base:{hp:20+i,mp:10,wu:10+i}}))]
 const data={heroes:{[model]:{levels,name:'测试'}},gear:{},arts:{}}
 const g=new Progression(data,[{model,level:1,spirit:0}])
 const event={heroes:[{model,spiritFloor:5}],books:[{id:5000,n:1}]}
 g.award('before',{heroes:[{model,xp:10}]})
 assert.equal(g.hero(model).spirit,0)
 g.award('lesson',event)
 g.read(model,5000)
 const h=Progression.restore(data,g.save())
 assert.equal(h.award('lesson',event),false)
 h.award('after',{heroes:[{model,xp:30}]})
 assert.equal(h.hero(model).spirit,3)
 assert.equal(h.panel(model).level,5)
 assert.equal(h.panel(model).insight,1)
 assert.equal(h.panel(model).stats.wu.value,14)
 assert.equal(h.panel(model).stats.water.value,13)
 assert.equal(h.books.ice,0)
 const broken=h.save()
 broken.heroes[0].known=['arrow']
 assert.throws(()=>Progression.restore(data,broken))
})

test('same-group effects take strongest per sign, cap modifiers and round once',()=>{
 const p=(...effects)=>projectStats({wu:110},[{stats:{wu:45}},{stats:{wu:10}}],[0,0,0,0,0],
  effects.map(([group,wu])=>({group,percent:{wu}}))).wu
 assert.equal(p().value,165)
 assert.equal(p(['up',20]).value,198)
 assert.equal(p(['up',20],['up',35],['up',-25]).value,182)
 assert.equal(p(['a',35],['b',60]).rate,75)
 assert.equal(p(['a',-100]).rate,-50)
})

local('396 projections follow original bounds through the shared 98/99 threshold',()=>{
 const fixtures=[[705,59,110,77,101,100,68],[607,73,39,66,133,74,79],
  [552,201,52,62,74,82,101],[631,87,81,83,112,86,85]]
 const game=start()
 for(const [i,model] of models.entries()){
  const rows=db.heroes[model].levels,u=game.hero(model)
  for(let l=1;l<=99;l++){
   const panel=game.panel(model)
   assert.equal(panel.level,l)
   assert.equal(panel.insight,Math.min(12,Math.floor(l/5)))
   assert.equal(panel.stats.hp.value,rows[l].base.hp)
   if(l===10)assert.deepEqual(Object.values(panel.stats).slice(0,7).map(s=>s.value),fixtures[i])
   if(l<99){
    game.award(model+' near '+l,{heroes:[{model,xp:rows[l].xp-1-u.xp}]})
    assert.equal(game.panel(model).level,l)
    game.award(model+' reach '+l,{heroes:[{model,xp:1}]})
    assert.deepEqual(game.panel(model).stats,panel.next)
   }
  }
  assert.equal(game.panel(model).nextXp,null)
  assert.equal(u.xp,4463606)
  assert.equal(u.spirit,0)
  game.award(model+' cap',{heroes:[{model,xp:1000}]})
  assert.equal(u.xp,4463606)
 }
})

local('tutorial floor, catch-up, cross-bag learning and reward replay survive JSON',()=>{
 const game=start(1,3),first=game.hero('101'),other=game.hero('103')
 const lesson={heroes:[{model:'101',spiritFloor:5},{model:'103',spirit:7,spiritFloor:5}],books:[{id:5000,n:1}]}
 game.award('teach',lesson)
 assert.deepEqual([first.spirit,other.spirit],[5,10])
 assert.deepEqual(other.known,[])
 assert.equal(game.read('103',5000).equipped,true)
 assert.equal(game.panel('103').stats.water.learned,13)
 assert.equal(game.panel('101').stats.water.learned,0)
 assert.equal(other.spirit,5)
 assert.equal(game.books.ice,0)
 const jump={heroes:[{model:'103',minLevel:30}]}
 game.award('jump',jump)
 game.award('lower',{heroes:[{model:'103',minLevel:10}]})
 assert.equal(other.spirit,34)
 assert.equal(other.hp,170)
 const snapshot=game.save(),restored=Progression.restore(db,JSON.parse(JSON.stringify(snapshot)))
 assert.equal(restored.award('teach',lesson),false)
 assert.equal(restored.award('jump',jump),false)
 assert.deepEqual(restored.save(),snapshot)
 restored.award('next',{heroes:[{model:'103',minLevel:31}]})
 assert.equal(restored.hero('103').spirit,35)
})

local('all 30 original books use the shared study checks, no capacity gate',()=>{
 const g=start(60,180,true)
 g.award('library',{books:texts.map(t=>({id:t.id,n:1}))})
 const before=g.save()
 assert.ok(g.read('101',5004).error)
 assert.deepEqual(g.save(),before)
 for(const t of texts.toSorted((a,b)=>a.id-b.id))assert.equal(g.read('101',t.id).equipped,true)
 assert.equal(g.hero('101').spirit,0)
 assert.deepEqual(g.panel('101').spent,[36,36,36,36,36])
 assert.deepEqual(Progression.restore(db,g.save()).save(),g.save())
})

local('equipment validates instance, level, owner, replaces by slot and never revives',()=>{
 const g=start(10),model='101',u=g.hero(model)
 g.award('chest',{heroes:[{model,gear:[3501,3503,3595,3526].map(id=>({uid:'i'+id,id}))}]})
 for(const k of [3595,3526,3505])assert.throws(()=>g.equip(model,'i'+k))
 g.equip(model,'i3501')
 g.equip(model,'i3503')
 assert.equal(g.panel(model).stats.wu.value,140)
 assert.equal(g.panel(model,{effects:[{group:'武',percent:{wu:20}}]}).stats.wu.value,168)
 assert.equal(Progression.restore(db,g.save()).panel(model).stats.wu.value,140)
 u.hp=0
 g.award('advance',{heroes:[{model,minLevel:30}]})
 g.equip(model,'i3595')
 assert.equal(u.hp,0)
 u.hp=g.panel(model).stats.hp.value
 g.equip(model,'i3595',false)
 assert.equal(u.hp,2385)
 g.equip(model,'i3595')
 assert.equal(u.hp,2385)
})

local('script-only arts require ownership and permission, status and props gate use independently',()=>{
 const g=start(7),find=(model,id,opts)=>g.panel(model,opts).arts.find(a=>a.id===id)
 assert.equal(find('101',5500).ready,false)
 assert.equal(find('101',5501).known,true)
 assert.equal(find('101',5501).ready,false)
 assert.equal(find('101',5501,{activeProps:[3103]}).ready,true)
 assert.equal(find('101',5502,{activeProps:[3106]}).ready,false)
 g.award('unlock',{heroes:[{model:'101',stunts:[5502]},{model:'105',minLevel:53}]})
 assert.equal(find('101',5502,{activeProps:[3106]}).ready,true)
 assert.equal(find('105',5524).ready,false)
 assert.equal(find('105',5524,{statuses:[7445]}).ready,true)
 assert.equal(find('101',5506).known,false)
})

local('invalid party member, duplicated gear, bad book or negative XP leave no partial settlement',()=>{
 const g=start(),before=g.save(),chest={model:'101',xp:54,gear:[{uid:'a',id:3501}]}
 for(const bad of [{model:'105',stunts:[5502]},{model:'103',xp:-1},chest,{model:'103',gear:chest.gear},{model:'101'}])
  assert.throws(()=>g.award('x',{heroes:[chest,bad],books:[{id:5000,n:1}]}))
 assert.throws(()=>g.award('x',{heroes:[chest],books:[{id:5501,n:1}]}))
 assert.deepEqual(g.save(),before)
 assert.ok(g.award('x',{heroes:[chest]}))
})
