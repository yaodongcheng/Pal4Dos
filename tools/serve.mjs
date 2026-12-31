import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const types={'.mp3':'audio/mpeg','.wav':'audio/wav','.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.svg':'image/svg+xml'}
const story=process.argv.includes('--story')
const port=Number(process.env.PORT||(story?19484:19483))
createServer(async(req,res)=>{
  try{
    const path=decodeURIComponent(req.url.split('?')[0].slice(1))||'index.html'
    if(!/^[a-z\d_. -]+(\/[a-z\d_. -]+)*$/i.test(path)||path.includes('..'))throw Error()
    const data=await readFile(new URL((story?'../dist/opening/':'../dist/battle/')+path,import.meta.url))
    res.writeHead(200,{'content-type':types[extname(path)]||'application/octet-stream','cache-control':'no-store'});res.end(data)
  } catch {res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))
