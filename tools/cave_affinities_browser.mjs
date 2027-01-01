// Isolate the real M01 encounter from the 139-map loader. No network or quest
// shortcut in the game. This staging supplies only a flat collision plane.
import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {readFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const data=new URL('../dist/opening/',import.meta.url)
const out=fileURLToPath(new URL('../docs/.local/story/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1080,height:720},offline:true})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,180))}})
 const entry=readFileSync(new URL('index.html',data),'utf8').replace(/<script type="module"[^>]*>[\s\S]*?<\/script>/g,'')
 await p.route('http://m01.test/**',async route=>{
  const file=decodeURIComponent(new URL(route.request().url()).pathname.slice(1))
  if(file==='index.html')return route.fulfill({contentType:'text/html',body:entry})
  if(!/^[\w.\-/]+$/.test(file)||file.includes('..'))return route.abort()
  const path=fileURLToPath(new URL(file,data))
  try{await route.fulfill({path,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})})}
  catch(e){console.error(file,e.message.slice(0,100));await route.abort()}
 })
 await p.goto('http://m01.test/index.html',{timeout:70000})
 console.log('M01 modules loaded')
 await p.evaluate(async()=>{
  const T=await import('./three/build/three.module.js')
  const {library}=await import('./actors.mjs'),{encounters}=await import('./encounter.mjs')
  const {CaveBattle,newJourney,teach}=await import('./cave.mjs'),{study}=await import('./party.mjs')
  const journey=newJourney();journey.team.push(1)
  const request={params:[false,7,2602,2],enemies:[[2602,1],[2580,0],[2580,2]]}
  const lesson=new CaveBattle(request,journey)
  lesson.explore=true;teach(lesson)
  if(!study(lesson,lesson.actor,'fire').equipped)throw Error('M01 teaching failed')
  lesson.save(journey)
  const data=await (await fetch('./opening-data.json')).json()
  data.events=Object.fromEntries(lesson.units.map(u=>[u.model,data.events[u.model]]))
  data.weapons={WTA:data.weapons.WTA,WL01:data.weapons.WL01}
  data.portraits=Object.fromEntries(['101','103'].map(model=>[model,data.portraits[model]]))
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  window.localBattle={'cast.json':url}
  const lib=await library(()=>{},'cast.json')
  delete window.localBattle
  const renderer=new T.WebGLRenderer({antialias:true})
  renderer.setSize(innerWidth,innerHeight)
  document.body.prepend(renderer.domElement)
  document.body.querySelectorAll(':scope > *').forEach(n=>{if(n!==renderer.domElement)n.hidden=true})
  const root=new T.Group()
  const mesh=new T.Mesh(new T.PlaneGeometry(24,20),new T.MeshStandardMaterial({color:0x263546}))
  mesh.rotation.x=-Math.PI/2;root.add(mesh)
  const host=encounters({lib,renderer,load:async()=>({root,floor:()=>0})})
  window.probe=host
  host.fight(request,journey).catch(e=>{window.failed=e.message;console.error(e.stack)})
  let last=performance.now()
  function tick(t){host.render(Math.min(.1,Math.max(0,(t-last)/1000)));last=t;requestAnimationFrame(tick)}
  requestAnimationFrame(tick)
 })
 await p.waitForFunction(()=>window.failed||probe.battle)
 assert.equal(await p.evaluate(()=>window.failed),undefined)
 await p.evaluate(()=>document.querySelector('[data-action="fire"]').click())
 await p.waitForFunction(()=>probe.battle.casting?.aiming)
 assert.equal(await p.locator('[data-unit="3"]').innerText().then(x=>x.includes('燃烧')),false)
 await p.evaluate(()=>document.querySelector('[data-unit="3"]').click())
 await p.waitForFunction(()=>document.querySelector('[data-unit="3"]').textContent.includes('燃烧'),null,{timeout:60000})
 await p.waitForFunction(()=>!probe.battle.casting)
 const result=await p.evaluate(()=>probe.battle)
 assert.equal(result.units[3].hp,74)
 assert.equal(result.units[3].ground,3)
 assert.doesNotMatch(await p.locator('[data-unit="4"]').textContent(),/燃烧/)
 await p.screenshot({path:out+'cave-affinities.jpg',quality:90})
 assert.deepEqual(errors,[])
 console.log('M01 teaching, charge, fire hit, 74 HP, fire badge, unaffected twin OK')
}finally{await browser.close()}
