// Procedural real-time ray-marched geometry. No external models, textures or paid APIs.
export const PANELS=[
  {id:1,mn:'Капот',en:'Hood'},{id:2,mn:'Дээвэр',en:'Roof'},
  {id:3,mn:'Урд гупер',en:'Front bumper'},{id:4,mn:'Хойд гупер',en:'Rear bumper'},
  {id:5,mn:'Зүүн урд хаалга',en:'Left front door'},{id:6,mn:'Баруун урд хаалга',en:'Right front door'},
  {id:7,mn:'Зүүн хойд хаалга',en:'Left rear door'},{id:8,mn:'Баруун хойд хаалга',en:'Right rear door'},
  {id:9,mn:'Зүүн урд крыло',en:'Left front fender'},{id:10,mn:'Баруун урд крыло',en:'Right front fender'},
  {id:11,mn:'Зүүн хойд крыло',en:'Left rear quarter'},{id:12,mn:'Баруун хойд крыло',en:'Right rear quarter'},
  {id:13,mn:'Урд гэрэл',en:'Headlamps'},{id:14,mn:'Хойд гэрэл',en:'Tail lamps'},
  {id:15,mn:'Дугуй / обуд',en:'Wheels / rims'},{id:16,mn:'Салхины шил',en:'Windshield'},
  {id:17,mn:'Арын шил',en:'Rear window'},{id:18,mn:'Хажуугийн шил',en:'Side glazing'},
  {id:19,mn:'Арын тээшний хаалга',en:'Trunk lid'},
]
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const DEFAULT_ORBIT={yaw:0.8,pitch:0.28,zoom:1}
export function orbitBy(orbit,dx,dy){return {...orbit,yaw:orbit.yaw+dx*.009,pitch:clamp(orbit.pitch+dy*.006,.06,1.28)}}
export function zoomBy(orbit,amount){return {...orbit,zoom:clamp(orbit.zoom+amount,.78,1.65)}}
export const panelById=id=>PANELS.find(p=>p.id===id)||null

export const vertexShader = 'attribute vec2 a_position; void main(){gl_Position=vec4(a_position,0.0,1.0);}'
export const fragmentShader=String.raw`
precision highp float;
uniform vec2 u_res;
uniform float u_time,u_mode,u_material,u_panel,u_pick,u_yaw,u_pitch,u_zoom;
uniform vec2 u_pointer;
#define PI 3.14159265359

mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sat(float a){return clamp(a,0.,1.);}
float box3(vec3 p,vec3 b,float r){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cylZ(vec3 p,float r,float w){vec2 q=vec2(length(p.xy)-r,abs(p.z)-w);return min(max(q.x,q.y),0.)+length(max(q,0.));}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
vec2 nearer(vec2 a,vec2 b){return a.x<b.x?a:b;}

// A twisting, flattened, continuous ring with an evolving centreline.
float ribbon(vec3 p){
  p.xy=rot(-.31+.12*sin(u_time*.22))*p.xy;
  p.yz=rot(.62+.16*sin(u_time*.23))*p.yz;
  p.xz=rot(.22*u_time)*p.xz;
  float angle=atan(p.z,p.x);
  float major=1.04+.12*cos(angle*3.+u_time*.31);
  vec2 q=vec2(length(p.xz)-major,p.y-.23*sin(2.*angle+u_time*.43));
  q=rot(angle*1.5+.35*sin(u_time*.36))*q;
  float shape=length(q/vec2(1.,.46))-(.34+.055*cos(angle*3.-u_time*.37));
  return shape*.46;
}
float roofY(float x){
  return .77+.62*smoothstep(-1.67,-.76,x)*(1.-smoothstep(.21,1.13,x));
}
vec2 car(vec3 p){
  // Real three-dimensional generic fastback: swept roof, body shoulders, wheel arches.
  float width=.76-.11*pow(abs(p.x)/2.22,4.);
  vec3 b=p-vec3(0.,.53,0.);
  float lower=box3(b,vec3(1.98,.205,width),.115);
  float upper=box3(p-vec3(.05,.73,0.),vec3(1.89,.075,width-.04),.085);
  float body=smin(lower,upper,.12);
  vec3 cp=p-vec3(-.26,.90,0.);
  float cw=.58-.16*sat((p.y-.85)/.55);
  float cab=box3(cp,vec3(1.27,.36,cw),.12);
  cab=max(cab,(p.y-roofY(p.x))*.76);
  // Taper the greenhouse toward the front and rear.
  cab=max(cab,abs(p.z)-(.63-.18*sat((p.y-.86)/.52)-.11*pow(abs((p.x+.22)/1.5),3.)));
  body=smin(body,cab,.075);
  // Axles, open wheel arches, rubber tyres and brushed-metal hubs.
  vec3 w=vec3(abs(p.x)-1.34,p.y-.405,abs(p.z)-.77);
  float arch=cylZ(w,.455,.39);
  body=max(body,-arch);
  vec2 hit=vec2(body,1.);
  float tyre=cylZ(w,.397,.127)-.018;
  float hub=cylZ(w-vec3(0.,0.,.131),.279,.028)-.01;
  hit=nearer(hit,vec2(tyre,2.));
  hit=nearer(hit,vec2(hub,3.));
  // Thin wraparound lights, not oversized cartoon lamps.
  float lamp=box3(vec3(p.x-2.026,p.y-.655,abs(p.z)-.51),vec3(.076,.039,.255),.026);
  float tail=box3(vec3(p.x+2.026,p.y-.674,abs(p.z)-.51),vec3(.068,.033,.245),.023);
  hit=nearer(hit,vec2(lamp,4.));hit=nearer(hit,vec2(tail,5.));
  return hit;
}
vec2 scene(vec3 p){if(u_mode<.5)return vec2(ribbon(p),1.);return car(p);}
vec3 normalAt(vec3 p){
  vec2 e=vec2(.0022,0.);
  return normalize(vec3(scene(p+e.xyy).x-scene(p-e.xyy).x,scene(p+e.yxy).x-scene(p-e.yxy).x,scene(p+e.yyx).x-scene(p-e.yyx).x));
}
float panelAt(vec3 p,vec3 n,float mat){
  if(mat>4.5)return 14.;
  if(mat>3.5)return 13.;
  if(mat>1.5)return 15.;
  if(p.y>.83){
    if(p.x>.29&&p.y>roofY(p.x)-.14&&n.x>.22)return 16.;
    if(p.x<-.75&&p.y>roofY(p.x)-.15&&n.x<-.22)return 17.;
    if(p.y>.94&&abs(p.z)>.34&&abs(n.z)>.5)return 18.;
    if(n.y>.4)return 2.;
  }
  if(p.x>1.91&&p.y<.73)return 3.;
  if(p.x< -1.91&&p.y<.75)return 4.;
  if(n.y>.45&&p.x>.58&&p.y>.70)return 1.;
  if(n.y>.45&&p.x< -1.1&&p.y>.70)return 19.;
  float left=step(0.,p.z);
  if(p.x>.96)return mix(10.,9.,left);
  if(p.x< -1.03)return mix(12.,11.,left);
  if(p.x>-.17)return mix(6.,5.,left);
  return mix(8.,7.,left);
}
// Procedural studio environment: wide photographic softboxes, black flags and a horizon.
vec3 env(vec3 d){
  vec3 c=mix(vec3(.035,.043,.055),vec3(.19,.225,.28),smoothstep(-.6,.85,d.y));
  c+=vec3(1.30,1.42,1.57)*pow(max(0.,dot(d,normalize(vec3(-.55,.82,.45)))),15.);
  c+=vec3(.95,.99,1.05)*pow(max(0.,dot(d,normalize(vec3(.62,.72,-.33)))),28.);
  c+=vec3(.8,.87,1.02)*exp(-pow((d.y-.42)*11.,2.))*(.3+.7*smoothstep(-.3,.4,d.z));
  c+=vec3(.37,.42,.49)*pow(max(0.,dot(d,normalize(vec3(-.2,.12,-1.)))),8.);
  c+=vec3(.20,.16,.11)*pow(max(0.,dot(d,normalize(vec3(.9,.23,.38)))),12.);
  return c;
}
vec3 metal(vec3 n,vec3 rd,vec3 base,float rough){
  float fres=pow(1.-sat(dot(n,-rd)),5.);
  vec3 r=reflect(rd,n);
  vec3 a=env(r),b=env(normalize(r+n*.52)),c=env(normalize(r-n*.35));
  return base*(mix(a,(a+b+c)/3.,rough)*(.82+fres*.35)+.035);
}
vec3 glass(vec3 n,vec3 rd){
  float f=.08+.92*pow(1.-sat(dot(n,-rd)),4.);
  vec3 r=reflect(rd,n);
  vec3 tr=refract(rd,n,.68);
  if(length(tr)<.001)tr=r;
  vec3 transmitted=vec3(env(normalize(tr+vec3(.012,0.,0.))).r,env(tr).g,env(normalize(tr-vec3(.012,0.,0.))).b);
  return mix(transmitted*vec3(.31,.47,.62)+vec3(.02,.04,.065),env(r)*1.25,f);
}
vec3 carPaint(vec3 p,vec3 n,vec3 rd,float mat,float panel){
  vec3 light=normalize(vec3(-.4,.88,.42));
  float lam=sat(dot(n,light));
  vec3 col;
  if(mat<1.5){
    if(panel>15.5&&panel<18.5){
      col=metal(n,rd,vec3(.19,.25,.31),.07)*.82+vec3(.009,.017,.027);
    }else{
      vec3 base=u_material<.5?vec3(.58,.64,.72):u_material<1.5?vec3(.22,.27,.34):vec3(.85,.85,.80);
      col=base*(.12+.38*lam)+metal(n,rd,vec3(.52,.58,.65),.23)*.68;
      // Narrow door seams following the body side, restrained lower sill.
      if(abs(n.z)>.42&&p.y>.32&&p.y<.91&&abs(p.x)<1.08){
        float seam=min(abs(p.x+.17),min(abs(p.x-.92),abs(p.x+1.03)));
        col*=mix(.32,1.,smoothstep(.006,.017,seam));
      }
      if(p.y<.32)col*=.51;
    }
  }else if(mat<2.5){
    col=vec3(.021,.024,.028)*(.45+.8*lam)+metal(n,rd,vec3(.07),.9);
  }else if(mat<3.5){
    vec2 w=vec2(abs(p.x)-1.34,p.y-.405);
    float r=length(w),a=atan(w.y,w.x);
    float spokes=smoothstep(.48,.83,abs(cos(a*5.)));
    col=metal(n,rd,vec3(.65,.68,.72),.42);
    if(r>.075&&r<.238)col*=mix(.16,1.,spokes);
    if(r>.255)col*=.72;
  }else if(mat<4.5){
    col=vec3(.65,.78,.90)*(.35+.65*lam)+metal(n,rd,vec3(.6),.12);
  }else{
    col=vec3(.65,.045,.035)*(.65+.4*lam)+metal(n,rd,vec3(.29,.11,.10),.2);
  }
  if(abs(panel-u_panel)<.1&&u_panel>.5){
    col=mix(col,vec3(.43,.72,.93)*(.45+.75*lam),.55)+vec3(.025,.065,.11);
  }
  return col;
}
vec3 render(vec2 uv){
  bool vehicle=u_mode>.5;
  vec3 target=vehicle?vec3(0.,.64,0.):vec3(0.);
  float yaw=vehicle?u_yaw:.43+u_pointer.x*.13;
  float pitch=vehicle?u_pitch:.17+u_pointer.y*.09;
  float rad=vehicle?6.5/u_zoom:4.65;
  vec3 ro=target+rad*vec3(cos(pitch)*cos(yaw),sin(pitch),cos(pitch)*sin(yaw));
  vec3 fw=normalize(target-ro),rt=normalize(cross(fw,vec3(0.,1.,0.))),up=cross(rt,fw);
  vec3 rd=normalize(fw*(vehicle?2.35:2.65)+uv.x*rt+uv.y*up);
  float vign=exp(-dot(uv,uv)*.24);
  vec3 bg=mix(vec3(.031,.039,.052),vec3(.085,.105,.14),vign);
  // Ray bounding sphere avoids spending time on background pixels.
  vec3 oc=ro-target;float b=dot(oc,rd),c=dot(oc,oc)-(vehicle?7.0:2.65);
  float disc=b*b-c;
  float t=0.,end=0.;bool found=false;float material=0.;
  if(disc>0.){
    float root=sqrt(disc);t=max(0.,-b-root);end=-b+root;
    for(int i=0;i<100;i++){
      vec2 h=scene(ro+rd*t);
      if(h.x<.0026){found=true;material=h.y;break;}
      t+=max(h.x*.72,.0018);
      if(t>end)break;
    }
  }
  float panel=0.;
  if(found){
    vec3 p=ro+rd*t,n=normalAt(p);
    if(vehicle){
      panel=panelAt(p,n,material);
      bg=carPaint(p,n,rd,material,panel);
    }else{
      float f=pow(1.-sat(dot(n,-rd)),3.);
      if(u_material<.5)bg=metal(n,rd,vec3(.83,.91,1.),.08);
      else if(u_material<1.5)bg=glass(n,rd);
      else bg=metal(n,rd,vec3(.57,.62,.68),.72);
      bg+=vec3(.04,.065,.10)*f;
    }
  }else if(vehicle&&rd.y<-.001){
    float g=-ro.y/rd.y;
    if(g>0.){
      vec3 p=ro+rd*g;
      float shadow=exp(-pow(p.x/2.0,4.)-pow(p.z/.87,2.));
      float horizon=exp(-length(p.xz)*.13);
      bg=mix(bg,vec3(.115,.132,.155)*horizon,.68)*(1.-.63*shadow);
    }
  }
  if(u_pick>.5)return vec3(panel/255.,0.,0.);
  // Filmic highlight roll-off and gamma conversion.
  bg=bg/(bg+vec3(.62));return pow(max(bg,0.),vec3(.86));
}
void main(){
  vec2 uv=(2.*gl_FragCoord.xy-u_res)/u_res.y;
  gl_FragColor=vec4(render(uv),1.);
}
`;
