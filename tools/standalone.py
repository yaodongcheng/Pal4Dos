"""Pack this local-only battle, including its import map, without a web server."""
import base64
import json
import posixpath
import re
from pathlib import Path

def pack(folder: Path):
    html=(folder/'index.html').read_text(encoding='utf8')
    imports=re.search(r'<script type="importmap">(.*?)</script>',html,re.S)
    names=json.loads(imports.group(1))['imports']
    blobs={}
    datafile='battle-data.json'
    manifest=json.loads((folder/datafile).read_text(encoding='utf8'))
    required={datafile,'main.mjs','actors.mjs','battle.mjs','hud.mjs','valley.mjs',
              'three/build/three.core.js','three/examples/jsm/utils/BufferGeometryUtils.js',
              'three/examples/jsm/utils/SkeletonUtils.js','three/examples/jsm/loaders/GLTFLoader.js'}
    required.update(v.removeprefix('./') for v in names.values())
    required.update(key+'.glb' for key in manifest['events'])
    required.update(key+'.png' for key in manifest['weapons'])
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
    html=html.replace(imports.group(0),'')
    html=html.replace('<link rel="stylesheet" href="battle.css">','<style>'+ (folder/'battle.css').read_text(encoding='utf8') +'</style>')
    startup="""<script>
const archive=ARCHIVE_DATA
const localBattle=window.localBattle={}, imports={}
for(const name of Object.keys(archive)){
  const ext=name.split('.').pop()
  const type={js:'text/javascript',mjs:'text/javascript',glb:'model/gltf-binary',png:'image/png',json:'application/json'}[ext]
  const s=archive[name]
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const url=URL.createObjectURL(new Blob([bytes],{type}))
  localBattle[name]=url
  if(type==='text/javascript')imports['battle/'+name]=url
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
    dest=folder.parent/'Pal4Dos.html'
    temp=dest.with_suffix('.html.tmp')
    temp.write_text(html,encoding='utf8')
    temp.replace(dest)
    print('Local standalone',dest, dest.stat().st_size,'bytes')
