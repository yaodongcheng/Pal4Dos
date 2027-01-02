import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {launchArenaBrowser} from './enemy_arena_launch.mjs'

const path=name=>fileURLToPath(new URL('../docs/.local/'+name,import.meta.url))
const d=JSON.parse(readFileSync(path('P4-ENCOUNTERS.json')))
assert.equal(d.jobs.length,1936)
assert.equal(d.stages.length,16)
assert.equal(d.roster.length,126)
assert.equal(new Set(d.jobs.map(j=>[j.id,j.mode,j.route,j.layout].join('/'))).size,d.jobs.length)
for(const j of d.jobs){
 assert.ok(['胜利','败北'].includes(j.result))
 assert.ok(j.rounds>=1&&j.rounds<=14&&j.left>=0&&j.left<=100)
 if(j.mode==='tactical')assert.ok(j.first>0)
}
for(const j of d.stages){
 assert.equal(j.result,j.stage===2?'胜利':j.stage===1?'冰封已破':'前山告捷')
 assert.ok(j.log.length)
}
assert.ok(d.reserves.length)
for(const r of d.reserves){
 assert.ok(r.turn?r.peak>=80:r.peak<80||r.reasons.length)
}
for(const [tier,[lo,hi]] of Object.entries(d.bands)){
 const ids=new Set(d.roster.filter(e=>e.tier===tier).map(e=>e.id))
 const rounds=d.jobs.filter(j=>j.route===1&&j.mode==='tactical'&&ids.has(j.id)).map(j=>j.rounds).sort((a,b)=>a-b)
 const median=(rounds[rounds.length/2-1]+rounds[rounds.length/2])/2
 assert.ok(lo<=median&&median<=hi,tier+' median '+median)
}
const browser=await launchArenaBrowser()
try{
 const p=await browser.newPage({offline:true,viewport:{width:1320,height:960}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(new URL('../docs/.local/P4-ENCOUNTERS.html',import.meta.url).href)
 const find=s=>p.locator(s)
 assert.equal(await find('section:first-of-type tbody tr').count(),6)
 await p.screenshot({path:path('p4-encounters.png'),fullPage:true})
 await find('[data-tier=boss]').first().click()
 assert.equal(await find('#scope').inputValue(),'1')
 await find('#tier').selectOption('0')
 await find('#scope').selectOption('0')
 const ids=await p.evaluate(()=>Array.from(document.querySelectorAll('[data-id]'),button=>{
  button.click()
  const e=document.querySelector('#detail')
  return [Number(button.dataset.id),e.textContent.includes(button.dataset.id),e.querySelectorAll('table:nth-of-type(1)').length>0,e.querySelectorAll('.scroll:nth-of-type(2) tbody tr').length]
 }))
 assert.deepEqual(ids,d.roster.map(e=>[e.id,true,true,e.tier==='script'?0:16]))
 await find('#find').fill('玄霄')
 assert.equal(await find('aside button').count(),2)
 await find('[data-id="2598"]').click()
 assert.match(await find('#detail').innerText(),/33500/)
 await find('#detail summary').first().click()
 assert.ok(await find('details[open] tbody tr').count()>0)
 await find('nav button').last().click()
 assert.equal(await find('[data-stage]').count(),16)
 for(const [i,row] of d.stages.entries()){
  await find('[data-stage]').nth(i).click()
  assert.equal(await find('#line tbody tr').count(),row.log.length)
 }
 await p.setViewportSize({width:390,height:800})
 for(let i=0;i<3;i++){
  await find('nav button').nth(i).click()
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 assert.deepEqual(errors,[])
 console.log('Verified offline report, 126 enemies, 16 stage logs, 3 mobile tabs')
}finally{await browser.close()}
