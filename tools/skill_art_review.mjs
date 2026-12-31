import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {skillIcon,glyph} from '../src/battle/art.mjs'
import {skills} from '../src/battle/battle.mjs'
const dest=new URL('../docs/.local/dos/',import.meta.url)
mkdirSync(dest,{recursive:true})
const data=name=>JSON.parse(readFileSync(new URL('../'+name,import.meta.url),'utf8'))
const {portraits}=data('dist/battle/battle-data.json')
const {heroes,skills:list}=data('docs/HERO-SKILLS.json')
const picture=({sheet,head:[x,y,w,h]})=>'<i class="head" style="aspect-ratio:'+w+'/'+h+';background-image:url(../../../dist/battle/'+sheet+');background-size:'+102400/w+'% '+102400/h+'%;background-position:'+100*x/(1024-w)+'% '+100*y/(1024-h)+'%"></i>'
const unit=(name,icon,href,tip)=>'<a href="'+href+'" title="'+tip+'">'+icon+name+'</a>'
const tile=s=>unit(s.name,skillIcon(s.id),'../../../dist/atlas/index.html#skills/'+s.id,s.id+' · '+s.source.prop)
const row=(label,body)=>'<section><h2>'+label+'</h2>'+body+'</section>'
const party=heroes.map(h=>row(picture(portraits[h.id])+h.name,list.filter(s=>!s.passive&&s.eligibleHeroes.length===1&&s.eligibleHeroes[0]===h.id).map(tile).join(''))).join('')
const spells=['水','火','雷','风','土'].map((e,i)=>row(glyph('emblems',i)+e+'灵',list.filter(s=>s.source.element===i).map(tile).join(''))).join('')
const orders=['move','hit','water','earth','shove','guard'].map(k=>unit(skills[k].title,skillIcon(k),'../../../dist/Pal4Dos.html',skills[k].desc)).join('')
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>卷云台 · 招式绘卷</title>
<style>
:root{--techniques:url(../../../assets/battle/techniques.png);--spells:url(../../../assets/battle/spells.png);--emblems:url(../../../assets/battle/emblems.png);--size:80px}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 45% 0%,#352621,#141112 70%);color:#f7e5cd;font:17px KaiTi,serif}
main{max-width:1000px;margin:auto;padding:16px}
header,footer{display:flex;align-items:center;gap:22px;flex-wrap:wrap}h1{margin:0 auto 0 0;font-weight:400;color:#fad89b;font-size:28px}
header{padding:10px 0 20px;border-bottom:1px solid #be9665}a{color:inherit;text-decoration:none}a:hover,a:focus-visible{color:#ffde83;filter:brightness(1.25)}
section{display:grid;grid-template-columns:1.2fr repeat(6,1fr);align-items:center;border-bottom:1px solid #72574780;text-align:center;padding:14px 0}
h2{font-weight:400;font-size:18px;margin:0;color:#edc892}
.art,.sigil,.head{display:block}.head,h2 .art{width:min(9vw,68px);margin:0 auto 6px;box-shadow:0 0 0 2px #876949;background-color:#4d3832}
h2 .art{aspect-ratio:1;border-radius:50%}
.sigil{width:min(11vw,var(--size));aspect-ratio:1;margin:0 auto 8px;border:2px solid var(--tint,#cd9b54);border-radius:6px;overflow:hidden;box-shadow:0 4px 9px #0009}
.sigil .art{width:100%;height:100%}
button{font:inherit;color:inherit;background:#211916;cursor:pointer;border:1px solid #9f7656;padding:6px 10px}
footer{padding:18px 0;color:#c3aa90}footer a{display:flex;align-items:center;gap:10px;color:#f7e5cd}footer .sigil{width:50px;margin:0}
@media(max-width:700px){body,h2{font-size:12px}main{padding:8px}header{gap:10px}h1{font-size:20px}}
</style><main><header><h1>卷云台　·　招式绘卷</h1><button id="size">切换图标大小</button><a href="../../../dist/Pal4Dos.html">进入战场 ↗</a></header>
${party}${spells}${row('战术指令',orders)}
<footer>${tile(list.find(s=>s.passive))}云天河专属被动　·　点击招式可查看本机图鉴演示</footer></main>
<script>let i=0;document.querySelector('#size').onclick=()=>document.documentElement.style.setProperty('--size',[80,52,116][++i%3]+'px')</script></html>`
writeFileSync(new URL('art.html',dest),html)
