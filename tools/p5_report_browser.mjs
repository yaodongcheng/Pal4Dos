import assert from 'node:assert/strict'
import {launchArenaBrowser} from './enemy_arena_launch.mjs'
import {fileURLToPath} from 'node:url'
const browser=await launchArenaBrowser()
const local=f=>new URL('../docs/.local/'+f,import.meta.url)
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:900}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(local('P5-CAMPAIGN.html').href)
 assert.equal(await p.locator('#compare button').count(),5)
 await p.screenshot({path:fileURLToPath(local('p5-report.jpg')),quality:90})
 for(let i=0;i<5;i++){
  await p.locator('#compare button').nth(i).click()
  for(let index=0;index<4;index++){
   await p.selectOption('#actor',{index})
   assert.equal(await p.locator('#phase div').count(),4)
   assert.ok(await p.locator('#levels tr').count()>=4)
   assert.equal(await p.locator('#route').inputValue(),String(i))
   assert.ok(!(await p.locator('body').innerText()).match(/undefined|NaN/))
  }
 }
 await p.setViewportSize({width:390,height:810})
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 console.log('P5 offline report: 5 routes × 4 actors OK')
}finally{await browser.close()}
