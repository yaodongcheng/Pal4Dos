"""Local UI copy review. Build from the game's own windows and HUD, with no CSS override."""
from pathlib import Path
import shutil
import sys
import tempfile

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / 'tools'))
from standalone import pack

out = root / 'docs/.local/ui'
out.mkdir(parents=True, exist_ok=True)
source = root / 'src/battle'

def edit(text, before, after):
    if text.count(before) != 1:
        raise ValueError('Review source changed. Check ' + before)
    return text.replace(before, after)

def window_copy():
    text = (source / 'windows.mjs').read_text(encoding='utf8')
    lib = Path(__file__).with_name('ledger.js').read_text(encoding='utf-8-sig')
    a = text.index(' function stats(){')
    b = text.index('  const slots=', a)
    text = text[:a] + lib + """
 function stats(){
  const tabs=pages
  const {title,paper}=sheetCopy(u,tab)
""" + text[b:]
    text = edit(text, "tab===0?'可用　'+u.points:tabs[tab]",'title')
    text = edit(text,'318,734,values[tab]', '318,734,paper')
    text = edit(text,"if(cmd==='stat')allocate(u,i)", """if(cmd==='insight'){
   const set=talents.get(u)
   if(set.has(i))set.delete(i)
   else if(set.size<2)set.add(i)
  }""")
    text = edit(text, ' texts,bookKey,changeRank,',' entries,texts,bookKey,changeRank,')
    text = edit(text,'function tipSkill(k,book=false){',"""const sourceByKey=new Map(entries.map(e=>[e.key,e.source]))
export function sourceCost(key){
 const s=sourceByKey.get(key)
 return s?.rage?s.rage+' 气':s?.mp?s.mp+' 神':''
}
function tipSkill(k,book=false){""")
    text = edit(text, """(s.cooldown?'<br>冷却 '+s.cooldown+' 回合':'')+""",
        """(s.cooldown?'<br>冷却 '+s.cooldown+' 回合':'')+
 (sourceCost(k)?'<br>原招消耗　'+sourceCost(k)+'（参考）':'')+""")
    text = edit(text, "'<p>♥　生命值", "'<p>♥　本场精")
    return text

def main_copy():
    text = (source / 'main.mjs').read_text(encoding='utf8')
    text = edit(text,' inputs();resize();home();renderUI()',""" inputs();resize();home();renderUI()
 const reviewTab={i:0,g:1,k:2,t:3,s:4}[location.hash.slice(1)]
 if(reviewTab!==undefined){
  openWindow('i')
  document.querySelector('[data-do="tab/'+reviewTab+'"]').click()
 }""")
    text = edit(text,"stats='生命 '+change", "stats='精 '+change")
    text = edit(text,"(plan.cost??s.ap)+' AP'", "(plan.cost??s.ap)+' AP'+(sourceCost(key)?' · 原招 '+sourceCost(key):'')")
    return "import {sourceCost} from './windows.mjs'\n"+text

with tempfile.TemporaryDirectory(dir=out) as temp:
    folder = Path(temp) / 'battle'
    shutil.copytree(root / 'dist/battle',folder)
    for name in ('windows.css','battle.css'):
        if (source/name).read_text(encoding='utf8') not in (folder/'battle.css').read_text(encoding='utf8'):
            raise ValueError('Rebuild dist/battle before running this review.')
    (folder/'windows.mjs').write_text(window_copy(),encoding='utf8')
    (folder/'main.mjs').write_text(main_copy(),encoding='utf8')
    pack(folder)
    (Path(temp)/'Pal4Dos.html').replace(out/'sheet.html')
