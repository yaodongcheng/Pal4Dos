import {spellStudy} from './learning.mjs'
import catalog from '../../docs/HERO-SKILLS.json' with {type:'json'}

// The source catalogue owns identity and casting clips. The tactical costs,
// radii, durations and starting loadout belong to this encounter only.
export const schools=['水','火','雷','风','土','特技']
const aliases={5501:'arrow',5512:'stab',5513:'cure',5519:'nova',5000:'ice',5006:'fire',5012:'bolt',5021:'wind'}
const rules={
 // AP, range, power, damage channel, radius, effect, tactical description
 5502:[3,12,36,'phy',3,'','仰射箭雨，可越过低矮岩石。火星只在命中处引燃。'],
 5503:[2,11,28,'phy',0,'slow','破物甲后使目标下回合减速'],
 5504:[3,12,62,'phy',0,'','连续射击同一敌人'],
 5505:[1,0,0,'self',0,'rage','两回合内物伤提高 35%，物理防御降低 25%，同类增益取高'],
 5506:[4,14,60,'phy',0,'','沿瞄准方向贯穿宽 2 米的敌阵，遇障碍停止。火星只在命中处引燃。'],
 5507:[1,2,0,'phy',0,'steal','贴身窃取 250 金，每名敌人一次'],
 5508:[2,4,31,'phy',0,'steal','攻击并窃取 250 金，每名敌人一次'],
 5509:[3,0,0,'self',0,'escape','全队撤离，结束本次战斗'],
 5510:[3,9,52,'phy',3,'coin','消耗 1000 金，掷击敌阵'],
 5511:[2,8,12,'mag',2.5,'poison','每人随机一种五毒，持续两回合，毒液可燃。'],
 5514:[3,10,0,'heal',3,'inspire','五音持续 2 回合，物伤、法伤、治疗、物防和行速提高 10%，同类取高'],
 5515:[2,9,0,'heal',3,'clean','清除友方负面状态'],
 5516:[2,9,0,'heal',0,'rebirth','3 回合内倒下时自动复生一次，恢复 30% 精'],
 5517:[3,9,0,'mag',2.5,'sleep','法甲耗尽的敌人入眠，跳过下次行动，受直击惊醒'],
 5518:[3,9,38,'mag',0,'execute','普通敌人当前法甲耗尽且精不超过 25% 时处决，首领和即死免疫者只受法伤'],
 5520:[1,0,0,'self',0,'block','2 回合内，下一次物理直击伤害减半。格挡后收剑。'],
 5521:[2,8,39,'phy',0,'','以飞剑穿刺单体'],
 5522:[1,0,0,'self',0,'guardSwords','护剑持续 2 回合。每轮首次受敌人直击时，以普攻的 70% 物理伤害反制。可施放千方残光剑、上清破云剑。'],
 5523:[3,11,54,'phy',3,'sword','需五灵归宗，七波群剑打击敌人，击碎命中处薄冰'],
 5524:[3,11,75,'phy',0,'sword','需五灵归宗，重创单体并击碎脚下薄冰'],
 5001:[1,10,26,'heal',0,'','恢复生命'],
 5002:[3,10,40,'heal',0,'revive','复活倒下的同伴并恢复生命，点左侧头像选择'],
 5003:[2,10,0,'heal',0,'absorb','宁 · 两回合内将下一招法术伤害转成精，优先于界'],
 5004:[3,10,35,'mag',3,'ice','冻结地面积水，破法甲后冻结湿身目标'],
 5005:[3,10,35,'heal',3,'','恢复范围内友方生命'],
 5007:[1,9,0,'heal',0,'flame','两回合内近击附加 14 火伤'],
 5008:[3,9,37,'mag',2.2,'fire','引燃地面，波及友方'],
 5009:[2,10,0,'mag',0,'sunder','两回合内物理防御降低 25%'],
 5010:[3,11,40,'mag',1.9,'fire','火雨引燃地面，波及友方'],
 5011:[4,10,48,'mag',3.6,'fire','火海引燃地面，波及友方'],
 5013:[1,10,0,'heal',0,'might','两回合物伤提高 20%，与狂煞取高'],
 5014:[3,10,34,'mag',2.5,'bolt','雷击沿水传导，波及友方'],
 5015:[2,10,0,'mag',0,'expose','两回合内受到的法术直击伤害提高 15%'],
 5016:[2,9,0,'heal',0,'spellGuard','界 · 两回合内抵挡下一招法术，地表仍会变化'],
 5017:[3,12,44,'mag',0,'stun','主目标破法甲后定身一回合'],
 5018:[2,9,24,'mag',2,'gust','吹散蒸汽并击退范围内敌人'],
 5019:[2,10,0,'heal',3,'haste','两回合内移动耗费减半'],
 5020:[2,10,0,'heal',3,'reflect','两回合内，每轮首次非致命物理直击反弹 25% 伤害'],
 5022:[3,10,24,'heal',3,'clean','恢复生命并净化异常状态'],
 5023:[2,9,0,'heal',0,'hide','隐匿至下次行动结束，出招前显形。避开攻击、治疗及借机，地表仍有效'],
 5024:[2,9,30,'mag',0,'','岩石冲击单体'],
 5025:[1,9,0,'heal',0,'fortify','护体 2 回合，受到的物理直击伤害降低 20%。'],
 5026:[2,10,44,'heal',0,'','恢复生命'],
 5027:[2,10,26,'mag',0,'sand','在落点铺设可燃油砂'],
 5028:[2,10,0,'heal',0,'wall','壁 · 两回合内抵挡下一招物理攻击的全部段数'],
 5029:[4,11,49,'mag',3,'gust','震退范围内的敌人']
}
export const entries=catalog.skills.filter(s=>!s.passive).map(s=>({...s,key:aliases[s.id]||String(s.id)}))
// The original six books per school have point costs 5,5,6,6,7,7.
// Older test scenarios keep their rank mapping. The playable chapter uses the original costs.
export const texts=entries.filter(e=>e.kind==='Magic').map(e=>({
 id:e.id,key:e.key,school:e.source.element,rank:e.source.points-4,name:e.name
}))
const byKey=new Map(texts.map(t=>[t.key,t]))
const sourceById=Object.fromEntries(entries.filter(e=>e.kind==='Magic').map(e=>[e.id,{...e.source,name:e.name}]))
export function studyDetails(u,key){
 const ids=new Set(u.known.map(k=>byKey.get(k)?.id).filter(Boolean))
 const t=byKey.get(key),reserved=u.reservedSpirit??[0,0,0,0,0]
 const result=spellStudy(t.id,ids,u.spirit+reserved[t.school],sourceById)
 const credit=Math.min(result.price,reserved[t.school])
 return {...result,reserved,credit,due:result.price-credit,allocated:result.spent.map((n,i)=>n+reserved[i])}
}
// A point belongs to the selected hero and school. Only unspent points can be
// reassigned. Book prerequisites continue to require actually learned spells.
export function assignSpirit(game,u,school,delta){
 if(!game.explore||game.result||!game.units.includes(u)||!u?.studyByBook||u.enemy||!u.hp||
    !Number.isInteger(school)||school<0||school>=5||![1,-1].includes(delta))return false
 const {reserved,allocated}=studyDetails(u,texts[0].key)
 if(delta>0?u.spirit<1||allocated[school]>=36:reserved[school]<1)return false
 u.reservedSpirit=reserved.slice()
 u.reservedSpirit[school]+=delta
 u.spirit-=delta
 return true
}
export const initialPoints=3,maxRank=3
export function changeRank(u,i,delta){
 if(u?.studyByBook||!u?.ranks||!Number.isInteger(i)||i<0||i>=5||![1,-1].includes(delta))return false
 const rank=u.ranks[i]+delta
 if(rank<0||rank>maxRank||u.spirit<delta)return false
 if(delta<0&&texts.some(t=>t.school===i&&t.rank>rank&&u.known.includes(t.key)))return false
 u.spirit-=delta;u.ranks[i]=rank
 return true
}
export const bookId=key=>'book:'+key
export const bookKey=id=>id?.startsWith('book:')?id.slice(5):null
export function studyError(game,u,key){
 if(u?.studyByBook&&!game.explore)return '战斗中无法学习'
 const t=byKey.get(key)
 if(!t||!game.units.includes(u)||!u.ranks||u.enemy)return '无法修习'
 if(game.result||!u.hp)return '当前无法修习'
 if(u.known.includes(key))return '已学会'
 if(!Number.isSafeInteger(game.books[key])||game.books[key]<1)return '仙术书已用完'
 if(u.studyByBook)return studyDetails(u,key).missing.join(' · ')
 if(u.ranks[t.school]<t.rank)return '需要'+schools[t.school]+'灵 '+t.rank+' 阶'
 return ''
}
export function study(game,u,key,owner,copy){
 const error=studyError(game,u,key)
 if(error)return {error}
 const id=bookId(key)
 const from=owner??game.units.find(v=>!v.enemy&&v.bag.some(s=>s.key===id&&s.n>0))
 const stack=copy??from?.bag.find(s=>s.key===id)
 if(!from||from.enemy||!game.units.includes(from)||!from.bag.includes(stack)||stack?.key!==id||!Number.isSafeInteger(stack.n)||stack.n<1)return {error:'书册已移动'}
 if(u.studyByBook){
  const {due,credit}=studyDetails(u,key)
  u.spirit-=due
  if(credit)u.reservedSpirit[byKey.get(key).school]-=credit
 }
 if(!--stack.n)from.bag.splice(from.bag.indexOf(stack),1)
 u.known.push(key)
 const equipped=remember(u,key)
 game.system?.refresh(u)
 game.say(u.name+' 习得「'+byKey.get(key).name+'」')
 return {equipped}
}
// Counts validated against the original ATK markers by battle_spells.mjs.
// Piercing arrows use spatial crossings instead of the old row's hit count.
const beats={5004:4,5008:5,5010:6,5011:2,5014:4,5017:4,5021:2,5027:3,5029:4,
 5502:5,5504:5,5512:8,5521:2,5523:7,5524:3}
export function register(skills){
 for(const [item,effect] of Object.entries(throws)){
  const [title,,,desc]=supplies[item]
  skills['item'+item]={title,item,desc,ap:1,range:8,power:0,radius:0,type:'mag',effect:'linked',fx:8,linked:[[effect,1]]}
 }
 for(const {id,key,name,source,preview,eligibleHeroes} of entries){
  const school=source.element??5
  if(rules[id]){
   const [ap,range,power,type,radius,effect,desc]=rules[id]
   skills[key]={ap,range,power,type,radius,effect,desc,fx:[4,3,5,7,6,0][school]}
  }
  const s=skills[key]
  if(source.mp)s.mp=source.mp
  if(source.rage)s.qi=source.rage
  if(beats[id])s.beats=beats[id]
  if(source.items?.length)s.incense=source.items
  if(id===5506)Object.assign(s,{shape:'pierce',width:2})
  if(id===5502)s.shape='lob'
  Object.assign(s,{id,title:name,school,owners:eligibleHeroes,clip:preview.clip.split('~')[1],
   cooldown:s.ap>=3?2:1,origin:source.prop})
 }
}
export const items={
 sword:['青锋剑',0,0,'近击伤害 +6','武器'], coat:['锁子甲',1,0,'物甲上限 +12','衣甲'],
 helm:['玄铁盔',2,0,'物甲上限 +8','头盔'],ring:['凝神戒',3,0,'法甲上限 +10','戒指'],
 tonic:['止血草',4,1,'恢复 30 生命，消耗 1 AP'],dew:['灵露',5,1,'恢复 20 法甲，消耗 1 AP'],
 fruit:['野果',6,2,'恢复 12 生命，消耗 1 AP'],herb:['紫菁草',7,3,'合成止血草的材料'],
 page:['残卷',8,3,'合成灵露的材料'],gold:['金钱',9,6,'队伍共享'],key:['铜钥匙',10,4,'琼华遗物'],
 rune:['雷纹石',11,3,'镶入凝神戒，雷系伤害 +5']
}
for(const t of texts)items[bookId(t.key)]=[t.name+'技能书',null,5,'需要'+schools[t.school]+'灵 '+t.rank+' 阶']
// Property items are owned by bag stacks. Never add them to known, memory or the hotbar.
export const supplies={
 3006:['鼠儿果',6,1,'恢复 75 神'],
 3035:['火焰草',3,1,'解水毒'],3036:['冰莲絮',3,1,'解火毒'],3037:['月寒石',3,1,'解雷毒'],
 3038:['过风藤',3,1,'解风毒'],3039:['土沉叶香',3,1,'解土毒'],
 3047:['吉祥如意符',8,1,'运增 · 两回合内暴击率提高 10 个百分点'],
 3060:['幽魔散',7,1,'投向敌人 · 狂，破法甲后强制普攻'],
 3061:['迷魂散',7,1,'投向敌人 · 乱，破法甲后随机行动'],
 3082:['丧门钉',5,1,'投向敌人 · 运降，降低暴击率']
}
Object.assign(items,supplies)
export const throws={3060:6,3061:5,3082:27}
const herbs={3094:'鸢尾香',3095:'广藿香',3096:'丁香',3097:'青木香',3098:'没药',3099:'乳香',3100:'龙脑香'}
for(const [id,name] of Object.entries(herbs)){
 const uses=entries.filter(e=>e.source.items?.some(([i])=>i===+id))
 items[id]=[name,3,3,'香料 · '+uses.map(e=>e.name).join('、')]
}
export function stockIncense(u){
 if(u.model==='106')for(const id of Object.keys(herbs))give(u,id,4)
}
export function incense(u,s,pay=false){
 if(!s?.incense)return null
 const costs=s.incense.map(([id,n])=>{
  const stacks=u.bag.filter(t=>t.key===String(id)&&t.n>0)
  return {name:herbs[id],stacks,n,count:stacks.reduce((a,t)=>a+t.n,0)}
 })
 const casts=Math.min(...costs.map(c=>Math.floor(c.count/c.n)))
 const text=costs.map(c=>c.name+' × '+c.n).join('、')+' · 可用 '+casts+' 次'
 if(pay&&casts)for(const c of costs){
  let left=c.n
  for(const t of c.stacks){
   const used=Math.min(t.n,left);left-=used;t.n-=used
   if(!t.n)u.bag.splice(u.bag.indexOf(t),1)
   if(!left)break
  }
 }
 return {text,casts,missing:costs.filter(c=>c.count<c.n).map(c=>c.name).join('、')}
}
export const folders=['装备','药剂','食物','材料','任务','仙术书','其他']
export const recipes={tonic:{herb:2,fruit:1},dew:{herb:1,page:1}}
export const statNames=['力量','敏捷','智力','体质','记忆','智慧']
export const traits={quiet:'静梦',bind:'定',forbid:'禁',mad:'狂',confuse:'乱',weaken:'武降',fortune:'运增',jinx:'运降',focus:'灵增',dull:'灵降',absorb:'宁',spellGuard:'界',wall:'壁',inspire:'天玄五音',sleep:'眠',expose:'仙抗降低',sunder:'降防',rage:'狂煞',might:'强攻',reflect:'反击',haste:'加速',flame:'火暖魄',slow:'减速',poison:'中毒',hide:'隐匿',rebirth:'苏合通窍',sword:'五灵归宗',block:'四方肃敛',coldSword:'九幽淬寒剑',seal:'封',fortify:'真元护体'}
export const boonIcons={bind:5017,seal:5015,forbid:5521,mad:5505,confuse:5518,weaken:5503,fortune:5514,jinx:5518,focus:5513,dull:5015,absorb:5003,spellGuard:5016,wall:5028,inspire:5514,sleep:5517,expose:5015,sunder:5009,block:5520,sword:5522,rage:5505,might:5013,reflect:5020,haste:5019,flame:5007,hide:5023,rebirth:5516,coldSword:'coldSword',fortify:5025}
export function prepare(u){
 u.cooldowns={};u.status={};u.bag=[];u.equip={};u.points=0;u.stats=[10,10,10,10,10,10]
 if(u.enemy)return
 stockIncense(u)
 u.ranks=[0,0,0,0,0];u.spirit=0
 u.known=[]
 u.memory=[]
 u.capacity=19
 u.bar=['move','hit',...u.memory]
 for(const [key,n] of Object.entries({tonic:3,dew:2,fruit:4,herb:5,page:2,sword:1,coat:1,helm:1,ring:1,rune:1}))give(u,key,n)
}
export function remember(u,k,on=true){
 if(!u.known.includes(k))return false
 if(on){
  if(u.memory.includes(k)||!u.formal&&u.memory.length>=u.capacity)return false
  u.memory.push(k)
  const slot=Array.from(u.bar).findIndex(x=>!x)
  if(slot<0)u.bar.push(k);else u.bar[slot]=k
 }else{
  u.memory=u.memory.filter(x=>x!==k)
  u.bar=u.bar.map(x=>x===k?null:x)
 }
 return true
}
export function give(u,key,n){
 const stack=u.bag.find(i=>i.key===key)
 if(stack)stack.n+=n
 else u.bag.push({key,n})
}
export function transfer(from,to,stack,n){
 if(stack?.key?.startsWith('gear:')||from===to||!from.bag.includes(stack)||!Number.isInteger(n)||n<=0||n>stack.n)return false
 give(to,stack.key,n)
 stack.n-=n
 if(!stack.n)from.bag.splice(from.bag.indexOf(stack),1)
 return true
}
export function craft(u,k){
 const cost=recipes[k]
 if(!cost)return false
 for(const [id,n] of Object.entries(cost))if(u.bag.reduce((t,s)=>t+(s.key===id?s.n:0),0)<n)return false
 for(let [id,n] of Object.entries(cost))for(const s of u.bag)if(s.key===id){const spent=Math.min(n,s.n);s.n-=spent;n-=spent}
 u.bag=u.bag.filter(s=>s.n);give(u,k,1);return true
}
export function allocate(u,i){
 if(!u||u.enemy||!Number.isInteger(i)||!Number.isSafeInteger(u.points)||u.points<1||!statNames[i])return false
 u.points--;u.stats[i]++
 if(i===3){u.max+=8;u.hp+=u.hp?8:0}
 if(i===4)u.capacity++
 if(i===5){u.capW+=4;u.ward+=4}
 return true
}
export function wear(u,k,on){
 const slot=items[k]?.[4]
 if(!slot||on&&(!u.bag.some(s=>s.key===k)||u.equip[slot])||!on&&u.equip[slot]!==k)return false
 if(on){
  const s=u.bag.find(s=>s.key===k)
  if(!--s.n)u.bag.splice(u.bag.indexOf(s),1)
  u.equip[slot]=k
 }else{
  if(k==='ring'&&u.rune)socket(u)
  give(u,k,1);delete u.equip[slot]
 }
 const n=({coat:12,helm:8,ring:10}[k]||0)*(on?1:-1)
 const [cap,bar]=k==='ring'?['capW','ward']:['capA','armor']
 u[cap]+=n;u[bar]=Math.max(0,u[bar]+n)
 return true
}
export function socket(u){
 if(!u.equip['戒指'])return false
 if(u.rune){give(u,'rune',1);u.rune=false;return true}
 const i=u.bag.findIndex(s=>s.key==='rune')
 if(i<0)return false
 if(!--u.bag[i].n)u.bag.splice(i,1)
 u.rune=true;return true
}
