import {spellStudy} from './learning.mjs'
import catalog from '../../docs/HERO-SKILLS.json' with {type:'json'}

// The source catalogue owns identity and casting clips. The tactical costs,
// radii, durations and starting loadout belong to this encounter only.
export const schools=['水','火','雷','风','土','特技']
const aliases={5501:'arrow',5512:'stab',5513:'cure',5519:'nova',5000:'ice',5006:'fire',5012:'bolt',5021:'wind'}
const rules={
 // AP, range, power, damage channel, radius, effect, tactical description
 5502:[3,12,36,'phy',3,'','箭雨覆盖敌阵'],
 5503:[2,11,28,'phy',0,'slow','破物甲后使目标下回合减速'],
 5504:[3,12,62,'phy',0,'','连续射击同一敌人'],
 5505:[1,0,0,'self',0,'rage','损失 12 物甲，两回合物伤提高 40%'],
 5506:[4,14,60,'phy',3.5,'','贯穿敌阵'],
 5507:[1,2,0,'phy',0,'steal','贴身窃取 250 金，每名敌人一次'],
 5508:[2,4,31,'phy',0,'steal','攻击并窃取 250 金，每名敌人一次'],
 5509:[3,0,0,'self',0,'escape','全队撤离，结束本次战斗'],
 5510:[3,9,52,'phy',3,'coin','消耗 1000 金，掷击敌阵'],
 5511:[2,8,12,'mag',2.5,'poison','附毒两回合，回合末损失精上限 3%，首领 1%'],
 5514:[3,10,0,'heal',3,'inspire','范围友军双甲各恢复 12，获得强攻和加速'],
 5515:[2,9,0,'heal',3,'clean','清除友方负面状态'],
 5516:[2,9,0,'heal',0,'rebirth','目标两回合内倒下时自动复生一次'],
 5517:[3,9,0,'mag',3,'stun','法甲耗尽的敌人跳过一回合'],
 5518:[3,9,38,'mag',0,'execute','法甲耗尽且生命低于三分之一时斩杀'],
 5520:[1,0,0,'self',0,'armor','恢复 28 物甲'],
 5521:[2,8,39,'phy',0,'','以飞剑穿刺单体'],
 5522:[1,0,0,'self',0,'reflect','两回合内反击攻击者，解锁两招剑诀'],
 5523:[3,10,54,'mag',3,'sword','需五灵归宗，群剑打击范围内敌人'],
 5524:[3,11,75,'phy',0,'sword','需五灵归宗，重创单体'],
 5001:[1,10,26,'heal',0,'','恢复生命'],
 5002:[3,10,40,'heal',0,'revive','复活倒下的同伴并恢复生命，点左侧头像选择'],
 5003:[2,10,0,'heal',0,'clean','解除负面状态并恢复 20 法甲'],
 5004:[3,10,35,'mag',3,'ice','冻结地面积水，破法甲后冻结湿身目标'],
 5005:[3,10,35,'heal',3,'','恢复范围内友方生命'],
 5007:[1,9,0,'heal',0,'flame','两回合内近击附加 14 火伤'],
 5008:[3,9,37,'mag',2.2,'fire','引燃地面，波及友方'],
 5009:[2,10,9,'mag',0,'melt','熔去 24 物甲'],
 5010:[3,11,40,'mag',1.9,'fire','火雨引燃地面，波及友方'],
 5011:[4,10,48,'mag',3.6,'fire','火海引燃地面，波及友方'],
 5013:[1,10,0,'heal',0,'might','两回合物伤提高 25%'],
 5014:[3,10,34,'mag',2.5,'bolt','雷击沿水传导，波及友方'],
 5015:[2,10,34,'mag',0,'','雷电侵蚀敌人的法甲'],
 5016:[2,9,0,'heal',0,'ward','恢复 32 法甲'],
 5017:[3,12,44,'mag',0,'stun','主目标破法甲后定身一回合'],
 5018:[2,9,24,'mag',2,'gust','吹散蒸汽并击退范围内敌人'],
 5019:[2,10,0,'heal',3,'haste','两回合内移动耗费减半'],
 5020:[2,10,0,'heal',3,'reflect','两回合内反击攻击者'],
 5022:[3,10,24,'heal',3,'clean','恢复生命并净化异常状态'],
 5023:[2,9,0,'heal',0,'hide','两回合内移动不引发借机攻击'],
 5024:[2,9,30,'mag',0,'','岩石冲击单体'],
 5025:[1,9,0,'heal',0,'armor','恢复 28 物甲'],
 5026:[2,10,44,'heal',0,'','恢复生命'],
 5027:[2,10,26,'mag',0,'sand','在落点铺设可燃油砂'],
 5028:[2,10,0,'heal',0,'barrier','双甲各恢复 24'],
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
 game.say(u.name+' 习得「'+byKey.get(key).name+'」')
 return {equipped}
}
export function register(skills){
 for(const {id,key,name,source,preview,eligibleHeroes} of entries){
  const school=source.element??5
  if(rules[id]){
   const [ap,range,power,type,radius,effect,desc]=rules[id]
   skills[key]={ap,range,power,type,radius,effect,desc,fx:[4,3,5,7,6,0][school]}
  }
  const s=skills[key]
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
export const folders=['装备','药剂','食物','材料','任务','仙术书','其他']
export const recipes={tonic:{herb:2,fruit:1},dew:{herb:1,page:1}}
export const statNames=['力量','敏捷','智力','体质','记忆','智慧']
export const traits={rage:'狂煞',might:'强攻',reflect:'反击',haste:'加速',flame:'火暖魄',slow:'减速',poison:'中毒',hide:'隐匿',rebirth:'苏合通窍',sword:'五灵归宗'}
export function prepare(u){
 u.cooldowns={};u.status={};u.bag=[];u.equip={};u.points=0;u.stats=[10,10,10,10,10,10]
 if(u.enemy)return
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
  if(u.memory.includes(k)||u.memory.length>=u.capacity)return false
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
 if(from===to||!from.bag.includes(stack)||!Number.isInteger(n)||n<=0||n>stack.n)return false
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
