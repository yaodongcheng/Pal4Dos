// Local visual review only. Never check in the captured game frames.
import {existsSync,readdirSync,writeFileSync} from 'node:fs'
const base=new URL('../docs/.local/arena/',import.meta.url)
const names={burn:'燃冰焚炎',snow:'雪舞冰封',frostBlade:'凝冰剑',xihe:'羲和斩',skySword:'剑啸九天',solarFlame:'羲和玄炎',restore:'归元真决'}
const files=readdirSync(new URL('original/',base))
const rows=Object.entries(names).map(([id,title])=>{
 const times=files.filter(f=>f.startsWith(id+'-')&&f.endsWith('.jpg')).map(f=>Number(f.slice(id.length+1,-4))).sort((a,b)=>a-b)
 if(!times.length||!times.every(t=>Number.isFinite(t)&&existsSync(new URL('review/'+id+'-'+t+'.jpg',base))))throw Error('Missing comparison frames for '+id)
 return {id,title,times}
})
const count=rows.reduce((sum,r)=>sum+r.times.length,0)
writeFileSync(new URL('compare.html',base),`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>玄霄 · 冰火招式对照</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0a121c;color:#eddbb7;font:16px/1.55 "Microsoft YaHei",sans-serif}
main{width:min(96%,1620px);margin:4vh auto}header,.strip{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
header{justify-content:space-between;margin:0 0 18px;border-bottom:1px solid #614d33;padding-bottom:12px}
h1{font:600 clamp(24px,3vw,34px) SimSun,serif;letter-spacing:.1em;margin:0}small,p{color:#a0b4c9}
button{font:inherit;cursor:pointer;background:#101e2b;border:1px solid #3d4e5c;color:#cfdae3;padding:6px 15px}
button[aria-pressed=true],button:hover{border-color:#edcc89;background:#382b1e;color:#ffe9bb}
section{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:20px 0}figure{position:relative;margin:0}
figcaption{position:absolute;top:0;left:0;background:#081421dd;padding:4px 12px;font-size:14px}
img{width:100%;display:block;aspect-ratio:5/3;border:1px solid #445565}
#times{margin:auto}#bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
p{text-align:center;font-size:14px;margin:18px auto}
@media(max-width:850px){section{grid-template-columns:1fr}main{margin:14px auto}button{padding:4px 8px;font-size:14px}#bar{justify-content:center}}
</style>
<main><header><h1>玄霄 · 冰火招式对照</h1><small>卷云台　|　同机位　·　${count} 组画面</small></header>
<nav id="skills" class="strip"></nav>
<section><figure><img id="before" alt="修改前"><figcaption>修改前</figcaption></figure>
<figure><img id="after" alt="调整后"><figcaption>调整后</figcaption></figure></section>
<div id="bar"><button id="prev">‹ 上一帧</button><div id="times" class="strip"></div><button id="next">下一帧 ›</button></div>
<p id="caption"></p></main>
<script>
const rows=${JSON.stringify(rows)},get=id=>document.getElementById(id)
let choice=0,index=3
function list(target,items,selected,fn){
 get(target).replaceChildren(...items.map((text,i)=>{
 const b=document.createElement('button')
 b.textContent=text;b.setAttribute('aria-pressed',i===selected);b.onclick=()=>fn(i)
 return b
 }))
}
function show(){
 const r=rows[choice],time=r.times[index],file=r.id+'-'+time+'.jpg'
 get('before').src='original/'+file;get('after').src='review/'+file
 get('caption').textContent=r.title+'　·　施放后 '+time.toFixed(2)+' 秒　|　左右方向键逐帧查看'
 list('times',r.times.map(t=>t.toFixed(2)+' s'),index,i=>{index=i;show()})
}
function select(i){
 choice=i;index=Math.min(rows[i].times.length-1,rows[i].id==='snow'?2:3)
 list('skills',rows.map(r=>r.title),choice,select);show()
}
function step(d){const n=rows[choice].times.length;index=(index+d+n)%n;show()}
get('prev').onclick=()=>step(-1);get('next').onclick=()=>step(1)
document.onkeydown=e=>{if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1)}
select(0)
</script></html>`)
console.log('Comparison frames',count)
