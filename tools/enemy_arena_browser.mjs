import {launchArenaBrowser} from './enemy_arena_launch.mjs'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {monsters} from '../src/battle/enemy-data.mjs'
import {artKey,artsFor,enemySkills} from '../src/battle/enemy-arts.mjs'
const out=fileURLToPath(new URL('../docs/.local/arena/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await launchArenaBrowser()
const p=await browser.newPage({viewport:{width:1420,height:850},offline:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,240))})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,240));console.error(errors.at(-1))}})
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
const shot=async n=>{await p.screenshot({path:out+n+'.jpg',quality:90});console.log(n)}
const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:45000})
const click=q=>p.locator(q).first().click({timeout:15000})
const labelsClear=async()=>wait(()=>{
 const boxes=[...document.querySelectorAll('#labels>div')].map(e=>e.getBoundingClientRect())
 return boxes.every((a,i)=>boxes.slice(i+1).every(b=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top))
})
const done=async()=>{
 await wait(()=>arena.state.commits===1&&!arena.state.playing)
 const state=await p.evaluate(()=>arena.state)
 assert.ok(state.effectCount>=1)
}
try{
 console.log('opening file')
 await p.goto(new URL('../dist/EnemyArena.html',import.meta.url).href,{timeout:95000})
 await wait(()=>window.arena||document.querySelector('#notice').textContent.includes('错误'))
 assert.equal(await p.locator('#roster button').count(),126)
 assert.equal(await p.locator('#info .art').getAttribute('data-sprite'),'spells-0')
 await shot('ready')
 await p.selectOption('#speed','2')
 await p.selectOption('#ground','water')
 await wait(()=>arena.current?.plan.contacts.some(c=>c.changes.includes('冻结')))
 await click('#aim');await wait(()=>arena.state.cast?.ready)
 await shot('charge')
 await click('#aim');await wait(()=>!arena.state.cast)
 assert.equal(await p.evaluate(()=>arena.state.commits),0)
 await click('#go');await done();await shot('freeze')
 assert.ok(await p.evaluate(()=>arena.current.target.elements.states.some(s=>s.id==='frozen')))
 await click('#reset');await wait(()=>arena.current&&!arena.state.commits)
 await p.selectOption('#ground','dry')
 await click('#sound')
 const choose=async(id,key)=>{
  await p.fill('#query',String(id))
  await click('[data-id="'+id+'"]')
  await wait(id=>arena.current?.caster.monsterId===id,id)
  await click('[data-key="'+key+'"]')
  await wait(key=>arena.current?.key===key,key)
 }
 await choose(2579,'hit')
 await click('#go');await done()
 await p.setViewportSize({width:1104,height:720});await shot('basic')
 for(const [key,s] of Object.entries(enemySkills).filter(([,s])=>s.summon||s.forms).slice().sort((a,b)=>a[1].source-b[1].source)){
  if(s.forms&&s.source!==Object.values(enemySkills).find(s=>s.forms).source)continue
  const id=Number(Object.keys(monsters).find(id=>artsFor(id).includes(key)))
  await choose(id,key);await click('#go');await done()
  const result=await p.evaluate(()=>[arena.current.caster.monsterId,arena.actors.length,arena.current.game.units.length])
  if(s.forms)assert.notEqual(result[0],id)
  if(s.summon)assert.ok(result[1]>2&&result[1]===result[2])
  await labelsClear();await shot('special-'+s.source)
 }
 for(const [id,art] of [[2538,15046],[2718,15045]]){
  await choose(id,artKey(art))
  await click('#aim');await wait(()=>arena.state.cast?.ready)
  await click('#go');await done();await labelsClear();await shot('mesh-'+id)
 }
 await choose(2580,artKey(5702))
 await p.setViewportSize({width:390,height:844})
 await shot('mobile')
 await click('#wide');await click('#wide')
 await p.fill('#query','')
 await click('[data-filter="gap"]')
 assert.ok(await p.locator('#roster button').count()>0)
 await click('[data-filter="basic"]')
 assert.equal(await p.locator('#roster button').count(),8)
 await click('#cycle')
 await wait(()=>arena.current?.key==='hit'&&arena.state.commits===1)
 await click('#cycle')
 await wait(()=>!arena.state.playing)
 assert.deepEqual(errors,[])
 console.log('Arena smoke passed')
}catch(e){console.log('failed',e.message.slice(0,450));throw e}finally{await browser.close()}
