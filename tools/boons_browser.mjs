import assert from 'node:assert/strict'
import {launchArenaBrowser} from './enemy_arena_launch.mjs'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
const browser=await launchArenaBrowser()
const dir='docs/.local/buff-updated'
mkdirSync(dir,{recursive:true})
try{
 const p=await browser.newPage({viewport:{width:1000,height:660},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,220)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
 p.setDefaultTimeout(90000)
 const wait=fn=>p.waitForFunction(fn)
 await p.goto(pathToFileURL('dist/Pal4Dos.html').href)
 await wait(()=>window.battleView)
 await p.click('#playStory');await p.click('#BtnNewGame');await p.click('#omit')
 if(await p.evaluate(()=>battleView.game.explore))await p.keyboard.press('Space')
 await wait(()=>!battleView.state.entering&&battleView.dialogue.motions.length===0)
 const info=()=>p.evaluate(()=>{
  const {game:g,actors}=battleView
  const u=g.actor
  return [u.name,u.ap,u.armor,u.capA,u.status,Object.keys(actors[u.id].blades||{}),Array.from(document.querySelectorAll('#party .active .badge'),b=>b.title),Array.from(document.querySelectorAll('#skills [data-key]'),b=>[b.dataset.key,b.getAttribute('aria-disabled')]),g.plan('5524',g.units[10],g.units[10]).error]
 })
 await p.evaluate(()=>{document.querySelector('#help').click();document.querySelector('#pace').click();document.querySelector('#pace').click();document.querySelector('#close').click()})
 const locked=()=>p.evaluate(()=>['5523','5524'].map(k=>document.querySelector('#skills [data-key="'+k+'"]').getAttribute('aria-disabled')))
 assert.deepEqual(await locked(),['true','true'])
 for(const k of ['5520','5522']){
  await p.click('#skills [data-key="'+k+'"]')
  await wait(()=>battleView.casting?.ready&&battleView.casting.aiming)
  const pos=await p.evaluate(()=>battleView.project(battleView.spot(battleView.game.actor,.7)))
  await p.mouse.click(pos.x,pos.y)
  await wait(()=>battleView.state.busy&&battleView.casting?.elapsed>=3.51)
  console.log(k,'active',JSON.stringify(await p.evaluate(()=>battleView.casting)))
  await p.screenshot({path:dir+'/'+k+'-active.jpg',quality:88})
  await wait(()=>!battleView.state.busy&&!battleView.casting)
  await p.mouse.move(5,15)
  await wait(()=>battleView.actors[6].blades?.block?.group.visible)
  await p.waitForTimeout(800)
  const state=await info()
  assert.equal(state[4].block,2)
  assert.equal(state[2],state[3])
  if(k==='5522'){
   assert.equal(state[4].sword,2)
   assert.deepEqual(state[5],['block','sword'])
   assert.equal(state[6].length,2)
  }
  await p.screenshot({path:dir+'/'+k+'-after.jpg',quality:88})
 }
 await p.click('#end')
 await wait(()=>battleView.game.actor.id===10)
 await wait(()=>battleView.game.units[6].swordRound===battleView.game.round)
 const events=await p.evaluate(()=>battleView.game.events)
 assert.ok(events.some(e=>e.block)&&events.some(e=>e.counterFrom===6))
 console.log('reaction',events)
 await p.screenshot({path:dir+'/counter.jpg',quality:88})
 await wait(()=>battleView.game.actor.id===6&&!battleView.state.busy)
 assert.deepEqual((await info())[4],{sword:1})
 assert.deepEqual(await locked(),['false','false'])
 await p.screenshot({path:dir+'/next.jpg',quality:88})
 const follow=await p.evaluate(async()=>{
  const {actors,game:g}=battleView,a=actors[6],b=a.blades.sword
  const {aura}=await import(window.localBattle['aura.mjs'])
  const {snapshot,restoreSnapshot}=await import(window.localBattle['battle-save.mjs'])
  const save=snapshot(g),start=a.group.position.clone()
  a.group.position.x+=1.2
  aura(a,.1,12)
  const moved=b.group.position.distanceTo(a.group.position)
  a.group.position.copy(start)
  delete a.unit.status.sword
  for(let i=0;i<6;i++)aura(a,.1,13+i*.1)
  const clean=!b.group.parent&&!a.blades.sword
  restoreSnapshot(g,save,()=>{})
  aura(a,.1,14)
  return [moved,clean,a.unit.status.sword,a.blades.sword.group.visible]
 })
 assert.deepEqual(follow,[0,true,1,true])
 assert.deepEqual(errors,[])
 console.log('movement, expiry, save and restore',follow)
}finally{await browser.close()}
