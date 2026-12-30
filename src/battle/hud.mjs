import {skills,abilities} from './battle.mjs'
export const $=id=>document.getElementById(id)
const icons={
 move:'M5 25 27 4l-8 25-4-10z M15 19 27 4',
 hit:'M7 23 21 4 29 2 26 10 10 25 M27 4 9 23 M4 18l11 10 M9 23 3 29',
 arrow:'M5 5Q23 7 26 26L5 5M1 30 29 2 21 5M29 2 26 11M6 24l-1-6M7 25l6 1',
 stab:'M4 3 22 20 19 23 7 14zM28 3 22 14 9 23 7 20zM3 17l10 10M29 17 19 27M7 23l-5 6M21 23l6 6',
 nova:'M16 30 12 10 16 2 20 10z M12 26 4 18 2 8 9 14z M20 26 28 18 30 8 23 14z M9 23h14',
 cure:'M16 30Q2 26 3 14 16 15 16 30 29 14 29 14Q30 27 16 30M9 17Q8 10 16 2 24 10 23 17M16 8v10M11 13h10',
 water:'M16 2Q5 15 6 20a10 10 0 0 0 20 0Q26 15 16 2M10 21q3 6 9 4M1 11q6-1 9-7',
 ice:'M16 2v28M4 9l24 14M4 23 28 9M11 5l5 5 5-5M11 27l5-5 5 5M4 15l6-2-2-6M24 25l-2-6 6-2M4 17l6 2-2 6M24 7l-2 6 6 2',
 fire:'M16 30C1 27 4 15 10 10Q9 15 13 16 19 8 13 2 25 5 22 18L27 13Q32 26 16 30M16 29Q9 24 18 18 23 25 16 29',
 bolt:'M19 2 5 19l10-1-3 13 16-20-11 2zM2 11 8 6M28 20l-6 7',
 wind:'M2 13H19C29 13 27 2 20 4Q17 4 17 8M8 18h17q7 0 5-6M3 23h13q6 1 2 6h-4',
 earth:'M2 28 7 11 12 13 17 3 23 9 30 28zM8 27 17 3M18 28 23 9M3 24h24',
 shove:'M2 13h13l-6-9 20 12L9 28l6-9H2M5 6l4 4M5 26l4-4',
 guard:'M16 2 28 7 26 20Q22 28 16 30 10 28 6 20L4 7zM16 7v19M10 14h12'
}
const tints={move:'#426454',hit:'#9a6f43',arrow:'#995a26',stab:'#9f4162',cure:'#3b9866',nova:'#614693',water:'#2378a2',ice:'#44a5ae',fire:'#c84224',bolt:'#744ca3',earth:'#a38144',wind:'#448974',guard:'#586c77',shove:'#87432b'}
export const symbol=k=>'<svg viewBox="0 0 32 32"><path d="'+icons[k]+'"/></svg>'
import {floor,river,rocks,land,S,point} from './battle.mjs'
const bar=(cls,v,max,text='')=>'<i class="'+cls+'" style="--w:'+100*v/max+'%">'+text+'</i>'
const bars=(u,large=false)=>'<span class="bars">'+
 bar('armor',u.armor,u.capA,large?u.armor+'/'+u.capA:'')+bar('ward',u.ward,u.capW,large?u.ward+'/'+u.capW:'')+
 bar('hp',u.hp,u.max,large?u.hp+'/'+u.max:'')+'</span>'
const stats=u=>u.name+' · 生命 '+u.hp+'/'+u.max+'　物甲 '+u.armor+'　法甲 '+u.ward+(u.stun?'　受控':'')
export const skillText=k=>{
 const s=skills[k]
 return '<b>'+s.title+'　'+(s.ap?s.ap+' AP':'')+'</b>'+(s.power?s.power+({phy:' 物伤',mag:' 法伤',heal:' 治疗'})[s.type]:'')+(s.range?'　距离 '+s.range+' 米':'')+'<br>'+s.desc
}
// The chart is north-up. Its paper and relief are static, all pins use live world coordinates.
function chart(game,actors,pan){
 const map=$('map'),ink=map.getContext('2d'),paper=document.createElement('canvas')
 paper.width=paper.height=400
 const ctx=paper.getContext('2d'),img=ctx.createImageData(400,400),px=x=>200+14*x
 let seed=19
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let j=0;j<400;j++)for(let i=0;i<400;i++){
  const x=(i-200)/14,z=(j-200)/14,y=floor(x,z),stream=Math.abs(x-river(z))
  const noise=rnd()-.5,trail=Math.abs(z-.32*Math.sin(.68*x))
  const base=stream<1.45+noise*.19?[92,147,150]:trail<1.09+noise*.38?[220,187,136]:
   Math.abs(x)>11||Math.abs(z)>8?[103,121,77]:[181,171,112]
  const shade=noise*32+Math.sin(8*y)*9+(floor(x+.18,z+.18)-y)*110
  const k=(i+j*400)*4
  for(let n=0;n<3;n++)img.data[k+n]=base[n]+shade
  img.data[k+3]=255
 }
 ctx.putImageData(img,0,0)
 function disk(c,x,y,r,fill,stroke,w=2){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=fill;c.fill()
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
 }
 for(let j=0;j<980;j++){
  const x=rnd()*28-14,z=rnd()*28-14
  if(Math.abs(z)<1.5||Math.abs(x-river(z))<2.1||Math.abs(x)<10&&Math.abs(z)<7)continue
  const r=2+rnd()*9
  disk(ctx,px(x),px(z),r,'#273e2a66')
  disk(ctx,px(x)-2,px(z)-3,r*.8,rnd()<.2?'#ad774c99':'#9daa6388')
 }
 for(const [x,z,r] of rocks){
  disk(ctx,px(x),px(z),r*14,'#514a39aa','#615538')
  disk(ctx,px(x)-4,px(z)-4,r*11,'#a79979')
 }
 ctx.fillStyle='#493724';ctx.fillRect(159,179,82,42)
 for(let i=0;i<14;i++){ctx.fillStyle=i%2?'#be8556':'#d29a63';ctx.fillRect(160+i*5.7,183,5,34)}
 const edge=ctx.createRadialGradient(200,200,112,200,200,200)
 edge.addColorStop(0,'#ffeeab08');edge.addColorStop(.86,'#19170877');edge.addColorStop(1,'#100a04ed')
 ctx.fillStyle=edge;ctx.fillRect(0,0,400,400)
 $('chart').onclick=e=>{
  const rect=map.getBoundingClientRect()
  const x=((e.clientX-rect.left)/rect.width-.5)*400/14,z=((e.clientY-rect.top)/rect.height-.5)*400/14
  if(Number.isFinite(x+z))pan(Math.min(11,Math.max(-11,x)),Math.min(8,Math.max(-8,z)))
 }
 let last=''
 return (center,angle,distance,time)=>{
  const key=[center.x,center.z,angle,distance].map(v=>v.toFixed(3)).join()+'@'+time
  if(last===key)return
  last=key
  ink.drawImage(paper,0,0)
  for(const i of game.surface.active){
   const kind=game.surface.kind[i],p=point(i)
   if(kind===S.water||!kind)continue
   ink.fillStyle=['','','#90532c8c','#e44922ce','#ddffffc0','#9024ffff','#4b3a24','#ffffffe0'][kind]
   ink.fillRect(px(p.x)-3.5,px(p.z)-3.5,7,7)
  }
  ink.save();ink.translate(px(center.x),px(center.z));ink.rotate(-angle)
  const r=Math.min(distance*4,95)
  ink.beginPath();ink.moveTo(0,0);ink.lineTo(-r*.62,-r);ink.lineTo(r*.62,-r);ink.closePath()
  ink.fillStyle='#fff5ce44';ink.fill();ink.strokeStyle='#fff7c3aa';ink.lineWidth=2;ink.stroke()
  disk(ink,0,0,10,'#2e2419aa','#ffe5a9',3);ink.restore()
  for(const u of game.living){
   const v=actors[u.id].group.position,x=px(v.x),z=px(v.z)
   if(u===game.actor)disk(ink,x,z,14,'#261911','#ffef98',3)
   disk(ink,x,z,8,u.enemy?'#cd3720':'#0b7299','#26140f',3)
   disk(ink,x-1.5,z-2,3,u.enemy?'#ffd789':'#c2ffff')
  }
 }
}
export function hud(game,actors,portraits,select,focus,hover,pan){
 const tags=game.units.map(()=>{
  const el=document.createElement('div');el.className='tag';$('marks').append(el);return el
 })
 const map=chart(game,actors,pan)
 const avatar=u=>'<img alt="'+u.name+'" src="'+portraits[u.model]+'">'
 const badges=u=>{
  const k=game.kind(u),list=[]
  if(u.stun)list.push(['ice','受控'])
  if(k)list.push([['','water','fire','fire','ice','bolt','earth','wind'][k],land[k]])
  if(u.used.has('guard'))list.push(['guard','守势'])
  return list.map(([icon,label])=>'<span class="badge" style="--h:'+tints[icon]+'" title="'+label+'">'+symbol(icon)+'<em>'+label+'</em></span>').join('')
 }
 function target(u,detail=''){
  const box=$('target');box.hidden=!u
  if(!u)return
  box.innerHTML='<strong>'+u.name+'</strong><div class="frame">'+bars(u,true)+'</div><small>'+detail+'</small><div>'+badges(u)+'</div>'
 }
 function render(current,busy){
  const u=game.actor
  $('round').textContent='第 '+game.round+' 回合'
  $('objective').textContent='击退 '+(6-game.living.filter(a=>a.enemy).length)+' / 6'
  $('ap').innerHTML=Array.from({length:4},(_,j)=>'<i class="'+(j<u.ap?'on':'')+'"></i>').join('')
  $('ap').title='剩余 '+u.ap+' / 4 AP'
  $('turn').textContent=game.result||(u.enemy?'敌方行动':busy?'行动中':current==='move'?'我方回合':skills[current].title)
  $('hint').classList.toggle('enemy',u.enemy)
  $('meter').innerHTML=bars(u,true)
  $('meter').title=stats(u)
  $('last').textContent=game.log[0]
  const sorted=[...game.units.slice(u.id),...game.units.slice(0,u.id)].filter(a=>a.hp)
  $('order').innerHTML=sorted.map(a=>'<button data-id="'+a.id+'" title="'+stats(a)+'" class="portrait '+(a.enemy?'enemy ':'')+(a===u?'active':'')+'">'+avatar(a)+bar('hp',a.hp,a.max)+(a===u?'<b>'+a.name+'</b>':'')+'</button>').join('')
  $('party').innerHTML=game.units.filter(a=>!a.enemy).map(a=>'<button title="'+stats(a)+'" data-id="'+a.id+'" class="hero '+(a===u?'active':'')+'" '+(a.hp?'':'disabled')+'>'+avatar(a)+bars(a)+'<span class="buffs">'+badges(a)+'</span></button>').join('')
  for(const node of document.querySelectorAll('[data-id]')){
   const unit=game.units[+node.dataset.id]
   node.onclick=()=>focus(unit)
   node.onmouseenter=()=>{hover('');target(unit)}
   node.onmouseleave=()=>{hover('');target(null)}
  }
  for(const a of game.units){
   const tag=tags[a.id]
   tag.className='tag '+(a.enemy?'enemy ':'')+(a===u?'active':'')
   tag.innerHTML='<b>'+(a.stun?'❄ ':'')+a.name+'</b>'+bars(a)
  }
  $('skills').innerHTML=abilities(u).map((k,j)=>'<button data-key="'+k+'" aria-label="'+skills[k].title+'" class="skill '+(current===k?'selected':'')+'" style="--h:'+tints[k]+'" '+(busy||u.enemy||u.ap<skills[k].ap||!u.ap||u.used.has(k)?'disabled':'')+'><sub>'+('1234567890-'[j])+'</sub><sup>'+(skills[k].ap||'')+'</sup>'+symbol(k)+'<span>'+skills[k].title+'</span></button>').join('')
  for(const node of $('skills').children){
   node.onclick=()=>select(node.dataset.key)
   node.onmouseenter=()=>hover(skillText(node.dataset.key))
   node.onmouseleave=()=>hover('')
  }
  $('end').disabled=busy||u.enemy||!!game.result
 }
 return {render,tags,target,map}
}
