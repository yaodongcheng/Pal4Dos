import {readFileSync,writeFileSync} from 'node:fs'
const file=key=>new URL('../docs/.local/P4-ENCOUNTERS.'+key,import.meta.url)
export function renderEncounters(data){
 const template=readFileSync(new URL('./p4_encounters.html',import.meta.url),'utf8')
 writeFileSync(file('html'),template.replace('__DATA__',()=>JSON.stringify(data).replaceAll('<','\\u003c')))
}
if(process.argv.includes('--render'))renderEncounters(JSON.parse(readFileSync(file('json'))))
