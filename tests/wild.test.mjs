import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {WildBattle,area,population,collect,inSight,recruits,rewardField} from '../src/opening/wild.mjs'
import {newJourney} from '../src/opening/cave.mjs'
import {fieldParty,commitParty} from '../src/opening/journey.mjs'
import {saveParty,loadParty,market,purchase,consignment,exchange,passGear,compareGear} from '../src/battle/expedition.mjs'
import {cell,S} from '../src/battle/battle.mjs'
const data=new URL('../docs/.local/p5-rules.json',import.meta.url)
const d=existsSync(data)&&JSON.parse(readFileSync(data))
const check=(name,fn)=>test(name,{skip:!d&&'python -B tools/p5_catalog.py'},fn)
const scene='M01/1',m=(i,x=i+1)=>({key:scene+'/foe'+i,x,y:0,z:1,monsterId:2501,xp:45+i,loot:[3131],gold:15,yaw:0})
function battle(j,foes,extra={}){
 const g=new WildBattle({ledger:area(j,scene),scene,origin:{x:0,y:0,z:0},allies:[{i:0,x:-2,y:0,z:0,yaw:0}],
  initiated:true,sight:()=>true,floor:()=>0,foes,...extra},j,d)
 return g
}
function party(){
 const j=newJourney()
 Object.assign(j,{team:[0,1],magic:[1,1],levels:{0:1,1:2},area:'Q02/Q02'})
 commitParty(fieldParty(d,j),j)
 return j
}
check('shared XP across four heroes, split, absence, return, late join and a legacy save',()=>{
 const j=party(),base=j.travel.teamXp
 const before=j.travel.heroes['103'].spirit
 assert.equal(base,54)
 const g=fieldParty(d,j)
 assert.ok(g.system.award('quest:a',{teamXp:900}))
 assert.ok(!g.system.award('quest:a',{teamXp:900}))
 assert.throws(()=>g.system.award('quest:b',{heroes:[{model:'101',xp:1},{model:'103',xp:2}]}))
 commitParty(g,j)
 assert.equal(j.travel.teamXp,base+900)
 j.team=[0]
 const lone=fieldParty(d,j)
 lone.system.award('quest:b',{teamXp:1000})
 commitParty(lone,j)
 assert.equal(j.travel.heroes['103'].xp,1954)
 assert.ok(j.travel.heroes['103'].spirit>before)
 const earned=j.travel.heroes['103'].spirit
 j.team=[0,1,2,3]
 const all=fieldParty(d,j)
 for(const u of all.units)assert.equal(u.xp,1954)
 assert.equal(all.units[1].spirit,earned)
 assert.equal(new Set(all.units.map(u=>u.level)).size,1)
 assert.equal(new Set(all.units.map(u=>u.bag)).size,4)
 const save=saveParty(all)
 const broken=structuredClone(save)
 broken.heroes['103'].xp=54
 assert.throws(()=>loadParty(all,broken))
 delete broken.teamXp
 broken.heroes['103'].spirit=before
 loadParty(all,broken)
 assert.equal(all.units[1].xp,1954)
 assert.equal(all.units[1].spirit,earned)
 assert.deepEqual(saveParty(all),save)
})
check('one fight, split pulls and retreat give the same bounded party XP; loot is not cloned',()=>{
 const j=party(),k=structuredClone(j)
 const all=[m(1),m(2),m(3)]
 const first=battle(j,all)
 for(const u of first.units.slice(1))u.hp=0
 first.check()
 assert.ok(first.settle(j));assert.ok(!first.settle(j))
 const g=battle(k,all)
 g.units[1].hp=0;g.units[2].hp=13
 assert.ok(g.withdraw());assert.ok(g.settle(k))
 assert.equal(area(k,scene).total,46)
 assert.equal(k.travel.heroes['103'].xp,100)
 const next=battle(k,all.slice(1))
 assert.equal(next.units[1].hp,13)
 for(const u of next.units.slice(1))u.hp=0
 next.check();assert.ok(next.settle(k))
 const ledger=area(k,'M01/1Y')
 assert.equal(ledger.total,141)
 assert.equal(k.travel.teamXp,j.travel.teamXp)
 assert.equal(k.travel.teamXp,54+141)
 assert.deepEqual(k.battles,[])
 assert.deepEqual(rewardField(next,ledger),[])
 const field=fieldParty(d,k)
 assert.ok(collect(field,ledger,m(1)))
 assert.ok(!collect(field,ledger,m(1)))
 commitParty(field,k)
 const copy=JSON.parse(JSON.stringify(k))
 assert.equal(area(copy,scene).total,141)
 assert.ok(!collect(fieldParty(d,copy),area(copy,scene),m(1)))
 assert.equal(k.travel.gold,15)
 assert.deepEqual(k.travel.treasury.materials,{3131:1})
})
check('defeat and combat-only summons never create XP or loot; spilled oil can burn out',()=>{
 const j=party(),g=battle(j,[m(1)])
 g.result='败北'
 assert.ok(!g.settle(j));assert.equal(area(j,scene).total,0)
 const oil={key:'barrel',x:0,z:0,kind:'oil',broken:true}
 area(j,scene).objects.barrel={...oil}
 const b=battle(j,[m(1),m(2)],{surfaces:[oil]})
 assert.equal(b.kind(oil),S.oil)
 b.paint('fire',[cell(0,0)])
 assert.equal(b.kind(oil),S.fire)
 b.units[2].summoner=1
 b.units[1].hp=b.units[2].hp=0;b.check();b.settle(j)
 assert.equal(area(j,scene).total,46)
 assert.ok(area(j,scene).objects.barrel.spent)
 assert.deepEqual(Object.keys(area(j,scene).dead),[m(1).key])
})
test('alert cone respects height, visibility and linked patrol distance',()=>{
 const a=m(0),clear=()=>true
 assert.ok(inSight(a,{...a,z:5},clear))
 assert.ok(!inSight(a,{...a,z:-3},clear))
 assert.ok(!inSight(a,{...a,z:3,y:4},clear))
 assert.ok(!inSight(a,{...a,z:2},()=>false))
 assert.deepEqual(recruits(a,[a,m(1),m(9)],clear),[a,m(1)])
})
check('a real opening wild encounter can be won through planned actions',()=>{
 const j=newJourney(),g=battle(j,[m(1)])
 for(let turn=0;turn<100&&!g.result;turn++){
  const a=g.actor.ap&&g.decide()
  if(!a)g.end()
  else assert.ok(!g.apply(a.key,a.p,a.target).error)
 }
 assert.equal(g.result,'胜利')
 assert.ok(g.settle(j))
 assert.equal(j.travel.teamXp,46)
})
check('merchandise keeps instance identity and money through resale and repurchase',()=>{
 const j=party();j.area='Q03/Q03S'
 const g=fieldParty(d,j),[a,b]=g.units
 g.gold=50000
 const row=market(g).find(r=>r.kind===0&&d.gear[r.id].limits[a.model]>0&&d.gear[r.id].limits[b.model]>0)
 assert.ok(row)
 purchase(g,a,0,row.id)
 assert.ok(compareGear(g,a,row.id).includes('对比'))
 const uid=a.gear.at(-1).uid
 assert.ok(passGear(g,a,b,a.bag.find(s=>s.key==='gear:'+uid)))
 const gold=g.gold
 exchange(g,b,consignment(g,b).find(r=>r.gear?.uid===uid))
 assert.ok(g.gold>gold)
 commitParty(g,j)
 const restored=fieldParty(d,j),u=restored.units[1],item=consignment(restored,u,true)[0]
 exchange(restored,u,item,true)
 assert.equal(restored.gold,gold);assert.equal(u.gear.at(-1).uid,uid)
 assert.throws(()=>exchange(restored,u,item,true))
})
check('region variants share stable placements and exclude quest actors',()=>{
 const m=name=>({name,model:'401',position:[1,0,1],yaw:0})
 const s={monsters:{a:m('a'),b:m('b')}}
 const catalog=population({scenes:{'M01/1':s,'M01/1Y':{...s,npcs:[{name:'a'}]}}},d)
 assert.equal(catalog.maps[scene].length,1)
 assert.equal(catalog.maps[scene][0].key,'M01/1/b')
 assert.equal(catalog.budgets.M01.xp,catalog.maps[scene][0].xp)
})
