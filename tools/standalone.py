"""Pack this local-only battle, including its import map, without a web server."""
import base64
import json
import posixpath
import re
from pathlib import Path

LOADING_IDS=(22105,7217,7216,7215,7218,22113)

def pack(folder: Path):
    html=(folder/'index.html').read_text(encoding='utf8')
    imports=re.search(r'<script type="importmap">(.*?)</script>',html,re.S)
    names=json.loads(imports.group(1))['imports']
    datafile='battle-data.json'
    manifest=json.loads((folder/datafile).read_text(encoding='utf8'))
    required={datafile,'main.mjs','targeting.mjs','field.mjs','actors.mjs','battle.mjs','affinities.mjs','aura.mjs','impact.mjs','enemy-data.mjs','enemy-arts.mjs','hud.mjs','valley.mjs',
              'three/build/three.core.js','three/examples/jsm/utils/BufferGeometryUtils.js',
              'three/examples/jsm/utils/SkeletonUtils.js','three/examples/jsm/loaders/GLTFLoader.js'}
    required.update(v.removeprefix('./') for v in names.values())
    required.update(['rules.json','expedition.mjs','imbue.mjs','progression.mjs','tactics.mjs','enemy-balance.mjs','party.mjs','learning.mjs','growth.mjs','windows.mjs','codex.png','journal.png','HERO-SKILLS.json','items.png'])
    required.update(['walnut.png','paper.png','clasp.png','compass.png','silver.png','vitals.svg','target.svg'])
    required.update(['summit.mjs','m19.mjs','chapter.mjs','casting.mjs','skill-pack.json','skill-plans.json'])
    required.update(k+'.mjs' for k in ('fx','fx-kind','shots','pal4-frame','stunts','sound','direction','assets'))
    required.update(json.loads((folder/'chapter.json').read_bytes())['files'])
    required.update(['satchel.png','enamel.png'])
    required.update(['battle-save.mjs','frontend.mjs','qionghua.png','q06-gate.png','frozen.png','loading.mjs','menu-atlas.png'])
    required.update(f'loading-{page}.jpg' for page in LOADING_IDS)
    required.update(['art.mjs','techniques.png','spells.png','emblems.png','silk.png','commands.png','river.png'])
    required.update(key+'.glb' for key in manifest['events'])
    required.update(key+'.png' for key in manifest['weapons'])
    required.update(p['sheet'] for p in manifest['portraits'].values())
    write_archive(folder,html.replace(imports.group(0),''),names,required,folder.parent/'Pal4Dos.html')

def write_archive(folder,html,names,required,dest):
    blobs={}
    for key in sorted(required):
        f=folder/key
        if not f.resolve().is_relative_to(folder.resolve()):
            raise ValueError(key)
        data=f.read_bytes()
        if f.suffix in ('.mjs','.js'):
            def adjust(match):
                name=posixpath.normpath(posixpath.join(posixpath.dirname(key),match.group(2)))
                if name not in required: raise FileNotFoundError(name)
                return match.group(1)+'battle/'+name+match.group(3)
            text=re.sub(r"""(\bfrom\s*['"])(\.{1,2}/[^'"]+)(['"])""",adjust,data.decode())
            data=text.encode()
        blobs[key]=base64.b64encode(data).decode('ascii')
    html=html.replace('<link rel="stylesheet" href="battle.css">','<style>'+ (folder/'battle.css').read_text(encoding='utf8') +'</style>')
    startup="""<script>
const archive=ARCHIVE_DATA
const localBattle=window.localBattle={}, imports={}
for(const name of Object.keys(archive)){
  const ext=name.split('.').pop()
  const type={mp3:'audio/mpeg',js:'text/javascript',mjs:'text/javascript',glb:'model/gltf-binary',jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',json:'application/json'}[ext]
  const s=archive[name]
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const url=URL.createObjectURL(new Blob([bytes],{type}))
  localBattle[name]=url
  if(type==='text/javascript'||type==='application/json')imports['battle/'+name]=url
  delete archive[name]
}
for(const [key,file] of Object.entries(IMPORT_NAMES))imports[key]=localBattle[file.slice(2)]
const im=document.createElement('script')
im.type='importmap'
im.textContent=JSON.stringify({imports})
document.head.append(im)
</script>
<script type="module">import 'battle/main.mjs'</script>"""
    startup=startup.replace('IMPORT_NAMES',json.dumps(names)).replace('ARCHIVE_DATA',json.dumps(blobs,separators=(',',':')))
    html=html.replace('<script type="module" src="main.mjs"></script>',startup)
    temp=dest.with_suffix('.html.tmp')
    temp.write_text(html,encoding='utf8')
    temp.replace(dest)
    print('Local standalone',dest, dest.stat().st_size,'bytes')
