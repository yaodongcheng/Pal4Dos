import {launchArenaBrowser} from './enemy_arena_launch.mjs'
import assert from 'node:assert/strict'

const browser=await launchArenaBrowser()
try{
 const page=await browser.newPage({offline:true,viewport:{width:1500,height:990}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(5000)
 const $=selector=>page.locator(selector)
 const check=async text=>assert.ok((await $('#detail').innerText()).includes(text),text)
 await page.goto(new URL('../docs/.local/P4-SKILLS.html',import.meta.url).href)
 await check('逐月式')
 await check('1943')
 await $('[data-skill="5012"]').click()
 await $('[data-scene="4"]').click()
 await check('麻痹')
 await check('1701')
 await page.screenshot({path:'docs/.local/p4-skills.png',fullPage:true})
 await $('[data-role="105"]').click()
 await $('[data-skill="5523"]').click()
 await check('整招 4 AP')
 await check('净耗气 70')
 await $('#level').fill('35')
 await $('#level').press('Enter')
 assert.match(await $('#list').innerText(),/尚未入队/)
 await $('#level').fill('55')
 await $('#level').press('Enter')
 await $('[data-role="101"]').click()
 await $('#profile').selectOption('3')
 await $('[data-skill="5011"]').click()
 await check('炼狱火海')
 await page.screenshot({path:'docs/.local/p4-fire.png',fullPage:true})
 const n=await page.evaluate(()=>{
  let total=0
  for(model of Object.keys(d.models))for(const p of [0,1,2,3])for(const l of [1,11,36,55,60,99]){
   $('level').value=$('range').value=l
   $('profile').value=p
   for(let i=0;i<d.scenes.length;i++){
    $('scene').value=i
    draw()
    if(/NaN|undefined|\[object Object\]/.test(document.body.innerText))throw Error([model,p,l,i].join(','))
    total++
   }
  }
  return total
 })
 for(const width of [1280,960,390]){
  await page.setViewportSize({width,height:810})
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
 }
 assert.deepEqual(errors,[])
 console.log(n,'views plus selection, setup, school priority and responsive checks passed')
}finally{await browser.close()}
