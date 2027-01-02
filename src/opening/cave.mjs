// PAL M01, Q02 and M03B encounter data. HP/ward for playable units and AP damage are
// tactical tuning, independent of the Qionghua sample's inventory and XP.
import {Battle,point,cell} from '../battle/battle.mjs'
import {campaign,hydrate,commitParty} from './journey.mjs'
import {grant} from '../battle/growth.mjs'
import {texts} from '../battle/party.mjs'

const hpById={2579:3000,2580:100,2602:3000}
const positions=[[2.5,-2.5],[4,0],[2.5,2.5]]
const party=[
 ['101','云天河',-3,-1.5,160,0,24,'近击','hit'],
 ['103','韩菱纱',-3,1.5,140,0,24,'近击','hit']
]
const savedFields=['bag','known','memory','bar','spirit','reservedSpirit','ranks','points','stats','equip','hp','ward']
const spellKeys=new Set(texts.map(t=>t.key))
export const mastered=journey=>journey.team.some(id=>journey.heroes[id]?.known.some(k=>spellKeys.has(k)))
export function newJourney(){
 return {team:[0],heroes:{},levels:{0:1},equipment:{},rewards:[],battles:[],permissions:{}}
}
// M01's tactical roster represents the second recovery pool as ward.
export function recoverParty(journey,hp,mp){
 if(hp)journey.fullHP=true
 if(mp)journey.fullMP=true
 for(const id of journey.team){
  const hero=journey.heroes[id]
  if(!hero||!party[id])continue
  if(hp)hero.hp=party[id][4]
  if(mp)hero.ward=party[id][6]
 }
}
export function teach(game){
 if(!game.explore)throw Error('战斗中不能发放教学书')
 // Adapt the original open-Magic service to physical books in this project.
 return grant(game,'M01:26',{heroes:game.units.filter(u=>!u.enemy).map(u=>({model:u.model,spiritFloor:5})),
  books:[5000,5006,5012,5018,5024].map(id=>({id,n:1}))})
}
export class CaveBattle extends Battle{
 constructor(request,journey,floor=()=>0,data=null){
  const village=request.arena==='Q02',lake=request.arena==='M03B'
  if(lake&&(request.id!==2582||JSON.stringify(request.enemies)!=='[[2582,1],[2582,0]]'||
     JSON.stringify(request.params)!=='[true,0,0,0]'))throw Error('湖边战斗配置不符')
  if(village&&(request.id!==2581||request.enemies.length!==1||request.enemies[0][0]!==2581||
      request.enemies[0][1]!==1||request.params[1]!==0))throw Error('太平村战斗配置不符')
  const roster=journey.team.map(i=>party[i])
  if(roster.length!==2||roster[0]!==party[0]||roster[1]!==party[1])throw Error('剧情参战队伍不符')
  for(const [id,slot] of request.enemies){
   const [x,z]=positions[slot]
   if(village||lake){
    roster.push({monsterId:id,x,z})
    continue
   }
   if(!hpById[id])throw Error('石沉溪洞敌人编号不符 '+id)
   roster.push({monsterId:id,x,z,hp:hpById[id],armor:0,ward:0})
  }
  const system=data&&(village||lake)?campaign(data,journey,'story:'+request.id):null
  super({roster,growth:'journey',system,explore:!!system})
  this.stage=3
  this.request=request
  this.mode=request.id??request.params[2]
  this.limit=request.params[1]
  this.gold=0;this.loot.bag=[];this.cask=null;this.floor=floor;this.ford=()=>false
  this.surface.kind.fill(0)
  this.log=[]
  if(system){hydrate(this,journey);this.explore=false}
  else this.rewardIds=new Set(journey.rewards)
  this.base=this.base.map((_,i)=>{
   const {x,z}=point(i)
   return Math.abs(x)<=6&&Math.abs(z)<=4&&Number.isFinite(floor(x,z))?1:0
  })
  for(const u of this.units){
   u.floor=floor
   if(!this.base[cell(u.x,u.z)])throw Error('战斗阵位缺少地面 '+u.name)
   if(u.enemy)continue
   u.arts=['guard']
   u.studyByBook=true;if(!system)u.bag=[]
   if(!system)u.level=journey.levels[u.id]??1
   u.equipmentIds=journey.equipment[u.id]||[]
   u.equipment=u.equipmentIds.includes(3501)?{LH:'WTA'}:
    u.equipmentIds.includes(3526)?{LH:'WL01',RH:'WL01'}:{}
   if(system)continue
   const snapshot=journey.heroes[u.id]
   if(snapshot)for(const k of savedFields)if(k in snapshot)u[k]=structuredClone(snapshot[k])
   u.hp=Math.min(u.max,u.hp)
   if(journey.fullHP)u.hp=u.max
   if(journey.fullMP)u.ward=u.capW
  }
  this.order=(village?[0,2,1]:lake?[0,2,1,3]:[0,2,1,3,4]).map(i=>this.units[i])
  this.index=this.order.findIndex(u=>!u.enemy&&u.hp>0)
  if(this.index<0)throw Error('没有可参战队员')
  if(village||lake){
   this.say(this.chapter.objective)
   return
  }
  this.paint('water',[cell(0,0),cell(0,.5),cell(0,-.5),cell(0,1),cell(0,-1)])
  this.say('魁召与符灵吸收物理伤害，守势可恢复法甲。')
 }
 get chapter(){return this.mode===2582?{area:'湖边树林',name:'风邪兽',objective:'击败两只风邪兽'}:this.mode===2581?{area:'太平村',name:'钟魁巨汉',objective:'击败钟魁巨汉'}:{area:'石沉溪洞',name:'魁召',objective:'坚持至第 '+this.limit+' 回合结束'}}
 plan(key,p,target){
  const plan=super.plan(key,p,target)
  // The first form has no magic slot. Keep its basic strike at tutorial strength.
  if(this.limit&&!plan.error&&key==='hit'&&this.actor.enemy){
   if(this.actor.ap<4)return {key,error:'行动点不足'}
   plan.cost=4;plan.damage=12
  }
  return plan
 }
 lose(u,n,type,cause){
  if(this.limit&&u.enemy&&type==='phy'){
   u.hp=Math.min(u.max,u.hp+n)
   this.events.push({id:u.id,msg:'物理吸收',type})
   this.say(u.name+' 吸收了物理攻击')
   return
  }
  super.lose(u,n,type,cause)
 }
 roundComplete(){
  if(!this.limit||this.round<this.limit)return false
  this.check()
  if(!this.result&&this.living.some(u=>!u.enemy)){
   this.result='剧情转场'
   this.code=this.request.params[3]
  }
  return true
 }
 save(journey){
  for(const u of this.units.filter(u=>!u.enemy))
   journey.heroes[u.id]=structuredClone(Object.fromEntries(savedFields.map(k=>[k,u[k]])))
  journey.rewards=[...this.rewardIds]
  journey.fullHP=false
  journey.fullMP=false
 }
 settle(journey){
  if(!this.result||(!this.limit&&this.result!=='胜利')||this.result==='败北'||!this.living.some(u=>!u.enemy))return false
  const code=this.code??(this.result==='胜利'?1:null)
  if(!code||journey.battles.some(b=>b.id===this.mode))return false
  if(this.system){
   this.system.recover(this)
   commitParty(this,journey)
  }else this.save(journey)
  journey.battles.push({id:this.mode,round:this.round,code})
  return true
 }
}
