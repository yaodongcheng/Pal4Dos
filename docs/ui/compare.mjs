// Reuse the original native-pixel crop list. Keep both older review pages unchanged.
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
const here=name=>new URL('../.local/ui/'+name,import.meta.url)
const archive=readFileSync(here('../craft/index.html'),'utf8')
const list=JSON.parse(archive.split('const list=')[1].split(',q=s=>')[0])
const visible=list.slice(0,9).map(({images,...row},i)=>({
 ...row,images:[images[0],images[2],i<4?'paper-battle.jpg':'paper-person.jpg']
}))
visible.push({...visible[6],title:'人物全屏',x:0,y:0,w:1920,h:1080})
const html=archive.replace(JSON.stringify(list),JSON.stringify(visible))
 .replaceAll('卷云台 · 上一版','项目 · 历史留档').replaceAll('卷云台 · 当前版','页签与文字 · 试演')
 .replaceAll('卷云台　·　控件对照','原窗口　·　页签与文字')
 .replace('../dos/index.html','../dos/index.html').replace('../../../dist/Pal4Dos.html','sheet.html?battle#i')
 .replace('进入战斗','进入试演')
writeFileSync(here('compare.html'),html)
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await b.newPage({viewport:{width:1920,height:1080},offline:true})
 await p.goto(here('compare.html').href)
 for(const [i,r] of visible.entries()){
  await p.evaluate(i=>choose(i),i)
  await p.waitForFunction(()=>document.querySelectorAll('canvas[data-loaded=yes]').length===3,null,{timeout:5000})
  if([0,1,4,6,7,9].includes(i))await p.locator('article').screenshot({path:fileURLToPath(here('compare'+i+'.png'))})
 }
 console.log('10 comparisons loaded')
}finally{await b.close()}
