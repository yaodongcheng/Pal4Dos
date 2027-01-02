const fields=['withdrew','recovered','ambushed','treasury','actionNo','round','index','explore','spurs','gold','loot','log','cask','spectators','sceneEffects']
import {stockIncense} from './party.mjs'
import {migrate} from './affinities.mjs'
export function snapshot(game){
 const f=game.surface
 return JSON.parse(JSON.stringify({
  systemVersion:game.system?1:0,boonVersion:2,stage:game.stage,site:!!game.site,order:game.order.map(u=>u.id),
  state:Object.fromEntries(fields.map(k=>[k,game[k]])),
  units:game.units,detached:[...game.detached],rewardIds:[...game.rewardIds],
  observers:[...(game.sceneActors||[])].filter(([,a])=>a.group.visible&&a.shade?.visible)
   .map(([key,a])=>[key,a.group.position.toArray(),a.group.rotation.y,a.clip.name]),
  ground:[...f.active].map(i=>[i,f.kind[i],f.ttl[i],f.amount[i],f.sources.get(i)])
 },(_,v)=>v instanceof Set?{setValues:[...v]}:v))
}
export function restoreSnapshot(game,raw,prepare){
 const s=JSON.parse(JSON.stringify(raw),(_,v)=>Array.isArray(v?.setValues)?new Set(v.setValues):v)
 if(!!game.system!==(s.systemVersion===1))throw Error('双甲试用档和定力档不能混用，请从章节入口开始')
 if(![-2,-1,1,2].includes(s.stage)||s.units.length!==game.units.length||
    s.units.some((u,i)=>u.model!==game.units[i].model||u.id!==i)||!game.units[s.order[s.state.index]]||
    s.order.some(i=>!game.units[i]))throw Error('存档版本不匹配')
 game.start(s.stage)
 if(s.site)prepare()
 else {delete game.site;game.sceneActors=new Map()}
 for(const k of fields)if(k in s.state)game[k]=s.state[k]
 for(const u of s.units){
  migrate(u)
  if(!(s.boonVersion>=2))stockIncense(u)
  if(!s.boonVersion&&u.status.sword&&u.status.reflect===u.status.sword)delete u.status.reflect
  Object.assign(game.units[u.id],u)
 }
 game.bindChapterEnemies()
 game.order=s.order.map(i=>game.units[i])
 game.detached=new Set(s.detached);game.rewardIds=new Set(s.rewardIds)
 game.system?.restore()
 const f=game.surface
 for(const i of [...f.active])f.set(i,0)
 for(const [i,k,duration,depth,source] of s.ground)f.set(i,k,{duration,depth,source:source??undefined})
}
