const base=[[705,59,110,77,101,100,68],[607,73,39,66,133,74,79],[552,201,52,62,74,82,101],[631,87,81,83,112,86,85]]
const nodes=[
 [['猎手','定射','主动移动前，首次弓技伤害提高 10%。'],['游猎','游射','弓技命中后，下一点行动可在平地移动 3.75 米。'],['勇武','协攻','弓技命中本轮已被队友击中的目标，回 3 气。']],
 [['身法','轻足','移动的第一点行动忽略泥砂的额外消耗。'],['奇袭','绕背','近战背击额外削减 4 点定力。'],['机巧','巧取','搜囊成功后可查看敌人剩余消耗品。']],
 [['仁心','扶危','为精低于三成的目标治疗时，疗效提高 15%。'],['灵音','余韵','首次有效群体增益返还最多 5 神，特技则返还最多 2 气。'],['幻梦','察隙','攻击已有弱化的目标，额外削减 3 点定力。']],
 [['守心','固守','未移动时，回合结束恢复 5 定力。破定时无效。'],['剑诀','识隙','近击防御降低的敌人，额外削减 4 点定力。'],['御剑','剑围','三才朝元可缩小半径 0.5 米以避免破冰。']]
]

// Copy for the design review, in the scope of windows(). Existing controls own all layout.
// The level-10 forecast and insight choices are private to this review. Live bars use game data.
const talents=new Map(team.map(member=>[member,new Set()]))
const pages=['属性','感悟','五灵','特技','状态']
function sheetCopy(member,tab){
 const h=team.indexOf(member),r=base[h],learned=talents.get(member)
 const insight=nodes[h]
 const row=(name,value,tip='',mark='',action='')=>'<div'+(tip?' data-tip="'+tip+'"':'')+'><span>'+mark+name+'</span><b>'+value+'</b>'+action+'</div>'
 const group=rows=>rows.join('')
 const weapon=member.equip['武器']
 const scores=r.slice(2)
 const captions=['影响普攻和物理特技','影响受到的物理伤害','影响下轮出手次序','与对手的运共同决定暴击率','影响仙术伤害和治疗量']
 const statLabels=['武','防','速','运','灵']
 const magic=schools.slice(0,5).map((name,i)=>{
  const list=texts.filter(t=>t.school===i&&member.known.includes(t.key))
  return {name,i,list}
 })

 const art=member.known.filter(k=>skills[k]?.school===5)
 const title=['属性　·　十级试算','感悟　剩余 '+(2-learned.size)+' 点','五灵　余 '+member.spirit+' 点','特技　·　'+member.name,'状态　·　本场'][tab]
 let paper=''
 if(tab===0){
  paper=group(statLabels.map((name,i)=>row(name,scores[i],captions[i]+'。十级基础 '+scores[i]+'，未计装备与增益。',silver([9,13,10,11,4][i]))))+
   '<br>'+row('精上限',r[0],'十级基础精，当前战斗数值见状态页。',silver(8))+
   row('神上限',r[1],'施展仙术消耗神。',silver(5))+
   row('气上限',100,'施展特技消耗气。',silver(2))+
   row('定力上限',60,'战术设计值。定力保护强控制，受伤直接扣精。',silver(14))+
   row('平地移动','2.5 米 / AP')+row('高地增伤','25%')+row('行动上限','6 AP')+
   '<br>'+row('感悟点',2-learned.size,'第二页选择本人感悟。')+row('仙灵点',member.spirit,'学习仙术时扣除，第三页显示已投点数。')+
   row('专属特技',art.length+(h===0?1:0))+
   row('已习仙术',magic.reduce((n,e)=>n+e.list.length,0))
 }else if(tab===1){
  paper=group(insight.map(([path,name,tip],i)=>{
   const done=learned.has(i)
   const toggle='<button data-do="insight/'+i+'" aria-label="'+(done?'退回':'领悟')+name+'" data-tip="'+tip+'" '+(!done&&learned.size>=2?'disabled':'')+'>'+(done?'−':'+')+'</button>'
   return row(path+' · '+name,done?'已悟':'1 点',tip,silver([9,10,11][i]),toggle)
  }))+'<br>'+insight.map(([,name,tip])=>'<p>'+name+'　'+tip+'</p>').join('')
  if(h===0)paper+=row('飞羽箭',learned.has(0)?'132 → 145':'132','十级武 110，对手防 70。平地首发，不计装备和暴击。')
  paper+='<p>试算可退点，不影响本场结算。</p>'
 }else if(tab===2){
  paper=spiritRows(member)
 }else if(tab===3){
  paper=(h===0?row('猎兽','被动','对兽类造成额外伤害。',glyph('emblems',6)):'')+
   group(art.map(k=>row(skills[k].title,sourceCost(k),skills[k].desc+'　'+skills[k].ap+' AP',glyph('techniques',skills[k].id-5501))))+
   '<p>气耗取自原招。本场按行动点结算。</p>'
 }else{
  paper=row('精',member.hp+' / '+member.max)+row('行动点',member.ap+' / 6')+
   row('物理护甲',member.armor+' / '+member.capA,'本场规则',glyph('emblems',7))+
   row('魔法护甲',member.ward+' / '+member.capW,'本场规则',glyph('emblems',8))+
   row('武器',weapon?items[weapon][0]:'未装备')+row('借机攻击',member.react?'可用':'已用')+
   row('受控',member.stun+' 回合')+group(Object.entries(member.status).map(([k,n])=>row(traits[k]||k,n+' 回合')))
 }
 return {title,paper}
}
