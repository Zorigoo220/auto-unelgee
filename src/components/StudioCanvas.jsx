import {useEffect,useRef,useState} from 'react'
import {useAppearance} from '../lib/appearance'
import {vertexShader,fragmentShader,DEFAULT_ORBIT,orbitBy,panelById} from '../lib/studio'

function compile(gl,type,source){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,source);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
    const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(message||'Shader compile failed')
  }
  return shader
}
function createRenderer(canvas){
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'})
  if(!gl)throw Error('WebGL unavailable')
  let vs,fs,p,buffer
  try{
    vs=compile(gl,gl.VERTEX_SHADER,vertexShader);fs=compile(gl,gl.FRAGMENT_SHADER,fragmentShader)
    p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'Link failed')
    gl.useProgram(p);gl.disable(gl.DITHER)
    buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
    const a=gl.getAttribLocation(p,'a_position')
    gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0)
    const uniforms=Object.fromEntries(['u_res','u_time','u_mode','u_material','u_panel','u_pick','u_yaw','u_pitch','u_zoom','u_pointer'].map(k=>[k,gl.getUniformLocation(p,k)]))
    return {gl,draw({time,mode,material,panel,orbit,pointer,pick=0}){
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.uniform2f(uniforms.u_res,canvas.width,canvas.height)
      gl.uniform1f(uniforms.u_time,time);gl.uniform1f(uniforms.u_mode,mode)
      gl.uniform1f(uniforms.u_material,material);gl.uniform1f(uniforms.u_panel,panel)
      gl.uniform1f(uniforms.u_pick,pick);gl.uniform1f(uniforms.u_yaw,orbit.yaw)
      gl.uniform1f(uniforms.u_pitch,orbit.pitch);gl.uniform1f(uniforms.u_zoom,orbit.zoom)
      gl.uniform2f(uniforms.u_pointer,pointer[0],pointer[1])
      gl.drawArrays(gl.TRIANGLES,0,3)
    },dispose(){gl.deleteBuffer(buffer);gl.deleteProgram(p);gl.deleteShader(vs);gl.deleteShader(fs)}}
  }catch(e){if(buffer)gl.deleteBuffer(buffer);if(p)gl.deleteProgram(p);if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);throw e}
}

export default function StudioCanvas({mode='sculpture',material=0,panel=0,orbit=DEFAULT_ORBIT,onOrbit,onPanel,spin=false,label='3D studio'}){
  const {motion}=useAppearance()
  const vehicle=mode==='vehicle'
  const enabled=vehicle||motion
  const canvas=useRef(null),renderer=useRef(null),pointer=useRef([0,0]),drag=useRef(null)
  const props=useRef({material,panel,orbit,spin,onOrbit,onPanel})
  props.current={material,panel,orbit,spin,onOrbit,onPanel}
  const frame=useRef(null),clock=useRef(0),live=useRef(false),drawNow=useRef(null)
  const [status,setStatus]=useState('idle')
  useEffect(()=>{
    if(!enabled){setStatus('disabled');return}
    const el=canvas.current;if(!el)return
    let disposed=false,visible=true,last=0,lastFrame=0,raf=0
    let observer,resize
    try{renderer.current=createRenderer(el);setStatus('ready')}
    catch{setStatus('unavailable');return}
    const draw=(pick=0)=>{
      if(disposed||!renderer.current||!el.width||!el.height)return
      const p=props.current
      renderer.current.draw({time:clock.current,mode:vehicle?1:0,material:p.material,panel:p.panel,orbit:p.orbit,pointer:pointer.current,pick})
    }
    drawNow.current=draw
    const tick=now=>{
      raf=0
      if(disposed||!visible||document.hidden||!renderer.current)return
      const active=motion&&(!vehicle||props.current.spin)
      if(active){
        if(!last)last=now
        const dt=Math.min(.07,(now-last)/1000);last=now
        clock.current+=dt
        if(now-lastFrame>=42){
          if(vehicle&&props.current.spin)props.current.onOrbit?.(o=>({...o,yaw:o.yaw+.012}))
          draw();lastFrame=now
        }
        raf=requestAnimationFrame(tick)
      }
    }
    const sync=()=>{
      if(raf){cancelAnimationFrame(raf);raf=0}
      last=0
      if(disposed||!visible||document.hidden)return
      draw()
      if(motion&&(!vehicle||props.current.spin))raf=requestAnimationFrame(tick)
    }
    const size=()=>{
      const r=el.getBoundingClientRect()
      if(r.width<1||r.height<1)return
      // Keep the ray-marching budget bounded on both desktop and mobile.
      const scale=Math.min(vehicle?.95:.82,(vehicle?620:480)/r.width,(vehicle?390:300)/r.height)
      const w=Math.max(2,Math.round(r.width*scale)),h=Math.max(2,Math.round(r.height*scale))
      if(el.width!==w||el.height!==h){el.width=w;el.height=h}
      sync()
    }
    const lost=e=>{e.preventDefault();if(raf)cancelAnimationFrame(raf);raf=0;setStatus('unavailable')}
    const restored=()=>{try{renderer.current=createRenderer(el);setStatus('ready');size()}catch{setStatus('unavailable')}}
    el.addEventListener('webglcontextlost',lost);el.addEventListener('webglcontextrestored',restored)
    document.addEventListener('visibilitychange',sync)
    if(typeof ResizeObserver!=='undefined'){resize=new ResizeObserver(size);resize.observe(el)}
    if(typeof IntersectionObserver!=='undefined'){observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()});observer.observe(el)}
    frame.current=sync;live.current=true;size()
    return()=>{
      disposed=true;live.current=false
      if(raf)cancelAnimationFrame(raf)
      resize?.disconnect();observer?.disconnect()
      document.removeEventListener('visibilitychange',sync)
      el.removeEventListener('webglcontextlost',lost);el.removeEventListener('webglcontextrestored',restored)
      renderer.current?.dispose();renderer.current=null;drawNow.current=null;frame.current=null
    }
  },[enabled,motion,vehicle])
  useEffect(()=>{frame.current?.()},[material,panel,spin])
  useEffect(()=>{if(vehicle&&!spin)drawNow.current?.()},[orbit,vehicle,spin])

  function move(e){
    const r=e.currentTarget.getBoundingClientRect()
    pointer.current=[(e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2]
    if(vehicle&&drag.current){
      const d=drag.current,dx=e.clientX-d.x,dy=e.clientY-d.y
      d.distance+=Math.abs(dx)+Math.abs(dy);d.x=e.clientX;d.y=e.clientY
      props.current.onOrbit?.(o=>orbitBy(o,dx,dy))
    }
  }
  function down(e){
    if(!vehicle||status!=='ready'||e.button!==0)return
    drag.current={x:e.clientX,y:e.clientY,distance:0};e.currentTarget.setPointerCapture(e.pointerId)
  }
  function up(e){
    if(!vehicle||!drag.current)return
    const click=drag.current.distance<7;drag.current=null
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)
    if(!click||!renderer.current||!drawNow.current)return
    const el=e.currentTarget,r=el.getBoundingClientRect(),pixel=new Uint8Array(4)
    const x=Math.max(0,Math.min(el.width-1,Math.floor((e.clientX-r.left)/r.width*el.width)))
    const y=Math.max(0,Math.min(el.height-1,Math.floor((r.bottom-e.clientY)/r.height*el.height)))
    drawNow.current(1);const gl=renderer.current.gl
    gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    drawNow.current(0)
    if(panelById(pixel[0]))props.current.onPanel?.(pixel[0])
  }
  return <div className={'studio-canvas '+(vehicle?'vehicle-canvas':'sculpture-canvas')+(status==='ready'?' studio-ready':'')}>
    <div className="studio-fallback" aria-hidden="true"><span/><span/><span/></div>
    {enabled&&<canvas ref={canvas} aria-label={label} role="img" className="studio-webgl" onPointerMove={move} onPointerDown={down} onPointerUp={up} onPointerCancel={()=>{drag.current=null}} onPointerLeave={()=>{if(!vehicle)pointer.current=[0,0]}}/>}
    {vehicle&&status!=='ready'&&<div className="studio-unavailable">WebGL · {status==='unavailable'?'Unavailable':'…'}</div>}
  </div>
}
