import {roll} from './affinities.mjs'
const stats={PRI_SPEED:'speed',PRI_LUCKY:'luck',PRI_MAGIC_ATTACK:'ling',PRI_MAX_HP:'hp',PRI_MAX_MP:'mp',
 EFE_WATER:'water',EFE_FIRE:'fire',EFE_THUNDER:'thunder',EFE_AIR:'wind',EFE_EARTH:'earth'}
const types=['WATER','FIRE','THUNDER','AIR','EARTH']
export function gearStats(data,a){
 const base=data.gear[a.id]
 if(!a.forge)return base
 const copy={...base,stats:{...base.stats}}
 for(const id of a.forge)for(const [key,value] of Object.entries(data.recipes[id].fields)){
  const k=stats[key]
  if(k)copy.stats[k]=(copy.stats[k]||0)+value
 }
 return copy
}
export function attune(data,u){
 const gear=u.gear.filter(a=>u.equipped.includes(a.uid))
 u.runes=gear.map(a=>a.rune).filter(Boolean)
 u.mod={}
 for(const a of gear)for(const id of a.forge||[])for(const [key,n] of Object.entries(data.recipes[id].fields))
  u.mod[key]=(u.mod[key]||0)+n
 u.crit=gear.reduce((n,a)=>n+data.gear[a.id].crit,0)+(u.runes.includes(8080) ? .2 :0)
}
const has=(u,k)=>u.runes?.includes(k)
function proc(g,u,v,k){return has(u,k)&&roll(g,u,v,k)<.3}
export function weaponLinks(g,u){
 const linked=[]
 for(const k of u.runes||[]){
  const id=k<=8055?k-8044:k<=8060?k-8032:k>=8071&&k<=8076?[1,4,6,5,3,2][k-8071]:
   k===8155?(roll(g,u,u,k)<.5?4:6):k===8157?5:0
  if(id)linked.push([id,.3])
 }
 return linked
}
export function modifyHit(g,u,v,s,plan,n){
 if(!u.runes?.length&&!v.runes?.length&&!Object.keys(u.mod||{}).length&&!Object.keys(v.mod||{}).length)return n
 const phy=s.type==='phy',element=phy?'PHYSICAL':types[s.school]
 const field='PAA_'+element
 let bonus=(phy?u.mod?.PAA_PHYSICAL_ADD:0)||0
 if(s.school===1&&has(u,8158)||s.school===3&&has(u,8159))bonus+=50
 if(has(u,8077)&&g.system.data.foes[v.monsterId]?.race===3)n*=1.5
 if(has(u,phy?8163:8162))n*=1.3
 if(plan.key==='hit'){
  if(proc(g,u,v,8070))n*=2
  if(proc(g,u,v,8066)){
   const drain=Math.min(Math.ceil(v.hp*.1),u.values.wu)
   ;(plan.soulDrain??={})[v.id]=drain
   bonus+=drain
  }
  for(let i=0;i<5;i++)if(proc(g,u,v,8061+i)){
   const k=g.system.skill(u,Object.values(g.system.skills).find(a=>a.id===5000+i*6)).k
   bonus+=Math.max(1,Math.round(k*u.values.ling*(1-(v.resist?.[i]||0))))
   ;(plan.runeGround??={})[v.id]=i
  }
 }
 let reduction=(v.mod?.[field+'_EXTRACT']||0)+(!phy&&has(v,8160) ? .2 :0)
 if(phy&&has(v,8078)&&!has(u,8079)&&roll(g,v,u,8078)<.2)reduction+=.5
 return Math.max(0,Math.round((n+bonus)*(1-Math.min(.8,reduction))))
}
export function reactRunes(g,u,v,s,plan){
 const phy=s.type==='phy',k=phy?'PHYSICAL':types[s.school]
 const reflect=(v.mod?.['PAA_'+k+'_REACT']||0)+(phy&&has(v,8081) ? .3 :0)
 let counter=Math.round((plan.hits[v.id]||0)*Math.min(.8,reflect))
 for(let i=0;i<5;i++)if(proc(g,v,u,8088+i))counter+=Math.round(v.values.ling*.7)
 if(counter&&u.hp)g.lose(u,counter,'mag','注灵反击')
 if(plan.key!=='hit')return
 const restore=(a,key,max,n)=>{if(a.hp)a[key]=Math.min(max,a[key]+n)}
 if(plan.soulDrain?.[v.id])restore(u,'hp',u.max,Math.min(plan.soulDrain[v.id],plan.hits[v.id]))
 if(proc(g,u,v,8067)){
  const n=Math.min(30,v.mp,u.maxMp-u.mp);v.mp-=n;restore(u,'mp',u.maxMp,n)
 }
 if(proc(g,u,v,8068))restore(u,'qi',100,10)
 if(has(v,8093))restore(v,'hp',v.max,Math.round(v.max*.1))
 if(has(v,8095))restore(v,'qi',100,3)
 if(proc(g,u,v,8156)&&v.stock>0){v.stock--;g.gold+=v.level;g.say('招财 · '+v.level+' 钱')}
 if(proc(g,u,v,8157))u.status.might=2
}
