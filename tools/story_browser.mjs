import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {sameFlags} from '../src/opening/story.mjs'
const dir=fileURLToPath(new URL('../docs/.local/story/',import.meta.url))
mkdirSync(dir,{recursive:true})
const url=new URL('../dist/QingLuanFeng.html',import.meta.url)
const pack=JSON.parse(readFileSync(new URL('./opening/opening.json',url)))
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 headless:true,args:['--autoplay-policy=user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1060,height:720},offline:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:90000})
const state=()=>p.evaluate(()=>openingView.state)
const shot=name=>p.screenshot({path:dir+name+'.jpg',quality:82})
const click=selector=>p.locator(selector).first().click({timeout:18000})
async function start(){
 await p.goto(url.href,{timeout:120000})
 await wait(()=>window.openingView)
 await click('#startNew')
 await wait(()=>!document.getElementById('missingMovie').hidden)
 await p.keyboard.press('Escape')
 await wait(()=>openingView.state.finished)
 assert.equal(await p.locator('#score').evaluate(a=>a.dataset.track),'p23')
 assert.equal(await p.locator('#tutorial').evaluate(d=>d.open),true)
 await click('#tutorialClose')
}
async function play(edge,normal=false){
 const target=edge.targets[0].name
 await click('[data-trigger="'+target+'"]')
 await wait(id=>openingView.state.event===id,edge.id)
 if(!normal&&edge.rows.length)await p.keyboard.press('Escape')
 if(normal)for(const [i,[id]] of edge.rows.entries()){
  await wait(t=>openingView.ready&&document.getElementById('sceneTalk').dataset.line===t,id)
  if(i===0||i===edge.rows.length-1||['40044','40048','40055'].includes(id))await shot(target+'-'+i)
  if(id==='40044'){
   assert.equal(await p.evaluate(()=>openingView.actors['M01/1/MN001'].visible),true)
   assert.equal(await p.locator('#speechFace canvas').count(),0)
  }
  if(id==='40048')assert.equal(await p.evaluate(()=>openingView.actors['103'].visible),true)
  if(i===1){
   await p.locator('.lineBox').dispatchEvent('wheel',{deltaY:-120,bubbles:true,cancelable:true});await p.keyboard.press('Escape')
   assert.equal(await p.locator('#transcript').isVisible(),false)
   assert.equal((await state()).finished,false)
   await click('#prior')
   await wait(()=>openingView.ready&&openingView.current===0)
   await click('#forward')
   await wait(()=>openingView.ready&&openingView.current===1)
  }
  await click('#forward')
 }
 await wait(()=>openingView.state.finished)
 const s=await state()
 assert.deepEqual(s.flags,edge.after)
 assert.deepEqual(s.unsupported,[])
 if(await p.locator('#tutorial').isVisible())await click('#tutorialClose')
 if(edge.destination)assert.equal(pack.scenes[s.scene].path,edge.destination)
 console.log(edge.id,s.scene,s.flags,s.items)
}
function paths(){
 const queue=[[pack,[]]],seen=new Set(),all=[]
 while(queue.length){
  const [node,path]=queue.shift()
  for(const edge of pack.routes){
   if(seen.has(edge.id)||!sameFlags(edge.before,node.after)||
    pack.scenes[edge.scene].path!==(node.destination||pack.scenes[node.scene].path))continue
   seen.add(edge.id)
   const next=[...path,edge];all.push(next);queue.push([edge,next])
  }
 }
 assert.equal(all.length,pack.routes.length)
 return all
}
try{
 const target=process.argv.indexOf('--trigger')
 if(target>=0){
  const [name,flag]=process.argv.slice(target+1,target+3)
  const matches=paths().filter(path=>{
   const last=path.at(-1)
   return last.targets.some(t=>t.name===name)&&(flag==null||last.before[0]===Number(flag))
  })
  assert.ok(matches.length,'No registered route for '+name+' '+(flag||''))
  for(const path of matches){
   await start()
   for(const edge of path)await play(edge,edge===path.at(-1))
   await shot('exit-'+name+'-'+path.at(-1).before[0])
  }
 }else if(process.argv.includes('--all')){
  const visited=new Set()
  for(const path of paths().reverse()){
   if(visited.has(path.at(-1).id))continue
   await start()
   for(const edge of path){await play(edge);visited.add(edge.id)}
  }
  assert.equal(visited.size,pack.routes.length)
 }else{
  await start()
  const route=async name=>{
   const edge=await p.evaluate(n=>openingView.routes.find(e=>e.targets[0].name===n),name)
   assert.ok(edge,name);await play(edge,true)
  }
  await route('ev_Q01_Q01_4')
  await route('ev_Q01_Q01_1')
  await shot('cabin')
  assert.equal(await p.evaluate(()=>openingView.props.MO002&&openingView.props.MO003),true)
  await route('MO002')
  assert.deepEqual((await state()).items,{'3103':1,'3241':1})
  await p.reload({timeout:90000});await wait(()=>window.openingView);await click('#resume')
  await wait(()=>openingView.state.finished)
  assert.equal((await state()).story,10300)
  assert.deepEqual(await p.evaluate(()=>openingView.loaded),['Q01'])
  await route('ev_Q01_Q01_5')
  assert.equal((await state()).story,10400)
  await shot('cave')
  await route('ev_M01_1_6')
  assert.equal((await state()).story,10600)
  await start()
  for(const n of ['ev_Q01_Q01_1','MO002','ev_Q01_Q01_5']){
   const edge=await p.evaluate(name=>openingView.routes.find(e=>e.targets[0].name===name),n)
   await play(edge)
  }
  await route('ev_M01_1_4')
  await route('ev_Q01_Q01_1')
  assert.equal(await p.locator('[data-trigger="MO002"]').count(),0)
  assert.deepEqual((await state()).items,{'3103':1,'3241':1})
 }
 assert.deepEqual(errors,[])
 console.log('story routes passed')
}catch(e){
 console.log(errors,await state().catch(()=>null))
 await shot('failed')
 throw e
}finally{await browser.close()}
