import {skills,abilities} from './battle.mjs'
import {states,has,describe,stateName,stateHints} from './affinities.mjs'
import {traits,boonIcons} from './party.mjs'
import {skillIcon} from './art.mjs'
import {drawBar} from './windows.mjs'
export const $=id=>document.getElementById(id)
const icons={
 poison:'M16 2Q2 18 6 24Q16 35 26 24Q30 18 16 2M12 15l8 8M20 15l-8 8',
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
const tints={poison:'#667e18',move:'#426454',hit:'#9a6f43',arrow:'#995a26',stab:'#9f4162',cure:'#3b9866',nova:'#614693',water:'#2378a2',ice:'#44a5ae',fire:'#c84224',bolt:'#744ca3',earth:'#a38144',wind:'#448974',guard:'#586c77',shove:'#87432b'}
export const symbol=k=>'<svg viewBox="0 0 32 32"><path d="'+icons[k]+'"/></svg>'
import {land,S,point} from './battle.mjs'
const bar=(cls,v,max,text='',next=v)=>'<i class="'+cls+'" style="--w:'+100*v/(max||1)+'%;--next:'+100*next/(max||1)+'%">'+text+'</i>'
const resolveLabel=u=>u.awake?'清醒':u.stagger?'失衡':u.protected?'受控':!u.resolve?'破定':'定力'
const resolveHint=u=>u.awake?'免疫削定和强控，持续至本次完整行动结束':u.stagger?'首领失衡，行动点 −2':
 u.protected?'本次强控不能叠加':!u.resolve?'符合招式条件即可控制，未受控则行动结束恢复一半定力':'只抵御强控，不吸收伤害'
export const bars=(u,large=false,after={})=>'<span class="bars">'+
 (u.formal?bar('resolve'+(u.awake?' awake':!u.resolve?' broken':''),u.resolve,u.resolveMax,large?'<span>'+resolveLabel(u)+'</span><span>'+u.resolve+'/'+u.resolveMax+'</span>':'',after.resolve):
 bar('armor',u.armor,u.capA,large?u.armor+'/'+u.capA:'',after.armor)+bar('ward',u.ward,u.capW,large?u.ward+'/'+u.capW:'',after.ward))+
 bar('hp',u.hp,u.max,large?(u.formal?'精 ':'')+u.hp+'/'+u.max:'',after.hp)+'</span>'
const stats=u=>u.name+' · 生命 '+u.hp+'/'+u.max+(u.formal?'　定力 '+u.resolve+'/'+u.resolveMax+'　速 '+u.values.speed:'　物甲 '+u.armor+'　法甲 '+u.ward)+(u.stun?'　受控':'')
export const skillText=(k,s=skills[k])=>{
 return '<b>'+s.title+'　'+(s.ap?s.ap+' AP':'')+(s.qi?'　'+s.qi+' 气':s.mp?'　'+s.mp+' 神':'')+'</b>'+(s.formula??(s.power?s.power+({phy:' 物伤',mag:' 法伤',heal:' 治疗'})[s.type]:''))+(s.range?'　距离 '+s.range+' 米':'')+'<br>'+s.desc+(s.terrainText?'　'+s.terrainText:'')
}
// The chart is north-up. Its paper and relief are static, all pins use live world coordinates.
function chart(game,actors,pan,paper){
 const map=$('map'),ink=map.getContext('2d'),px=x=>200+14*x
 const base=document.createElement('canvas')
 map.width=map.height=base.width=base.height=800
 const ctx=base.getContext('2d')
 ctx.scale(2,2);ink.scale(2,2)
 ctx.drawImage(paper,0,0,400,400)
 function disk(c,x,y,r,fill,stroke,w=2){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=fill;c.fill()
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
 }
 ctx.save();ctx.translate(200,200)
 for(const r of [175,160,101,33]){
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.strokeStyle='#465571';ctx.lineWidth=r===175?8:1.8;ctx.stroke()
 }
 for(let j=0;j<32;j++){ctx.rotate(Math.PI/16);ctx.fillStyle='#4a6270';ctx.fillRect(159,-2,j%4?6:16,4)}
 ctx.restore()
 const edge=ctx.createRadialGradient(200,200,112,200,200,200)
 edge.addColorStop(0,'#ffeeab08');edge.addColorStop(.86,'#19170877');edge.addColorStop(1,'#100a04ed')
 ctx.fillStyle=edge;ctx.fillRect(0,0,400,400)
 $('chart').onclick=e=>{
  const rect=map.getBoundingClientRect()
  const x=((e.clientX-rect.left)/rect.width-.5)*400/14,z=((e.clientY-rect.top)/rect.height-.5)*400/14
  if(Number.isFinite(x+z))pan(Math.min(11,Math.max(-11,x)),Math.min(8,Math.max(-8,z)))
 }
 let last=''
 function update(center,angle,distance,time){
  const key=[center.x,center.z,angle,distance].map(v=>v.toFixed(3)).join()+'@'+time
  if(last===key)return
  last=key
  ink.drawImage(base,0,0,400,400)
  surfaces(ink)
  ink.save();ink.translate(px(center.x),px(center.z));ink.rotate(-angle)
  const r=Math.min(distance*4,95)
  ink.beginPath();ink.moveTo(0,0);ink.lineTo(-r*.62,-r);ink.lineTo(r*.62,-r);ink.closePath()
  ink.fillStyle='#fff5ce44';ink.fill();ink.strokeStyle='#fff7c3aa';ink.lineWidth=2;ink.stroke()
  disk(ink,0,0,10,'#2e2419aa','#ffe5a9',3);ink.restore()
  pins(ink,1)
 }
 // A journal zoom changes the ground scale, while pins stay legible at 24px.
 function atlas(c,x,y,d){
  c.save();c.translate(x,y);c.scale(d/400,d/400)
  c.drawImage(base,0,0,400,400)
  surfaces(c,true)
  pins(c,1.3*400/d)
  c.restore()
 }
 function surfaces(ink,soft=false){
  const colors=['','#299febad','#90532c8c','#e44922ce','#ddffffc0','#9024ffff','#4b3a24','#ffffffe0','#98c94cd8','#9b7558c0']
  for(const i of game.surface.active){
   const kind=game.surface.kind[i],p=point(i)
   if(!kind)continue
   const x=px(p.x),y=px(p.z)
   if(soft){
    const wet=ink.createRadialGradient(x,y,1,x,y,8)
    wet.addColorStop(0,colors[kind]);wet.addColorStop(1,'transparent')
    ink.fillStyle=wet;ink.fillRect(x-8,y-8,16,16)
   }else{
    ink.fillStyle=colors[kind];ink.fillRect(x-3.5,y-3.5,7,7)
   }
  }
 }
 function pins(ink,size){
  const cast=game.storyCast
  for(const u of cast?cast.filter(a=>a.group.visible).map(a=>a.unit):game.living){
   const v=(cast?cast.find(a=>a.unit===u):actors[u.id]).group.position,x=px(v.x)/size,z=px(v.z)/size
   ink.save();ink.scale(size,size)
   if(u===game.actor)disk(ink,x,z,15,'#302417','#fff3b1',3)
   if(u.enemy){
    ink.save();ink.translate(x,z);ink.rotate(Math.PI/4)
    ink.fillStyle='#611e16';ink.fillRect(-8,-8,16,16)
    ink.fillStyle='#e24930';ink.fillRect(-5,-5,10,10);ink.restore()
   }else disk(ink,x,z,9,'#118d92','#10292c',3)
   disk(ink,x,z,3,u.enemy?'#ffe6a1':'#caffef')
   ink.restore()
  }
 }
 return {update,atlas}
}
export function hud(game,actors,portraits,select,focus,hover,pan,paper,pointUnit=()=>{}){
 const tags=game.units.map(()=>{
  const el=document.createElement('div');el.className='tag';$('marks').append(el);return el
 })
 const map=chart(game,actors,pan,paper)
 function cost(n){
  const ap=game.actor.ap
  Array.from($('ap').children).forEach((pip,i)=>pip.classList.toggle('spent',i<ap&&i>=ap-n))
 }
 const avatar=u=>'<img alt="'+u.name+'" src="'+portraits[u.model]+'">'
 const badges=u=>{
  const k=game.kind(u),list=[]
  const details=describe(u,game.units)
  states(u).forEach(({id,remaining},i)=>list.push([{
   burn:'fire',poison:'poison',wet:'water',chill:'ice',frozen:'ice',shock:'bolt',root:'earth'
  }[id],stateName(states(u)[i])+' '+remaining,details[i]]))
  if(u.formal&&(u.awake||!u.resolve))list.push(['guard',resolveLabel(u),resolveHint(u)])
  if(u.stun)list.push(['ice','受控'])
  for(const [k,n] of Object.entries(u.status)){
   const note=stateHints[k]?' · '+stateHints[k]:k==='reflect'?(u.mirrorRound===game.round?' · 本轮已反弹':' · 首次物攻反弹 25%'):
    k==='absorb'?' · 下一招法伤转精':k==='wall'?' · 抵挡一招物攻':k==='spellGuard'?' · 抵挡一招法术':
    k==='sleep'?' · 直击惊醒':k==='rebirth'?' · 倒下恢复 30% 精':k==='block'?' · 下次物理直击减半':k==='sword'?
    (u.swordRound===game.round?' · 本轮已反制':' · 可御剑反制'):''
   list.push([boonIcons[k]??'guard',(traits[k]??k)+' '+n+' 回合'+note,null,n])
  }
  if(k){
   const icon=['','water','fire','fire','ice','bolt','earth','wind','poison','earth'][k]
   const badge=list.find(([key])=>key===icon)
   const ground='地表·'+land[k]
   if(badge)badge[2]=(badge[2]??badge[1])+' · '+ground
   else list.push([icon,ground])
  }
  if(u.used.has('guard'))list.push(['guard','守势'])
  return list.map(([icon,label,detail,n])=>'<span class="badge" style="--h:'+(tints[icon]??tints.guard)+'" title="'+(detail??label)+'">'+
   (icons[icon]?symbol(icon):skillIcon(icon)+'<small>'+n+'</small>')+'<em>'+label+'</em></span>').join('')
 }
 function target(u,detail='',after){
  const box=$('target');box.hidden=!u
  if(!u)return
  box.innerHTML='<strong>'+u.name+'</strong><div class="frame">'+bars(u,true,after)+'</div><small>'+detail+'</small><div>'+badges(u)+'</div>'
 }
 function render(current,busy){
  const u=game.actor
  $('locale').textContent=game.chapter.area
  $('round').textContent='第 '+game.round+' 回合'
  $('objective').textContent=game.objective
  $('ap').innerHTML=Array.from({length:6},(_,j)=>'<i class="'+(j<u.ap?'on':'')+'"></i>').join('')
  $('ap').title='剩余 '+u.ap+' / 6 AP'
  $('turn').textContent=game.result||(game.forced?(u.status.mad?'狂 · 强制攻击':'乱 · 失去控制'):u.enemy?(game.castingTitle||'敌方行动'):busy?'行动中':current==='move'?'我方回合':skills[current].title)
  $('hint').classList.toggle('enemy',u.enemy)
  const bag=$('veil')
  const inspected=bag.hidden?u:game.units[bag.dataset.inspect]??u
  $('meter').innerHTML=bars(inspected,bag.hidden)
  const resources=inspected.formal&&!inspected.enemy
  $('ap').dataset.qi=resources?'气 '+inspected.qi:''
  $('ap').dataset.spirit=resources?'神 '+inspected.mp:''
  if(resources)$('ap').title+='　气 '+inspected.qi+'/100 · 特技　神 '+inspected.mp+'/'+inspected.maxMp+' · 仙术'
  $('meter').title=stats(inspected)+(inspected.formal?' · '+resolveHint(inspected):'')+' · 神 '+inspected.mp+'/'+inspected.maxMp
  $('last').textContent=game.log[0]
  document.body.classList.toggle('explore',game.explore)
  $('end').querySelector('span').textContent=game.explore?'发起战斗':'结束回合'
  if(game.explore){
   $('round').textContent='战前布阵'
   $('objective').textContent=game.objective
   $('turn').textContent=current==='move'?u.name+' · '+(game.stage===-2?'同门相争':game.detached.has(u.id)?'单独行动':'队伍同行'):skills[current].title+' · 开战'
  }
  const sorted=[...game.order.slice(game.index),...game.order.slice(0,game.index)].filter(a=>a.hp)
  $('order').innerHTML=sorted.map(a=>'<button data-id="'+a.id+'" title="'+[stats(a),...describe(a,game.units)].join(' · ')+'" class="portrait '+(has(a,'frozen')||a.status.sleep||a.status.bind?'iced ':'')+(a.enemy?'enemy ':'')+(a===u?'active':'')+'">'+avatar(a)+bar('hp',a.hp,a.max)+(a===u?'<b>'+a.name+'</b>':'')+'</button>').join('')
  const party=game.storyCast?game.storyCast.filter(a=>!a.unit.enemy).map(a=>game.units.find(b=>b.model===a.unit.model)):game.units.filter(a=>!a.enemy&&(!a.absent||game.sceneActors?.has(a.model)))
  $('party').innerHTML=party.map(a=>'<button title="'+stats(a)+'" data-id="'+a.id+'" class="hero '+(a===u?'active':'')+'" '+(game.storyCast||a.hp||skills[current]?.effect==='revive'?'':'disabled')+'>'+avatar(a)+bars(a.absent?{...a,hp:a.max}:a)+'<span class="buffs">'+badges(a)+'</span></button>').join('')
  for(const node of document.querySelectorAll('[data-id]')){
   const unit=game.units[+node.dataset.id]
   if(!game.storyCast&&unit.absent&&node.classList.contains('hero')){
    node.disabled=true;node.title=unit.name+' · 观战'
    const mark=document.createElement('span')
    mark.className='linkMark';mark.textContent='观';node.append(mark)
    continue
   }
   if(!game.storyCast&&game.explore&&game.stage!==-2&&node.classList.contains('hero')){
    const alone=game.detached.has(unit.id)
    node.classList.toggle('alone',alone)
    node.title+=' · 点击主控，右键'+(alone?'归队':'离队')
    const mark=document.createElement('span')
    mark.className='linkMark';mark.textContent=alone?'独':'随'
    node.append(mark)
   }
   node.onclick=()=>focus(unit)
   node.onmouseenter=()=>{hover('');pointUnit(unit);target(unit)}
   node.onmouseleave=()=>{hover('');pointUnit(null);target(null)}
  }
  for(const a of game.units){
   const tag=tags[a.id]
   tag.className='tag '+(a.enemy?'enemy ':'')+(a===u?'active':'')
   tag.innerHTML='<b>'+(has(a,'frozen')?'❄ ':a.stun?'✦ ':'')+a.name+'</b>'+bars(a)
  }
  drawBar(u,current,busy||game.forced,portraits,select,game.system)
  if(game.system)$('end').title='留力 · 本回合未耗气，保留至少 2 AP 可回 10 气'+(game.stage===-1?'　R 脱战':'')
  $('end').disabled=busy||game.forced||u.enemy||!!game.result
 }
 return {render,tags,target,map:map.update,atlas:map.atlas,cost}
}
