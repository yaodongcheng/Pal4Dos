#!/usr/bin/env python3
"""Build a first untextured geometry-only browser check for Q01/Q01 BSP."""
from __future__ import annotations
import json
import math
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import pal4_bsp
from inventory_scene_objects import Reader

OUT = ROOT / "dist" / "bsp-preview"
OUT_TEX = OUT / "textures"
SOURCE = ROOT / "input" / "scene-original" / "world" / "q01" / "Q01" / "Q01.bsp"

HTML = r"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><link rel="icon" href="data:,"><title>Q01/Q01 · BSP 几何校验</title>
<style>html,body{margin:0;height:100%;background:#071113;color:#e8e3cc;overflow:hidden;font-family:"Microsoft YaHei UI",sans-serif}
canvas{display:block}.bar{position:fixed;left:22px;top:18px;z-index:2}.bar b{font-size:15px;letter-spacing:.12em;color:#e9c98a}
.bar small{display:block;color:#8ca49e;font-size:12px;margin-top:6px}.note{position:fixed;right:22px;bottom:18px;color:#657b77;font:11px ui-monospace,monospace;text-align:right}
</style></head><body><div class="bar"><b>Q01 / Q01 · BSP 原始几何校验</b><small>原版 DDS 扩散贴图 · 按材质窗口分组的真实顶点与三角面 · 非成品场景</small></div>
<div class="note" id="note">loading…</div>
<script type="module">
import * as THREE from '../preview/vendor/three/build/three.module.js';
const data=await (await fetch('./Q01-Q01.json')).json();
const gob=await (await fetch('./Q01-Q01.gob.json')).json();
const npcs=await (await fetch('./Q01-Q01.npc.json')).json();
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#071113');
const camera=new THREE.PerspectiveCamera(42,innerWidth/innerHeight,0.1,1000000);
scene.add(new THREE.HemisphereLight(0xf0f4ff,0x30281f,1.65));
const sun=new THREE.DirectionalLight(0xffe0b4,2.2);sun.position.set(1,2,1);scene.add(sun);scene.add(new THREE.AmbientLight(0xffffff,.35));
const box=new THREE.Box3();const loader=new THREE.TextureLoader();
for(const g of data.materials){const a=[],ix=[];for(const p of g.positions)a.push(p[0],p[1],p[2]);for(const i of g.indices)ix.push(i);
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(a,3));if(g.uvs)geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.uvs.flat(),2));if(g.uv1s)geo.setAttribute('uv1',new THREE.Float32BufferAttribute(g.uv1s.flat(),2));geo.setIndex(ix);geo.computeVertexNormals();geo.computeBoundingBox();box.union(geo.boundingBox);
 let h=0;for(let i=0;i<g.texture.length;i++)h=(h*31+g.texture.charCodeAt(i))>>>0;const fallback=new THREE.Color().setHSL((h%360)/360,.32,.52);
 const map=g.map?loader.load(g.map):null;if(map)map.colorSpace=THREE.SRGBColorSpace;
 const mat=new THREE.MeshStandardMaterial({color:map?0xffffff:fallback,map,roughness:.92,metalness:0,side:THREE.DoubleSide,transparent:!!map,alphaTest:map?.15:0});
 const mesh=new THREE.Mesh(geo,mat);scene.add(mesh);}
const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),r=size.length()*.5;
const markerColors={0:0xe6bd72,2:0x79b4d1,3:0xcf8bb4,5:0x77c2a1,6:0xd6d287,7:0x9d9cd9,8:0xe4927d,9:0x87c6c1,10:0xc69c82};
const markerGeo=new THREE.SphereGeometry(r*.014,12,8);
for(const g of gob.records){const m=new THREE.Mesh(markerGeo,new THREE.MeshBasicMaterial({color:markerColors[g.type]??0xffffff}));
 m.position.set(...g.position);scene.add(m);}
const npcGeo=new THREE.OctahedronGeometry(r*.024);
for(const n of npcs.records){const m=new THREE.Mesh(npcGeo,new THREE.MeshBasicMaterial({color:0x72e2e8}));
 m.position.set(...n.position);scene.add(m);}
camera.near=r*.002;camera.far=r*30;camera.position.copy(center).add(new THREE.Vector3(.34,.38,.85).normalize().multiplyScalar(r*2.25));camera.lookAt(center);camera.updateProjectionMatrix();
let yaw=0,pitch=0,drag=null;renderer.domElement.onpointerdown=e=>drag=[e.clientX,e.clientY];addEventListener('pointerup',()=>drag=null);addEventListener('pointermove',e=>{if(!drag)return;yaw-=(e.clientX-drag[0])*.006;pitch+=(e.clientY-drag[1])*.006;drag=[e.clientX,e.clientY];const off=camera.position.clone().sub(center);off.applyAxisAngle(new THREE.Vector3(0,1,0),-(e.clientX-drag[0])*0);const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,0,'YXZ'));camera.position.copy(center).add(new THREE.Vector3(.34,.38,.85).normalize().multiplyScalar(r*2.25).applyQuaternion(q));camera.lookAt(center);});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
document.getElementById('note').textContent=`${data.triangles.toLocaleString()} triangles · ${data.materials.length} material groups · ${data.mappedMaterialGroups} textured / ${data.materials.length} · ${gob.records.length} GOB anchors · ${npcs.records.length} NPC anchors (markers only) · drag to orbit`;
window.__bspPreview={ready:true,triangles:data.triangles,groups:data.materials.length,gobMarkers:gob.records.length,npcMarkers:npcs.records.length};
renderer.setAnimationLoop(()=>renderer.render(scene,camera));
</script></body></html>
"""


def main() -> int:
    mesh = pal4_bsp.read_mesh(SOURCE.read_bytes())
    mesh["source"] = "world/q01/Q01/Q01.bsp"
    for group in mesh["materials"]:
        group["positions"] = [[round(x, 3) for x in p] for p in group["positions"]]
        group["uvs"] = [[round(u, 5) if math.isfinite(u) else 0.0, round(v, 5) if math.isfinite(v) else 0.0] for u, v in group["uvs"]]
        group["uv1s"] = [[round(u, 5) if math.isfinite(u) else 0.0, round(v, 5) if math.isfinite(v) else 0.0] for u, v in group["uv1s"]]
    OUT.mkdir(parents=True, exist_ok=True)
    OUT_TEX.mkdir(parents=True, exist_ok=True)
    by_stem = {path.stem.casefold(): path for path in SOURCE.parent.glob("*.dds")}
    texture_assets = {}
    mapped = 0
    for group in mesh["materials"]:
        name = group["texture"]
        group["map"] = None
        if not name:
            continue
        source = by_stem.get(name.casefold())
        if source is None:
            continue
        asset = texture_assets.setdefault(source.stem, f"textures/tex_{len(texture_assets):03d}.png")
        if not (OUT / asset).is_file():
            with Image.open(source) as image:
                image.convert("RGBA").save(OUT / asset)
        group["map"] = asset
        mapped += 1
    mesh["mappedMaterialGroups"] = mapped
    mesh["textureFiles"] = len(texture_assets)
    gob_path = SOURCE.parent.parent / "q01" / "Q01" / "GameObjs.gob"
    if not gob_path.is_file():
        gob_path = ROOT / "input" / "scene-original" / "core" / "scenedata" / "q01" / "Q01" / "GameObjs.gob"
    assert gob_path.is_file(), gob_path
    reader = Reader(gob_path.read_bytes())
    count = reader.u32(); gob_types = [reader.u32() for _ in range(count)]; gob_records = []
    for gob_type in gob_types:
        record = {"type": gob_type, "name": reader.text(), "directory": reader.text(), "model": reader.text(),
                  "variant": reader.text(), "position": reader.point(), "rotation": reader.point(), "script": reader.text()}
        record["flags"] = [reader.u32() for _ in range(4)]
        reader.xml_root(); gob_records.append(record)
    assert reader.p == len(reader.data)
    (OUT / "Q01-Q01.gob.json").write_text(
        json.dumps({"source": "q01/Q01/GameObjs.gob", "records": gob_records}, ensure_ascii=False) + "\n", encoding="utf-8")
    npc_path = ROOT / "input" / "scene-original" / "core" / "scenedata" / "q01" / "Q01" / "npcInfo.npc"
    reader = Reader(npc_path.read_bytes()); npc_count = reader.u32(); npc_records = []
    for _ in range(npc_count):
        record = {"name": reader.text(), "resource": reader.text(), "script": reader.text(),
                  "position": reader.point(), "rotation": reader.point(),
                  "flags": [reader.u32() for _ in range(3)]}
        reader.xml_root(); reader.xml_root(); npc_records.append(record)
    assert reader.p == len(reader.data)
    (OUT / "Q01-Q01.npc.json").write_text(
        json.dumps({"source": "q01/Q01/npcInfo.npc", "records": npc_records}, ensure_ascii=False) + "\n", encoding="utf-8")
    (OUT / "Q01-Q01.json").write_text(json.dumps(mesh, separators=(",", ":")) + "\n", encoding="utf-8")
    (OUT / "index.html").write_text(HTML, encoding="utf-8")
    print(f"BSP preview: {mesh['triangles']} triangles, {len(mesh['materials'])} material groups, "
          f"{mapped} mapped to {len(texture_assets)} textures")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
