// Run after building the local battle demo. Keep the generated art in ignored storage.
import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import {skillIcon,glyph} from '../../src/battle/art.mjs'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
const out=fileURLToPath(new URL('../.local/ui/',import.meta.url))
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=user-gesture-required']})
try{
 const p=await browser.newPage({viewport:{width:1600,height:900},offline:true})
 p.on('pageerror',e=>console.log(e.message))
 await p.goto(new URL('../../dist/Pal4Dos.html?battle',import.meta.url).href,{timeout:120000})
 await p.waitForFunction(()=>window.battleView,null,{timeout:120000})
 const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 await p.keyboard.press('r')
 await settle()
 const art={faces:await p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#order button[data-id]')].map(b=>[b.dataset.id,b.querySelector('img').src]))),models:[],icons:{},items:[],positions:[]}
 console.log(Object.keys(art.faces))
 const hide=await p.addStyleTag({content:'body > *:not(#world){visibility:hidden!important}'})
 for(const safe of [false,true]){
  await p.evaluate(safe=>{
   const {game,actors}=battleView
   for(const [i,x,z] of [[0,-3,0],[1,1.6,-.7],[2,...(safe?[-1.6,2.8]:[.65,1.7])],[4,-5,-2],[6,-4.4,2.6]]){
    const u=game.units[i]
    Object.assign(u,{x,z})
    actors[i].place(u)
   }
   const area=Array.from({length:45*33},(_,i)=>i).filter(i=>Math.hypot((i%45-22)/2-1,(Math.floor(i/45)-16)/2-.4)<2.15)
   game.paint('water',area)
  },safe)
  await settle()
  art.positions.push(await p.evaluate(()=>{
   const {game,actors,spot,project}=battleView
   return Object.fromEntries(game.living.map(u=>[u.id,[0,actors[u.id].height].map(h=>{const {x,y}=project(spot(u,h));return [Math.round(x),Math.round(y)]})]))
  }))
  console.log(JSON.stringify(art.positions.at(-1)))
  if(!safe)art.map=await p.evaluate(()=>document.querySelector('#map')?.toDataURL?.()||'')
  await p.screenshot({path:out+(safe?'safe':'field')+'.jpg',quality:95})
 }
 await hide.evaluate(e=>e.remove())
 await p.keyboard.press('i')
 for(let i=0;i<4;i++){
  await p.locator('[data-do="who/'+i+'"]').first().click({timeout:8000})
  await settle()
  art.models.push(await p.evaluate(()=>{
   const b=document.querySelector('[data-do=illustration]'),c=document.querySelector('.equipment canvas')
   b.setPointerCapture=()=>{}
   b.onpointerdown({button:0,clientX:0})
   const imgs=Array.from({length:24},(_,k)=>{
    b.onpointermove({clientX:k*2*Math.PI/24/3.14*Math.max(55,b.getBoundingClientRect().width)})
    return c.toDataURL('image/webp',.94)
   })
   b.onpointerup()
   return imgs
  }))
 }
 for(let i=0;i<12;i++)art.items.push(glyph('items',i))
 for(let i=0;i<30;i++)art.icons[5000+i]=skillIcon(5000+i)
 for(let i=0;i<25;i++)art.icons[5500+i]=skillIcon(5500+i)
 art.icons.hit=skillIcon('hit')
 fs.writeFileSync(out+'base.js','window.ART='+JSON.stringify(art))
}finally{await browser.close()}
