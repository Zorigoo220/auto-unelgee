// Original procedural EV fastback mesh. Real surfaces, rather than rounded-box ray marching.
// x = front, y = height, z = left. Generic reference, not an OEM model.
export const WHEEL_X=1.46, WHEEL_Y=.385, WHEEL_R=.385
const PI=Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t
const smooth=t=>t*t*(3-2*t)
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s)
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0)
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const norm=a=>mul(a,1/(Math.hypot(...a)||1))
const mat={paint:0,glass:1,rubber:2,alloy:3,trim:4,head:5,tail:6,brake:7,floor:8,chrome:9}
export const FINISHES=['Liquid silver','Graphite','Pearl white','Deep ocean','Champagne']
export const VIEWS={
  front:{yaw:0,pitch:.21,zoom:1},
  threeQuarter:{yaw:.86,pitch:.23,zoom:1},
  side:{yaw:PI/2,pitch:.12,zoom:1},
  rear:{yaw:PI-.73,pitch:.22,zoom:1},
  top:{yaw:.1,pitch:1.40,zoom:1},
}
// [longitudinal x, shoulder y, half width, hood/deck y]
const bodySections=[
 [-2.37,.61,.67,.69],[-2.29,.72,.84,.80],[-2.08,.84,.94,.88],
 [-1.75,.88,.99,.94],[-1.43,.90,1.005,.94],[-1.12,.88,.975,.92],
 [-.70,.855,.948,.90],[-.22,.835,.937,.89],[.25,.84,.939,.89],
 [.72,.865,.96,.90],[1.10,.885,.995,.91],[1.46,.89,1.015,.92],
 [1.78,.84,.982,.875],[2.08,.75,.916,.79],[2.29,.66,.79,.71],[2.38,.55,.65,.60],
]
// Cabin: sloping rear glass, arc roof, strongly swept windshield.
const roofSections=[
 [-1.74,.94,.73],[-1.57,1.01,.68],[-1.30,1.19,.62],[-.98,1.39,.57],
 [-.67,1.49,.54],[-.31,1.53,.525],[.08,1.52,.52],
 [.40,1.45,.54],[.67,1.30,.59],[.94,1.12,.66],[1.18,.94,.75],
]
function interpolate(rows,x,k){
 const n=rows.length
 if(x<=rows[0][0])return rows[0][k]
 if(x>=rows[n-1][0])return rows[n-1][k]
 let i=0;while(i<n-2&&x>rows[i+1][0])i++
 const a=rows[i],b=rows[i+1],p=rows[Math.max(0,i-1)],q=rows[Math.min(n-1,i+2)]
 const h=b[0]-a[0],t=(x-a[0])/h,t2=t*t,t3=t2*t
 const ma=(b[k]-p[k])/(b[0]-p[0]),mb=(q[k]-a[k])/(q[0]-a[0])
 return (2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*h*ma+(-2*t3+3*t2)*b[k]+(t3-t2)*h*mb
}
export function bodyAt(x){return {shoulder:interpolate(bodySections,x,1),width:interpolate(bodySections,x,2),deck:interpolate(bodySections,x,3)}}
export function roofAt(x){return {height:interpolate(roofSections,x,1),width:interpolate(roofSections,x,2)}}
function archY(x){
 const d=Math.abs(Math.abs(x)-WHEEL_X),r=.49
 if(d>=r)return .215
 const y=WHEEL_Y+Math.sqrt(Math.max(0,r*r-d*d))
 // Preserve the near-vertical arch edges with a short blended transition.
 return mix(.215,y,smooth(clamp((r-d)/.035,0,1)))
}
function side(x,t,sign){
 const {shoulder,width}=bodyAt(x),bottom=Math.min(archY(x),shoulder-.035)
 const y=mix(bottom,shoulder,t)
 const rocker=.077*(1-t)**2,crease=.034*Math.sin(PI*t)**2
 const arch=.016*Math.exp(-(((y-bottom)/.045)**2))*smooth(clamp((bottom-.215)/.18,0,1))
 return [x,y,sign*(width-rocker-crease+arch)]
}
function deck(x,t,sign){
 const a=bodyAt(x)
 return [x,mix(a.deck,a.shoulder,t*t)+.016*Math.sin(PI*t),sign*a.width*t]
}
function cabinBase(x){const a=bodyAt(x);return [a.deck-.012,a.width*.79]}
function crown(x,t,sign){
 const r=roofAt(x)
 return [x,r.height-.052*t*t,sign*r.width*t]
}
function glazing(x,t,sign){
 const [by,bz]=cabinBase(x),r=roofAt(x)
 return [x,mix(by,r.height-.052,t),sign*(mix(bz,r.width,t)+.022*Math.sin(PI*t))]
}
const interval=(a,b,n)=>Array.from({length:n+1},(_,i)=>mix(a,b,i/n))
const panelSide=(x,sign)=>x>1.00?(sign>0?9:10):x< -1.06?(sign>0?11:12):x>.02?(sign>0?5:6):(sign>0?7:8)
class Builder{
 constructor(){this.groups=new Map()}
 group(m,p){const k=m+':'+p;if(!this.groups.has(k))this.groups.set(k,{material:m,panel:p,vertices:[]});return this.groups.get(k).vertices}
 tri(m,p,a,b,c,na,nb,nc){this.group(m,p).push(...a,...na,...b,...nb,...c,...nc)}
 quad(m,p,a,b,c,d,n){this.tri(m,p,a,b,c,n,n,n);this.tri(m,p,a,c,d,n,n,n)}
 surface(m,p,f,nu,nv,out){
  const rows=[]
  for(let i=0;i<=nu;i++){
   const row=[]
   for(let j=0;j<=nv;j++){
    const u=i/nu,v=j/nv,pt=f(u,v)
    const du=sub(f(clamp(u+.0005,0,1),v),f(clamp(u-.0005,0,1),v))
    const dv=sub(f(u,clamp(v+.0005,0,1)),f(u,clamp(v-.0005,0,1)))
    let n=norm(cross(du,dv)),o=typeof out==='function'?out(pt,u,v):out
    if(dot(n,o)<0)n=mul(n,-1)
    if(Math.hypot(...n)<.5)n=norm(o)
    row.push([pt,n])
   }rows.push(row)
  }
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
   const [a,na]=rows[i][j],[b,nb]=rows[i+1][j],[c,nc]=rows[i+1][j+1],[d,nd]=rows[i][j+1]
   this.tri(m,p,a,b,c,na,nb,nc);this.tri(m,p,a,c,d,na,nc,nd)
  }
 }
 // Tube along a polyline, with consistently oriented circular section.
 tube(m,p,points,r,segments=6){
  for(let i=0;i<points.length-1;i++){
   const a=points[i],b=points[i+1],dir=norm(sub(b,a))
   if(Math.hypot(...dir)<.1)continue
   const u=norm(cross(dir,Math.abs(dir[1])>.92?[1,0,0]:[0,1,0])),v=norm(cross(dir,u))
   this.surface(m,p,(t,s)=>add(add(mixVec(a,b,t),mul(u,r*Math.cos(s*2*PI))),mul(v,r*Math.sin(s*2*PI))),1,segments,(pt,t)=>sub(pt,mixVec(a,b,t)))
  }
 }
 finish(){return [...this.groups.values()].map(g=>({...g,vertices:new Float32Array(g.vertices)}))}
}
const mixVec=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t))
function strip(b,m,p,points,width,up=[0,1,0]){
 // Thin physical feature ribbon (LED strip, panel gap or metallic window border).
 for(let i=0;i<points.length-1;i++){
  const a=points[i],c=points[i+1],direction=norm(sub(c,a))
  const normal=norm(up),offset=mul(norm(cross(normal,direction)),width*.5)
  b.quad(m,p,sub(a,offset),add(a,offset),add(c,offset),sub(c,offset),normal)
 }
}
function disk(b,m,p,x,y,z,sign,r,inner=0){
 b.surface(m,p,(u,v)=>[x+mix(inner,r,u)*Math.cos(v*2*PI),y+mix(inner,r,u)*Math.sin(v*2*PI),z],1,48,[0,0,sign])
}
function wheel(b,x,sign){
 const z=sign*.895
 // Round rubber shoulder, tread band, sidewall; not an opaque solid puck.
 const section=[[-.151,.29],[-.148,.335],[-.125,.373],[-.085,.385],[.085,.385],[.122,.375],[.148,.346],[.151,.29]]
 for(let i=0;i<section.length-1;i++){
  const a=section[i],c=section[i+1]
  b.surface(mat.rubber,15,(u,v)=>{
   const r=mix(a[1],c[1],u),ang=v*2*PI
   return [x+r*Math.cos(ang),WHEEL_Y+r*Math.sin(ang),z+sign*mix(a[0],c[0],u)]
  },1,56,(pt)=>[pt[0]-x,pt[1]-WHEEL_Y,(pt[2]-z)*2])
 }
 disk(b,mat.trim,15,x,WHEEL_Y,z+sign*.116,sign,.294)
 disk(b,mat.alloy,15,x,WHEEL_Y,z+sign*.131,sign,.251,.222)
 disk(b,mat.chrome,15,x,WHEEL_Y,z+sign*.154,sign,.291,.276)
 disk(b,mat.alloy,15,x,WHEEL_Y,z+sign*.143,sign,.277,.253)
 disk(b,mat.brake,15,x+.15,WHEEL_Y+.055,z+sign*.13,sign,.061)
 // Ten tapered, swept metal spokes, with visible dark spaces and brake rotor.
 for(let i=0;i<10;i++){
  const a=i*2*PI/10,tw=.20
  const pt=(r,o,depth)=>[x+r*Math.cos(a+o),WHEEL_Y+r*Math.sin(a+o),z+sign*depth]
  b.quad(mat.alloy,15,pt(.075,-.23,.167),pt(.075,.23,.167),pt(.269,tw+.045,.155),pt(.269,tw-.04,.155),[0,0,sign])
  b.tube(mat.chrome,15,[pt(.09,-.21,.169),pt(.269,tw-.04,.158)],.006,5)
 }
 disk(b,mat.alloy,15,x,WHEEL_Y,z+sign*.173,sign,.087)
 disk(b,mat.trim,15,x,WHEEL_Y,z+sign*.176,sign,.035)
 for(let i=0;i<5;i++){const a=i*2*PI/5;disk(b,mat.trim,15,x+.057*Math.cos(a),WHEEL_Y+.057*Math.sin(a),z+sign*.177,sign,.009)}
}
export function buildVehicleMesh(){
 const b=new Builder()
 for(const sign of [-1,1]){
  // Curved sheet-metal surface with independent fenders, doors and deck.
  const splits=[-2.38,-1.06,.02,1,2.38]
  for(let i=0;i<splits.length-1;i++){
   const a=splits[i],c=splits[i+1],p=panelSide((a+c)/2,sign)
   b.surface(mat.paint,p,(u,v)=>side(mix(a,c,u),v,sign),Math.ceil((c-a)*28),10,[0,0,sign])
   // return lip behind each wheel arch and side sill
   b.surface(mat.trim,p,(u,v)=>{const q=side(mix(a,c,u),0,sign);return [q[0],q[1]-.006*v,q[2]-sign*.075*v]},Math.ceil((c-a)*26),2,[0,-1,0])
  }
  for(const [a,c,p] of [[-2.38,-1.12,19],[-1.12,.88,2],[.88,2.38,1]]){
   b.surface(mat.paint,p,(u,v)=>deck(mix(a,c,u),v,sign),Math.ceil((c-a)*25),14,[0,1,0])
  }
  // Long, slim rocker, black underbody and crisp panel gaps.
  const sill=interval(-.95,.95,24).map(x=>{const q=side(x,.03,sign);return [q[0],q[1]+.014,q[2]+sign*.005]})
  b.tube(mat.trim,sign>0?5:6,sill,.023,6)
  for(const x of [-1.06,.02,1]){
   const p=panelSide(x+.01,sign)
   const pts=interval(.1,.98,18).map(t=>{const q=side(x+.045*(1-t),t,sign);q[2]+=sign*.003;return q})
   b.tube(mat.trim,p,pts,.0045,5)
  }
  for(const x of [-.72,.38]){
   const q=side(x,.85,sign)
   b.tube(mat.trim,panelSide(x,sign),[[q[0]-.085,q[1],q[2]+sign*.008],[q[0]+.074,q[1]+.003,q[2]+sign*.008]],.009,6)
  }
  // Sweeping black greenhouse, glass roof and flush window surround.
  for(const [a,c,p,m] of [[-1.74,-.95,17,mat.glass],[-.95,.42,2,mat.paint],[.42,1.18,16,mat.glass]]){
   b.surface(m,p,(u,v)=>crown(mix(a,c,u),v,sign),Math.ceil((c-a)*26),12,[0,1,0])
  }
  b.surface(mat.glass,2,(u,v)=>{const q=crown(mix(-.89,.37,u),v*.84,sign);q[1]+=.004;return q},32,10,[0,1,0])
  b.surface(mat.glass,18,(u,v)=>glazing(mix(-1.74,1.18,u),v,sign),78,12,[0,0,sign])
  for(const t of [0,1]){
   const pts=interval(-1.74,1.18,58).map(x=>{const q=glazing(x,t,sign);q[2]+=sign*.004;return q})
   b.tube(mat.trim,18,pts,.014,6)
  }
  for(const [x,w] of [[-1.30,.025],[-.10,.049],[.79,.026]]){
   b.surface(mat.trim,18,(u,v)=>{const q=glazing(x+mix(-w,w,u)+.035*(1-v),v,sign);q[2]+=sign*.005;return q},3,14,[0,0,sign])
  }
  // LED headlamp housing runs along the swept outer nose.
  const head=interval(1.83,2.29,25).map(x=>{
   const q=deck(x,.87,sign);q[1]+=.012;return q
  })
  b.tube(mat.trim,13,head,.038,8)
  b.tube(mat.head,13,head.map(q=>[q[0]+.008,q[1]+.023,q[2]+sign*.004]),.013,7)
  const drl=interval(1.91,2.27,22).map(x=>{const q=deck(x,.945,sign);q[1]+=.013;return q})
  b.tube(mat.head,13,drl,.007,6)
  // Low rear light wraps around quarter panel.
  const tail=interval(-2.34,-2.02,20).map(x=>{const q=side(x,.86,sign);q[2]+=sign*.012;return q})
  b.tube(mat.trim,14,tail,.026,8);b.tube(mat.tail,14,tail.map(q=>[q[0],q[1],q[2]+sign*.018]),.010,6)
  // Side mirrors, with short stalks, rounded aerodynamic caps.
  const anchor=glazing(.75,.18,sign)
  b.tube(mat.trim,18,[anchor,[anchor[0]-.03,anchor[1]+.045,sign*1.02]],.025,8)
  b.surface(mat.paint,18,(u,v)=>{const a=u*PI,ang=v*2*PI;return [.68+.13*Math.cos(a),.99+.049*Math.sin(a)*Math.cos(ang),sign*(1.015+.092*Math.sin(a)*Math.sin(ang))]},15,22,pt=>sub(pt,[.68,.99,sign*1.015]))
  for(const x of [-WHEEL_X,WHEEL_X])wheel(b,x,sign)
 }
 // Front/rear fascia: bowed surfacing, wide low inlet and narrow full-width tail light.
 for(const sign of [-1,1]){
  const x=sign>0?2.38:-2.38,a=bodyAt(x),p=sign>0?3:4
  b.surface(mat.paint,p,(u,v)=>{const z=mix(-a.width,a.width,u),y=mix(.215,a.shoulder,v);return [x+sign*.065*(1-(z/a.width)**2)*Math.sin(PI*v),y,z]},30,12,[sign,0,0])
  const black=interval(-a.width*.80,a.width*.80,32).map(z=>[x+sign*.075*(1-(z/a.width)**2),.30+.02*(z/a.width)**2,z])
  b.tube(mat.trim,p,black,.048,8)
  b.tube(mat.chrome,p,black.map(q=>[q[0]+sign*.014,q[1]-.042,q[2]]),.008,6)
  if(sign<0){
   const pts=interval(-a.width*.97,a.width*.97,34).map(z=>[x-.052*(1-(z/a.width)**2)-.008,a.shoulder-.065,z])
   b.tube(mat.trim,14,pts,.027,8);b.tube(mat.tail,14,pts.map(q=>[q[0]-.023,q[1]+.001,q[2]]),.011,6)
  }
 }
 // Broad floor (rendered with a soft analytic studio shadow).
 b.quad(mat.floor,0,[-12,-.035,-12],[-12,-.035,12],[12,-.035,12],[12,-.035,-12],[0,1,0])
 return b.finish()
}
// Column-major WebGL matrices, with a fixed world-up camera.
export function cameraMatrix(orbit,aspect){
 const pitch=clamp(orbit.pitch,.05,1.46),yaw=orbit.yaw
 const dist=6.55/clamp(orbit.zoom,.78,1.65)*Math.max(1,1.45/aspect)
 const target=[0,.73,0],eye=add(target,[dist*Math.cos(pitch)*Math.cos(yaw),dist*Math.sin(pitch),dist*Math.cos(pitch)*Math.sin(yaw)])
 const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x)
 const view=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]
 const f=1/Math.tan(34*PI/360),near=.1,far=40
 const proj=[f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]
 const matrix=new Float32Array(16)
 for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)matrix[col*4+row]+=proj[k*4+row]*view[col*4+k]
 return {matrix,eye}
}
export const meshVertex='attribute vec3 a_pos,a_normal;uniform mat4 u_matrix;varying mediump vec3 v_pos,v_n;void main(){v_pos=a_pos;v_n=a_normal;gl_Position=u_matrix*vec4(a_pos,1.0);}'
export const meshFragment=String.raw`
precision mediump float;
varying mediump vec3 v_pos,v_n;
uniform vec3 u_eye,u_base;
uniform float u_material,u_panel,u_selected,u_pick,u_lights,u_studio;
float sat(float x){return clamp(x,0.,1.);}
vec3 environment(vec3 r){
 vec3 c=mix(vec3(.045,.052,.065),vec3(.28,.33,.40),smoothstep(-.7,.95,r.y));
 c+=vec3(1.6,1.68,1.8)*pow(max(0.,dot(r,normalize(vec3(-.45,.86,.35)))),19.);
 c+=vec3(1.25,1.32,1.45)*pow(max(0.,dot(r,normalize(vec3(.57,.76,-.36)))),29.);
 c+=vec3(.68,.75,.84)*exp(-pow(abs((r.y-.30)*14.),2.))*(.32+.68*smoothstep(-.6,.5,r.z));
 c+=vec3(.35,.38,.42)*pow(max(0.,dot(r,normalize(vec3(-.82,.29,-.40)))),9.);
 return c;
}
void main(){
 if(u_pick>.5){gl_FragColor=vec4(u_panel/255.,0.,0.,1.);return;}
 vec3 n=normalize(v_n),v=normalize(u_eye-v_pos),r=reflect(-v,n);
 float fres=pow(1.-sat(dot(n,v)),5.);
 vec3 e=environment(r),soft=(e+environment(normalize(r+n*.34))+environment(normalize(r-n*.27)))/3.;
 float key=sat(dot(n,normalize(vec3(.42,.90,.41)))),fill=sat(dot(n,normalize(vec3(-.72,.52,-.42))));
 float m=u_material;
 vec3 c=vec3(.13);
 if(m<.5){
  vec3 diffuse=u_base*(.18+.36*key+.12*fill);
  c=diffuse+soft*(.30+fres*.37)*mix(vec3(1.),u_base,.35)+e*(.095+.14*fres);
 }else if(m<1.5){c=vec3(.013,.022,.033)+e*(.30+.38*fres);}
 else if(m<2.5){c=vec3(.016,.019,.023)*(.7+.8*key)+soft*.035;}
 else if(m<3.5){c=vec3(.19,.205,.22)*(.35+.65*key)+soft*(.37+.30*fres);}
 else if(m<4.5){c=vec3(.018,.024,.033)+soft*.075;}
 else if(m<5.5){c=vec3(.58,.68,.8)*(.6+.35*key)+u_lights*vec3(1.9,2.,2.1);}
 else if(m<6.5){c=vec3(.36,.018,.026)+u_lights*vec3(1.35,.055,.04)+e*.04;}
 else if(m<7.5){c=vec3(.32,.07,.025)*(.5+.5*key);}
 else if(m<8.5){
  float shadow=exp(-pow(abs(v_pos.x/2.15),4.)-pow(abs(v_pos.z/.89),2.));
  float contact=exp(-pow(abs((abs(v_pos.x)-1.46)/.40),2.)-pow(abs((abs(v_pos.z)-.90)/.20),2.));
  float haze=exp(-length(v_pos.xz)*.095);
  c=mix(vec3(.024,.030,.041),vec3(.14,.16,.19),haze);
  if(u_studio>.5)c=mix(vec3(.17,.19,.23),vec3(.42,.46,.52),haze);
  c*=1.-.57*shadow-.23*contact;
 }else{c=soft*.85+e*.28+vec3(.05);}
 if(u_panel>.5&&abs(u_panel-u_selected)<.25)c=mix(c,vec3(.13,.50,.78)*(.70+.55*key)+e*.18,.64);
 c=c/(c+vec3(.72));c=pow(max(c,0.),vec3(.72));
 gl_FragColor=vec4(c,1.);
}
`;
