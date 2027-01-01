import {Battle,skills,cell,point,S,W,H} from '../battle/battle.mjs'
import {artsFor} from '../battle/enemy-arts.mjs'
import {monsters} from '../battle/enemy-data.mjs'

// The room controls the initial encounter only. Rules and target selection
// still run through Battle, including source ID / form and team checks.
export const entries=Object.keys(monsters).map(Number).map(id=>{
 const {model,name,boss}=monsters[id],keys=artsFor(id)
 return {id,model,name,boss,keys,search:[id,model,name,...keys.flatMap(k=>[skills[k].title,skills[k].source])].join(' ').toLowerCase()}
})
export const groundNames={dry:'玉台',water:'浅水',ice:'冰面',oil:'油脂',fire:'火面',poison:'毒液'}
export const trackKey=(id,key)=>monsters[id].model+'/'+skills[key].source
export const notes={'ATK only':'仅有动作攻击点，未找到完整特效'}
export function issues(track){
 const gaps=(track?.notes??[]).map(n=>notes[n]??(n.startsWith('basic attack')?'原动作缺失，使用本体普攻':n.startsWith('missing receiver')?'缺少受击特效 '+n.split(' ').at(-1):n))
 if(track&&!track.cues.length)gaps.push('未找到音效事件')
 return gaps
}
const heroes={'101':'云天河','103':'韩菱纱','105':'慕容紫英'}
export function scenario(id,key,{ground='dry',ward=0,hero='101'}={}){
 const s=skills[key]
 if(!monsters[id]||!s||!heroes[hero]||!(ground in groundNames)||key!=='hit'&&!artsFor(id).includes(key))throw Error('无效的演武配置')
 const gap=Math.min(s.range||5,5.2)-.2
 const targetX=gap*.5
 const member=(model,x,z)=>[model,heroes[model],x,z,160,0,ward,'演武','hit']
 const roster=[member(hero,targetX,0),{monsterId:id,x:-targetX,z:0}]
 if(s.ally&&!s.self)roster.push({monsterId:id,x:-targetX,z:1.85})
 else if((s.radius||s.shape)&&!s.self)roster.push(member(hero==='103'?'105':'103',targetX-1.2,-.9))
 const g=new Battle({growth:'journey',roster})
 g.stage=1;g.index=1;g.base.fill(1);g.floor=()=>.56;g.ford=()=>false
 for(const u of g.units){
  u.floor=g.floor;u.yaw=u.enemy?Math.PI/2:-Math.PI/2
  if(u.enemy&&s.ally){u.hp=Math.ceil(u.max*.54);u.armor=0;u.ward=0}
 }
 const caster=g.actor,target=s.self?caster:g.units[s.ally?2:0]
 if(ground!=='dry'){
  for(let i=0;i<W*H;i++){
   const p=point(i)
   if(Math.hypot(p.x-target.x,p.z-target.z)<=1.72)g.surface.set(i,S[ground])
  }
  for(const v of g.living)if(g.kind(v)!==S.dry)g.hazard(v)
 }else g.surface.dirty.add(cell(0,0))
 g.events=[];g.log=[]
 const plan=g.plan(key,target,target)
 if(plan.error)throw Error(id+'/'+key+' · '+plan.error)
 return {game:g,caster,target,plan,s,key}
}
