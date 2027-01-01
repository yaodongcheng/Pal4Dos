// Compare local user references with browser captures. All views use native frame coordinates.
import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const local=name=>fileURLToPath(new URL('../.local/ui/'+name,import.meta.url))
const source=name=>readFileSync(new URL('../../src/'+name,import.meta.url),'utf8')
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await b.newPage({viewport:{width:1480,height:980},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(new URL('materials.html',import.meta.url).href)
 for(const [i,button] of (await p.locator('nav button').all()).entries()){
  await button.click()
  await p.waitForFunction(i=>document.querySelectorAll('nav button')[i].getAttribute('aria-pressed')==='true',i)
  assert.ok(await p.evaluate(async()=>{
   await Promise.all([...document.images].map(el=>el.decode()))
   return [...document.images].every(im=>im.naturalWidth===1920&&im.naturalHeight===1080)
  }))
  if([1,3,4,7,8].includes(i))await p.screenshot({path:local('materials-'+i+'.png'),fullPage:true})
  if(i>=9)await p.locator('section').screenshot({path:local('materials-'+i+'.png')})
 }
 await p.goto(new URL('../.local/GROWTH.html',import.meta.url).href)
 await p.waitForSelector('.parchment [data-stat=wu]')
 const fonts=await p.evaluate(()=>{
  const read=q=>getComputedStyle(document.querySelector(q)).fontFamily
  return ['.tabHeader','.parchment','.parchment b','.nameplate'].map(read)
 })
 assert.match(fonts[0],/YaHei/)
 assert.match(fonts[1],/KaiTi/)
 assert.match(fonts[2],/Times New Roman/)
 assert.equal(fonts[3],fonts[0])
 // Probe the chapter's later stylesheet in isolation, without advancing the story.
 await p.addStyleTag({content:source('opening/opening.css')})
 const guide=await p.evaluate(()=>{
  const el=document.createElement('section')
  el.id='encounterHud'
  el.dataset.phase='study'
  el.innerHTML='<aside class="studyGuide"><strong>五灵仙术</strong><span>选中学习者，右键背包中的书册，选择「学习技能」</span><button>暂不学习</button></aside>'
  document.body.append(el)
  const panel=el.firstElementChild
  return [panel,panel.firstElementChild,panel.lastElementChild].map(node=>{
   const s=getComputedStyle(node)
   return {texture:s.backgroundImage.includes('blob:'),fits:node.scrollWidth<=node.clientWidth,font:s.fontFamily}
  })
 })
 assert.ok(guide.every(g=>g.texture&&g.fits))
 assert.equal(guide[1].font,fonts[0])
 assert.deepEqual(errors,[])
 console.log('Inventory comparisons, growth fonts and opening style probe passed')
}finally{await b.close()}
