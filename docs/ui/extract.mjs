// Capture the existing game controls, independently of any later review navigation.
import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import {writeFileSync} from 'node:fs'
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1920,height:1080},offline:true})
 p.on('pageerror',e=>console.log(e.message))
 await p.goto(new URL('../.local/ui/sheet.html?battle#i',import.meta.url).href,{timeout:120000})
 await p.waitForSelector('.parchment',{timeout:120000})
 const data={}
 const content=async sel=>p.evaluate(sel=>{
  const t=document.querySelector(sel).cloneNode(true)
  t.querySelectorAll('img').forEach(im=>im.removeAttribute('src'))
  return t.outerHTML
 },sel)
 data.desk=await content('#desk')
 data.hud=(await Promise.all(['#party','#order','#radar','footer','#info','#target','#tipBox'].map(content))).join('')
 console.log(data.hud.slice(-400),data.desk.slice(0,400))
 await p.keyboard.press('k')
 data.book=await content('#desk')
 console.log(data.book.slice(0,320))
 writeFileSync(new URL('../.local/ui/templates.js',import.meta.url),'window.TPL='+JSON.stringify(data))
}finally{await b.close()}
