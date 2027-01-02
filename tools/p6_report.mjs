import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {population} from '../src/opening/wild.mjs'
import {levelAt} from '../src/battle/progression.mjs'
const read=s=>JSON.parse(readFileSync(s))
const d=read('docs/.local/p5-rules.json'),pack=read('dist/opening/opening.json')
const {maps,budgets,skip}=population(pack,d),all=Object.values(maps).flat()
const levels=d.heroes['101'].levels
for(const hero of Object.values(d.heroes))assert.deepEqual(hero.levels.map(r=>r?.xp),levels.map(r=>r?.xp))
const sum=group=>group.reduce((n,u)=>n+u.xp,0)
assert.equal(new Set(all.map(u=>u.key)).size,all.length)
assert.equal(sum(all),Object.values(budgets).reduce((n,b)=>n+b.xp,0))
for(const m of all){
 assert.ok(Number.isSafeInteger(m.xp)&&m.xp>0)
 assert.ok(existsSync('dist/opening/field/'+m.model+'.js'),m.model)
 assert.ok(!d.foes[m.monsterId].boss)
}
const rows=Object.entries(maps).map(([key,list])=>{
 const xp=sum(list),normal=sum(list.slice(0,Math.round(.6*list.length)))
 const group=list.map(m=>d.foes[m.monsterId].level)
 return {key,name:pack.scenes[key].label,count:list.length,range:Math.min(...group)+'–'+Math.max(...group),normal,xp}
})
const xpOf=zone=>budgets[zone].xp
const group=['M01','M02','M03']
const at=(zones,p)=>zones.reduce((n,k)=>n+(p===1?xpOf(k):p?rows.filter(r=>r.key.startsWith(k+'/')&&r.key!=='M03/3').reduce((a,b)=>a+b.normal,0):0),0)
const routes=[0,.6,1].map(p=>{
 const before=levels[1].xp+900+at(group.slice(0,2),p)
 const lake=before+d.foes[2581].xp+at(['M03'],p)
 const end=lake+2*d.foes[2582].xp
 return [p?'探索 '+100*p+'%':'绕开野怪',...[before,lake,end].map(x=>levelAt(levels,x)+' 级 · '+x)]
})
const table=(head,rows)=>'<table><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</table>'
const out='docs/.local/P6-FIELD'
writeFileSync(out+'.json',JSON.stringify({version:pack.version,budgets,rows,routes,skip,maps},null,2))
writeFileSync(out+'.html',`<!doctype html><meta charset="utf-8"><title>仙剑四 · 野外经验</title><style>
body{margin:55px auto;max-width:930px;background:#151415;color:#eee5d7;font:17px/1.7 "Microsoft YaHei"}h1,h2,th{font-family:SimSun,serif;color:#ebc387}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{padding:9px 16px;text-align:right;border-bottom:1px solid #413732}th:first-child,td:first-child{text-align:left}tr:nth-child(even){background:#201e1c}small,td:first-child{color:#91c7bc}p{color:#cbbeb1}</style>
<small>仙剑四　 /　 战斗与成长　 /　 ${pack.version}</small>
<h1>野外投放与全队经验</h1><p>${rows.length} 个区域 · ${all.length} 个固定敌位 · 全清上限 ${sum(all).toLocaleString('zh-CN')} 经验 · 排除 ${skip.length} 条剧情占用或缺少映射的记录</p>
<h2>前期经验推算</h2><p>按队伍起步下限 54、魁召教学 900、钟魁巨汉及双风邪兽原表经验计算。60% 按各图稳定编号取前六成敌位。只估经验，不模拟胜率、路线顺序及支线任务。</p>
${table(['路径','太平村战前','湖边战前','湖边战后'],routes)}
<h2>分图清单</h2><p>全队按敌位首次击败计入一次。昼夜共用，召唤物不计。中后期列出预算，未推算未接入的剧情奖励。</p>
${table(['区域','名称','数量','敌人等级','探索 60%','全清'],rows.map(r=>Object.values(r)))}
<details><summary>排除明细</summary>${table(['敌位','原因'],skip.map(r=>[r.key,r.reason]))}</details>`)
console.log(rows.length,all.length,skip.length,sum(all),routes)
