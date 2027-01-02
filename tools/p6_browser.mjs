import {launchArenaBrowser} from './enemy_arena_launch.mjs'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await launchArenaBrowser()
const local=f=>fileURLToPath(new URL('../docs/.local/'+f,import.meta.url))
const folder=process.argv.includes('--local')?'p6/':''
const url=new URL('../dist/'+folder+'QingLuanFeng.html',import.meta.url).href
const page=await browser.newPage({offline:true,viewport:{width:1200,height:750},deviceScaleFactor:.8})
const snap=name=>page.screenshot({path:local('p6-'+name+'.jpg'),quality:89})
const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:85000})
const click=s=>page.locator(s).first().click()
const read=()=>page.evaluate(()=>({field:openingView.field,scene:openingView.state.scene,x:openingView.state.x/40,z:openingView.state.z/40}))
const errors=[]
page.on('pageerror',e=>{console.log(e.message.slice(0,180));errors.push(e.message)})
page.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,130))})
try{
 const file=process.argv.find(a=>a.startsWith('--save='))?.slice(7)||'10400'
 const wild=process.argv.includes('--wild')
 let save=readFileSync(local('p6-story/route-'+file+'.json'),'utf8')
 if(wild){
  // Test-only positioning on the original map. Do not modify flags, skills, units, or rewards.
  const frame=JSON.parse(save),s=frame.frame.state
  assert.equal(s.scene,'M01/1')
  const a=frame.frame.cast['101']
  a.pos=[3.73,.45,24.7]
  ;[s.x,s.y,s.z]=a.pos.map(x=>x*40)
  save=JSON.stringify(frame)
 }
 await page.addInitScript(s=>{
  if(!localStorage.getItem('pal4dos.story.v2'))localStorage.setItem('pal4dos.story.v2',s)
 },save)
 await page.goto(url,{timeout:180000})
 await wait(()=>window.openingView)
 await click('#resume')
 await wait(()=>openingView.state.finished)
 if(await page.locator('#tutorial').isVisible())await click('#tutorialClose')
 await wait(()=>openingView.field.id)
 if(wild){
  const key='M01/1/m01-01-02',tag='[data-key="'+key+'"]'
  const flags=JSON.parse(save).frame.state.flags
  const xp=JSON.parse(save).frame.state.journey.travel.teamXp
  await page.waitForSelector(tag,{state:'attached'})
  await snap('sighting')
  const box=await page.locator(tag).boundingBox()
  assert.ok(box,'monster outside viewport')
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
  await page.waitForSelector('#encounterHud[data-phase=combat]')
  await page.waitForTimeout(700);await snap('combat')
  for(let i=0;i<65;i++){
   await wait(()=>document.querySelector('#encounterHud').dataset.phase==='result'||document.querySelector('#encounterHud').dataset.turn==='0')
   const b=await page.evaluate(()=>openingView.battle)
   if(!b)break
   const m=await page.evaluate(()=>openingView.suggestion())
   console.log('fight',m,b.units.map(v=>v.hp))
   await click('[data-action="'+m.key+'"]')
   if(m.target!=null)await click('[data-unit="'+m.target+'"]')
   else if(m.key!=='end')await page.mouse.click(m.x,m.y)
   await wait(ap=>!openingView.battle||openingView.battle.ap!==ap||document.querySelector('#encounterHud').dataset.turn==='busy',b.ap)
  }
  await snap('victory');await click('[data-action="return"]')
  await page.waitForSelector('.loot'+tag)
  await click('.loot'+tag)
  await wait(k=>openingView.state.journey.wild['M01/1'].claimed[k],key)
  const ledger=()=>page.evaluate(()=>openingView.state.journey.wild['M01/1'])
  const l=await ledger()
  assert.ok(l.total>0&&l.dead[key]&&l.claimed[key])
  assert.equal(await page.evaluate(()=>openingView.state.journey.travel.teamXp),xp+l.total)
  await page.keyboard.press('F5')
  await page.waitForTimeout(700)
  await page.reload({timeout:120000});await wait(()=>window.openingView);await click('#resume')
  await wait(()=>openingView.state.finished&&openingView.field.id)
  assert.equal((await ledger()).total,l.total)
  assert.equal(await page.evaluate(()=>openingView.state.journey.travel.teamXp),xp+l.total)
  assert.equal((await ledger()).claimed[key],true)
  assert.deepEqual(await page.evaluate(()=>openingView.state.flags),flags)
  assert.ok(!(await read()).field.foes.some(m=>m.key===key))
  console.log('settled',l.total,key)
 }else{
 await page.waitForTimeout(2400)
 console.log(JSON.stringify(await read()).slice(0,900))
 await snap('field')
 await page.keyboard.press('m')
 await page.waitForSelector('#wildPanel canvas')
 const canvas=page.locator('#wildPanel canvas')
 await canvas.click({position:{x:285,y:155}})
 assert.equal(await page.evaluate(()=>openingView.state.journey.wild['M01/1'].marks.length),1)
 await snap('map')
 await canvas.click({button:'right'})
 assert.equal(await page.evaluate(()=>openingView.state.journey.wild['M01/1'].marks.length),0)
 await page.keyboard.press('Escape')
 await page.keyboard.press('j')
 await page.waitForSelector('#wildPanel h3')
 await page.keyboard.press('Escape')
 await click('[data-field=team]')
 await click('[data-field=split0]')
 await page.getByRole('button',{name:'重新跟随'}).click()
 await page.keyboard.press('Escape')
 const before=await read()
 await page.mouse.click(635,411)
 await page.waitForTimeout(1500)
 console.log('walk',JSON.stringify(await read()).slice(-88))
 await snap('walk')
 const after=await read()
 assert.ok(Math.hypot(after.x-before.x,after.z-before.z)>.05)
 await page.keyboard.press('m')
 await click('[data-field=back]')
 await wait(([x,z])=>Math.hypot(openingView.state.x/40-x,openingView.state.z/40-z)<.08,[before.x,before.z])
 }
 assert.deepEqual(errors,[])
} catch(e){await snap('failure');throw e}
finally{await browser.close()}
