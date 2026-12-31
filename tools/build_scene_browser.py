#!/usr/bin/env python3
"""Export all 254 BSP geometry groups into a lazy-loading browser index.

Textures/UV/lighting are not included yet: groups use a name-derived color so
the index proves geometry loading for every world without claiming finished
scenes. Q01's textured sample remains separate in dist/bsp-preview/.
"""
from __future__ import annotations
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import pal4_bsp
from inventory_scene_objects import Reader
from PIL import Image

OUT = ROOT / "dist" / "scene-browser"
MESHES = OUT / "meshes"
ANNOTATIONS = OUT / "annotations"

HTML = r"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><link rel="icon" href="data:,"><title>全量 BSP 几何索引</title>
<style>html,body{margin:0;height:100%;background:#071113;color:#e7e1c9;overflow:hidden;font-family:"Microsoft YaHei UI",sans-serif}
canvas{display:block}.bar{position:fixed;left:20px;top:16px;z-index:2;background:#071113dd;padding:10px 14px;border:1px solid #26383b;border-radius:4px;max-width:90vw}
.bar b{color:#e9c98a;letter-spacing:.08em}.bar small{display:block;margin-top:6px;color:#8da3a0}.bar select{max-width:62vw;background:#0e1c1f;color:#dbe6d9;border:1px solid #33484c;margin-left:12px;padding:3px}
.note{position:fixed;right:18px;bottom:14px;color:#637c78;font:11px ui-monospace,monospace}
</style></head><body><div class="bar"><b>全部 254 个 BSP · 几何索引</b><br><small>原版 diffuse + lightmap（缺图回退色块）；选场景逐步加载 · 拖拽环视</small><br><select id="sel"></select><span id="info" style="margin-left:14px;color:#9eb9b2;font-size:12px">loading…</span></div>
<div class="note">REAL BSP geometry + UV0/UV1 + diffuse/lightMap · original light equations not yet verified</div><button id="reset" style="position:fixed;right:16px;bottom:34px;background:#173039;color:#d6e0ce;border:1px solid #365356;border-radius:3px;padding:4px 10px">重置视角</button><label style="position:fixed;right:110px;bottom:34px;color:#9eb9b2;font-size:12px"><input id="biface" type="checkbox"> 双面材质</label>
<script type="module">
import * as THREE from '../preview/vendor/three/build/three.module.js';
const manifest=await (await fetch('./manifest.json')).json();
const loader=new THREE.TextureLoader();let loadedTextures=[];
const sel=document.getElementById('sel'),info=document.getElementById('info');let root=null;let center=new THREE.Vector3(),radius=1,sceneRadius=1,zoom=1,theta=.75,phi=1.05;
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#071113');const camera=new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.1,1e7);
scene.add(new THREE.HemisphereLight(0xf0f4ff,0x30281f,1.6));const sun=new THREE.DirectionalLight(0xffe0b4,2.2);sun.position.set(1,2,1);scene.add(sun);scene.add(new THREE.AmbientLight(0xffffff,.3));
window.__sceneBrowser={ready:false,scenes:manifest.scenes.length,currentId:null,currentTriangles:0,groups:0};
function setCamera(){camera.position.set(center.x+radius*Math.sin(phi)*Math.cos(theta),center.y+radius*Math.cos(phi),center.z+radius*Math.sin(phi)*Math.sin(theta));camera.lookAt(center);}
function fitCamera(){const vHalf=camera.fov*Math.PI/360;const hFov=2*Math.atan(Math.tan(vHalf)*camera.aspect);const half=Math.min(vHalf,hFov*.5);radius=sceneRadius/Math.sin(half)*1.12/zoom;camera.near=Math.max(.01,sceneRadius*.00005);camera.far=sceneRadius*50;camera.updateProjectionMatrix();setCamera();}
 async function load(rec){info.textContent='loading '+rec.name;const data=await (await fetch('./'+rec.file)).json();const ann=rec.annotation?await (await fetch('./'+rec.annotation)).json():{gobs:[],npcs:[],paths:[]};
 if(root){scene.remove(root);root.traverse(o=>{if(o.isMesh||o.isLine){o.geometry.dispose();o.material.dispose();}});for(const t of loadedTextures)t.dispose();loadedTextures=[];root=null;}
 root=new THREE.Group();const box=new THREE.Box3();let groups=0;
 const textureByUrl=new Map();for(const url of new Set(data.groups.flatMap(g=>[g.map,g.lightmap]).filter(Boolean))){const t=await new Promise((ok,no)=>loader.load(url,t=>{t.colorSpace=THREE.SRGBColorSpace;ok(t)},undefined,no));textureByUrl.set(url,t);loadedTextures.push(t);}
 for(const u of new Set(data.groups.map(g=>g.lightmap).filter(Boolean)))textureByUrl.get(u).channel=1;
 for(const g of data.groups){let arr=[];for(const p of g.positions)arr.push(p[0],p[1],p[2]);const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));if(g.uvs)geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.uvs.flat(),2));if(g.uv1s)geo.setAttribute('uv1',new THREE.Float32BufferAttribute(g.uv1s.flat(),2));geo.setIndex(g.indices);geo.computeVertexNormals();geo.computeBoundingBox();box.union(geo.boundingBox);
  let h=0;for(let i=0;i<g.texture.length;i++)h=(h*31+g.texture.charCodeAt(i))>>>0;const map=g.map?textureByUrl.get(g.map):null;const lightMap=g.lightmap?textureByUrl.get(g.lightmap):null;const mat=new THREE.MeshStandardMaterial({color:map?0xffffff:new THREE.Color().setHSL((h%360)/360,.38,.55),map,lightMap,roughness:.9,metalness:0,side:THREE.FrontSide,transparent:!!map,alphaTest:map?.1:0});root.add(new THREE.Mesh(geo,mat));groups++;}
 scene.add(root);box.getCenter(center);sceneRadius=box.getSize(new THREE.Vector3()).length()*.5;zoom=1;fitCamera();
 const mc={0:0xe6bd72,2:0x79b4d1,3:0xcf8bb4,5:0x77c2a1,6:0xd6d287,7:0x9d9cd9,8:0xe4927d,9:0x87c6c1,10:0xc69c82};
 const sphere=new THREE.SphereGeometry(radius*.012,8,6);for(const g of ann.gobs){const m=new THREE.Mesh(sphere,new THREE.MeshBasicMaterial({color:mc[g.type]??0xffffff}));m.position.set(...g.position);root.add(m);}
 const npcGeo=new THREE.OctahedronGeometry(radius*.02);for(const n of ann.npcs){const m=new THREE.Mesh(npcGeo,new THREE.MeshBasicMaterial({color:0x72e2e8}));m.position.set(...n.position);root.add(m);}
 for(const p of ann.paths){if(p.points.length<2)continue;const geo=new THREE.BufferGeometry().setFromPoints(p.points.map(q=>new THREE.Vector3(...q)));root.add(new THREE.Line(geo,new THREE.LineBasicMaterial({color:0x74e9c3})));}
 info.textContent=rec.name+' · '+rec.triangles.toLocaleString()+' triangles · '+groups+' groups · '+ann.gobs.length+' GOB / '+ann.npcs.length+' NPC / '+ann.paths.length+' paths';Object.assign(window.__sceneBrowser,{ready:true,currentId:rec.id,currentTriangles:rec.triangles,groups,gobs:ann.gobs.length,npcs:ann.npcs.length,paths:ann.paths.length});
}
let drag=null;renderer.domElement.onpointerdown=e=>drag=[e.clientX,e.clientY];addEventListener('pointerup',()=>drag=null);addEventListener('pointermove',e=>{if(!drag)return;theta-=(e.clientX-drag[0])*.008;phi=Math.max(.06,Math.min(3.08,phi+(e.clientY-drag[1])*.008));drag=[e.clientX,e.clientY];setCamera();});
addEventListener('wheel',e=>{if(e.target!==renderer.domElement)return;e.preventDefault();zoom=Math.max(.55,Math.min(4,zoom*Math.exp(-e.deltaY*.001)));fitCamera();},{passive:false});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;renderer.setSize(innerWidth,innerHeight);fitCamera();});
document.getElementById('reset').onclick=()=>{theta=.75;phi=1.05;zoom=1;fitCamera();};
document.getElementById('biface').onchange=e=>{if(root)root.traverse(o=>{if(o.isMesh)o.material.side=e.target.checked?THREE.DoubleSide:THREE.FrontSide});};
for(const rec of manifest.scenes){const o=document.createElement('option');o.value=rec.id;o.textContent=rec.name+' ('+rec.triangles.toLocaleString()+')';sel.append(o);}
sel.onchange=()=>load(manifest.scenes.find(x=>x.id===sel.value));renderer.setAnimationLoop(()=>renderer.render(scene,camera));await load(manifest.scenes[0]);
</script></body></html>"""


def safe_id(path: str) -> int:
    return {r["path"]: i for i, r in enumerate(json.loads((ROOT / "docs" / "BSP-INVENTORY.json").read_text(encoding="utf-8"))["records"])}


def main() -> int:
    inv = json.loads((ROOT / "docs" / "BSP-INVENTORY.json").read_text(encoding="utf-8"))
    ids = {r["path"]: i for i, r in enumerate(inv["records"])}
    MESHES.mkdir(parents=True, exist_ok=True)
    ANNOTATIONS.mkdir(parents=True, exist_ok=True)
    (OUT / "textures").mkdir(parents=True, exist_ok=True)
    (OUT / "lightmaps").mkdir(parents=True, exist_ok=True)
    scenes = []; total = 0
    for record in inv["records"]:
        mesh = pal4_bsp.read_mesh((ROOT / "input" / "scene-original" / record["path"]).read_bytes())
        texture_dir = (ROOT / "input" / "scene-original" / record["path"]).parent
        by_stem = {p.stem.casefold(): p for p in texture_dir.glob("*.dds")}
        texture_assets = {}
        for g in mesh["materials"]:
            name = g["texture"]
            if not name or name.casefold() in texture_assets:
                continue
            source = by_stem.get(name.casefold())
            if source is None:
                continue
            asset = f"textures/t{ids[record['path']]:03d}_{len(texture_assets):03d}.png"
            target = OUT / asset
            if not target.is_file():
                with Image.open(source) as image:
                    image.convert("RGBA").save(target)
            texture_assets[name.casefold()] = asset
        lightmap_assets = {}
        for g in mesh["materials"]:
            name = g["lightmap"]
            if not name or name.casefold() in lightmap_assets: continue
            source = by_stem.get(name.casefold())
            if source is None: continue
            asset = f"lightmaps/l{ids[record['path']]:03d}_{len(lightmap_assets):03d}.png"
            target = OUT / asset
            if not target.is_file():
                with Image.open(source) as image: image.convert("RGBA").save(target)
            lightmap_assets[name.casefold()] = asset
        groups = [{"texture": g["texture"], "positions": [[round(v, 2) for v in p] for p in g["positions"]], "uvs": [[round(v, 5) if math.isfinite(v) else 0.0 for v in p] for p in g["uvs"]], "uv1s": [[round(v, 5) if math.isfinite(v) else 0.0 for v in p] for p in g["uv1s"]], "indices": g["indices"], "map": texture_assets.get(g["texture"].casefold()), "lightmap": lightmap_assets.get(g["lightmap"].casefold())} for g in mesh["materials"]]
        idx = ids[record["path"]]; filename = f"meshes/mesh_{idx:03d}.json"
        (OUT / filename).write_text(json.dumps({"groups": groups}, separators=(",", ":")) + "\n", encoding="utf-8")
        annotation = None
        parts = Path(record["path"]).parts
        if parts[0] == "world":
            scene_dir = ROOT / "input" / "scene-original" / "core" / "scenedata" / parts[1] / parts[2]
            ann = {"gobs": [], "npcs": [], "paths": []}
            gob_file = scene_dir / "GameObjs.gob"
            if gob_file.is_file():
                r = Reader(gob_file.read_bytes()); n = r.u32(); types = [r.u32() for _ in range(n)]
                for typ in types:
                    name = r.text(); r.text(); r.text(); r.text(); pos = r.point(); r.point(); r.text()
                    r.take(16); r.xml_root(); ann["gobs"].append({"name": name, "type": typ, "position": pos})
            npc_file = scene_dir / "npcInfo.npc"
            if npc_file.is_file():
                r = Reader(npc_file.read_bytes()); n = r.u32()
                for _ in range(n):
                    name = r.text(); r.text(); r.text(); pos = r.point(); r.point()
                    r.take(12); r.xml_root(); r.xml_root(); ann["npcs"].append({"name": name, "position": pos})
            pwy_file = scene_dir / "pathway.pwy"
            if pwy_file.is_file():
                r = Reader(pwy_file.read_bytes()); n = r.u32()
                for _ in range(n):
                    name = r.text(); marker = r.u32()
                    if marker == 0: continue
                    r.u32(); r.take(1); count = r.u32(); pts = [r.point() for _ in range(count)]
                    ann["paths"].append({"name": name, "points": pts})
            annotation = f"annotations/ann_{idx:03d}.json"
            (OUT / annotation).write_text(json.dumps(ann, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        scenes.append({"id": record["path"], "name": record["path"].removesuffix(".bsp"), "triangles": record["triangles"], "file": filename, "annotation": annotation})
        total += record["triangles"]
    manifest = {"schema": "pal4dos-scene-browser-view-v1", "scenes": scenes, "triangles": total}
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False) + "\n", encoding="utf-8")
    (OUT / "index.html").write_text(HTML, encoding="utf-8")
    print(len(scenes), "scenes,", total, "triangles exported to", OUT)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
