// PAL4 encounter roles. No scaling to player level, equipment or performance.
import {monsters} from './enemy-data.mjs'

const elite=new Set([2509,2514,2524,2545,2708,2709,2508,2547,2551,2567,2568,2575,2576,2577,2578])
const scripted={2579:'教学·魁召',2580:'教学·符灵',2602:'教学·魁召再战',2599:'护阵·目标为夙瑶',2726:'紫英独战'}
// 2590 uses repeated area damage. Reserve some of its budget for fire surfaces.
const health={2590:24200,2598:33500,2597:28200,2726:4100}
const previous={2598:19000,2597:14500}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))

export function enemyProfile(id,record,mode='tactical'){
 const monster=monsters[id]
 if(!monster||!record?.base)throw Error('缺少敌方数值 '+id)
 const tier=scripted[id]?'script':monster.boss?'boss':elite.has(+id)?'elite':'normal'
 const {level:l,base:b}=record
 const source={tier,note:scripted[id]||'',base:b,resolve:monster.boss?100:40}
 if(mode==='source')return source
 if(mode==='p3')return previous[id]?{...source,base:{...b,hp:previous[id]}}:source
 if(mode!=='tactical')throw Error('未知数值模式 '+mode)
 if(tier==='script'&&+id!==2726&&+id!==2599)return source
 const boss=tier==='boss',strong=tier==='elite'
 // Preserve relative differences inside a level band. These are authored
 // encounter budgets, not the player's live stats.
 const party=l<2?1:l<11?2:l<36?3:4
 const power=20+8*l+.15*l*l
 const ordinary=l<11?5.9:l<36?7:8.5
 const champion=l<11?15:l<36?23:35
 const leader=party*(l>=55?14:l<11?11:10)
 const pool=power*(boss?leader:strong?champion:ordinary)
 const hp=health[id]??Math.round(pool*clamp((b.hp/pool)**.42,.7,1.36))
 const scale=({2598:.68,2597:.50,2599:.41})[id]??(boss ? .64 : strong ? .62 : .54)
 const ceiling=(100+26*l+1.32*l*l)*(boss ? (l<25 ? .119 : .144) : strong ? .138 : .12)
 const limit=(v,k)=>Math.max(1,Math.round(Math.min((v||0)*scale,ceiling*k)*(+id===2590 ? .72 : 1)))
 const base={...b,hp:+id===2599?b.hp:hp,wu:limit(b.wu,1.6),ling:limit(b.ling,1)}
 return {...source,base,resolve:boss?100:strong?65:40}
}
