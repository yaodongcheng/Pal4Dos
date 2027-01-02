// Compile the same timeline as the atlas without shipping its demo cast or video.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {hitTimes,clock} from '../src/atlas/stunts.mjs'
import {soundEvents,soundTrack} from '../src/atlas/sound.mjs'
import {entries,register} from '../src/battle/party.mjs'
import {enemySkills as skills,artKey,artsFor,m19Ids,caveIds} from '../src/battle/enemy-arts.mjs'
import {monsters,arts} from '../src/battle/enemy-data.mjs'
const base=fileURLToPath(new URL('../dist/',import.meta.url))
const read=p=>readFileSync(base+'atlas/'+p,'utf8').trim()
const data=p=>JSON.parse(read(p).slice('window.atlasData(document.currentScript,'.length,-2))
globalThis.window={ATLAS:JSON.parse(read('catalog.js').slice('window.ATLAS='.length,-1))}
const {all,plan}=await import('../src/atlas/library.mjs')
const pack={},plans={},heroRules=Object.fromEntries(entries.map(e=>[e.key,{}]))
register(heroRules)
const cave=process.argv.includes('--cave')
const audit=process.argv.includes('--all-enemies')
const requested=audit?Object.keys(monsters).map(Number):process.argv.find(a=>a.startsWith('--enemies='))?.split('=')[1].split(',').map(Number)
const storyIds=process.argv.find(a=>a.startsWith('--story-enemies='))?.split('=')[1].split(',').map(Number)
const ids=storyIds??requested??(cave?process.argv.includes('--q02')?[...caveIds,2581]:caveIds:m19Ids)
// Include the actual reinforcements and alternate forms in a chapter's pack.
const owners=new Map(),roster=new Set(ids),missing=[],partial=[]
for(const monster of roster)for(const key of artsFor(monster)){
 const skill=skills[key],model=monsters[monster].model,id=skill.source
 if(skill.summon)roster.add(skill.summon)
 for(const form of skill.forms??[])roster.add(form)
 const name=model+'/'+id
 if(!owners.has(name))owners.set(name,{id,model,skill,bindings:[]})
 owners.get(name).bindings.push(monster)
}
function gap(id,model,bindings,reason){
 missing.push({id,model,bindings,reason})
 if(!audit)throw Error('Enemy '+model+'/'+id+' '+reason)
}
// Pack the shared Z07 magic set once. Inventory, study and memory still
// decide what the active hero is allowed to cast.
const players=requested?[]:cave?entries.filter(e=>e.kind==='Magic'||e.eligibleHeroes.some(m=>['101','103'].includes(m))):entries
for(const {id,model,skill,bindings} of [...players,...owners.values()]){
 const row={...all.get('skills/'+id)},notes=[]
 if(skill){
  const {ANIMATION,NAME}=row.r
  let action=all.get('clips/'+model+'~'+ANIMATION)
  // Never substitute another owner's X track. Keep the unit's basic attack
  // with its ATK mark when the database names a missing action.
  if(!action&&(requested||audit)){
   notes.push('basic attack instead of '+(ANIMATION||'unspecified action'))
   action=all.get('clips/'+model+'~Z03')
  }
  if(skill.clip!==ANIMATION||skill.title!==NAME)throw Error('Stale atlas '+model+'/'+id)
  if(!action){gap(id,model,bindings,'missing action '+ANIMATION);continue}
  row.actions=[action]
 }
 const {c,layers,duration,stunt:authored}=plan(row)
 const target=layers.find(l=>l.target)
 const release=target?.start??c?.marks.find(m=>m.tag==='ATK')?.t??layers.flatMap(l=>l.e.atk.map(t=>t+l.start))[0]
 const stunt=skill?{id,boss:model,mode:skill.self?'self':row.r.TARGET_BIND==='hook_area'?'area':skill.type==='heal'?'party':'single',
  release,source:row.owners.some(n=>n.toUpperCase()===model)?'Monster':'AiProperty'}:authored
 if(skill&&requested){
  if(!layers.length)notes.push('ATK only')
  if(row.r.TARGET_EF&&!target)notes.push('missing receiver '+row.r.TARGET_EF)
  if(notes.length)partial.push({model,id,bindings,notes})
 }
 if(skill&&(!release||!requested&&(row.r.TARGET_EF&&!target||!layers.length))){
  gap(id,model,bindings,!layers.length?'missing effect':!release?'missing hit time':'missing target effect')
  continue
 }
 if(!c||!stunt||!requested&&!layers.length)throw Error('No timing '+id)
 const tracks=[]
 for(const l of layers){
  const {e}=l
  for(const p of [e.asset,...e.textures,...e.models])pack[p]??=data(p)
  for(const m of e.models)for(const draw of pack[m])if(draw[4])pack[draw[4]]??=data(draw[4])
  tracks.push(soundEvents(pack[e.asset],l,id))
 }
 const cues=soundTrack(tracks,duration,window.ATLAS.soundLengths)
 for(const {file} of cues){
  const p='sounds/'+file+'.js'
  pack[p]??=data(p)
 }
 if(skill&&!cues.length&&!audit)console.warn('No original sound cue',model,id)
 const hits=hitTimes(stunt,c,layers)
 const entry=entries.find(e=>e.id===Number(id))
 if(entry){
  const beats=heroRules[entry.key].beats
  if(beats&&hits.length!==beats)throw Error('原版命中段数变化 '+id+' '+hits.length+'/'+beats)
 }
 if(!hits.length||hits.some(t=>!Number.isFinite(t)||t<0))throw Error('Invalid hit time '+model+'/'+id)
 plans[requested?model+'/'+id:id]={clip:c.name,stunt,...(notes.length?{notes}:{}),layers:layers.map(({e,start,target,bind,stop})=>({e:{name:e.name,asset:e.asset,models:e.models,textures:e.textures,kinds:e.kinds,duration:e.duration},start,target,bind,stop})),hits,duration,cues}
 if(process.argv.includes('--inspect'))console.log(id,c.name,stunt.release,hits.slice(0,3),duration.toFixed(1),c.duration,layers.map(l=>l.e.name+(l.target?'*':'')).join(','),cues.length)
}
const out=base+(requested?'enemy-preview/':cave?'cave/':'battle/')
mkdirSync(out,{recursive:true})
if(requested){
 const bindings=[...owners.values()].reduce((n,o)=>n+o.bindings.length,0)
 const silent=Object.keys(plans).filter(key=>!plans[key].cues.length)
 const report={monsters:[...roster],bindings,compiled:bindings-missing.reduce((n,o)=>n+o.bindings.length,0),
  partial,clips:Object.fromEntries([...new Set([...owners.values()].map(o=>o.model))].map(model=>
   [model,[...new Set(Object.values(plans).filter(p=>p.stunt.boss===model).map(p=>p.clip))]])),missing,silent}
 writeFileSync(out+'enemy-report.json',JSON.stringify(report,null,2))
 const list=[['怪物编号','名称','模型','招式编号','招式','来源','AP','射程','半径','冷却','五灵','威力','类型','作用','地表','播放动作','命中时点','音效数','演出核查']]
 for(const mid of roster){
  const {model,name,bindings}=monsters[mid]
  const ids=Object.keys(bindings)
  if(!ids.length)list.push([mid,name,model,'','','无专招'])
  for(const id of ids){
   const def=arts[id],skill=skills[artKey(id)],track=plans[model+'/'+id]
   const owner=bindings[id].slot?'槽位'+bindings[id].slot:'AI 指定'
   const row=[mid,name,model,id,def.title,owner]
   if(!skill)row[list[0].length-1]=def.disabled
   else row.push(skill.ap,skill.range,skill.radius,skill.cooldown,['水','火','雷','风','土','无'][skill.school],
    skill.power,skill.type,skill.desc,skill.ground??'',track?.clip,track?.hits.map(t=>t.toFixed(2)).join(' / '),
    track?.cues.length,track?.notes?.map(note=>note.replace('basic attack instead of unspecified action','未指定动作，借用自身普攻')
      .replace('basic attack instead of X02','缺 X02，借用自身普攻').replace('ATK only','仅动作与命中点')
      .replace('missing receiver ','缺目标特效 ')).join(' / ')??(track?'已编译':'待核查'))
   list.push(row)
  }
 }
 const csv=list.map(row=>list[0].map((_,i)=>'"'+String(row[i]??'').replaceAll('"','""')+'"').join(',')).join('\r\n')
 writeFileSync(out+'enemy-arts.csv','\ufeff'+csv+'\r\n')
 if(missing.length)throw Error('Incomplete enemy tracks. See '+out+'enemy-report.json')
 console.log('Enemy bindings',report.compiled,'/',bindings,'partial',partial.length,'silent tracks',silent.length)
}
writeFileSync(out+'skill-plans.json',JSON.stringify(plans))
writeFileSync(out+'skill-pack.json',JSON.stringify(pack))
console.log('Battle skill tracks',Object.keys(plans).length,'local assets',Object.keys(pack).length)
