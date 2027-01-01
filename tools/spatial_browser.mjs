import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {launchArenaBrowser} from './enemy_arena_launch.mjs'

const out=fileURLToPath(new URL('../docs/.local/spatial/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await launchArenaBrowser()
try{
 const p=await browser.newPage({viewport:{width:1180,height:740},offline:true})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,180))})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
 const shot=name=>p.screenshot({path:out+name+'.jpg',quality:93})
 const wait=fn=>p.waitForFunction(fn,null,{timeout:100000})
 await p.goto(new URL('../dist/Pal4Dos.html',import.meta.url).href,{timeout:120000})
 await wait(()=>window.battleView)
 await p.click('#playStory')
 await p.evaluate(()=>{
  document.querySelector('#BtnLoadGame').click()
  document.querySelectorAll('#chapters button')[3].click()
 })
 await p.click('#omit',{timeout:60000})
 await wait(()=>!battleView.state.entering&&!battleView.game.explore)
 // Reposition the two actual M19 opponents to exercise depth and pass-through.
 const before=await p.evaluate(()=>{
  const {game:g,actors}=battleView
  if(g.stage!==2||g.actor.model!=='101')throw Error('unexpected chapter '+g.stage)
  for(const [id,x] of [[0,-4],[3,0],[5,5]]){
   Object.assign(g.units[id],{x,z:0})
   actors[id].place(g.units[id])
  }
  const v=g.units[3],plan=g.plan('5506',v,v)
  if(plan.error)throw Error(plan.error)
  return {ap:g.actor.ap,hp:plan.targets.map(t=>t.armor+t.hp),ids:plan.targets.map(t=>t.id)}
 })
 assert.deepEqual(before.ids,[3,5])
 const aim=async()=>{
  await p.click('#skills [data-key="5506"]')
  await wait(()=>battleView.casting?.ready&&battleView.casting.aiming)
  const pos=await p.evaluate(()=>battleView.project(battleView.spot(battleView.game.units[3],.85)))
  await p.mouse.move(pos.x,pos.y)
  await wait(()=>document.querySelector('#fieldNote').innerText.includes('命中 2 人'))
  return pos
 }
 await aim();await shot('aim')
 await p.keyboard.press('Escape')
 await wait(()=>!battleView.casting)
 assert.equal(await p.evaluate(()=>battleView.game.actor.ap),before.ap)
 const pos=await aim()
 await p.mouse.click(pos.x,pos.y)
 await wait(()=>battleView.casting?.hits===1)
 const first=await p.evaluate(()=>[3,5].map(i=>{const u=battleView.game.units[i];return u.armor+u.hp}))
 assert.ok(first[0]<before.hp[0])
 assert.equal(first[1],before.hp[1])
 await shot('pass')
 await wait(()=>battleView.casting?.hits===2)
 await shot('hit')
 await wait(()=>!battleView.state.busy)
 const after=await p.evaluate(()=>[3,5].map(i=>{const u=battleView.game.units[i];return u.armor+u.hp}))
 assert.ok(after.every((total,i)=>total<before.hp[i]))
 assert.equal(await p.evaluate(()=>battleView.game.units[0].ap),before.ap-4)
 assert.deepEqual(errors,[])
 console.log({before,first,after})
}catch(e){
 console.log(await browser.contexts()[0]?.pages()[0]?.evaluate(()=>[window.battleView?.state,window.battleView?.casting,document.querySelector('#fieldNote')?.innerText]))
 throw e
}finally{await browser.close()}
