import {createContext,useContext,useEffect,useState} from 'react'
const Ctx=createContext(null)
const read=(k,f)=>{try{return localStorage.getItem(k)||f}catch{return f}}
const write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}
const styles=['obsidian','titanium','crystal']
export function AppearanceProvider({children}){
  const [style,setStyleState]=useState(()=>{const v=read('ae-style','obsidian');return styles.includes(v)?v:'obsidian'})
  const [motionSetting,setMotionSetting]=useState(()=>read('ae-motion','auto'))
  const [reduced,setReduced]=useState(()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(()=>{
    const m=matchMedia('(prefers-reduced-motion: reduce)')
    const update=e=>setReduced(e.matches)
    m.addEventListener('change',update);return()=>m.removeEventListener('change',update)
  },[])
  const motion=motionSetting!=='off'&&!reduced
  const theme=style==='crystal'?'light':'dark'
  useEffect(()=>{
    const root=document.documentElement
    root.dataset.style=style;root.dataset.theme=theme;root.dataset.motion=motion?'on':'off'
    write('ae-style',style);write('ae-motion',motionSetting)
  },[style,theme,motion,motionSetting])
  const setStyle=v=>{if(styles.includes(v))setStyleState(v)}
  return <Ctx.Provider value={{style,theme,motion,reduced,motionSetting,setStyle,toggleMotion:()=>setMotionSetting(v=>v==='off'?'auto':'off')}}>{children}</Ctx.Provider>
}
export const useAppearance=()=>useContext(Ctx)
