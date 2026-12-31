// Compile the same timeline as the atlas without shipping its demo cast or video.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {hitTimes,clock} from '../src/atlas/stunts.mjs'
import {soundEvents,soundTrack} from '../src/atlas/sound.mjs'
import {entries} from '../src/battle/party.mjs'
import {skills,bossArts} from '../src/battle/battle.mjs'
const base=fileURLToPath(new URL('../dist/',import.meta.url))
const read=p=>readFileSync(base+'atlas/'+p,'utf8').trim()
const data=p=>JSON.parse(read(p).slice('window.atlasData(document.currentScript,'.length,-2))
globalThis.window={ATLAS:JSON.parse(read('catalog.js').slice('window.ATLAS='.length,-1))}
const {all,plan}=await import('../src/atlas/library.mjs')
const pack={},plans={}
const bosses=Object.entries(bossArts).flatMap(([model,keys])=>keys.filter(k=>skills[k].boss)
 .map(k=>({id:skills[k].source,model,skill:skills[k]})))
for(const {id,model,skill} of [...entries,...bosses]){
 const row=all.get('skills/'+id)
 if(skill){
  const {ANIMATION,TARGET_EF,NAME}=row.r
  const action=all.get('clips/'+model+'~'+ANIMATION)
  // X01 exists as a paired body/receiver effect but has no Monster slot.
  if(!action||skill.clip!==ANIMATION||skill.title!==NAME||!TARGET_EF.startsWith('H_'+model+'_'+ANIMATION)||
     (row.owners.length&&!row.owners.includes(model)))throw Error('Boss binding '+id)
  row.actions=[action]
 }
 const {c,layers,duration,stunt:authored}=plan(row)
 const target=layers.find(l=>l.target)
 const stunt=skill?{id,boss:model,mode:row.r.TARGET_BIND==='hook_area'?'area':skill.type==='heal'?'party':'single',
  release:target?.start,source:row.owners.includes(model)?'Monster':'EFT'}:authored
 if(skill&&(!target?.start||!target.e.atk.length||!layers.some(l=>!l.target)))throw Error('Boss timeline '+id)
 if(!c||!stunt||!layers.length)throw Error('No timing '+id)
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
 if(skill&&!cues.length)throw Error('Boss audio '+id)
 const hits=hitTimes(stunt,c,layers)
 plans[id]={clip:c.name,stunt,layers:layers.map(({e,start,target,bind,stop})=>({e:{name:e.name,asset:e.asset,models:e.models,textures:e.textures,kinds:e.kinds,duration:e.duration},start,target,bind,stop})),hits,duration,cues}
 if(process.argv.includes('--inspect'))console.log(id,c.name,stunt.release,hits.slice(0,3),duration.toFixed(1),c.duration,layers.map(l=>l.e.name+(l.target?'*':'')).join(','),cues.length)
}
const out=base+'battle/'
mkdirSync(out,{recursive:true})
writeFileSync(out+'skill-plans.json',JSON.stringify(plans))
writeFileSync(out+'skill-pack.json',JSON.stringify(pack))
console.log('Battle skill tracks',Object.keys(plans).length,'local assets',Object.keys(pack).length)
