import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {existsSync} from 'node:fs'

// Playwright uses its matching headless shell when installed.
export function launchArenaBrowser(){
 const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
 const options={headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}
 if(process.env.CHROME_PATH)return chromium.launch({...options,executablePath:process.env.CHROME_PATH})
 return chromium.launch(options).catch(e=>{
  if(!/Executable doesn't exist/.test(e.message)||!existsSync(chrome))throw e
  return chromium.launch({...options,executablePath:chrome})
 })
}
