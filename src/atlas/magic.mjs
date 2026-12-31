// 仙剑四仙术展示.mp4, zero-based frames at 30 fps. The camera cut / first
// visible particle can precede the audio peak. Keep source and ANM clocks apart.
// lo, release, rise, peak, fade, clear, hi, party (Y/H/Z/L), caster, receiver,
// opponent formation, camera yaw, light multiplier, effect scale, observation.
const rows=[
 [3996,4076,4082,4100,4113,4131,4134,'HLY','H',0,'455 455',-4,1.3,.61,'冰锥在左侧敌人脚下升起，碎裂后退去'],
 [4137,4211,4218,4277,4284,4301,4305,'LHY','H','Y','B02 B02',-7,1.7,1,'右侧队友上方凝水，绿光落下'],
 [4308,4375,4391,4480,4492,4511,4521,'HZL','L','H','427 427 427 427 427',-12,1,1,'左侧倒地队友头顶聚光，复苏后站起'],
 [4524,4592,4603,4627,4652,4675,4680,'ZYL','L','Y','462 462 462',-8,1.4,1,'中央队友身边展开水幕，再向上消散'],
 [4683,4750,4759,4802,4823,4854,4860,'HLZ','L','area','453 453',-6,1,.84,'切至敌阵背后，冰锥连击后冰雪爆开'],
 [4866,4940,4948,4999,5015,5046,5052,'HZL','Z','team','435 435 435 435 435 435',-8,1.6,1,'全队各自脚下起水纹，光柱同时升起'],
 [852,927,936,954,975,996,1002,'HY','H',0,'416 416 458',-4,1.6,.8,'单体火柱升起后只留下火星'],
 [1005,1080,1097,1141,1158,1183,1194,'LHY','H','Y','405 405 405',-10,1,1,'右侧队友上方出现火环，红光向内收束'],
 [1197,1272,1288,1331,1365,1384,1389,'HYL','H','all','429 474 429',-27,2.1,.82,'三个目标头顶分别聚火，分五段落下'],
 [1392,1467,1478,1529,1544,1568,1578,'HYL','H',1,'408 408',-6,.72,1,'紫红色火焰包住右侧敌人后向外扩散'],
 [1581,1657,1668,1728,1779,1812,1818,'HZY','H',1,'480 471 480',-4,1,.86,'切低角度，火环成形后多次落下流星'],
 [1821,1897,1913,1943,1973,2010,2016,'HZL','H','area','415 472 415',-7,1,.93,'低机位看火海铺开，中央爆发后散开'],
 [51,87,90,94,102,122,135,'HY','Y',0,'408 408',-7,1,1,'左侧目标落雷，短暂闪白后消散'],
 [234,270,282,302,326,357,369,'YH','Y','H','501 501 501',-5,1,1,'队友头顶凝出战气，蓝光向下覆盖全身'],
 [138,175,179,191,201,225,231,'HY','Y','area','416 416 458',-5,1,1,'敌阵内多道雷电交替落下'],
 [372,408,416,445,477,495,501,'HYL','Y',0,'435 435',-5,1,1,'紫色电弧在目标位置收束成柱'],
 [504,540,548,568,588,610,621,'LHY','Y','H','453',-9,2.3,1,'中央队友外侧形成白色电盾'],
 [624,660,680,766,798,841,849,'HYZ','Y',0,'B19',-16,1.95,1,'镜头推至敌人，脚下电圈聚能后连续落雷'],
 [2019,2085,2091,2110,2131,2153,2160,'LHY','L','all','405 405 405 405 405',-4,1,1,'每个敌人脚下独立卷起风柱'],
 [2163,2230,2236,2261,2279,2303,2316,'HLY','L','team','422 422 422',-4,1,1,'三人各自脚下聚风，符纹上升后消失'],
 [2319,2385,2394,2423,2447,2467,2472,'LYH','L','team','427 427',-25,1.47,.95,'三道青色风壁围绕队友旋转'],
 [2475,2544,2548,2558,2578,2608,2613,'HZL','L','area','435 435 435 435 435 435',-6,1.65,1,'切到敌阵，整片旋风横扫过场'],
 [2616,2682,2698,2769,2786,2799,2802,'ZLY','L','field','449 401 449',-10,2.2,1,'以全队中心为圆心展开一圈治疗光波'],
 [2805,2871,2885,2903,2927,2954,2958,'YLZ','L','Y','462 462 462',-10,4,1,'左侧队友被蓝雾包住，随即隐身'],
 [2976,3054,3064,3080,3093,3106,3108,'HZL','Z',1,'427 410 427',-10,1,.71,'中央目标脚下突起岩锥'],
 [3111,3189,3198,3222,3243,3266,3273,'HZY','Z','H','422 422 422',-8,1,1,'左侧队友面前出现两轮金色护盾'],
 [3276,3354,3369,3408,3426,3455,3471,'HZY','Z','H','480 471 480',-4,1,1,'左侧队友脚下汇聚土灵，暖光升起'],
 [3474,3552,3563,3578,3603,3638,3648,'YZH','Z',0,'401 449 449',-9,1.25,.79,'单体脚下黄沙涌动，连续三段冲击'],
 [3651,3729,3744,3780,3815,3828,3829,'YZH','Z','H','497',-7,1,.78,'右侧队友周围升起岩石屏障，再沉入地面'],
 [3831,3902,3917,3935,3956,3986,3993,'YHZ','Z','area','435 435 435 435 435 435',-6,1.5,1,'切到敌阵背面俯拍，多束光柱冲击地面']
]
const actors={Y:'101',H:'103',Z:'105',L:'106'}
const stamp=n=>[Math.floor(n/1800),Math.floor(n/30)%60].map(v=>String(v).padStart(2,'0')).join(':')
export const spells=new Map(rows.map(([lo,fire,rise,peak,fade,end,hi,team,who,receiver,foes,yaw,gain,scale,description],i)=>{
 const id=5000+i,party=[...team].map(k=>actors[k]),caster=actors[who]
 const enemy=typeof receiver==='number'||receiver==='all'||receiver==='area'
 const mode=enemy?(typeof receiver==='number'?'single':'area'):'party'
 const spell={id,magic:true,ref:stamp(lo)+'–'+stamp(hi),lo,hi,fire,frames:[rise,peak,fade,end],
  caster,party,receiver:actors[receiver]||receiver,foes:foes.split(' '),yaw,gain,scale,description,enemy,mode,span:320}
 return [String(id),spell]
}))

// The Z07 attack message starts the target EFT and its sound clock.
export function spellTrack(spell,clip){
 const release=clip.marks.find(m=>m.tag==='ATK').t
 const sec=n=>release+(n-spell.fire)/30
 const phases=spell.frames.map(n=>[sec(n),n])
 const {lo,hi}=spell
 const anchors=[[0,lo],[release,spell.fire],...phases,[sec(hi),hi]]
 const [rise,peak,fade,end]=phases.map(p=>p[0])
 const light=[[release,spell.gain*.8],[rise,spell.gain],[peak,spell.gain],[fade,spell.gain*.43],[end,0]]
 return {...spell,release,phases,anchors,light,duration:sec(hi)}
}

export function formation(s){
 const depth=230
 const team=s.party.map((id,i)=>({id,pos:[(i-(s.party.length-1)/2)*72,0,0],ally:true}))
 const foes=s.foes.map((id,i)=>{
  const rows=s.foes.length>3,back=rows&&i>=3
  const count=rows?(back?s.foes.length-3:3):s.foes.length
  const x=((back?i-3:i)-(count-1)/2)*(rows?97:108)
  return {id,pos:[x+(back?20:0),0,-depth-(back?75:0)]}
 })
 const center=[0,0,s.enemy?-depth:0]
 const receivers=s.receiver==='team'?team.map(a=>a.pos):s.receiver==='all'?foes.map(a=>a.pos):
  typeof s.receiver==='number'?[foes[s.receiver].pos]:[team.find(a=>a.id===s.receiver)?.pos||center]
 return {team,foes,depth,party:!s.enemy,enemy:s.enemy,center,receivers}
}

// Follow the wide battle view until a recorded attack camera takes over.
// Yaw, pitch, vertical span, focus Y/Z/X, roll. Seconds relative to Z07 ATK.
const cuts={
 5004:[137,16,306,72,-230,0,166,19,301],
 5010:[16,-5,256,93,-200,-38,6,-6,252],
 5011:[-6,-10,264,96,-181,0,9,-9,260],
 5017:[-14,16,229,79,-230,0,-26,6,221],
 5021:[-9,5,331,79,-230,0,4,5,332],
 5029:[147,25,303,66,-231,0,161,24,304]
}
export function spellShot(s,time){
 const t=time-s.release,cut=cuts[s.id]
 if(!cut||t<0)return [s.yaw,24,269,32,-101,0,0]
 const [a,b,c,y,z,x,u,v,w]=cut,f=Math.min(1,t/(s.duration-s.release))
 return [a+(u-a)*f,b+(v-b)*f,c+(w-c)*f,y,z,x,0]
}
