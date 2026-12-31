// Times below are in the original animation/script clock, not Bilibili seconds.
// Positions use PAL4 actor units. The demo party stands on the X axis facing -Z.
const rows=[
 // id, video reference, staging, camera span, notable timing, explanation
 [5501,'00:01–00:03','single',173,1.4,'弓前聚火，平射后在单体胸前爆开'],
 [5502,'00:03–00:12','area',246,3.25,'仰射升空，敌阵内分批落箭'],
 [5503,'00:13–00:16','single',178,2.2,'脚下聚气，金光移至弓前，金箭平射'],
 [5504,'00:17–00:29','single',365,5.3,'跃起展翼，空中慢放并连续俯射'],
 [5505,'00:30–00:35','self',138,3.86,'自身聚气，红光沿身体上升'],
 [5506,'00:36–00:49','area',231,7.45,'长蓄力，亮环收束后贯穿敌阵'],
 [5507,'00:50–00:53','steal',151,1.3,'近身探取，右手粉光随手回收'],
 [5508,'00:54–00:57','steal',155,1.1,'近身双手交替取物，按停止事件收起左手光效'],
 [5509,'00:57–00:59','self',165,.69,'粉光起势后录像切走，收尾按脚本播放，不模拟战斗退出'],
 [5510,'01:01–01:04','area',227,3.25,'手前粉色光环，投向敌阵中央'],
 [5511,'01:05–01:11','crowd',238,3.48,'撒砂后每个敌人独立出现紫色毒雾'],
 [5512,'01:12–01:23','dash',191,1.24,'突进后双刃分别发光，按八个攻击标记采样'],
 [5513,'01:25–01:30','party',181,2.3,'手心聚蓝光，三名队员分别受效'],
 [5514,'01:31–01:36','party',214,1.7,'三组彩光绕各自的队员向上旋转'],
 [5515,'01:40–01:45','party',194,1.41,'抬手净化，全队先泛金光再散去'],
 [5516,'01:47–01:52','self',152,1.41,'单体祝福，本次以梦璃自己为目标'],
 [5517,'01:56–02:01','crowd',242,2,'光点随手挥出，敌方逐人出现粉蓝光晕'],
 [5518,'02:03–02:17','single',222,6.8,'胸前聚光，目标处形成暗紫色光团'],
 [5519,'02:19–02:24','row',218,2.7,'剑气从身前展开，在敌方分别命中'],
 [5520,'02:26–02:29','self',163,3.5,'紫色剑气由自身向外展开，护剑环绕'],
 [5521,'02:30–02:35','single',230,2.7,'剑阵由自身转到敌方单体，冰蓝剑气上冲'],
 [5522,'02:36–02:40','self',175,3.5,'近身剑弧转为持续护体剑阵'],
 [5523,'02:42–02:53','area',340,2.5,'敌阵上方展开剑阵，分批下落'],
 [5524,'02:54–03:02','single',306,5,'自身举剑后，巨剑从目标正上方落下']
]
export const stunts=new Map(rows.map(([id,ref,mode,span,release,description])=>[String(id),{id,ref,mode,span,release,description}]))
// SlowMotionTask switches read from the three original EFT camera tracks.
const switches={5504:[[4.2,.3],[4.5,.5],[5.4,1]],5506:[[7.57,.04],[7.67,1]],5512:[[.28,.2],[.38,1],[4.08,.05],[4.18,.9],[4.25,1]]}
export function clock(id,input,inverse=false){
 let rate=1,last=0,out=0
 for(const [at,next] of switches[id]||[]){
  const span=(at-last)/rate
  if(inverse?input<=out+span:input<=at)break
  out+=span;last=at;rate=next
 }
 return inverse?last+(input-out)*rate:out+(input-last)/rate
}
export function placement(stunt){
 const {mode,id}=stunt
 if(id===5506){
  // Tianhe is at the left end of the party, not its centre. Keep the
  // five opponents separate from the single area hit and the two allies.
  const center=[126,0,-234]
  const targets=[[-4,0,-234],center,[251,0,-234],[-66,0,-306],[55,0,-306]]
  return {center,depth:234,enemy:true,party:false,targets,receivers:[center],
   opponents:['489Z','489Z','489Z','488Z','490Z'],
   companions:[{id:'103',pos:[74,0,0]},{id:'106',pos:[148,0,0]}]}
 }
 const near=mode==='steal',dash=mode==='dash',party=mode==='party'
 const depth=near?90:dash?134:id===5504?188:id===5502?292:184
 const row=party||mode==='row'||mode==='area'||mode==='crowd'
 const center=mode==='self'||party?[0,0,0]:[id===5502?32:0,0,-depth]
 const targets=row?[-1,0,1].map(i=>[center[0]+i*(party?78:85),0,center[2]+(party?0:Math.abs(i)*10)]):[center]
 if(mode==='crowd')for(const x of [-85,0,85])targets.push([x+25,0,-depth-70])
 return {center,targets,depth,party,enemy:mode!=='self'&&!party,receivers:mode==='area'?[center]:targets}
}
export function travel(stunt,t){
 if(!stunt)return 0
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 if(stunt.mode==='dash')return -112*smooth(t/.94)*(1-smooth((t-5.87)/1.24))
 if(stunt.mode==='steal')return -21*smooth(t/.35)*(1-smooth((t-1.3)/.45))
 return ({5501:-29,5502:-55,5503:-19,5506:-26})[stunt.id]||0
}
export function hitTimes(stunt,c,layers){
 const target=layers.find(l=>l.target)
 if(target)return (target.e.atk.length?target.e.atk:[0]).map(t=>target.start+t)
 const marks=c.marks.filter(m=>/^ATK\d*$/.test(m.tag)).map(m=>m.t)
 return marks.length?marks:[stunt.release]
}
export const arrows={
 5501:[[.9,1.4,1.5]],5502:[[1.7,3.25,3.64]],
 5503:[[1.68,2.2,2.5]],5504:[4.6,4.8,5,5.15,5.25].map((s,i)=>[s,s+.7,6.7+.2*i]),
 5506:[[5.9,7.45,7.7]]
}

// H_TY04.1 launches an outgoing strip. H_TY04.3 starts a separate
// incoming strip 0.30s before each ATK, after the camera cut.
export function moonFlight(t,launch,impact){
 if(t>=launch&&t<launch+.27)return {outgoing:true,age:t-launch}
 if(t>=impact-.30&&t<impact)return {outgoing:false,age:t-(impact-.30)}
 return null
}
// Project the five H_TY04.3 contact offsets onto the demonstration
// target's chest. Both the incoming tip and the burst use this transform.
export const moonContact=(x,y)=>[16+.58*x,32+.61*y,21]

// Align each bow assembly to its own shot, including the five overlapping
// charges. Flight sprites and target scripts have independent clocks.
export function releaseAt(id,playAt){
 const shots=arrows[id]
 if(!shots)return
 return shots.length===1?shots[0][1]:shots.find(([start])=>Math.abs(start-playAt)<.001)?.[1]
}
// The bright core collapses first. The trace and loose sparks decay over
// different periods. Estimated from frames 195–224 of the supplied 30 fps clip.
export function releaseLight(kind,dt,span=0){
 if(dt<=0)return 1
 const [half,end]=kind==='DynamicStripObject'?[.15,.84]:
  kind==='RtkPrtStdAtomicObject'&&span>=30?[.32,.92]:
  kind==='StripObject'?[.20,.76]:kind==='RtkPrtStdAtomicObject'?[.125,.34]:[.085,.32]
 return Math.pow(.5,dt/half)*Math.max(0,Math.min(1,(end-dt)/.1))
}
