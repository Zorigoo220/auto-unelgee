// Browser smoke test against built files. Fake auth and data only; never contacts real DB.
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import {loadEnv} from 'vite'
import assert from 'node:assert/strict'
const root=resolve('dist'),prefix='/auto-unelgee/'
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'}
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname
  if(!path.startsWith(prefix)){res.writeHead(404);res.end();return}
  const rel=decodeURIComponent(path.slice(prefix.length))||'index.html'
  const file=resolve(root,rel)
  if(!file.startsWith(root+'/'))throw Error('bad path')
  const content=await readFile(file)
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'})
  res.end(content)
 }catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port+prefix
const env=loadEnv('production',process.cwd(),'VITE_')
const project=new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]
const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'smoke@example.invalid',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-01-01T00:00:00Z'}
const exp=Math.floor(Date.now()/1000)+3600
const jwt=[{alg:'HS256',typ:'JWT'},{sub:user.id,exp,aud:'authenticated',role:'authenticated',email:user.email}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.smoke'
const session={access_token:jwt,refresh_token:'smoke-only',token_type:'bearer',expires_in:3600,expires_at:exp,user}
let browser
try{
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 await context.addInitScript(({key,session})=>{
  localStorage.setItem(key,JSON.stringify(session))
  localStorage.setItem('ae-motion','off')
 },{key:'sb-'+project+'-auth-token',session})
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url())
  if(u.hostname==='127.0.0.1')return route.continue()
  if(u.pathname.includes('/rest/v1/profiles'))return route.fulfill({json:{id:user.id,email:user.email,full_name:'Browser smoke',active:true,role:'admin'}})
  if(u.pathname.includes('/auth/v1/user'))return route.fulfill({json:user})
  if(u.pathname.includes('/auth/v1/token'))return route.fulfill({json:session})
  if(u.pathname.includes('/rest/v1/'))return route.fulfill({json:[]})
  return route.abort()
 })
 const page=await context.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(url,{waitUntil:'domcontentloaded'})
 await page.locator('.drive-dashboard').waitFor({timeout:25000})
 await page.locator('.build-label').waitFor()
 assert.equal(await page.locator('.build-label').textContent(),'3.3')
 await page.locator('.mobile-dock').waitFor()
 await page.locator('.mobile-nav-trigger').click()
 await page.locator('.drawer-open').waitFor()
 await page.locator('.drawer-close').click()
 await page.locator('.drive-alt').click()
 await page.locator('.studio-panel-select').waitFor()
 await page.locator('.mesh-viewer.studio-ready canvas[data-rendered="true"]').waitFor({timeout:30000})
 // Create the actual static 3D render fallback from the same mesh.
 await page.locator('.view-chip').nth(1).click()
 await page.waitForTimeout(300)
 const png=await page.locator('.mesh-viewer canvas').screenshot({animations:'disabled'})
 // Verify the composited image is nonuniform, not just a black background.
 const colors=await page.evaluate(async b64=>{
  const image=new Image();image.src='data:image/png;base64,'+b64;await image.decode()
  const c=document.createElement('canvas');c.width=64;c.height=64;const ctx=c.getContext('2d');ctx.drawImage(image,0,0,64,64)
  const data=ctx.getImageData(0,0,64,64).data
  const levels=new Set();for(let i=0;i<data.length;i+=4)levels.add(Math.round((data[i]+data[i+1]+data[i+2])/12))
  return levels.size
 },png.toString('base64'))
 assert.ok(colors>12,'3D screenshot is unexpectedly uniform')
 await writeFile(resolve(root,'vehicle-preview.png'),png)
 await page.locator('.panel-button').first().click()
 assert.equal(await page.locator('.panel-button').first().getAttribute('aria-pressed'),'true')
 assert.deepEqual(errors,[],'Uncaught browser errors')
 // Separate session with WebGL unavailable: both views must remain navigable.
 await page.close()
 await context.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl'||kind==='webgl2')return null;return original.call(this,kind,...args)}
 })
 const fallback=await context.newPage()
 fallback.on('pageerror',e=>errors.push(String(e)))
 await fallback.goto(url,{waitUntil:'domcontentloaded'})
 await fallback.locator('.drive-dashboard').waitFor({timeout:25000})
 await fallback.locator('.drive-visual .vehicle-fallback').waitFor()
 await fallback.locator('.drive-alt').click()
 await fallback.locator('.studio-panel-select').waitFor()
 await fallback.locator('.studio-stage .vehicle-fallback').waitFor()
 await fallback.locator('.panel-button').first().click()
 assert.equal(await fallback.locator('.panel-button').first().getAttribute('aria-pressed'),'true')
 assert.deepEqual(errors,[],'Uncaught browser errors in fallback')
 console.log('Browser smoke passed: mobile home, menu, 3D studio, rendered image, panel selection, WebGL-off fallback.')
}finally{await browser?.close();await new Promise(r=>server.close(r))}
