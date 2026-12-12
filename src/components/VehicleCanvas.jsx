import {useEffect,useRef,useState} from 'react'
import {useAppearance} from '../lib/appearance'
import {VehicleFallback} from './RecoveryBoundary'
import {buildVehicleMesh,cameraMatrix,meshVertex,meshFragment} from '../lib/vehicleMesh'
import {DEFAULT_ORBIT,panelById,orbitBy,zoomBy} from '../lib/studio'
const paint=[[.69,.74,.8],[.115,.14,.19],[.91,.91,.87],[.075,.19,.32],[.64,.49,.33]]
function shader(gl,type,source){
 const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e||'shader')}
 return s
}
let meshCache
function renderer(canvas){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:false,powerPreference:'low-power'})
 if(!gl)throw Error('WebGL unavailable')
 let vs,fs,p,buffers=[]
 try{
  vs=shader(gl,gl.VERTEX_SHADER,meshVertex);fs=shader(gl,gl.FRAGMENT_SHADER,meshFragment)
  p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.DITHER)
  const pos=gl.getAttribLocation(p,'a_pos'),normal=gl.getAttribLocation(p,'a_normal')
  gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(normal)
  const u=Object.fromEntries(['matrix','eye','base','material','panel','selected','pick','lights','studio'].map(k=>[k,gl.getUniformLocation(p,'u_'+k)]))
  for(const group of (meshCache ||= buildVehicleMesh())){
   const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,group.vertices,gl.STATIC_DRAW)
   buffers.push({buffer,count:group.vertices.length/6,material:group.material,panel:group.panel})
  }
  return {gl,draw(orbit,{material,panel,lights,studio},pick=false){
   if(gl.isContextLost())throw Error('WebGL context lost')
   const {matrix,eye}=cameraMatrix(orbit,canvas.width/Math.max(1,canvas.height))
   gl.viewport(0,0,canvas.width,canvas.height)
   gl.clearColor(...(pick?[0,0,0,1]:studio?[.25,.28,.33,1]:[.055,.065,.08,1]));gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   gl.uniformMatrix4fv(u.matrix,false,matrix);gl.uniform3fv(u.eye,eye);gl.uniform3fv(u.base,paint[material]||paint[0])
   gl.uniform1f(u.selected,panel||0);gl.uniform1f(u.lights,lights?1:0);gl.uniform1f(u.studio,studio?1:0);gl.uniform1f(u.pick,pick?1:0)
   for(const g of buffers){
    gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(normal,3,gl.FLOAT,false,24,12)
    gl.uniform1f(u.material,g.material);gl.uniform1f(u.panel,g.panel);gl.drawArrays(gl.TRIANGLES,0,g.count)
   }
  },dispose(){for(const g of buffers)gl.deleteBuffer(g.buffer);gl.deleteProgram(p);gl.deleteShader(vs);gl.deleteShader(fs)}}
 }catch(e){for(const g of buffers)gl.deleteBuffer(g.buffer);if(p)gl.deleteProgram(p);if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);throw e}
}
const near=(a,b)=>Math.abs(a.yaw-b.yaw)+Math.abs(a.pitch-b.pitch)+Math.abs(a.zoom-b.zoom)<.0004
export default function VehicleCanvas({orbit=DEFAULT_ORBIT,onOrbit,onPanel,onInteract,spin=false,material=0,panel=0,lights=true,studio=false,label}){
 const {motion}=useAppearance()
 const canvas=useRef(null),engine=useRef(null),schedule=useRef(null),drag=useRef(null)
 const target=useRef({...orbit}),current=useRef({...orbit}),props=useRef(null)
 const [status,setStatus]=useState('loading')
 props.current={onOrbit,onPanel,onInteract,spin:spin&&motion,material,panel,lights,studio,motion}
 useEffect(()=>{target.current={...orbit};schedule.current?.()},[orbit])
 useEffect(()=>{schedule.current?.()},[spin,material,panel,lights,studio,motion])
 useEffect(()=>{
  const el=canvas.current;if(!el)return
  let raf=0,last=0,visible=true,disposed=false,ro,io,firstFrame=true
  function draw(){
   if(!engine.current||!visible||document.hidden||disposed)return
   try{
    engine.current.draw(current.current,props.current)
    if(firstFrame){const code=engine.current.gl.getError();if(code!==engine.current.gl.NO_ERROR)throw Error('WebGL draw error '+code);firstFrame=false;el.dataset.rendered='true';setStatus('ready')}
   }catch(e){console.warn('3D rendering fallback',e);engine.current?.dispose();engine.current=null;setStatus('unavailable')}
  }
  function tick(now){
   raf=0
   if(!visible||document.hidden||disposed||!engine.current)return
   const p=props.current,dt=last?Math.min(.05,(now-last)/1000):.016;last=now
   if(p.spin){target.current.yaw+=dt*.31}
   const a=p.motion?1-Math.exp(-dt*15):1
   for(const k of ['yaw','pitch','zoom'])current.current[k]+=(target.current[k]-current.current[k])*a
   if(near(current.current,target.current))current.current={...target.current}
   draw()
   if(engine.current&&(p.spin||!near(current.current,target.current)))raf=requestAnimationFrame(tick);else last=0
  }
  function wake(){if(!raf&&!disposed&&visible&&!document.hidden){last=0;raf=requestAnimationFrame(tick)}}
  schedule.current=wake
  function resize(){
   const r=el.getBoundingClientRect()
   if(!r.width||!r.height)return
   const scale=Math.min(window.devicePixelRatio||1,1.25,1000/r.width,600/r.height)
   const w=Math.max(2,Math.round(r.width*scale)),h=Math.max(2,Math.round(r.height*scale))
   if(el.width!==w||el.height!==h){el.width=w;el.height=h}wake()
  }
  function visibility(){if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0}else wake()}
  const lost=e=>{e.preventDefault();cancelAnimationFrame(raf);raf=0;engine.current=null;setStatus('unavailable')}
  const restored=()=>{try{firstFrame=true;engine.current=renderer(el);resize()}catch(e){console.warn('3D restore fallback',e);setStatus('unavailable')}}
  try{engine.current=renderer(el)}catch(e){console.warn('3D setup fallback',e);setStatus('unavailable')}
  el.addEventListener('webglcontextlost',lost);el.addEventListener('webglcontextrestored',restored)
  document.addEventListener('visibilitychange',visibility)
  if(typeof ResizeObserver!=='undefined'){ro=new ResizeObserver(resize);ro.observe(el)}else window.addEventListener('resize',resize)
  if(typeof IntersectionObserver!=='undefined'){io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)wake();else{cancelAnimationFrame(raf);raf=0;last=0}});io.observe(el)}
  resize()
  return()=>{disposed=true;cancelAnimationFrame(raf);ro?.disconnect();io?.disconnect();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);el.removeEventListener('webglcontextlost',lost);el.removeEventListener('webglcontextrestored',restored);engine.current?.dispose();engine.current=null;schedule.current=null}
 },[])
 function down(e){
  if(status!=='ready'||e.button!==0)return
  // Stop auto-orbit without snapping back to the original camera.
  props.current.onInteract?.()
  props.current.onOrbit?.({...target.current})
  drag.current={x:e.clientX,y:e.clientY,dist:0}
  e.currentTarget.setPointerCapture(e.pointerId)
 }
 function move(e){
  if(!drag.current)return
  const d=drag.current,dx=e.clientX-d.x,dy=e.clientY-d.y
  d.dist+=Math.abs(dx)+Math.abs(dy);d.x=e.clientX;d.y=e.clientY
  target.current=orbitBy(target.current,-dx,dy)
  schedule.current?.()
 }
 function up(e){
  const d=drag.current;if(!d)return
  drag.current=null
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)
  props.current.onOrbit?.({...target.current})
  if(d.dist>=7||!engine.current)return
  const el=e.currentTarget,r=el.getBoundingClientRect(),pixel=new Uint8Array(4),g=engine.current
  const x=Math.max(0,Math.min(el.width-1,Math.floor((e.clientX-r.left)/r.width*el.width)))
  const y=Math.max(0,Math.min(el.height-1,Math.floor((r.bottom-e.clientY)/r.height*el.height)))
  try{g.draw(current.current,props.current,true);g.gl.readPixels(x,y,1,1,g.gl.RGBA,g.gl.UNSIGNED_BYTE,pixel);g.draw(current.current,props.current);if(panelById(pixel[0]))props.current.onPanel?.(pixel[0])}catch(e){console.warn('3D selection fallback',e);setStatus('unavailable')}
 }
 function cancel(){if(drag.current){drag.current=null;props.current.onOrbit?.({...target.current})}}
 // Trackpad/wheel zoom only when the viewer has focus, preserving normal page scrolling.
 function key(e){
  const m={ArrowLeft:[-35,0],ArrowRight:[35,0],ArrowUp:[0,32],ArrowDown:[0,-32]}[e.key]
  if(!m&&!['+','=','-','0'].includes(e.key))return
  e.preventDefault();props.current.onInteract?.()
  const next=m?orbitBy(target.current,...m):e.key==='0'?DEFAULT_ORBIT:zoomBy(target.current,e.key==='-'?-.13:.13)
  target.current={...next};props.current.onOrbit?.({...next});schedule.current?.()
 }
 return <div className={'studio-canvas vehicle-canvas mesh-viewer '+(status==='ready'?'studio-ready':'')}>
  <canvas ref={canvas} className="studio-webgl" tabIndex={0} role="img" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={key}/>
  {status!=='ready'&&<VehicleFallback loading={status==='loading'}/>}
 </div>
}
