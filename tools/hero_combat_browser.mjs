import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {launchArenaBrowser} from './enemy_arena_launch.mjs'

const out=fileURLToPath(new URL('../docs/.local/hero-combat/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await launchArenaBrowser()
const timeout=setTimeout(()=>{console.error('Browser stalled');browser.close().finally(()=>process.exit(1))},240000)
try{
 const p=await browser.newPage({viewport:{width:1020,height:680},offline:true})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,180))})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
 const shot=name=>p.screenshot({path:out+name+'.jpg',quality:93})
 const wait=fn=>p.waitForFunction(fn,null,{timeout:160000})
 console.log('load')
 await p.goto(new URL('../dist/Pal4Dos.html',import.meta.url).href,{timeout:120000})
 await wait(()=>window.battleView)
 console.log('battleView ready')
 await p.click('#playStory')
 await p.evaluate(()=>{
  document.querySelector('#BtnLoadGame').click()
  document.querySelectorAll('#chapters button')[3].click()
 })
 console.log('chapter')
 await p.click('#omit',{timeout:60000})
 await wait(()=>!battleView.state.entering&&!battleView.game.explore)

 console.log('enter')
 await p.evaluate(()=>{document.querySelector('#help').click();document.querySelector('#pace').click();document.querySelector('#pace').click();document.querySelector('#close').click()})
 // Real UI shot, log increment losses independently of frame sampling speed.
 const expected=await p.evaluate(()=>{
  const {game:g,actors}=battleView
  const v=g.units[3],u=g.actor
  if(u.model!=='101'||g.stage!==2)throw Error('Wrong chapter')
  for(const [id,x,z] of [[0,-3,0],[3,2,0],[5,4,-3]]){
   Object.assign(g.units[id],{x,z});actors[id].place(g.units[id])
  }
  const plan=g.plan('5504',v,v)
  if(plan.error)throw Error(plan.error)
  const lose=g.lose.bind(g)
  window.volley=[]
  g.lose=(unit,n,...args)=>{
   if(unit===v)window.volley.push(n)
   return lose(unit,n,...args)
  }
  return [plan.hits[v.id]??plan.damage,u.ap]
 })
 await p.click('#skills [data-key="5504"]',{timeout:90000})
 await wait(()=>battleView.casting?.ready&&battleView.casting.aiming)
 const pos=await p.evaluate(()=>battleView.project(battleView.spot(battleView.game.units[3],.8)))
 console.log('aiming',pos,expected)
 await p.mouse.move(pos.x,pos.y)
 await p.mouse.click(pos.x,pos.y)
 await wait(()=>window.volley.length>=1)
 await wait(()=>!battleView.state.busy)
 const result=await p.evaluate(()=>[window.volley,battleView.game.actor.ap])
 console.log('volley',result)
 assert.equal(result[0].length,5)
 assert.equal(result[0].reduce((a,b)=>a+b,0),expected[0])
 assert.equal(result[1],expected[1]-3)
 // Set up spell visuals on the real party without granting spellbooks.
 const state=await p.evaluate(async()=>{
  const {game:g,actors}=battleView
  const {aura}=await import(window.localBattle['aura.mjs'])
  const rows=[]
  for(const [id,x,z,key] of [[0,-3,0,'rage'],[2,-2,-2.6,'spellGuard'],[4,-4,2,'inspire'],[6,-1,2.8,'wall'],[3,2,0,'absorb'],[5,4,-3,'sleep']]){
   const u=g.units[id],a=actors[id]
   Object.assign(u,{x,z,status:{[key]:2}})
   a.place(u);aura(a,.05,1)
   if(!a.aura?.key.includes(key))throw Error('missing '+key)
   rows.push([u.name,key])
  }
  return rows
 })
 // Refresh the actual HUD after test-only state injection.
 const syncHUD=async()=>{
  await p.mouse.move(512,72)
  await p.keyboard.press('i')
  await p.keyboard.press('Escape')
  await wait(()=>document.getElementById('veil').hidden)
 }
 await syncHUD()
 await p.waitForTimeout(950)
 await shot('forms')
 console.log(state)
 // Separate fixture to check the six control effects on moving skeletons.
 await p.evaluate(async()=>{
  const {game:g,actors}=battleView
  const {aura}=await import(window.localBattle['aura.mjs'])
  for(const [id,key] of [[0,'bind'],[2,'seal'],[4,'forbid'],[6,'sleep'],[3,'mad'],[5,'confuse']]){
   g.units[id].status={[key]:1}
   const a=actors[id]
   aura(a,.05,1)
   if(!a.aura?.key.includes(key))throw Error('missing '+key)
  }
 })
 await p.waitForTimeout(950)
 await syncHUD()
 await wait(()=>document.querySelector('#party .badge[title^="定 "]'))
 await shot('controls')
 // Take one throw from the trial coffer for this inventory fixture. Verify
 // that cancelling aim costs nothing and landing spends stock and AP once.
 await p.evaluate(()=>{
  const g=battleView.game,u=g.actor
  for(const v of g.units)v.status={}
  const i=g.loot.bag.findIndex(t=>t.key==='3082')
  if(i===-1)throw Error('missing trial supply')
  u.bag.push(...g.loot.bag.splice(i,1))
  u.ap=3
 })
 for(const cancel of [true,false]){
  await p.keyboard.press('i')
  await p.locator('[data-do^="item/"][data-tip^="丧门钉"]').click({timeout:20000})
  await wait(()=>battleView.state.selected==='item3082')
  if(cancel){
   await p.keyboard.press('Escape')
   await wait(()=>battleView.state.selected==='move')
   assert.equal(await p.evaluate(()=>battleView.game.actor.ap),3)
  }
 }
 const aim=await p.evaluate(()=>battleView.project(battleView.spot(battleView.game.units[3],.8)))
 await p.mouse.click(aim.x,aim.y)
 await wait(()=>!battleView.state.busy&&battleView.game.units[3].status.jinx)
 assert.deepEqual(await p.evaluate(()=>{
  const u=battleView.game.actor
  return [u.ap,u.bag.some(t=>t.key==='3082'),u.known.includes('item3082')]
 }),[2,false,false])
 console.log('throw, cancellation, stock and AP OK')
 assert.deepEqual(errors,[])
}catch(e){
 console.error(e.message.slice(0,250))
 console.log(await browser.contexts()[0]?.pages()[0]?.evaluate(()=>[window.battleView?.state,window.battleView?.casting,document.querySelector('#fieldNote')?.innerText]))
 throw e
}finally{clearTimeout(timeout);await browser.close()}
