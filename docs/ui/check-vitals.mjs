// Exercise the packed HUD stylesheet and SVG at controlled fill levels.
// For the in-game captures run tools/windows_browser.mjs separately.
import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const file=s=>fileURLToPath(new URL(s,import.meta.url))
const url=(path,type)=>'data:image/'+type+';base64,'+readFileSync(file(path)).toString('base64')
const css=readFileSync(file('../../dist/battle/battle.css'),'utf8')
const art=url('../../dist/battle/vitals.svg','svg+xml')
const ref=url('../../input/神界原罪2系统复刻/神界原罪2属性加点.png','png')
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',timeout:120000,args:['--disable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:1920,height:1080},offline:true})
 p.setDefaultTimeout(120000)
 await p.setContent('<style>'+css+'\n:root{--vitals:url("'+art+'")}body{background:#464544}</style><footer><div id="readout"><div id="meter"><span class="bars"><i class="armor"></i><i class="ward"></i><i class="hp"></i></span></div></div></footer>')
 const shots=[]
 for(const v of [100,43,0]){
  await p.evaluate(async v=>{
   for(const el of document.querySelectorAll('#meter i'))el.style.setProperty('--w',v+'%')
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  },v)
  shots.push('data:image/png;base64,'+(await p.screenshot({clip:{x:690,y:943,width:540,height:70},animations:'disabled'})).toString('base64'))
 }
 for(const width of [1360,720]){
  await p.setViewportSize({width,height:Math.round(width*9/16)})
  assert.ok(await p.evaluate(()=>{
   const rect=q=>document.querySelector(q).getBoundingClientRect()
   return rect('#meter').left>=0&&rect('.armor').right<rect('.ward').left&&rect('.ward').bottom<rect('.hp').top
  }))
 }
 await p.setViewportSize({width:1080,height:696})
 const levels=await p.evaluate(async ({ref,shots})=>{
  document.head.innerHTML=''
  document.body.style='margin:0;background:#120e0c;color:#ddd1bb;font:16px/34px Microsoft YaHei'
  document.body.innerHTML=''
  const values=[]
  for(const [i,src] of [ref,...shots].entries()){
   const img=new Image();img.src=src;await img.decode()
   const c=document.createElement('canvas');c.width=540;c.height=70;c.style='display:block;width:1080px;height:140px'
   const ctx=c.getContext('2d');ctx.drawImage(img,i?0:-690,i?0:-943)
   const title=document.createElement('div')
   title.textContent=['参考图　·　物品栏','项目　·　满值','项目　·　剩余 43%','项目　·　耗尽'][i]
   title.style.paddingLeft='12px'
   document.body.append(title,c)
   const sample=(x,y)=>Math.max(...ctx.getImageData(x,y,1,1).data.slice(0,3))
   values.push([sample(120,26),sample(213,26),sample(319,26),sample(422,26),sample(147,41),sample(362,41),sample(57,24),sample(482,24)])
  }
  return values
 },{ref,shots})
 await p.screenshot({path:file('../.local/ui/vitals.png')})
 console.log(levels)
 for(const [n,row] of levels.slice(1).entries()){
  for(const [i,value] of row.entries())assert.equal(value>55,i<6&&(n===0||n===1&&i%2===0),'state '+n+', sample '+i)
 }
}finally{await browser.close()}
