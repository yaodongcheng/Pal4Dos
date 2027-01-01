import {enemySkills,artKey} from './enemy-arts.mjs'

// The painted sheets have irregular row heights. Bounds are brush edges,
// in native pixels. Keep a small inset so scaling never samples a neighbour.
const sheets={
 silver:{w:1254,h:1254,x:[35,324,624,919,1225],y:[30,326,621,918,1218]},
 items:{w:1448,h:1086,x:[0,362,724,1086,1448],y:[0,362,714,1086]},
 commands:{w:1254,h:1254,x:[0,417,835,1254],y:[0,400,812,1254]},
 emblems:{w:1254,h:1254,x:[0,417,835,1254],y:[0,417,798,1254]},
 techniques:{w:1374,h:1145,x:[0,230,458,687,915,1144,1374],y:[0,225,443,660,880,1114]},
 spells:{w:1374,h:1145,x:[0,230,458,687,916,1145,1374],y:[0,227,452,676,902,1145]}
}
const commands=['move','hit','water','earth','shove','guard']
const families=['#e3a44d','#cc5470','#bf85d4','#779bc9','#ab9572']
const elements=['#48c6db','#e46a2c','#b679e1','#8bbd4b','#d4a052']

export function region(sheet,index){
 const {w,h,x,y}=sheets[sheet],cols=x.length-1
 const col=index%cols,row=Math.floor(index/cols)
 if(index<0||!Number.isInteger(index)||row>=y.length-1)throw RangeError('Invalid art index '+index)
 const inset=5,left=x[col]+inset,top=y[row]+inset
 const width=x[col+1]-inset-left,height=y[row+1]-inset-top
 return {w,h,left,top,width,height}
}
export function glyph(sheet,index){
 const {w,h,left,top,width,height}=region(sheet,index)
 return '<i class="art" data-sprite="'+sheet+'-'+index+'" style="background-image:var(--'+sheet+');background-size:'+100*w/width+'% '+100*h/height+'%;background-position:'+100*left/(w-width)+'% '+100*top/(h-height)+'%"></i>'
}
export function skillIcon(id){
 // Magic 5018 and 5702 share H_XS019. 5701 shares H_XS021 with 风卷尘生.
 if(typeof id==='number'&&enemySkills[artKey(id)])id=artKey(id)
 if(id==='sealFire')return skillIcon(5018)
 if(id==='caveGust')return skillIcon(5021)
 if(['thrust','thunder','breeze'].includes(id))return skillIcon({thrust:5521,thunder:5012,breeze:5023}[id])
 if(id==='solarFlame')return '<span class="sigil">'+glyph('commands',0)+'</span>'
 if(id==='skySword'||id==='restore')return '<span class="sigil">'+glyph('emblems',id==='skySword'?7:8)+'</span>'
 const boss=['snow','frostBlade','rain','wangshu','burn','xihe'].indexOf(id)
 if(boss>=0)return '<span class="sigil">'+glyph('emblems',boss)+'</span>'
 // Only player hotbar skills have a unique painted tile. Reuse existing
 // family symbols for the bestiary and enemy logs, never grant a player art.
 const enemy=enemySkills[id]
 if(enemy){
  const alias={lightning:5014,iceCharm:5000,windCharm:5018,taiyi:5522,coldSword:5004,waterDraw:5001}
  const family=enemy.ally?(enemy.power?5023:5025):enemy.effect==='poison'?5511:
   [5000,5006,5012,5018,5024,5521][enemy.school]
  return skillIcon(alias[id]??family)
 }
 if(/^item(3060|3061|3082)$/.test(id))return glyph('items',id==='item3082'?5:7)
 if(id===5500)return '<span class="sigil">'+glyph('emblems',6)+'</span>'
 const spell=id>=5000&&id<=5029
 const special=id>=5501&&id<=5524
 if(!spell&&!special&&!commands.includes(id))throw RangeError('Unmapped skill '+id)
 const index=spell?id-5000:special?id-5501:24+commands.indexOf(id)
 const tint=(spell?elements:families)[Math.floor(index/6)]
 return '<span class="sigil" style="--tint:'+tint+'">'+glyph(spell?'spells':'techniques',index)+'</span>'
}
