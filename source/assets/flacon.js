import * as T from './three.js';

// All distances are in bottle coordinates. The body's centre is the origin.
const vert = /* glsl */`
varying vec3 p, n, eye, worldN;
void main() {
  p = position;
  n = normal;
  eye = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  worldN = normalize(mat3(modelMatrix)*normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;
const studio = /* glsl */`
varying vec3 p, n, eye, worldN;

float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float band(float x,float a,float b,float softness){
 return smoothstep(a-softness,a+softness,x)*(1.-smoothstep(b-softness,b+softness,x));
}
float noiseAt(vec2 uv){
 vec3 k=fract(uv.xyx*vec3(.1031,.1030,.0973));
 k+=dot(k,k.yzx+33.33);
 return fract((k.x+k.y)*k.z);
}
// Bright silk, flags, strip lights and a warm paper floor.
vec3 studioLight(vec3 r,float f){
 float h=r.y, x=atan(r.x,r.z);
 float silk=.04+1.05*band(x,-1.7,-.56,.44+f)+.6*band(x,1.22,2.8,.33+f);
 silk += .65*smoothstep(.32,.92,h)+1.55*smoothstep(2.6,3.06,abs(x));
 silk += .94*band(x,-.55,.2,.3+f) * smoothstep(-.5,.45,h);
 silk *= 1.-.92*band(x,.11,1.14,.05+f);
 silk += 5.*band(x,-1.23,-.98,.015+f) + 2.4*band(x,-.955,-.885,.008+f);
 silk += 4.1*band(x,1.1,1.34,.016+f)+2.*band(x,-.36,-.26,.02+f);
 silk += 1.65*band(x,1.4,1.47,.012+f);
 silk += 2.6*band(h,.54,.91,.05+f);
 silk += band(h,-.99,-.49,.12+f)*(.2+.7*abs(r.x));
 return vec3(1.,.955,.91)*silk;
}
`;
const glass = /* glsl */`
uniform mat3 basis;
uniform vec3 tint;
uniform float power;
const vec3 box = vec3(1.66,1.78,.89);
vec3 wallNormal(vec3 pos,vec3 size,float rad){
 return normalize((pos-clamp(pos,rad-size,size-rad))+.00001);
}
float exitDistance(vec3 origin,vec3 d,vec3 size){
 vec3 t = (size-sign(d)*origin)/max(abs(d),vec3(.0001));
 return min(min(t.x,t.z),t.y);
}
void main(){
 vec3 N=normalize(n);
 vec3 V=normalize(eye-p);
 vec3 Q=normalize(worldN);
 vec3 I=-basis*V;
 vec3 R=reflect(I,Q);
 float ndv=max(dot(N,V),0.);
 float fres=.04+.96*pow(1.-ndv,4.);
 float side=1.-abs(N.z);
 vec3 D=refract(-V,N,1./1.515);
 float dist=exitDistance(p,D,box);
 vec3 hit=p+D*dist;
 vec3 B=wallNormal(hit,box,.205);
 vec3 transmitted=refract(D,-B,1.515);
 float tir=1.-step(.01,dot(transmitted,transmitted));
 vec3 rb=reflect(D,B);
 vec3 again=hit+rb*exitDistance(hit,rb,box);
 vec3 C=wallNormal(again,box,.205);
 vec3 pass=basis*mix(transmitted,reflect(rb,C),tir);
 // Sloping shoulders, air meniscus, a deep foot with a softly raised punt.
 vec3 m=p+D*min(dist*.48,.84);
 float lip=.018*pow(sat(abs(m.x)/1.48),6.);
 float base=-1.47+.062*sq(m.x)+.022*cos(m.x*3.8);
 float top=1.485 + lip - m.x*power;
 float yy=m.y;
 float edge=1.49-abs(m.x);
 float neck=1.58-yy;
 float floorDist=yy-base;
 float gap=min(neck,floorDist);
 float radius=.235;
 vec2 dd=vec2(edge,gap);
 float inside=min(min(dd.x,dd.y),radius)-length(min(dd-radius,0.));
 float fluid=smoothstep(-.012,.012,inside);
 float fill=1.-smoothstep(top-.008,top+.008,yy);
 float meniscus=exp(-abs(yy-top)*49.);
 float wall=pow(1.-smoothstep(.0,.245,abs(inside)),1.4);
 float foot=sat((-1.26-yy)*2.);
 float curve=.5+.5*sin(inside*85.+sin(m.x*9.)*.22);
 
 float lumin=.99+.07*pass.y-.12*pass.x+.03*sin(9.*m.x+m.y);
 vec3 light=vec3(1.,.895,.83)*lumin;
 light=mix(light,vec3(.12,.057,.055)+.22*studioLight(pass,.008),tir*.86);
 // Coloured absorption, rim caustics and multiple images of the rear face.
 float path=(.57+.39*sat(dist*.54)+.74*wall+.34*side+.19*yy-.29*m.x);
 vec3 liquid=exp(-tint*path);
 liquid+=vec3(.19,.214,.13)*exp(-sq((m.x-.52)/.87)-sq((yy+.94)*1.35));
 liquid+=vec3(.09,.05,.02)*band(yy,.83,1.49,.32);
 light*=mix(vec3(1.),liquid,fill*fluid);
 light*=1.-wall*(.32+.35*curve);
 light+=wall*pow(curve,7.)*vec3(.64,.47,.37);
 light*=1.-.32*meniscus*fluid;
 light+=vec3(.28,.205,.185)*exp(-abs(yy-top+.023)*115.)*fluid;
 float spec=band(m.x,-1.355,-1.285,.024)+.55*band(m.x,1.23,1.27,.014);
 light+=spec*.28*vec3(1.,.87,.78);
 // Internal reflection lines in the thick base and shoulders.
 float rim=abs(p.y);
 float d=abs(p.x);
 float rear=abs(hit.x);
 float ww=1.-smoothstep(.015,.125,min(1.65-rear,1.77-abs(hit.y)));
 light*=1.-.34*ww;
 light+=vec3(.28,.22,.155)*band(rear,1.415,1.47,.009);
 light-=vec3(.21,.15,.135)*band(rear,1.476,1.51,.007);
 float inner = yy+1.565-.065*sq(m.x);
 float ring=cos(inner*59.+1.35*sin(3.8*m.x));
 light=mix(light,light*(.92+.39*ring)+vec3(.035,-.025,-.019),foot*.8);
 light+=foot*pow(.5+.5*ring,8.)*.45;
 light-=vec3(.27,.23,.21)*band(yy,1.592,1.63,.008);
 light+=vec3(.22,.19,.16)*band(yy,1.635,1.654,.005);
 float nozzle=1.-smoothstep(.25,.49,abs(m.x+.03));
 light*=1.-.58*smoothstep(1.21,1.72,yy)*nozzle;
 // Glass glints and a faint image of the internal dip tube.
 float tube=m.x-.035+.175*sq(max(-yy,0.));
 light*=1.-.095*band(tube,-.025,.007,.006)*fluid;
 light+=.10*band(tube,.01,.024,.008)*fluid;
 vec3 reflections=studioLight(R,.003);
 float softbox=band(R.x,-.63,-.02,.024)*band(R.y,-.48,.92,.16);
 float grazing=smoothstep(.06,.53,side+abs(N.y));
 float line=smoothstep(1.40,1.56,d);
 light*=1.-.38*grazing-.38*line;
 // Dark flags along the outer edges define the contour of the clear glass.
 float border=min(min(box.x-abs(p.x),box.y-abs(p.y)),box.z-abs(p.z));
 float xgrad=1.-smoothstep(.0,.25,1.66-d);
 float ygrad=1.-smoothstep(.0,.23,1.78-rim);
 light*=1.-.38*smoothstep(.018,.11,border);
 light*=1.-.36*band(d,1.52,1.598,.015)-.29*band(rim,1.55,1.63,.011);
 light*=1.-.21*sat(ygrad+xgrad);
 light*=1.-.17*band(yy,1.23,1.46,.12);
 light*=1.-.29*band(yy,-1.52,-1.39,.085);
 light+=.14*exp(-sq((yy+1.24)*9.))*vec3(1.,.52,.18);
 light*=1.-.32*band(d,1.339,1.396,.015);
 light+=.105*exp(-sq((p.x+.862)*22.))*fluid;
 light+=.075*exp(-sq((p.x-.74)*6.))*fluid;
 float capShadow=exp(-sq(m.x*1.2)-sq((yy-1.76)*3.));
 light*=1.-.49*capShadow;
 reflections=reflections/(1.+reflections*.36);
 reflections*=1.-.58*capShadow;
 light=mix(light,reflections,sat(fres+.13*grazing+.088*line));
 light+=vec3(1.,.98,.92)*(.075*softbox+.13*band(d,1.29,1.31,.01));
 light+=.26*pow(max(dot(R,normalize(vec3(-.6,.76,.45))),0.),45.);
 light*=.982+.021*noiseAt(gl_FragCoord.xy);
 light*=1.-.78*pow(1.-ndv,7.);
 light+=.33*band(d,1.578,1.599,.004);
 light+=.24*band(rim,1.687,1.72,.012);
 light=mix(light,vec3(.1,.031,.014),.26*pow(abs(N.x),2.));
 light=mix(light,vec3(.06,.032,.033),.32*pow(abs(N.y),2.));
 gl_FragColor=vec4(max(light,vec3(.002)),1.);
 #include <colorspace_fragment>
}`;
const metal = /* glsl */`
uniform mat3 basis;
uniform float grooves,roughness;
uniform vec3 metalColor;
void main(){
 vec3 N=normalize(n), V=normalize(eye-p);
 float a=atan(p.x,p.z);
 float phase=grooves*a;
 float amplitude=1.-smoothstep(1.6,4.2,fwidth(phase));
 float lines=amplitude*step(.1,grooves)*(1.-abs(N.y));
 N=normalize(N+vec3(cos(a),0.,-sin(a))*.138*sin(phase)*lines);
 vec3 R=basis*reflect(-V,N);
 vec3 l=studioLight(R,roughness);
 vec3 col=metalColor*(.044+.674*l);
 col=col/(.78+.59*col);
 col+=vec3(.28,.255,.22)*smoothstep(1.65,4.5,l);
 col*=1.-.36*lines*pow(.5+.5*cos(phase),5.);
 col+=vec3(.09,.072,.052)*pow(1.-max(dot(N,V),0.),3.);
 float grain=noiseAt(vec2(a*480.,p.y*1450.));
 col*=.962+.083*grain;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;

function outline() {
  // A continuous, rounded rectangular cross section with cut crystal reeds
  // along both sides. Rounded shoulder and foot profiles meet on the flats.
  const geo=new T.BufferGeometry(), pos=[],idx=[];
  const rings=[], pi=Math.PI, r=.215;
  for(let i=0;i<=10;i++) {
    let a=pi/2*i/10;
    rings.push([-1.78+r-r*Math.cos(a),r*(1-Math.sin(a))]);
  }
  rings.push([-1.54,0],[-1.47,0],[1.47,0],[1.54,0]);
  for(let i=10;i>=0;i--){
    let a=pi/2*i/10;
    rings.push([1.78-r+r*Math.cos(a),r*(1-Math.sin(a))]);
  }
  const steps=166, corner=20, stride=4*(steps+corner);
  rings.forEach(([y,o],row)=>{
    const x=1.66-o, z=.89-o, c=.276-o;
    const amount=Math.max(0,Math.min(1,(1.54-Math.abs(y))*14));
    function point(a,b) {
      // Fine vertical grooves follow the straight edges.
      const reed=(d)=>.019*(1-Math.cos(Math.PI*2*d/.093))*amount;
      if(Math.abs(a)>.99 && Math.abs(a)<1.362 && Math.abs(b)===z) b-=Math.sign(b)*reed(Math.abs(a)-.99);
      if(Math.abs(b)<.522 && Math.abs(a)===x) a-=Math.sign(a)*.56*reed(b*.53448);
      pos.push(a,y,b);
    }
    for(let k=0;k<4;k++){
      const sx=k===0||k===3?1:-1,sz=k<2?1:-1;
      for(let j=0;j<steps;j++){
        const u=j/steps*2-1;
        if(!(k%2)) point(sx*x,sz*(z-c)*u);
        else point(sx*(x-c)*u,sz*z);
      }
      for(let j=0;j<corner;j++){
        const a=(k+j/corner)*pi/2;
        point(sx*(x-c)+c*Math.cos(a),sz*(z-c)+c*Math.sin(a));
      }
    }
    if(row>0)for(let i=0;i<stride;i++){
      const a=row*stride+i,b=row*stride+(i+1)%stride;
      idx.push(a-stride,a,b,b,b-stride,a-stride);
    }
  });
  for(let k of [0,1]){
    const start=k*(rings.length-1)*stride, mid=pos.length/3;
    pos.push(0,k?1.78:-1.78,0);
    for(let i=0;i<stride;i++){
      const a=start+i,b=start+(i+1)%stride;
      idx.push(mid,k?b:a,k?a:b);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  return geo;
}

function emblem(ctx,x,y,r) {
  ctx.save();ctx.translate(x,y);ctx.strokeStyle='#895123';ctx.lineWidth=3;
  for(let i=0;i<12;i++){
    ctx.rotate(Math.PI/6);
    ctx.beginPath();ctx.ellipse(0,-r*.49,r*.215,r*.52,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
}

function paper() {
  const canvas=document.createElement('canvas');
  canvas.width=960;canvas.height=1032;
  const c=canvas.getContext('2d');
  c.fillStyle='#fff9ec';c.fillRect(0,0,960,1032);
  const data=c.getImageData(0,0,960,1032);
  let seed=193;
  for(let i=0;i<data.data.length;i+=4){
    seed=(seed*16807)%2147483647;
    const f=seed%25-14;
    for(let j=0;j<3;j++)data.data[i+j]+=f;
  }
  c.putImageData(data,0,0);
  c.strokeStyle='#a77342';c.lineWidth=5;c.strokeRect(26,26,908,980);
  c.lineWidth=1.8;c.strokeRect(41,41,878,950);
  c.fillStyle='#331b1a';c.textAlign='center';
  function write(t,size,track,y,face='Couture',weight='500'){
    c.font=weight+' '+size+'px '+face;
    c.letterSpacing=track+'px';
    c.fillText(t,480+track/2,y);
  }
  emblem(c,480,192,90);
  write('LUMÉA',63,16,363);
  write('ROSÉ',200,5,640);
  write('EAU DE PARFUM',31,9,803,'Arial','400');
  write('100 ml    •    3.4 FL. OZ.',25,3,930,'Arial','400');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return {map,update(text){
    c.fillStyle='#fdf6e9';c.fillRect(188,873,595,85);
    c.fillStyle='#331b1a';write(text,25,3,930,'Arial','400');
    map.needsUpdate=true;
  }};
}

export function makeFlacon(){
  const root=new T.Group(), body=new T.Group(), cap=new T.Group();
  root.add(body);body.position.y=-.88;body.add(cap);
  const basis={value:new T.Matrix3()};
  const fluid={value:0};
  const shader=(frag,uniforms)=>new T.ShaderMaterial({
    vertexShader:vert,fragmentShader:studio+frag,uniforms:{basis,...uniforms}
  });
  const add=(parent,geometry,material,y=0)=>{
    const mesh=new T.Mesh(geometry,material);parent.add(mesh);mesh.position.y=y;return mesh;
  };
  add(body,outline(),shader(glass,{power:fluid,tint:{value:new T.Vector3(.16,1.39,1.21)}}));
  const gold=(g=0,r=.026,color=[1,.56,.232])=>shader(metal,{
    grooves:{value:g},roughness:{value:r},metalColor:{value:new T.Vector3(...color)}
  });
  const brass=gold(),dark=gold(0,.012,[.24,.08,.028]),polish=gold(0,.018,[1,.715,.366]);
  const cylinder=(parent,mat,rad,y,h,b=.015)=>{
    const profile=[];
    for(let i=0;i<=4;i++){
      const a=i*Math.PI/8;
      profile.push(new T.Vector2(rad-b+Math.sin(a)*b,-h/2+b-b*Math.cos(a)));
    }
    profile.unshift(new T.Vector2(0,-h/2));
    profile.push(...profile.slice().reverse().map(v=>new T.Vector2(v.x,-v.y)));
    return add(parent,new T.LatheGeometry(profile,rad>.6?96:64),mat,y);
  };
  cylinder(body,brass,.461,1.807,.098,.029);
  cylinder(body,dark,.392,1.876,.068);
  cylinder(body,brass,.398,2.018,.262,.021);
  cylinder(body,polish,.401,1.914,.018,.006);
  cylinder(body,polish,.4,2.114,.031,.005);
  cylinder(body,dark,.343,2.164,.049);
  cylinder(body,brass,.206,2.249,.174);
  const pump=new T.Group();body.add(pump);
  pump.rotation.y=.56;
  cylinder(pump,polish,.263,2.449,.34,.023);
  const port=add(pump,new T.CircleGeometry(.056,32),new T.MeshBasicMaterial({color:0x291415}),2.46);
  port.position.z=.264;
  const lip=add(pump,new T.TorusGeometry(.058,.006,8,32),brass,2.46);lip.position.z=.264;
  const outlet=new T.Object3D();outlet.position.set(0,2.46,.27);pump.add(outlet);
  // The overcap moves independently, revealing a gold atomizer.
  cylinder(cap,brass,.743,2.244,.142,.034);
  cylinder(cap,dark,.728,2.315,.022,.006);
  cylinder(cap,gold(74,.09),.742,2.816,.992,.018);
  cylinder(cap,polish,.746,3.333,.066,.022);
  cylinder(cap,brass,.717,3.366,.026,.012);
  cylinder(cap,dark,.664,3.38,.012,.005);
  cylinder(cap,polish,.649,3.387,.018,.008);

  const {map,update}=paper();
  const label=add(body,new T.PlaneGeometry(1.853,1.992),
    new T.MeshStandardMaterial({map,roughness:.78}),.012);
  label.position.z=.907;
  const backing=add(body,new T.BoxGeometry(1.86,2,.01),
    new T.MeshStandardMaterial({color:0xc48c51,roughness:.47}),.012);
  backing.position.z=.896;
  
  return {root,cap,pump,outlet,update,refresh(slope){
    body.updateWorldMatrix(true,false);
    basis.value.setFromMatrix4(body.matrixWorld);
    const e=basis.value.elements;
    const factor=1/Math.hypot(e[0],e[1],e[2]);
    basis.value.multiplyScalar(factor);
    fluid.value=slope;
  }};
}
