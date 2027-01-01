import {createStatuses} from '@astra/engine/elements'
import {monsters} from './enemy-data.mjs'

// One Astra clock per combatant. Saved plain data is also the input to a
// throwaway targeting simulation. No engine handles in saves or UI actors.
const rules={
 wet:{duration:1,excludes:['burn']},
 burn:{duration:2,period:1,excludes:['wet','chill','frozen','poison']},
 poison:{duration:2,period:1},
 chill:{duration:1,multipliers:{speed:.85},excludes:['burn']},
 frozen:{duration:1,blocks:['act'],excludes:['burn','wet','chill','shock','root']},
 shock:{duration:1,excludes:['root']},
 root:{duration:1,blocks:['move'],excludes:['shock']}
}
export const labels={wet:'湿身',burn:'燃烧',poison:'中毒',chill:'寒冷',frozen:'冻结',shock:'麻痹',root:'定身'}
const hints={chill:'行速 −15%',frozen:'跳过行动，遇火解除',shock:'行动点 −2',root:'禁止走位',wet:'冰雷可引发控制'}
export const states=u=>u.elements?.states??[]
export const has=(u,id)=>states(u).some(s=>s.id===id)
export const canReact=u=>u.react&&!u.stun&&!has(u,'frozen')
export const loss=(u,id)=>Math.max(1,Math.round(u.max*(monsters[u.monsterId]?.boss ? .01 : id==='poison' ? .03 : .04)))
export function describe(u,units){
 return states(u).map(({id,remaining,source,chain})=>{
  const from=units?.[source]?.name||'环境'
  const via=chain?.via!=null&&units?.[chain.via]?' 经'+units[chain.via].name:''
  return labels[id]+' '+remaining+'回合 · '+(hints[id]??'回合末 −'+loss(u,id)+' 精')+' · '+from+via
 })
}
export function clock(u,emit){
 const c=createStatuses(rules,{target:u.id,emit})
 if(u.elements)c.restore(u.elements)
 return c
}
export function migrate(u){
 if(!u.status.poison)return
 const c=clock(u)
 c.apply('poison')
 c.get('poison').remaining=Math.min(2,u.status.poison)
 u.elements=c.save()
 delete u.status.poison
}
export function contact(u,{kind,wet,broken,source,via,skill,round,clean,poison,cold,secondary,root}){
 const c=clock(u),origin={source,chain:{via,skill,round}}
 const add=id=>c.apply(id,origin)
 const changes=[]
 if(clean){
  for(const {id} of c.values())if(id!=='wet')c.remove(id)
 }else{
  const soaked=wet||c.get('wet')
  if(kind==='water'||kind==='charge')add('wet')
  if(kind==='fire'||kind==='spark'&&c.get('poison')){
   const quench=soaked||c.get('chill')||c.get('frozen')
   if(quench){
    for(const id of ['wet','chill','frozen','burn'])c.remove(id)
   }else add('burn')
  }
  if((kind==='poison'||poison)&&!c.get('burn'))add('poison')
  if(kind==='frost'&&!c.get('frozen'))add('chill')
  if(kind==='ice'||cold){
   if(c.get('burn')){c.remove('burn');add('wet')}
   else if(soaked&&broken&&!u.awake&&!c.get('frozen'))add('frozen')
   else if(!c.get('frozen'))add('chill')
  }
  if(kind==='bolt'&&!secondary&&broken&&!c.get('frozen')){
   if(root)add('root')
   else if(soaked)add('shock')
  }
 }
 for(const {id} of states(u))if(!c.get(id))changes.push('解除'+labels[id])
 const next=c.save()
 for(const {id,remaining} of next.states){
  const old=states(u).find(s=>s.id===id)
  if(!old||old.remaining<remaining)changes.push((old?'续':'')+labels[id])
 }
 return {id:u.id,next,changes}
}
export function settle(game,u){
 if(!u?.hp||game.explore)return
 const ticks=[]
 const c=clock(u,e=>{if(e.type==='tick')ticks.push(e)})
 const skipped=!c.allows('act')
 c.step(1)
 u.elements=c.save()
 if(skipped)u.awake=true
 else delete u.awake
 for(const e of ticks){
  if(!u.hp)break
  game.lose(u,loss(u,e.id),'true',labels[e.id])
  Object.assign(game.events.at(-1),{source:e.source,chain:e.chain,element:e.id})
 }
}
