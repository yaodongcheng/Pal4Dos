// Field encounters never advance the story VM. The identity is the original placement, not the monster table row.
import {Battle,cell,point,dist,S} from '../battle/battle.mjs'
import {monsters} from '../battle/enemy-data.mjs'
import {models,chest} from '../battle/expedition.mjs'
import {give,items} from '../battle/party.mjs'
import {campaign,hydrate,commitParty} from './journey.mjs'

export const region=scene=>scene.replace(/^(M\d+\/\d+)Y$/,'$1')
const cap=(v,a,b)=>Math.max(a,Math.min(b,v))
const present=u=>!u.absent&&!u.enemy
const empty=()=>({dead:{},hurt:{},claimed:{},seen:{},marks:[],objects:{},total:0})
export function area(j,scene){
 return ((j.wild??={})[region(scene)]??=empty())
}
function stable(key){
 let n=19
 for(const c of key)n=(Math.imul(n,31)+c.charCodeAt(0))>>>0
 return n/4294967296
}
// The wild share is set per dungeon. The remaining progression comes from scripted encounters and quests.
export function population(pack,d){
 const maps={},zones={},skip=[],blocked=new Set()
 for(const [key,s] of Object.entries(pack.scenes))for(const a of s.npcs||[])blocked.add(region(key)+'/'+a.name)
 for(const [k,s] of Object.entries(pack.scenes)){
  // 湖边树林与百翎洲 share M03, but have different level bands and access times.
  const id=region(k),zone=id==='M03/3'?id:k.split('/')[0]
  if(!s.monsters||maps[id])continue
  const units=[]
  for(const m of Object.values(s.monsters)){
   const key=id+'/'+m.name
   const match=Object.entries(monsters).find(([i,a])=>a.model===m.model&&!a.boss&&d.foes[i]?.xp>0)
   if(blocked.has(key)||!match){skip.push({key,reason:blocked.has(key)?'剧情占用':'缺少可核对的普通敌人'});continue}
   const monsterId=+match[0],f=d.foes[monsterId]
   const [x,y,z]=m.position.map(n=>n*.025)
   units.push({key,monsterId,model:m.model,name:f.name,x,y,z,yaw:m.yaw*Math.PI/180,weight:f.xp})
  }
  if(units.length){
   maps[id]=units
   ;(zones[zone]??=[]).push(...units)
  }
 }
 const levels=d.heroes['101'].levels
 const budgets={}
 for(const [zone,group] of Object.entries(zones)){
  const median=group.map(u=>d.foes[u.monsterId].level).sort((a,b)=>a-b)[Math.floor(group.length/2)]
  const l=cap(median,1,98)
  // Between 0.5 and 2 local level spans. No scaling from current actor level or encounter size.
  const span=levels[l].xp-(levels[l-1]?.xp||0)
  const allowance=Math.round(span*cap(group.length/15,.5,2))
  const early={M01:[5,900],M02:[6,900],M03:[8,900+d.foes[2581].xp]}[zone]
  const budget=Math.max(group.length,early?Math.min(allowance,levels[early[0]].xp-early[1]):allowance)
  const weights=group.reduce((s,u)=>s+u.weight,0)
  let spent=0,sum=0
  for(const u of group.sort((a,b)=>a.key.localeCompare(b.key,'en'))){
   sum+=u.weight
   const next=Math.round((budget-group.length)*sum/weights)
   u.xp=1+next-spent;spent=next
   const f=d.foes[u.monsterId]
   u.gold=f.money[0]+Math.floor(stable(u.key)*(1+f.money[1]-f.money[0]))
   u.loot=f.drops.filter(([id,p],i)=>d.propsCatalog[id]&&stable(u.key+'#'+i)<p).map(([id])=>id)
  }
  budgets[zone]={level:l,count:group.length,xp:budget}
 }
 return {maps,budgets,skip}
}
export function rewardField(g,ledger){
 const paid=[]
 for(const u of g.units){
  const m=u.original
  if(!m||u.summoner!=null||!u.enemy||u.absent||ledger.dead[m.key])continue
  if(u.hp){
   ledger.hurt[m.key]=u.hp
   continue
  }
  const id='wild:'+m.key
  if(!g.rewardIds.has(id)){
   if(!g.system.award(id,{teamXp:m.xp}))throw Error('野外结算失败')
   paid.push(m)
   ledger.total+=m.xp
  }
  delete ledger.hurt[m.key]
  ledger.dead[m.key]={x:g.origin.x+u.x,z:g.origin.z+u.z,y:g.origin.y+g.floor(u.x,u.z)}
 }
 return paid
}
export function collect(g,ledger,m,u=g.actor){
 if(!ledger.dead[m.key]||ledger.claimed[m.key]||!g.explore||!present(u))return false
 const materials=m.loot.filter(id=>!items[id]).map(id=>[id,1])
 if(!chest(g,'loot:'+m.key,{gold:m.gold,materials}))return false
 for(const id of m.loot)if(items[id])give(u,String(id),1)
 ledger.claimed[m.key]=true
 return true
}
export function inSight(m,p,clear){
 const d=dist(m,p)
 return Math.abs(m.y-p.y)<1.9&&d<5.6&&(d<1.9||Math.cos(Math.atan2(p.x-m.x,p.z-m.z)-m.yaw)>.25)&&clear(m,p)
}
export function recruits(target,foes,clear){
 return [target,...foes.filter(f=>f!==target&&dist(f,target)<5.7&&Math.abs(f.y-target.y)<1.7&&clear(f,target)).sort((a,b)=>dist(a,target)-dist(b,target)).slice(0,4)]
}
export class WildBattle extends Battle{
 constructor(request,journey,d){
  const {allies,foes,origin,floor,ledger}=request
  const roster=allies.map(({i,x,z})=>[models[i],d.heroes[models[i]].name,x-origin.x,z-origin.z,1,0,0,'近击','hit'])
  for(const m of foes)roster.push({monsterId:m.monsterId,x:m.x-origin.x,z:m.z-origin.z})
  const j={...journey,team:allies.map(p=>p.i)}
  super({chapter:true,system:campaign(d,j,'wild'),roster,explore:true})
  this.system.victory=()=>{} // Only a committed outcome can create loot and grant XP.
  this.stage=4;this.mode='wild';this.origin=origin;this.request=request;this.cask=null;this.floor=floor;this.ford=()=>false
  this.base=this.base.map((_,i)=>{
   const p=point(i),y=floor(p.x,p.z)
   return Number.isFinite(y)&&Math.abs(y)<2.6&&Math.abs(p.x)<10.8&&Math.abs(p.z)<7.9?1:0
  })
  this.spurs=(request.blocks||[]).map(p=>[p.x-origin.x,p.z-origin.z])
  for(const p of request.surfaces||[]){
   const i=cell(p.x-origin.x,p.z-origin.z)
   if(i<0||!this.base[i])continue
   for(let n=0;n<this.base.length;n++)if(this.base[n]&&dist(point(n),point(i))<=1.15)this.surface.set(n,S[p.kind],{duration:3})
  }
  hydrate(this,j)
  this.units.forEach((u,i)=>{
   const m=u.enemy?foes[i-allies.length]:allies[i]
   u.yaw=m.yaw;u.floor=floor
   if(!u.enemy)u.arts=['guard']
   if(cell(u.x,u.z)<0||!Number.isFinite(floor(u.x,u.z)))throw Error('参战位置不在可用地面')
   this.base[cell(u.x,u.z)]=1
   if(u.enemy){
    u.original=m
    if(ledger.hurt[m.key])u.hp=Math.min(u.max,ledger.hurt[m.key])
   }
  })
  this.engage(request.initiated?this.units[0]:null)
  if(request.initiated&&this.actor!==this.units[0]&&!request.detected){
   this.order.splice(this.order.indexOf(this.units[0]),1);this.order.unshift(this.units[0])
   for(const u of this.order)u.acted=u.mpTurn=u===this.actor
  }
  this.say(request.initiated?'主动接敌':'敌人发现了队伍')
 }
 get chapter(){return {area:this.request.label,name:'野外遭遇',objective:'击败敌人或撤离'}}
 clear(a,b,wind=false,lob=false){
  return super.clear(a,b,wind,lob)&&(lob||this.request.sight(a,b))
 }
 canWithdraw(){
  return !this.result&&!this.actor.enemy&&this.actor.ap>=2&&!this.forced&&this.living.filter(present).every(a=>
   this.living.every(e=>!e.enemy||dist(e,a)>3.5||!this.clear(e,a)))
 }
 withdraw(){
  if(!this.canWithdraw())return false
  this.actor.ap-=2;this.result='撤离';return true
 }
 settle(j){
  if(this.committed||!['胜利','撤离'].includes(this.result))return false
  const ledger=area(j,this.request.scene)
  this.paid=rewardField(this,ledger)
  for(const p of this.request.surfaces||[]){
   const i=cell(p.x-this.origin.x,p.z-this.origin.z)
   if(i>=0&&this.base[i]&&this.surface.kind[i]!==S.oil&&ledger.objects[p.key])ledger.objects[p.key].spent=true
  }
  this.system.recover(this)
  commitParty(this,j)
  this.committed=true
  return true
 }
}
