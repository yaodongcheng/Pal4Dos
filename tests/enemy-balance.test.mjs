import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {Campaign} from '../src/battle/tactics.mjs'
import {Battle,skills} from '../src/battle/battle.mjs'
import {snapshot,restoreSnapshot} from '../src/battle/battle-save.mjs'
import {enemyProfile} from '../src/battle/enemy-balance.mjs'

const file=new URL('../docs/.local/progression.json',import.meta.url)
const data=existsSync(file)?JSON.parse(readFileSync(file)):null
const check=(name,fn)=>test(name,{skip:data?.foes?false:'python -B tools/build_progression.py'},fn)
test('numeric tiers preserve independent fields and never mutate the source',()=>{
 const base=Object.freeze({hp:100,wu:35,ling:56,defense:22,mp:17,water:50})
 const record={level:11,base}
 const p=enemyProfile(2509,record)
 assert.equal(p.tier,'elite')
 assert.equal(p.resolve,65)
 assert.equal(p.base.water,50)
 assert.equal(p.base.defense,22)
 assert.deepEqual(enemyProfile(2579,record).base,base)
 assert.equal(enemyProfile(2599,record).base.hp,100)
 assert.equal(enemyProfile(2598,record,'p3').base.hp,19000)
 assert.equal(enemyProfile(2598,record,'source').base.hp,100)
 assert.throws(()=>enemyProfile(2509,record,'unknown'))
})
check('all extracted enemies have a stable budget and retain original defenses and resistances',()=>{
 const tiers={}
 for(const [id,m] of Object.entries(data.foes)){
  const original=structuredClone(m)
  const {tier,base}=enemyProfile(id,m)
  tiers[tier]=(tiers[tier]||0)+1
  for(const [k,v] of Object.entries(base)){
   if(['hp','wu','ling'].includes(k))assert.ok(Number.isFinite(v)&&v>=0,id+' '+k)
   else assert.equal(v,m.base[k])
  }
  assert.ok(base.hp>0)
  assert.deepEqual(m,original)
 }
 assert.deepEqual(tiers,{normal:84,elite:15,boss:22,script:5})
})
function create(balance){
 const system=new Campaign(data,{level:55,trial:true,balance})
 const g=new Battle({chapter:true,growth:'qionghua',explore:true,system})
 g.start(1,true)
 return g
}
check('P3 save keeps damage fraction on upgrade, no second scaling on load or refresh',()=>{
 const old=create('p3'),g=create()
 assert.equal(old.units[1].max,19000)
 old.units[1].hp=9500
 restoreSnapshot(g,snapshot(old))
 const boss=g.units[1]
 assert.equal(boss.max,33500)
 assert.equal(boss.hp,16750)
 g.system.refresh(boss)
 restoreSnapshot(g,snapshot(g))
 assert.equal(g.units[1].hp,16750)
 g.units[1].hp=0
 restoreSnapshot(old,snapshot(g))
 assert.equal(old.units[1].hp,0)
})
check('summoned frogs cannot summon recursively or act on arrival',()=>{
 const system=new Campaign(data,{level:20})
 const g=new Battle({system,roster:[['101','云天河',-3,0,1,0,0,'近击','hit'],{monsterId:2701,x:1,z:0}],chapter:true,explore:true})
 g.explore=false;g.index=1;g.stage=3;g.base.fill(1);g.cask=null
 const caster=g.actor
 assert.equal(g.apply('enemy5840',caster,caster).error,undefined)
 const child=g.units[2]
 assert.equal(child.summoner,caster.id)
 assert.equal(child.arrivalRound,1)
 assert.deepEqual(g.summonSites(child,skills.enemy5840),[])
 assert.deepEqual(g.summonSites(caster,skills.enemy5840),[])
 g.end()
 assert.equal(g.round,2)
 assert.ok(g.order.includes(child))
})
