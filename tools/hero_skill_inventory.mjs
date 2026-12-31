// Rebuild the documentation snapshot from the local atlas. No game assets
// or frame data are embedded. Preview casting never grants a skill.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {soundEvents,soundTrack} from '../src/atlas/sound.mjs'
import {footage} from '../src/atlas/direction.mjs'

const root=new URL('../dist/atlas/',import.meta.url)
const read=path=>readFileSync(new URL(path,root),'utf8')
const catalog=read('catalog.js')
const ATLAS=JSON.parse(catalog.slice(catalog.indexOf('=')+1,-1))
globalThis.window={ATLAS}
const {all,plan}=await import('../src/atlas/library.mjs')
const heroes=['101','103','106','105'].map(id=>{
 const actor=all.get('actors/'+id)
 const cast=actor.clips.find(c=>c.name==='Z07')
 return {id,name:actor.name,cast:cast.id,releaseSeconds:cast.marks.find(m=>m.tag==='ATK').t}
})
const ids=heroes.map(h=>h.id)
const skills=[]
for(const [first,last] of [[5500,5524],[5000,5029]])for(let id=first;id<=last;id++){
 const entry=all.get('skills/'+id),r=entry.r
 const magic=entry.kind==='Magic',passive=id===5500
 assert.equal(entry.kind,id<5500?'Magic':'Stunt')
 const eligibleHeroes=magic?ids:entry.owners.filter(x=>ids.includes(x))
 assert.equal(eligibleHeroes.length,magic?4:1)
 const {stunt,c,layers,duration}=plan(entry)
 assert.equal(!!stunt,!passive)
 assert.equal(!!c,!passive)
 assert.ok(all.has('skills/'+r.ATTACHED_SKILL))
 const source=magic?
  {element:r.FELEMENTS,mp:r.CONSUMED_MP,points:r.NEED_POINT,totalPoints:r.NEED_TOTAL_USED_POINT,parent:r.PARENT_MAGIC}:
  {level:r[['ePT_TIANHE_LV_LMT','ePT_LINSHA_LV_LMT','ePT_MENGLI_LV_LMT','ePT_ZIYING_LV_LMT'][ids.indexOf(eligibleHeroes[0])]],
   rage:r.CONSUMED_RAGE,money:r.CONSUMED_MONEY,requiredProp:r.NEED_PROP_ID,dependsOn:r.SKILL_DEPENDED,
   items:[1,2,3,4,5].map(i=>[r['SCP_ID_'+i],r['SCP_ID_'+i+'_NUMBER']]).filter(([item])=>item)}
 let preview=null
 if(!passive){
  const caster=c.actor.id.slice(0,3)
  assert.ok(eligibleHeroes.includes(caster))
  const cues=soundTrack(layers.map(l=>{
   const text=read(l.e.asset)
   return soundEvents(JSON.parse(text.slice(text.indexOf(',')+1,-2)),l,id)
  }),duration,ATLAS.soundLengths)
  assert.ok(cues.length&&cues.every(q=>ATLAS.soundLengths[q.file]>0))
  const record=magic?stunt:footage(id)
  preview={caster,clip:c.id,effects:[...new Set(layers.map(l=>l.e.name))],
   wav:[...new Set(cues.map(q=>q.file))],cueCount:cues.length,frames:[record.lo,record.hi]}
 }
 skills.push({id,name:entry.title,kind:entry.kind,passive,eligibleHeroes,
  source:{...source,prop:r.PROP,attachedSkill:r.ATTACHED_SKILL,targetEffect:r.TARGET_EF,targetBind:r.TARGET_BIND},preview})
}
for(const id of ids){
 const allowed=skills.filter(s=>s.eligibleHeroes.includes(id))
 assert.equal(allowed.filter(s=>s.kind==='Stunt'&&!s.passive).length,6)
 assert.equal(allowed.filter(s=>s.kind==='Magic').length,30)
}
for(let i=0;i<5;i++)assert.equal(skills.filter(s=>s.source.element===i).length,6)
const previews=skills.map(s=>s.preview).filter(Boolean)
const unique=key=>new Set(previews.flatMap(p=>p[key])).size
const summary={definitions:skills.length,active:previews.length,passive:skills.length-previews.length,
 clips:unique('clip'),effects:unique('effects'),wav:unique('wav'),cues:previews.reduce((n,p)=>n+p.cueCount,0)}
const content=JSON.stringify({summary,heroes,skills},null,2)+'\n'
const output=new URL('../docs/HERO-SKILLS.json',import.meta.url)
if(process.argv.includes('--check'))assert.equal(readFileSync(output,'utf8').replaceAll('\r\n','\n'),content)
else writeFileSync(output,content)
console.log(summary)
