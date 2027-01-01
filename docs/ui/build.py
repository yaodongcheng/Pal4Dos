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

def main_copy():
    text = (source / 'main.mjs').read_text(encoding='utf8')
    text = edit(text,' inputs();resize();home();renderUI()',""" inputs();resize();home();renderUI()
 const reviewTab={i:0,g:1,k:2,t:3,s:4}[location.hash.slice(1)]
 if(reviewTab!==undefined){
  openWindow('i')
  document.querySelector('[data-do="tab/'+reviewTab+'"]').click()
 }""")
    return text

with tempfile.TemporaryDirectory(dir=out) as temp:
    folder = Path(temp) / 'battle'
    shutil.copytree(root / 'dist/battle',folder)
    for name in ('windows.css','battle.css'):
        if (source/name).read_text(encoding='utf8') not in (folder/'battle.css').read_text(encoding='utf8'):
            raise ValueError('Rebuild dist/battle before running this review.')
    shutil.copyfile(source / 'windows.mjs', folder / 'windows.mjs')
    (folder/'main.mjs').write_text(main_copy(),encoding='utf8')
    pack(folder)
    (Path(temp)/'Pal4Dos.html').replace(out/'sheet.html')
