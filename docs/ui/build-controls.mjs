// Bake offline crops from project captures and local user references.
import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import {controls,groups} from './controls.mjs'
import {controlMap} from './full-pages.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const file=s=>fileURLToPath(new URL(s,import.meta.url))
const local=s=>file('../.local/'+s)
const output=local('UI-CONTROLS.html')
mkdirSync(local('ui/controls'),{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu'],timeout:180000})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1500,height:970}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(150000)
 assert.equal(controls.length,controlMap.length)
 const items=controls.map(([group,title,note,...states],i)=>({page:controlMap[i],id:String(i+1).padStart(2,'0'),group,title,note,states:states.map(([label,src,x,y,w,h])=>({label,src,x,y,w,h,ref:src.startsWith('@')}))}))
 const parts=items.flatMap(c=>c.states)
 for(const src of new Set(parts.map(s=>s.src))){
  const path=src==='~vitals'?local('ui/vitals.png'):src.startsWith('@')?file('../../input/神界原罪2系统复刻/神界原罪2'+src.slice(1)+'.png'):local((src.startsWith('+')?'ui/review/battle-'+src.slice(1):'dos/'+src)+'.jpg')
  const data='data:image/'+(src.startsWith('@')||src==='~vitals'?'png':'jpeg')+';base64,'+readFileSync(path).toString('base64')
  const slices=parts.filter(s=>s.src===src)
  const urls=await page.evaluate(async ({data,slices})=>{
   const img=new Image();img.src=data;await img.decode()
   const scale=slices[0].src==='~vitals'?2:1; if(scale===1&&(img.naturalWidth!==1920||img.naturalHeight!==1080))throw Error(slices[0].src+' is not a native frame')
   return slices.map(({x,y,w,h})=>{
    if(x<0||y<0||x+w*scale>img.naturalWidth||y+h*scale>img.naturalHeight)throw Error('outside capture')
    const c=document.createElement('canvas');c.width=w;c.height=h
    c.getContext('2d').drawImage(img,x,y,w*scale,h*scale,0,0,w,h)
    return c.toDataURL()
   })
  },{data,slices})
  slices.forEach((s,i)=>{s.url=urls[i]})
 }
 assert.equal(new Set(items.map(c=>c.title)).size,items.length)
 const data=JSON.stringify({items,groups})
 writeFileSync(local('ui/controls/clips.json'),data)
 console.log('controls',items.length,'reference pairs',items.filter(c=>c.states.some(s=>s.ref)).length)
 if(!process.argv.includes('--clips')){
  writeFileSync(output,readFileSync(file('controls.html'),'utf8').replace('/*DATA*/',data))
  await page.goto(new URL('../.local/UI-CONTROLS.html',import.meta.url).href)
  await page.waitForSelector('article')
  await page.evaluate(async()=>{await Promise.all([...document.images].map(im=>im.decode()));await document.fonts.ready})
  assert.equal(await page.locator('article').count(),items.length)
  for(let i=0;i<groups.length;i++){
   await page.locator('section').nth(i).screenshot({path:local('ui/controls/group-'+(i+1)+'.png')})
  }
  for(const entry of items){
   await page.locator('#c'+entry.id+' .open').click()
   assert.equal(await page.locator('dialog h2').innerText(),entry.title)
   for(const state of await page.locator('#variants button').all())await state.click()
   await page.keyboard.press('Escape')
  }
  await page.locator('#c01 .open').click()
  await page.locator('#comment').fill('回归')
  await page.locator('[data-mark="返工"]').click()
  await page.reload()
  await page.waitForSelector('dialog[open]')
  assert.equal(await page.inputValue('#comment'),'回归')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('dialog h2').innerText(),items[1].title)
  await page.keyboard.press('Escape')
  await page.selectOption('#filter','返工')
  assert.equal(await page.locator('article:visible').count(),1)
  await page.selectOption('#filter','')
  for(const width of [1280,768,390]){
   await page.setViewportSize({width,height:820})
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await page.locator('#c01 .open').click()
   assert.ok(await page.evaluate(()=>document.querySelector('dialog').scrollWidth<=innerWidth+1))
   await page.keyboard.press('Escape')
  }
  assert.deepEqual(errors,[])
  console.log('Review passed')
 }
}finally{await browser.close()}
