import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=fileURLToPath(new URL('../docs/.local/m19/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--autoplay-policy=user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:880,height:560},offline:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,220))}})
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
const shot=async name=>{await p.screenshot({path:out+name+'.jpg',quality:92});console.log(name)}
const click=q=>p.locator(q).first().click({timeout:40000})
const wait=(fn,n=40000)=>p.waitForFunction(fn,null,{timeout:n})

const settle=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
try{
 await p.goto(new URL('../dist/Pal4Dos.html',import.meta.url).href,{timeout:120000})
 await wait(()=>window.battleView,120000)
 for(const [i,steps] of [24,10,66,38].entries()){
  const tag='entry'+i
  await p.evaluate(([i,n])=>{
   document.querySelector('#BtnLoadGame').click()
   document.querySelectorAll('#chapters button')[i].click()
   for(let k=0;k<n;k++)document.querySelector('#forward').click()
  },[i,steps])
  await wait(()=>!document.querySelector('#replayVoice').disabled)
  await settle()
  await shot(tag+'-before')
  const continuity=await p.evaluate(()=>{
   const {game:g,actors}=battleView,site=g.site,cam=battleView.dialogue.camera
   const cast=[...g.sceneActors].filter(([,a])=>a.group.visible).map(([k,a])=>[k,a,a.group.position.clone()])
   document.querySelector('#forward').click()
   return [site===g.site,cast.every(([k,a,pos])=>a===g.sceneActors.get(k)&&a.group.visible&&pos.distanceTo(a.group.position)<.001),
    g.living.every(u=>actors[u.id].group.visible),Math.max(...cam.map((x,j)=>Math.abs(x-battleView.dialogue.camera[j]))),cast.map(([k,a,pos])=>[k,pos.distanceTo(a.group.position)])]
  })
  console.log('continuity',continuity)
  if(!continuity.slice(0,3).every(Boolean)||continuity[3]>=.001)errors.push(tag+' continuity')
  await wait(()=>battleView.state.entryProgress>=.42)
  await shot(tag+'-mid')
  await wait(()=>!battleView.state.busy)
  await settle()
  await shot(tag+'-after')
  const audit=await p.evaluate(()=>{
   const {game:g,actors}=battleView
   const valid=g.living.map(u=>[u.id,g.open(u,u),actors[u.id].group.position.distanceTo(battleView.spot(u)),actors[u.id].clip.name])
   let moves=0
   for(let x=-4;x<=4;x+=2)for(let z=-2;z<=2;z+=2)if(!g.plan('move',{x,z}).error)moves++
   return {valid,moves,spectators:g.spectators.length,area:g.base.reduce((a,b)=>a+b)}
  })
  console.log(audit)
  if(i===0){
   assert.equal(await p.locator('#party .hero:disabled').count(),2)
   const dest=await p.evaluate(()=>battleView.project(battleView.spot({x:0,z:-2})))
   await p.mouse.click(dest.x,dest.y)
   await wait(()=>!battleView.state.busy&&battleView.game.actor.z===-2)
   const before=await p.evaluate(()=>battleView.game.actor.ap)
   assert.equal(before,3)
   await p.keyboard.press('j')
   await wait(()=>!!battleView.game.storyCast)
   await click('#omit')
   assert.deepEqual(await p.evaluate(()=>[battleView.game.actor.z,battleView.game.actor.ap,battleView.actors[6].group.position.z]),[-2,before,-2])
  }
  if(!audit.valid.every(([,open,delta,clip])=>open&&delta<.001&&clip==='Z01')||!audit.moves)errors.push(tag+' placement')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
