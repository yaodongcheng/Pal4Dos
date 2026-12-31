import {stunts,clock} from './stunts.mjs'
import {spells,spellTrack} from './magic.mjs'
const {actors,effects,skills,worlds,layouts}=window.ATLAS
const index=(rows,key)=>new Map(rows.map(o=>[key(o),o]))
const fx=index(effects,e=>e.name.toLowerCase())
const actor=index(actors,a=>a.id)
const skill=index(skills,s=>s.id)
export const effect=name=>fx.get(name?.toLowerCase().replace(/\.(eft|hef)$/,''))
export const names={actors:'角色',clips:'动画',effects:'特效',skills:'技能',worlds:'场景'}
export const labels={Magic:'仙术',Stunt:'特技',Skill:'效果参数'}
import {cameraOnly} from './fx-kind.mjs'
export {cameraOnly}
export const visual=e=>e&&(e.textures.length||e.models.length||cameraOnly(e))
export const key=o=>o.tab+'/'+o.id
export const unique=list=>[...new Set(list.filter(Boolean))]
export function matches(o,q){return o.search.includes(q.trim().toLowerCase())}
const clips=[]
function init(o,tab,title,code,group){
 Object.assign(o,{tab,title,code,group,related:[],search:[title,code,group,o.id].join(' ').toLowerCase()})
}
function link(o,b){
 if(!o||!b||o===b)return
 for(const [a,c] of [[o,b],[b,o]])if(!a.related.includes(c)){
  a.related.push(c);a.search+=' '+(c.title+' '+c.code+' '+c.id).toLowerCase()
 }
}
for(const e of effects)init(e,'effects',e.name,e.kind,cameraOnly(e)?'镜头':visual(e)?e.kind:'仅参数')
for(const a of actors){
 init(a,'actors',a.name,a.id,a.type)
 for(const c of a.clips){
  c.id=a.id+'~'+c.name
  init(c,'clips',a.name+' · '+c.name,a.id,c.marks.some(m=>effect(m.ef))?'带特效':c.marks.length?'有事件':'纯动作')
  c.actor=a;clips.push(c);link(c,a)
  for(const m of c.marks)link(c,effect(m.ef))
 }
}
for(const s of skills)init(s,'skills',s.r.NAME||'效果参数 '+s.id,s.id,labels[s.kind])
for(const s of skills){
 const r=s.r
 s.casts=s.owners.map(id=>actor.get(id+r.ANIMATION)||actor.get(id)).filter(Boolean)
 s.actions=unique(s.casts.map(a=>a.clips.find(c=>c.name===r.ANIMATION)))
 s.effects=unique([r.ANIMATION,r.EFFECT,r.TARGET_EF,r.EF,r.EF1].map(effect))
 const spell=spells.get(s.id)
 if(spell){
  // The magic table can name a different skill in ANIMATION. Only
  // TARGET_EF belongs at the receiver. Z07 is shared, not a unique stunt.
  s.casts=[actor.get(spell.caster)]
  s.actions=[s.casts[0].clips.find(c=>c.name==='Z07')]
  s.effects=[effect(r.TARGET_EF)]
  s.spell=spellTrack(spell,s.actions[0])
 }
 for(const a of s.casts){link(s,a);link(s,actor.get(a.id.slice(0,3)))}
 for(const c of s.actions){
  link(s,c)
  for(const m of c.marks)link(s,effect(m.ef))
 }
 for(const e of s.effects)link(s,e)
 link(s,skill.get(String(r.ATTACHED_SKILL)))
 s.search+=' '+[r.ANIMATION,r.DESCRIPTION,r.PROP,r.TARGET_EF].join(' ').toLowerCase()
}
const bypath=index(worlds,w=>w.path.toLowerCase())
for(const w of worlds){
 const [type,g,section,file]=w.path.split('/')
 w.combat=type==='combatworld'
 init(w,'worlds',w.name||section,(g===section.toLowerCase()?'':g.toUpperCase()+'/')+file.slice(0,-4),w.combat?'战场':'探索')
 w.search+=' '+w.path.toLowerCase()
}
layouts.forEach((l,i)=>{
 l.id='l'+i
 const region=l.group
 init(l,'worlds',l.name||l.scene,region+'/'+l.scene,'分区')
 const parent=l.world_parent_candidate
 l.world=bypath.get((l.world_bsp||`world/${region}/${parent}/${parent}.bsp`).toLowerCase())
 if(l.world_bsp&&l.world)l.world.layout=l
 link(l,l.world)
 for(const m of l.models){
  link(l,actor.get(m))
  if(l.world_bsp)link(l.world,actor.get(m))
 }
})
export const db={actors,clips,effects,skills,worlds:[...worlds,...layouts]}
export const filters={actors:['全部','主角','敌人','其他'],clips:['全部','带特效','有事件','纯动作'],effects:['全部','EFT','HEF','镜头','仅参数'],skills:['全部','仙术','特技','效果参数'],worlds:['地图','战场','探索','分区']}
export const all=index(Object.values(db).flat(),key)
export const defaults={actors:actors[0],clips:clips.find(c=>c.id==='101T01~T01'),effects:effect('H_TY01_2'),skills:skill.get('5501'),worlds:worlds[0]}
export function plan(o,choice=0){
 if(o.spell){
  const s=o.spell
  const layers=[{e:o.effects[0],start:s.release,target:true,bind:o.r.TARGET_BIND,stop:s.duration}]
  return {c:o.actions[0],layers,stunt:s,duration:s.duration}
 }
 const c=o.tab==='clips'?o:o.tab==='actors'?o.clips[choice]:o.actions?.[choice]
 const skillEntry=o.tab==='skills'?o:c?.related.find(x=>x.tab==='skills'&&stunts.has(x.id))
 const stunt=c&&stunts.get(skillEntry?.id)
 const layers=[]
 const add=(e,start=0,target=false,bind='',stop=Infinity)=>{
  if(e&&!layers.some(l=>l.e===e&&l.start===start&&l.bind===bind&&l.target===target))layers.push({e,start,target,bind,stop})
 }
 if(o.tab==='effects')add(o)
 if(c)for(const [i,m] of c.marks.entries())if(m.ef&&!/^efs/i.test(m.tag)){
  const slot=m.tag.match(/^ef(\d+)$/i)?.[1]
  const end=slot&&c.marks.slice(i+1).find(n=>['ef'+slot,'efs'+slot].includes(n.tag.toLowerCase()))
  add(effect(m.ef),m.t,false,m.bind,end?.t)
 }
 if(o.tab==='skills'||stunt){
  const impact=c?.marks.find(m=>m.tag==='ATK')?.t??layers.flatMap(l=>l.e.atk.map(t=>t+l.start))[0]??0
  for(const e of skillEntry.effects){
   const hit=!!c&&e===effect(skillEntry.r.TARGET_EF)
   if(!layers.some(l=>l.e===e))add(e,hit?impact:0,hit,skillEntry.r.TARGET_BIND)
  }
  if(stunt?.id===5520)add(effect('H_TM03.2'),impact,false,'hook_ef_pos',impact+2)
  if(stunt?.id===5522)add(effect('H_TM05.3'),impact,false,'hook_ef_pos',impact+2)
  if([5523,5524].includes(stunt?.id))add(effect('H_TM05.3'),0,false,'hook_ef_pos',1.9)
 }
 const duration=clock(stunt?.id,Math.max(c?.duration||0,...layers.filter(l=>visual(l.e)).map(l=>Math.min(l.stop,l.start+l.e.duration))))
 return {c,layers,duration,stunt}
}
