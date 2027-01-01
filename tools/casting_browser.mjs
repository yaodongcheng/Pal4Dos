import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=fileURLToPath(new URL('../docs/.local/flow/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--autoplay-policy=user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1104,height:720},offline:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,220))}})
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
const shot=async name=>{await p.screenshot({path:out+name+'.jpg',quality:92});console.log(name)}
const click=q=>p.locator(q).first().click({timeout:40000})
const wait=(fn,n=100000)=>p.waitForFunction(fn,null,{timeout:n})
const place=(x,z,y=.04)=>p.evaluate(([x,z,y])=>battleView.project(battleView.spot({x,z},y)),[x,z,y])

try{
 await p.goto(new URL('../dist/Pal4Dos.html',import.meta.url).href,{timeout:100000})
 await wait(()=>window.battleView,90000)
 await click('#playStory');await click("#BtnNewGame");await click('#omit')
 if(await p.evaluate(()=>battleView.game.explore))await p.keyboard.press('Space')
 await wait(()=>!battleView.state.entering&&battleView.dialogue.motions.length===0)
 const goal=await p.evaluate(()=>battleView.project(battleView.spot(battleView.game.units[10],.8)))
 const path=await place(-1.5,4)
 await p.mouse.move(path.x,path.y)
 await p.waitForTimeout(450);await shot('direct-route')
 const sword='#skills [data-key="5521"]'
 const aim=async()=>{
  await click(sword);await p.mouse.move(goal.x,goal.y)
  await wait(()=>battleView.casting?.elapsed>=2.55,60000)
  const state=await p.evaluate(()=>battleView.casting)
  assert.equal(await p.locator('#tip').innerText(),'')
  const preview=await p.locator('#target:not([hidden]) .bars').evaluate(el=>{
   const damage=bar=>(parseFloat(bar.style.getPropertyValue('--w'))-parseFloat(bar.style.getPropertyValue('--next')))*Number(bar.textContent.split('/')[1])/100
   return Math.round(damage(el.querySelector('.armor'))+damage(el.querySelector('.hp')))
  })
  assert.equal(preview,39)
  console.log(state)
  assert.equal(state.id,5521)
  assert.ok(state.layers.includes('H_TM06.1')&&!state.layers.includes('H_TM06.2'))
 }
 const stats=()=>p.evaluate(()=>{const g=battleView.game,u=g.units[10];return [g.actor.ap,u.armor+u.hp]})
 const before=await stats()
 await aim();await shot('sword-charge')
 await p.keyboard.press('Escape')
 await wait(()=>!battleView.casting)
 assert.deepEqual(await stats(),before)
 await aim()
 await p.mouse.click(goal.x,goal.y)
 assert.ok(await p.evaluate(()=>battleView.state.busy))
 await wait(()=>battleView.casting?.phase==='释放')
 await shot('sword-flight')
 await wait(()=>battleView.casting?.hits===2)
 await shot('sword-hit')
 await wait(()=>!battleView.state.busy,80000)
 assert.deepEqual(await stats(),[before[0]-2,before[1]-39])
 await shot('sword-end')
 const report=await p.evaluate(async()=>{
  const {createCasting}=await import(window.localBattle['casting.mjs'])
  const {skills}=await import(window.localBattle['battle.mjs'])
  const T=await import(window.localBattle['three/build/three.module.js'])
  const {game,actors,spot}=battleView,stage=new T.Scene()
  const run=await createCasting(stage,spot)
  const rows=[],target=game.units[10]
  for(const s of Object.values(skills).filter(x=>x.id)){
   for(const owner of s.owners){
    const a=actors.find(x=>x.unit.model===owner)
    let paid=0,hits=0,visible=false
    const goal={x:a.unit.x+5,z:a.unit.z+1}
    run.aim(a,s)
    while(!run.state?.ready){
     if(!run.state)throw Error('aim '+s.id+'/'+owner)
     await new Promise(r=>setTimeout(r,0))
    }
    run.point(goal);run.tick(5)
    if(a.clip.name!==s.clip)throw Error('clip '+s.id+'/'+owner+': '+a.clip.name+' vs '+s.clip)
    await run.fire(a,s,goal,[target],async(d,step)=>{
     for(let i=0;i<=18;i++){
      step(i/18,d/18)
      if(run.state.layers.length)visible=true
      if(!a.group.position.toArray().every(Number.isFinite))throw Error('pose '+s.id+'/'+owner)
     }
    },4,()=>hits++,()=>paid++)
    run.tick(30)
    if(stage.children.length||run.state)throw Error('leaked '+s.id)
    rows.push([s.id,owner,paid,hits,visible])
   }
  }
  return rows
 })
 console.log('Playback combinations',report.length)
 assert.equal(report.length,144)
 assert.deepEqual(report.filter(([, ,paid,hits,visible])=>paid!==1||!hits||!visible),[])
 assert.deepEqual(errors,[])
}catch(err){
 console.error(await p.evaluate(()=>[battleView.casting,battleView.state,document.querySelector('#status')?.textContent]))
 throw err
}finally{await browser.close()}
