import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const local=new URL('../docs/.local/',import.meta.url)
const ready=['P4-ROUTES.json','P4-REFERENCE.json'].every(file=>existsSync(new URL(file,local)))
const check=(name,fn)=>test(name,{skip:ready?false:'Build P4.1 and P4.2 with the local database first'},fn)
let data
function sample(){
 if(!data){
  execFileSync(process.execPath,[fileURLToPath(new URL('../tools/p4_skills.mjs',import.meta.url)),'1','11','36','55','60','99'])
  data=JSON.parse(readFileSync(new URL('P4-SAMPLE.json',local)))
 }
 return data
}
function action(model,id,route=1,level=55){
 return sample().results[level].profiles[route][model].actions[id]
}
function probe(model,id,scene=0,route=1){
 return sample().dict[action(model,id,route).tests[scene]]
}
check('P4.3 reproduces route ownership, including late joins and an alternate school',()=>{
 const d=sample()
 assert.equal(Object.keys(d.meta).length,55)
 assert.deepEqual(Object.keys(d.results[1].profiles[0]),['101'])
 assert.equal(action(101,5011,2),undefined)
 assert.ok(action(101,5011,3))
 assert.equal(action(101,5017,3),undefined)
 assert.equal(action(105,5523,1,36),undefined)
 const success=new Set()
 for(const row of d.results.filter(Boolean))for(const p of row.profiles)for(const u of Object.values(p)){
  for(const [id,a] of Object.entries(u.actions)){
   assert.equal(a.tests.length,8)
   for(const key of a.tests){
    const x=d.dict[key]
    if(x.error)continue
    success.add(id)
    assert.ok(x.ap>0&&x.ap<=6)
    assert.ok(x.qi>=0&&x.qi<=100)
    assert.ok(x.mp>=0&&x.mp<=u.stats.mp)
   }
  }
 }
 assert.equal(success.size,55)
})
check('P4.3 volleys and prerequisite chains consume once, and geometry changes totals',()=>{
 const v=probe(101,5504),s=probe(105,5523,1)
 assert.deepEqual([v.ap,v.qi,v.cut,v.damage],[3,40,20,1943])
 assert.deepEqual([s.ap,s.qi,s.cut,s.damage],[4,70,66,4008])
 assert.equal(probe(101,5506,1).hit,1)
 assert.equal(probe(101,5506,2).damage,3*probe(101,5506,1).damage)
 assert.equal(probe(103,5512,7).error,'距离过远')
 assert.equal(probe(103,5509,6).error,'本场不可撤离')
})
check('P4.3 separates conduction, ground contact, resolve, crowd control and friendly damage',()=>{
 const dry=probe(101,5012),wet=probe(101,5012,3),low=probe(101,5012,4)
 assert.deepEqual([dry.damage,wet.damage,wet.hit,wet.cut,wet.tick],[945,1701,3,12,480])
 assert.equal(wet.tags,undefined)
 assert.deepEqual(low.tags,['敌·麻痹'])
 assert.equal(low.cut,10)
 assert.ok(probe(106,5000,4).tags.includes('敌·冻结'))
 const close=probe(101,5011,1,3),far=probe(101,5011,7,3)
 assert.equal(close.damage,far.damage)
 assert.equal(close.collateral,879)
 assert.equal(far.collateral,undefined)
})
check('P4.3 records actual healing, consumables, retaliation and three-turn resource transitions',()=>{
 const group=probe(106,5513)
 assert.deepEqual([group.heal,group.gold,group.qi],[4692,10,5])
 assert.equal(probe(106,5002).taken,undefined)
 assert.equal(probe(105,5522).counter,540)
 assert.ok(probe(105,5520).taken<0)
 const steps=sample().dict[action(101,5504).turns]
 assert.deepEqual(steps.map(s=>s[3]),[20,30,40])
 assert.deepEqual(steps.map(s=>!s[0]),[false,false,true])
 assert.equal(steps[2][6],10)
})
