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
p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://pal.test/'))errors.push(r.url())})
const shot=async name=>{await p.screenshot({path:out+name+'.jpg',quality:92});console.log(name)}
const click=q=>p.locator(q).first().click({timeout:40000})
const wait=(fn,n=100000)=>p.waitForFunction(fn,null,{timeout:n})
const place=(x,z,y=.04)=>p.evaluate(([x,z,y])=>battleView.project(battleView.spot({x,z},y)),[x,z,y])

try{
 const standalone=process.argv.includes('--standalone')
 if(!standalone)await p.route('http://pal.test/**',route=>{
  const path=decodeURIComponent(new URL(route.request().url()).pathname)
  if(!/^\/[\w.\-/]+$/.test(path)||path.includes('..'))return route.abort()
  return route.fulfill({path:fileURLToPath(new URL('../dist/battle'+path,import.meta.url))})
 })
 await p.goto(standalone?new URL('../dist/Pal4Dos.html',import.meta.url).href:'http://pal.test/index.html',{timeout:240000})
 console.log('loaded')
 await wait(()=>window.battleView,90000)
 await click('#playStory');await click("#BtnNewGame");await click('#omit')
 if(await p.evaluate(()=>battleView.game.explore))await p.keyboard.press('Space')
 await wait(()=>!battleView.state.entering&&battleView.dialogue.motions.length===0)
 console.log('entered')
 const ids=await p.evaluate(async()=>{
  const {game:g,actors}=battleView
  const {S,cell}=await import(window.localBattle?'battle/battle.mjs':'./battle.mjs')
  const {contact}=await import(window.localBattle?'battle/affinities.mjs':'./affinities.mjs')
  // Reproducible staging on the real battlefield. Leave the live encounter
  // camera untouched. Use the two 487Z instances to catch material leakage.
  g.start(-1)
  const ids=[0,2,4,6,7,8,9,10]
  for(const a of actors){
   const u=a.unit,i=ids.indexOf(u.id)
   a.group.visible=i>=0
   if(i<0)continue
   Object.assign(u,{x:(i%4-1.5)*2.4,z:i<4?1.55:-1.55,yaw:.35})
   a.place(u);a.play('Z01',true)
  }
  const [yun,han,liu,zi,m,n,b,c]=ids.map(i=>g.units[i])
  for(const [u,k] of [[yun,S.fire],[han,S.water],[liu,S.poison],[zi,S.ice]]){
   g.surface.set(cell(u.x,u.z),k,{source:7});g.hazard(u)
  }
  for(const [v,kind] of [[m,'ice'],[b,'bolt'],[c,'bolt']]){
   g.attach(v,contact(v,{kind,source:0,round:1,broken:true,wet:true,root:v===c}))
  }
  return ids
 })
 await wait(()=>battleView.actors[7].aura&&battleView.actors[0].aura?.pool.count>14)
 const read=()=>p.evaluate(ids=>ids.map(i=>{
  const a=battleView.actors[i]
  return {id:i,status:a.aura?.key,particles:a.aura?.pool.count??0,elapsed:a.elapsed,dropped:a.aura?.pool.dropped??0}
 }),ids)
 await p.mouse.click(755,495,{button:'right'})
 await wait(()=>document.querySelectorAll('#order .portrait').length===8)
 await p.mouse.move(41,34)
 const counts=await p.locator('#party .hero .buffs').evaluateAll(nodes=>nodes.map(n=>n.childElementCount))
 assert.deepEqual(counts,[1,1,1,1])
 const first=await read()
 await shot('actor-affinities')
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 const second=await read()
 console.log(second)
 assert.equal(first[4].elapsed,second[4].elapsed)
 assert.ok(second[5].elapsed>first[5].elapsed)
 assert.deepEqual(second.map(a=>a.status),['burn','wet','poison','chill','frozen',undefined,'shock','root'])
 assert.ok(second.every(a=>!a.dropped&&(a.id===8||a.particles>0)))
 assert.ok(await p.evaluate(()=>{
  const a=battleView.actors
  const mats=i=>{const out=[];a[i].rig.root.traverse(n=>{if(n.isMesh)out.push(n.material)});return out}
  const independent=mats(7).every(m=>!mats(8).includes(m))
  const g=battleView.game
  for(const v of g.living)v.elements=null
  return independent
 }))
 await wait(()=>!battleView.actors.some(a=>a.aura))
 assert.ok((await read())[4].elapsed>second[4].elapsed)
 assert.deepEqual(errors,[])
 console.log('offline aura / freeze / thaw / isolation OK')
}finally{await browser.close()}
