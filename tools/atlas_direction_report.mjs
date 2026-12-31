// Build a local review sheet from the actual atlas renders and the offline
// video chunks, without embedding a copy of the source movie or its audio.
import {readFileSync,writeFileSync} from 'node:fs'
import {phaseNames} from '../src/atlas/direction.mjs'
import assert from 'node:assert/strict'
const magic=process.argv.includes('--magic')
const title=magic?'五系仙术':'四主角特技'
const out=new URL('../docs/.local/'+(magic?'magic':'stunts')+'/direction/',import.meta.url)
const dist=new URL('../dist/atlas/',import.meta.url)
const library=JSON.parse(readFileSync(new URL('catalog.js',dist),'utf8').slice(13,-1))
let pack=-1,frames,nav='',contents='',count=0
const get=n=>{
 const key=Math.floor(n/60)
 if(key!==pack){
  const src=readFileSync(new URL((magic?'reference/magic/':'reference/')+key+'.js',dist),'utf8')
  frames=JSON.parse(src.slice(src.indexOf(',')+1,-2))
  pack=key
 }
 return frames[n%60]
}
for(let id=magic?5000:5501;id<=(magic?5029:5524);id++){
 const name=library.skills.find(s=>s.id==id).r.NAME
 const rows=JSON.parse(readFileSync(new URL(id+'.json',out)))
 const labels=id===5502?['初亮','离弦','衰减','消散']:phaseNames[id]||['起光','强光','衰减','收尾']
 const [rise,peak,fade,end]=rows
 assert.ok(peak.sum>0&&rise.sum>0,id+' missing effect')
 if(![5509,5520,5522].includes(id))assert.ok(end.sum<peak.sum*.15,id+' lingering effect')
 nav+='<a href="#s'+id+'">'+name+'</a>'
 contents+='<section id="s'+id+'"><h2>'+name+' <a href="../../../../dist/atlas/index.html#skills/'+id+'">打开互动图鉴 ↗</a></h2><div>'
 rows.slice(0,4).forEach(({sec,n},i)=>{
  const source=n==null?'<aside>录像已切走</aside>':'<img loading="lazy" src="'+get(n)+'" alt="原片第 '+n+' 帧">'
  contents+='<figure><figcaption>'+labels[i]+' <small>'+(n==null?'脚本':(n/30).toFixed(2)+'s · #'+n)+'</small></figcaption>'+source+
   '<img loading="lazy" src="'+id+'-'+i+'.jpg" alt="图鉴画面"><small>图鉴 '+sec.toFixed(2)+'s</small></figure>'
  count++
 })
 contents+='</div></section>'
}
writeFileSync(new URL('index.html',out),`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · 分镜对照</title>
<style>
*{box-sizing:border-box}body{background:#0a1719;color:#e4ede8;max-width:1360px;margin:auto;padding:20px;font:15px/1.6 "Microsoft YaHei",sans-serif}h1,h2,figcaption{font-family:SimSun,serif;color:#f0ce92}h2 a,small{font:13px system-ui;color:#a7c5bf;float:right}small{padding:4px 0}nav,div{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}nav{grid-template-columns:repeat(6,1fr)}a{color:#a6ecde;text-decoration:none}a:hover{color:#fff}nav a{border-bottom:1px solid #26524d;padding:6px}section{padding:10px 0;border-bottom:1px solid #30524e}figure{margin:0}figcaption{line-height:30px;font-weight:bold}img,aside{display:grid;width:100%;aspect-ratio:${magic?'8/5':'4/3'};background:#102524;place-items:center;margin-bottom:3px;color:#94b9b6}footer{position:fixed;bottom:12px;right:12px;background:#244744;padding:6px 10px;border-radius:6px}@media(max-width:850px){nav{grid-template-columns:repeat(3,1fr)}div{grid-template-columns:repeat(2,1fr)}figcaption small{display:block;float:none}}</style>
<h1 id="top">${title} · 分镜对照</h1><p>上排是本地录像，下排是图鉴在对应时刻的渲染。每招选四个阶段，按动作姿势配对。录像时间与图鉴时间分开标注，场地和陪演为示意。</p><nav>${nav}</nav>${contents}<footer><a href="#top">回到目录 ↑</a></footer></html>`)
console.log('Reviewed stages',count)
