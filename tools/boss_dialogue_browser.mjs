import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=fileURLToPath(new URL('../docs/.local/m19/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--autoplay-policy=user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1120,height:720},offline:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,220))}})
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
const shot=async name=>{await p.screenshot({path:out+name+'.jpg',quality:92});console.log(name)}
const click=q=>p.locator(q).first().click({timeout:40000})
const wait=(fn,n=40000)=>p.waitForFunction(fn,null,{timeout:n})

const settle=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const enter=async i=>{
 await p.evaluate(i=>{
  document.querySelector('#BtnLoadGame').click()
  document.querySelectorAll('#chapters button')[i].click()
 },i)
 await settle()
}
try{
 await p.goto(new URL('../dist/Pal4Dos.html',import.meta.url).href,{timeout:120000})
 await wait(()=>window.battleView,120000)
 await click('#playStory');await click("#BtnNewGame")
 assert.match(await p.locator('#forward').innerText(),/慕容紫英.*可恨/)
 assert.ok(await p.locator('.talkTools').evaluate(el=>el.getBoundingClientRect().left>el.parentElement.getBoundingClientRect().left&&
  [...el.children].every(b=>b.offsetHeight<38)))
 await shot('talk-reply')
 await click('#forward')
 await click('#playTalk')
 await wait(()=>document.querySelector('#sceneTalk').dataset.line==='24')
 await click('#playTalk')
 await p.evaluate(()=>{for(let i=0;i<8;i++)document.querySelector('#forward').click()})
 await wait(()=>!document.querySelector('#replayVoice').disabled)
 const id=await p.locator('#sceneTalk').getAttribute('data-line')
 await p.locator('.lineText').hover()
 await p.mouse.wheel(0,-200)
 await wait(()=>!document.querySelector('#transcript').hidden)
 assert.equal(await p.locator('#linesRead p').count(),11)
 assert.equal(await p.locator('#sceneTalk').getAttribute('data-line'),id)
 await shot('talk-history')
 await p.keyboard.press('Escape')
 await p.setViewportSize({width:390,height:844})
 await settle();await shot('talk-small')
 await click('#omit')
 await wait(()=>!battleView.state.entering)
 await p.setViewportSize({width:920,height:606})
 await enter(1)
 await p.keyboard.press('Escape')
 await wait(()=>!battleView.state.entering&&!battleView.game.explore)
 await enter(2)
 await click('#omit')
 await wait(()=>!battleView.state.entering,90000)
 await click('#help');await click('#pace');await click('#pace');await click('#close')
 await click('#end')
 await wait(()=>battleView.casting?.ready&&battleView.casting.elapsed>1)
 const cast=await p.evaluate(()=>battleView.casting)
 console.log('AI',cast)
 assert.equal(cast.id,5833)
 assert.equal(await p.locator('#turn').innerText(),'剑啸九天')
 assert.ok(cast.voices>0)
 await shot('boss-charge')
 await wait(()=>battleView.casting?.hits>=1,90000)
 await shot('boss-hit')
 await wait(()=>!battleView.state.busy&&!battleView.game.actor.enemy,120000)
 assert.ok(await p.evaluate(()=>battleView.game.units[1].used.has('skySword')))
 const report=await p.evaluate(async()=>{
  const {createCasting}=await import(window.localBattle['casting.mjs'])
  const {skills,bossArts}=await import(window.localBattle['battle.mjs'])
  const {Scene}=await import(window.localBattle['three/build/three.module.js'])
  const {game,actors,spot}=battleView,scene=new Scene(),run=await createCasting(scene,spot)
  const rows=[],plans=await (await fetch(window.localBattle['skill-plans.json'])).json()
  for(const [model,keys] of Object.entries(bossArts))for(const key of keys){
   const s=skills[key]
   const plan=plans[s.source]
   const a=actors.find(x=>x.unit.model===model),target=s.type==='heal'?a.unit:game.units[0]
   let paid=0,hits=0,body=false,impact=false
   await run.fire(a,{...s,id:s.source},target,[target],async(d,step)=>{
    for(let i=0;i<=48;i++){
     step(i/48,d/48)
     if(a.clip.name!==s.clip)throw Error(key+' clip')
     const {layers,release,elapsed}=run.state
     if(elapsed<release&&layers.length)body=true
     if(elapsed>=release&&layers.some(n=>plan.layers.some(l=>l.e.name===n&&(l.target||s.self))))impact=true
    }
   },4,()=>hits++,()=>paid++)
   run.tick(40)
   rows.push([key,paid,hits,body||plan.layers.every(l=>l.target),impact,scene.children.length])
  }
  return rows
 })
 console.log(report)
 assert.equal(report.length,18)
 assert.ok(report.every(([,pay,hits,body,impact,rest])=>pay===1&&hits&&body&&impact&&!rest))
 assert.deepEqual(errors,[])
}catch(error){
 console.error(await p.evaluate(()=>[battleView.state,battleView.casting,document.querySelector('#status').textContent]))
 throw error
}finally{await browser.close()}
