import {launchArenaBrowser} from './enemy_arena_launch.mjs'
import assert from 'node:assert/strict'

const browser=await launchArenaBrowser()
try{
 const page=await browser.newPage({offline:true,viewport:{width:1430,height:960}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(4500)
 await page.goto(new URL('../docs/.local/P4-ROUTES.html',import.meta.url).href)
 const $=id=>page.locator('#'+id)
 const check=async(id,value)=>assert.ok((await $(id).innerText()).includes(value),value)
 await check('cards','1189')
 await page.screenshot({path:'docs/.local/p4-routes.png',fullPage:true})
 await $('next').click()
 await check('cards','飞雯焕日')
 await $('drops').check()
 await check('cards','水毒')
 await page.locator('[data-log="2"]').click()
 await check('history','朱蛤涎')
 await check('history','1180')
 await check('history','25510')
 await $('owner').selectOption('101')
 await $('kind').selectOption('制作')
 await check('history','金红石')
 await page.locator('#history [data-q="3524"]').first().click()
 await check('sources','黯辰剑')
 await $('query').fill('3106')
 await check('sources','Q03.func2011')
 await check('sources','落星式')
 await $('query').fill('绮梦魔珠')
 await check('sources','归邪')
 await page.locator('[data-view="compare"]').click()
 await $('role').selectOption('105')
 await $('level').fill('35')
 await $('level').press('Enter')
 await check('cards','尚未入队')
 await $('next').click()
 await check('cards','四方肃敛')
 const checks=await page.evaluate(()=>{
  let count=0
  for(const model of s.models)for(const metric of Object.keys(names)){
   $('metric').value=metric;$('role').value=model
   for(const l of [1,36,55,60,99]){
    sync(l)
    if(/NaN|undefined|\[object Object\]/.test($('compare').innerHTML))throw Error(model+' '+metric+' '+l)
    count++
   }
  }
  return count
 })
 for(const width of [1280,960,390]){
  await page.setViewportSize({width,height:810})
  await page.evaluate(()=>draw())
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
 }
 assert.deepEqual(errors,[])
 console.log(checks,'route views and ledger, lookup, responsive layout passed')
}finally{await browser.close()}
