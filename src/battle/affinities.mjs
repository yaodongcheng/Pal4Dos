import {createStatuses} from '@astra/engine/elements'
import {monsters} from './enemy-data.mjs'

// Numeric order is PAL4 Skill.STATUS_ID, not the order of the help text.
export const palIds=[null,'bind','seal','forbid','sleep','confuse','mad',
 'waterVenom','fireVenom','boltVenom','windVenom','earthVenom',
 'reflect','wall','spellGuard','hide','absorb',null,'rebirth',
 'might','fortify','haste','fortune','focus','weaken','sunder','slow','jinx','dull']
export const palNames=[null,'定','封','禁','眠','乱','狂','水毒','火毒','雷毒','风毒','土毒',
 '镜','壁','界','隐','宁',null,'生','武增','防增','速增','运增','灵增','武降','防降','速降','运降','灵降']
export const ailments=['bind','seal','forbid','sleep','confuse','mad','slow','sunder','expose','weaken','jinx','dull']
export const controlled=u=>!!(u.status?.mad||u.status?.confuse)
export const venom=u=>states(u).find(s=>s.id==='poison')?.chain?.venom
export function restriction(u,s){
 if(s.item&&(u.status.seal||u.status.forbid||controlled(u)))return '不能使用物品'
 const spell=s.source?s.spell:s.id&&s.school<5
 if(u.status.seal&&spell)return '封 · 不能使用仙术'
 if(u.status.forbid&&(s.source||s.id)&&!spell)return '禁 · 不能使用特技'
 if(s.mp&&u.mp<s.mp)return '神不足'
 return ''
}
// Stable between inspection, cancelled targeting, replay and a restored save.
export function roll(game,u,v,salt){
 let x=(game.actionNo??0)*1777+game.round*997+u.id*313+v.id*109+salt*37
 x=Math.imul(x^(x>>>16),0x45d9f3b)
 x=Math.imul(x^(x>>>16),0x45d9f3b)
 return ((x^(x>>>16))>>>0)/4294967296
}
export function linkedPlan(game,u,v,s,damage){
 const rows=[]
 const m=monsters[v.monsterId]
 const links=s.id===5511?[[7+Math.floor(roll(game,u,v,s.id)*5),1]]:s.linked
 for(const [id,chance] of links??[]){
  const key=palIds[id],name=palNames[id]
  if(!key)throw Error('未知状态 '+id)
  const hard=[1,4,5,6].includes(id)
  const reason=m?.immune?.includes(id)?'免疫':
   id<=6&&v.ward>(s.type==='mag'?damage:0)?'法甲抵抗':
   hard&&(v.awake||has(v,'frozen'))?'清醒':''
  const ok=!reason&&roll(game,u,v,(s.source??s.id)*31+id)<chance
  rows.push({id,key,name,chance,reason,ok})
 }
 return rows
}
export const stateHints={
 bind:'无法行动',seal:'不可用物品和仙术',forbid:'不可用物品和特技',
 mad:'自动攻击，不分敌我，普攻翻倍',confuse:'随机行动，不分敌我，不用物品',
 weaken:'物伤降低 20%',dull:'法伤和治疗降低 20%',focus:'法伤和治疗提高 20%',
 fortune:'暴击率提高 10 个百分点',jinx:'暴击率降低 10 个百分点',
 7:'无法恢复精',8:'每回合额外失精',9:'普攻反噬',10:'每回合失神',11:'药品不能恢复神'
}
export const linkedSummary=rows=>rows.filter(r=>r.id<7||r.id>11||r.reason)
 .map(r=>r.name+(r.reason?' · '+r.reason:r.chance<1?' '+Math.round(100*r.chance)+'%':'')).join('、')
export const stateName=s=>s.id==='poison'&&s.chain?.venom?palNames[s.chain.venom]:labels[s.id]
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
export const canReact=u=>u.react&&!u.stun&&!controlled(u)&&!u.status?.bind&&!u.status?.sleep&&!has(u,'frozen')
export const loss=(u,id)=>Math.max(1,Math.round(u.max*(monsters[u.monsterId]?.boss ? .01 : id==='poison' ? .03 : .04)))
export function describe(u,units){
 return states(u).map(({id,remaining,source,chain})=>{
  const from=units?.[source]?.name||'环境'
  const via=chain?.via!=null&&units?.[chain.via]?' 经'+units[chain.via].name:''
  const toxin=chain?.venom
  return (palNames[toxin]??labels[id])+' '+remaining+'回合 · '+(hints[id]??'回合末 −'+poisonLoss(u,id,toxin)+' 精')+(toxin?' · '+stateHints[toxin]:'')+' · '+from+via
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
const poisonLoss=(u,id,toxin)=>toxin===8&&!monsters[u.monsterId]?.boss?loss(u,id)*2:loss(u,id)
export function contact(u,{kind,wet,broken,source,via,skill,round,clean,poison,cold,secondary,root,toxin,suppressPoison}){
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
  if((kind==='poison'||poison||toxin)&&!suppressPoison&&!c.get('burn')){
   const current=c.get('poison')
   if(toxin||!current?.chain?.venom){
    if(toxin||!monsters[u.monsterId]?.immune?.includes(7)){
     c.apply('poison',{source,chain:{...origin.chain,...(toxin?{venom:toxin}:{})}})
    }else changes.push('避毒')
   }
  }
  if(kind==='frost'&&!c.get('frozen'))add('chill')
  if(kind==='ice'||cold){
   if(c.get('burn')){c.remove('burn');add('wet')}
   else if(soaked&&broken&&!u.awake&&!c.get('frozen'))add('frozen')
   else if(!c.get('frozen'))add('chill')
  }
  if(kind==='bolt'&&!secondary&&broken&&!c.get('frozen')){
   if(root){
    if(monsters[u.monsterId]?.immune?.includes(1))changes.push('免疫定身')
    else add('root')
   }
   else if(soaked)add('shock')
  }
 }
 for(const {id} of states(u))if(!c.get(id))changes.push('解除'+labels[id])
 const next=c.save()
 for(const {id,remaining} of next.states){
  const old=states(u).find(s=>s.id===id)
  const s=c.get(id)
  if(!old||old.remaining<remaining||s.chain?.venom!==old.chain?.venom)changes.push((old?'续':'')+stateName(s))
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
 if(skipped||u.slept){u.awake=true;delete u.slept}
 else delete u.awake
 for(const e of ticks){
  if(!u.hp)break
  if(e.chain?.venom===10&&u.mp){
   const n=Math.min(u.mp,Math.max(1,Math.round(u.maxMp*.15)))
   u.mp-=n
   game.events.push({id:u.id,type:'element',msg:'风毒 −'+n+' 神'})
   game.say(u.name+' · 风毒 −'+n+' 神')
  }
  game.lose(u,poisonLoss(u,e.id,e.chain?.venom),'true',stateName(e))
  Object.assign(game.events.at(-1),{source:e.source,chain:e.chain,element:e.id})
 }
}
