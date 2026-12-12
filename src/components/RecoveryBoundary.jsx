import {Component} from 'react'
export function reloadLatest(){
 const url=new URL(window.location.href)
 url.searchParams.set('refresh',String(Date.now()))
 window.location.replace(url.href)
}
export function VehicleFallback({loading=false}){
 return <div className="vehicle-fallback" role="status">
  <img src={import.meta.env.BASE_URL+'vehicle-preview.png'} alt="3D кузовын лавлах зураг" onError={e=>{e.currentTarget.style.display='none'}}/>
  <span>{loading?'3D загвар ачаалж байна…':'3D шууд дүрслэл боломжгүй · кузовын лавлах зураг'}</span>
 </div>
}
export default class RecoveryBoundary extends Component{
 constructor(props){super(props);this.state={failed:false}}
 static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(error){console.error('Appraisal screen error',error)}
 render(){
  if(!this.state.failed)return this.props.children
  if(this.props.vehicle)return <VehicleFallback/>
  return <section className="card recovery-panel" role="alert">
   <h2>Хуудас ачаалахад алдаа гарлаа</h2>
   <p>Шинэ хувилбарын файлыг дахин ачаална уу. Хадгалаагүй мэдээлэл дахин ачаалахад алдагдаж болзошгүй.</p>
   <div className="row gap wrap"><button type="button" className="btn primary" onClick={reloadLatest}>Шинэ хувилбар ачаалах</button><a className="btn" href="#/">Хянах самбар</a></div>
  </section>
 }
}
