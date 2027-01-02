// Offline comparison of full simulated routes, including losses and retries.
import {readFileSync,writeFileSync} from 'node:fs'
const local=f=>new URL('../docs/.local/P5-'+f,import.meta.url)
const runs=[['CAMPAIGN','均衡单修'],['HYBRID','专精兼修'],['ALTERNATE','专精单修'],['UNFORGED','均衡无强化'],['RAW','原表奖励']].map(([k,title])=>{
 const {legs,...r}=JSON.parse(readFileSync(local(k+'.json')))
 return {...r,title,attempts:legs.length,rounds:legs.reduce((s,x)=>s+x.rounds,0)}
})
const template=readFileSync(new URL('p5_report.html',import.meta.url),'utf8')
writeFileSync(local('CAMPAIGN.html'),template.replace('/*DATA*/',()=>JSON.stringify(runs).replaceAll('<','\\u003c')))
console.table(runs.map(({title,count,attempts,study,shopping,forged,bosses})=>({title,count,attempts,study,shopping,forged,end:bosses.at(-1)?.result})))
