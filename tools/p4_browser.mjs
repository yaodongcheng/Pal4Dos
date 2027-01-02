import assert from 'node:assert/strict'
import {launchArenaBrowser} from './enemy_arena_launch.mjs'

const browser=await launchArenaBrowser()
try{
 const page=await browser.newPage({offline:true,viewport:{width:1376,height:850}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(6000)
 await page.goto(new URL('../docs/.local/P4-REFERENCE.html',import.meta.url).href)
 const detail=page.locator('article')
 const check=async text=>assert.ok((await detail.innerText()).includes(text),text)
 const select=async (tab,id)=>{
  await page.locator('[data-tab="'+tab+'"]').click()
  await page.locator('#search').fill(String(id))
  await page.locator('#results [data-id="'+id+'"]').click()
 }
 await check('飞羽箭')
 await check('282')
 await page.screenshot({path:'docs/.local/p4-reference.png'})
 await select('skills',5504)
 await check('逐月式')
 await check('5 段')
 await select('gear',3524)
 await check('飞雯焕日')
 await detail.locator('[data-to="recipes/8112"]').click()
 await check('黯辰剑')
 await detail.locator('[data-to="gear/3522"]').click()
 await check('黯辰剑')
 await select('recipes',8163)
 await check('武魂')
 await check('7069')
 await select('skills',5746)
 await check('缺失效果 7778')
 await page.locator('#filter').selectOption({label:'待复核'})
 assert.equal(await page.locator('#results button').count(),1)
 await select('heroes',101)
 assert.equal(await detail.locator('tbody tr').count(),99)
 await detail.locator('[data-bound="55/wu"]').click()
 await check('武上界 1314')
 await check('玲珑珊瑚')
 await page.screenshot({path:'docs/.local/p4-growth.png'})
 await detail.locator('#detail [data-to="gear/3524"]').click()
 await check('飞雯焕日')
 const result=await page.evaluate(()=>{
  const counts={},bad=[],probe=document.createElement('section')
  for(const t in tabs){
   counts[t]=0
   for(const [k,r] of Object.entries(d[t])){
    probe.innerHTML=render(t,k,r)
    if(/undefined|NaN|\[object Object\]/.test(probe.textContent))bad.push([t,k])
    for(const b of probe.querySelectorAll('[data-to]')){
     const [dest,id]=b.dataset.to.split('/')
     if(!d[dest][id])bad.push([dest,id])
    }
    counts[t]++
   }
  }
  return {counts,bad}
 })
 assert.deepEqual(errors,[])
 assert.deepEqual(result.bad.slice(0,10),[])
 console.log(result.counts)
}finally{await browser.close()}
