import * as THREE from './assets/three.js';
import { createStage, curve } from './assets/stage.js';
import { makeFlacon } from './assets/flacon.js';
import { shopping, music, playSpraySound } from './controls.js';

const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const portrait=matchMedia('(max-width:820px), (max-aspect-ratio:9/10)');
const landscape=matchMedia('(max-height:540px) and (min-aspect-ratio:13/10)');
const vertical=()=>portrait.matches&&!landscape.matches;
const {PI,sin,cos,min}=Math, stops=[0,.315,.643,1];
const panels=all('[data-panel]'), canvas=$('#scene'), shadow=$('.shadow'), turn=$('.turn'), fallback=$('.poster');
const clamp=gsap.utils.clamp(0,1), midNotes=curve([[0,0],[.49,0],[.59,1],[.72,1],[.82,0],[1,0]]);
const state={p:0,spin:0,tilt:0,pulse:0,size:1,tempCap:0};
let stage,flacon,chapter=0,drag=null,note=0,positioning,sprayArmed=true,tempCapTimer=null;
gsap.registerPlugin(ScrollTrigger,ScrollToPlugin);
ScrollTrigger.config({ignoreMobileResize:true});
const still=()=>motion.matches;
const invalidate=()=>stage?.redraw();

function go(index){
  closeMenu();
  gsap.to(window,{scrollTo:{y:ScrollTrigger.maxScroll(window)*stops[index],autoKill:true},
    duration:still()?0:.85+Math.abs(stops[index]-state.p)*.69,ease:'power2.inOut',overwrite:true});
}
function closeMenu(){
  $('.menu').setAttribute('aria-expanded','false');$('nav').classList.remove('show');
}
$('.menu').onclick=()=>{
  const open=$('nav').classList.toggle('show');
  $('.menu').setAttribute('aria-expanded',String(open));
};
all('[data-stop]').forEach(el=>el.onclick=()=>go(Number(el.dataset.stop)));
$('.next').onclick=()=>go((chapter+1)%4);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('header'))closeMenu()});
document.addEventListener('keydown',e=>{
  if($('dialog').open)return;
  if(e.key==='Escape')closeMenu();
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='PageDown'||e.key==='PageUp'||e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();go(gsap.utils.clamp(0,3,chapter+(e.key.endsWith('Down')?1:-1)));
  }
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    if(e.target.closest('button:not(.turn)'))return;
    rotate(e.key==='ArrowLeft'?-.45:.45);
  }
});
function rotate(amount){
  gsap.to(state,{spin:state.spin+amount,duration:still()?0:Math.abs(amount)>6?1.65:.34,
    ease:'power2.inOut',overwrite:'auto',onUpdate:invalidate});
}
turn.onclick=()=>rotate(still()?PI/2:2*PI);
const surface=$('.stage');
surface.style.touchAction='pan-y pinch-zoom';
function inBottle(e){
  if(!positioning||!stage||stage.lost||e.target.closest('button,section,nav,dialog'))return false;
  const {x,y,H}=positioning;
  return Math.abs(e.clientX-x)<H*.37&&Math.abs(e.clientY-y)<H*.56;
}
surface.addEventListener('pointerdown',e=>{
  if(!inBottle(e)||e.button!==0)return;
  gsap.killTweensOf(state,'spin,tilt');
  drag={x:e.clientX,y:e.clientY,start:state.spin,id:e.pointerId,last:e.clientX,velocity:0};
  surface.setPointerCapture(e.pointerId);
});
surface.addEventListener('pointermove',e=>{
  surface.style.cursor=drag?'grabbing':inBottle(e)?'grab':'';
  if(!drag||drag.id!==e.pointerId)return;
  const k=5.5/positioning.H;
  state.spin=drag.start+(e.clientX-drag.x)*k;
  state.tilt=gsap.utils.clamp(-.6,.6,(e.clientY-drag.y)*k*.35);
  drag.velocity=(e.clientX-drag.last)*k;drag.last=e.clientX;invalidate();
});
function release(e){
  if(!drag||drag.id!==e.pointerId)return;
  gsap.to(state,{tilt:0,spin:state.spin+(still()?0:drag.velocity*2.4),duration:still()?0:.52,ease:'power3.out',onUpdate:invalidate});
  drag=null;surface.style.cursor='';
}
surface.addEventListener('lostpointercapture',release);
surface.addEventListener('pointercancel',release);

// Petals at different distances move past the lens as the scroll advances.
// Desktop and portrait use their own positions and sizes.
const petals=[
  [14,20,9, 14,34,17, 16,.5, .82],
  [71,22,4.7, 94,25,8, -100,.7,.79],
  [85,73,10, 92,55,18, 104,.3,.88],
  [28,73,6.5, 9,62,10, -62,1.6,.87],
  [37,25,3.5, 6,75,12, -3,2.7,.66],
  [68,65,3.8, 88,39,10, 53,.4,.79],
  [100,20,13, 104,80,18, 172,5,.73],
  [-.6,70,17, -6,47,24, -54,6,.87],
  [71,104,22, 81,101,29, 132,9,.67]
].map(([x,y,w,mx,my,mw,rot,b,opacity],i)=>{
  const img=document.createElement('img');img.className='petal';img.src='assets/petal.webp';img.alt='';
  $(i<6?'.petals':'.near').append(img);
  img.style.cssText='opacity:'+opacity+';filter:blur('+b+'px) saturate(.82);';
  return {img,x,y,w,mx,my,mw,rot,i,opacity};
});

const pose={
  x:curve([[0,.5],[.1,.475],[.282,.302],[.39,.31],[.59,.705],[.711,.71],[.939,.318],[1,.315]]),
  y:curve([[0,.477],[.19,.51],[.3,.557],[.39,.557],[.61,.515],[.72,.505],[1,.488]]),
  h:curve([[0,.639],[.143,.692],[.29,.518],[.393,.518],[.60,.547],[.711,.547],[.86,.69],[1,.613]]),
  my:curve([[0,.492],[.13,.388],[.278,.391],[.392,.391],[.575,.319],[.728,.317],[.945,.306],[1,.306]]),
  mh:curve([[0,.407],[.128,.414],[.285,.335],[.39,.335],[.585,.297],[.727,.297],[.95,.363],[1,.363]]),
  mx:curve([[0,.5],[.23,.50],[.39,.5],[.59,.606],[.725,.61],[.94,.5],[1,.5]]),
  yaw:curve([[0,-.185],[.137,-2.93],[.28,-5.95],[.39,-5.95],[.513,-6.61],[.61,-6.67],[.725,-6.67],[.818,-8.9],[.968,-12.65],[1,-12.65]]),
  pitch:curve([[0,.115],[.15,-.19],[.28,.06],[.431,.06],[.535,.25],[.665,.102],[.82,-.125],[1,.098]]),
  roll:curve([[0,-.125],[.145,.207],[.29,-.13],[.39,-.13],[.59,.156],[.725,.158],[.857,-.185],[.985,0],[1,0]]),
  open:curve([[0,0],[.16,0],[.289,1],[.39,1],[.59,.54],[.715,.54],[.819,0],[1,0]]),
};
function setFrame(w,h){
  const p=state.p, mob=vertical();
  const x=(mob?pose.mx:pose.x)(p)*w, y=(mob?pose.my:pose.y)(p)*h;
  const H=min((mob?pose.mh:pose.h)(p)*h,w*(mob?.865:.529))*(1+(state.size-1)*clamp((p-.76)*7));
  positioning={x,y,H};
  const r=pose.roll(p);
  shadow.style.cssText='transform:translate(-50%,-50%);top:'+(y+H*.565)+'px;left:'+x+'px;width:'+H*.69+'px;height:'+H*.106+'px;opacity:'+(mob?.23:.35)+';';
  const shift=(mob?.429:.458)+midNotes(p)*.08;
  turn.style.visibility=mob&&w/H<1.65&&midNotes(p)>.5?'hidden':'visible';
  turn.style.left=min(w-28,x+H*shift)+'px';
  turn.style.top=(y+H*.405)+'px';
  fallback.style.cssText='width:'+H*.9+'px;left:'+x+'px;top:'+y+'px;transform:translate(-50%,-50%) rotate('+(-r-.125)+'rad)';
  for(const {img,x:x0,y:y0,w:pw,mx,my,mw,rot,i,opacity} of petals){
    const side=sin(i*5+.77), depth=i>=6?1.65:.69+i*.11;
    const u=(mob?mx:x0)+side*sin(p*PI*1.9)*22;
    const drift=p*(78+depth*72), v=(mob?my:y0)-drift;
    const top=v<-26?v+155*(Math.floor((-v-26)/155)+1):v;
    img.style.left=u+'%';img.style.top=top+'%';
    img.style.width=(mob?mw:pw)+'vw';
    const hide=mob?clamp((top-36)/19):clamp((u-47)/14);
    const avoid=clamp((p-.07)*9);
    img.style.opacity=opacity*(1-.68*clamp(min(p*8,(1-p)*8)))*(1-avoid*hide)*(1-avoid*clamp((19-top)/12))*(1-avoid*clamp((top-68)/14)*clamp((32-u)/16));
    img.style.transform='translate(-50%,-50%) rotate('+(rot+p*287*side)+'deg) rotateX('+(i*22%62+sin(p*10)*42)+'deg) scaleX('+(i%3===1?-1:1)+')';
  }
  invalidate();
}
function sync(){
  const p=state.p;
  const next=p<.163?0:p<.498?1:p<.815?2:3;
  if(chapter!==next){
    chapter=next;
    panels.forEach((el,i)=>el.inert=i!==chapter);
    $('nav [aria-current]')?.removeAttribute('aria-current');
    all('nav button')[chapter].setAttribute('aria-current','true');
    $('.next span').textContent=['مرّر للاكتشاف','اكتشف النوتات','اختر الحجم','إلى البداية'][chapter];
    $('.next').classList.toggle('again',chapter===3);
    $('.progress span').textContent='0'+(chapter+1);
    $('.shop').hidden=chapter===3||+$('.cart b').textContent>0;
    $('.cart').hidden=!$('.shop').hidden;
    gsap.to(state,{spin:Math.round(state.spin/(PI*2))*PI*2,duration:still()?0:.42,onUpdate:invalidate,overwrite:'auto'});
  }
  const blend=midNotes(p);
  $('.light').style.opacity=(1-blend*[.2,.35,.55][note])*clamp((p-.06)/.14);
  if(!blend) surface.style.backgroundColor='';
  else if(!surface.style.backgroundColor)surface.style.backgroundColor=['#fff5ce','#ffc5cc','#ffbd6e'][note];
  if(p>=.27&&p<=.44){
    if(sprayArmed){
      sprayArmed=false;
      triggerSpray(true);
    }
  }else if(p<.20||p>.50){
    sprayArmed=true;
  }
  gsap.set('.progress i',{scaleX:.25+p*.75});
  setFrame(surface.clientWidth,surface.clientHeight);
}
function buildStory(){
  const tl=gsap.timeline({defaults:{ease:'none'},onUpdate:sync,
    scrollTrigger:{trigger:'#story',start:'top top',end:'bottom bottom',scrub:still()?true:.42,invalidateOnRefresh:true}});
  tl.to(state,{p:1,duration:1},0);
  tl.to('.hero-bg',{autoAlpha:0,scale:1.04,duration:.16},.04);
  tl.to('.title span:first-child',{xPercent:-53,autoAlpha:0,duration:.126},0)
    .to('.title span:last-child',{xPercent:53,autoAlpha:0,duration:.126},0)
    .to('.intro',{autoAlpha:0,y:-35,duration:.119},.007);
  [[.163,.258,.395,.498],[.498,.581,.722,.815],[.815,.922,1,1]].forEach(([a,b,c,d],i)=>{
    const elements=[[panels[1],'.bloom'],[panels[2],'.arrangement'],[panels[3]]][i];
    elements.forEach((el,j)=>{
      tl.fromTo(el,{autoAlpha:0,y:j?110:45},{autoAlpha:1,y:0,duration:b-a,ease:'power1.out',immediateRender:false},a);
      if(d>c)tl.to(el,{autoAlpha:0,y:j?-125:-40,duration:d-c},c);
    });
  });
  tl.to('.stage',{'--tint':'#e7aaa9',duration:.18},.084)
    .to('.stage',{'--tint':'#f9dfb4',duration:.12},.462)
    .to('.stage',{'--tint':'#efbcbc',duration:.16},.8);
  sync();
  return tl;
}
let story=buildStory();
motion.addEventListener('change',()=>{
  const p=state.p;story.scrollTrigger.kill();story.kill();state.p=0;
  gsap.set('.title span,.intro,.hero-bg',{clearProps:'all'});story=buildStory();story.progress(p);
});
new ResizeObserver(sync).observe(surface);

function chooseNote(i){
  if(i===note)return;
  const imgs=all('.arrangement img'),len=still()?0:.59;
  gsap.to(imgs[note],{opacity:0,scale:.8,y:22,rotation:-14,duration:len*.72,overwrite:true});
  gsap.fromTo(imgs[i],{opacity:0,scale:.82,rotation:18,y:-30},{opacity:1,rotation:0,scale:1,y:0,duration:len,ease:'power3.out',overwrite:true});
  note=i;
  $('.note-info').textContent=['يفتتح البرغموت العطر بنفحة حمضية منعشة.','يتفتّح الورد الدمشقي برائحة البتلات النديّة.','يبقى على البشرة دفء العنبر وحلاوته الخفيفة.'][i];
  all('[data-note]').forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)));
  gsap.to('.stage',{backgroundColor:['#fff5ce','#ffc5cc','#ffbd6e'][i],duration:len,overwrite:'auto'});
  gsap.to('.light',{opacity:1-[.2,.35,.55][note],duration:len});
}
all('[data-note]').forEach((el,i)=>el.onclick=()=>chooseNote(i));
shopping((ml)=>{
  flacon?.update(ml===100?'100 ml    •    3.4 FL. OZ.':'50 ml    •    1.7 FL. OZ.');
  gsap.to(state,{size:ml===50?.82:1,duration:still()?0:.55,ease:'power2.out',onUpdate:sync});
});
music();

const spray=$('.spray');
function triggerSpray(fromScroll=false){
  playSpraySound();
  clearTimeout(tempCapTimer);
  if(pose.open(state.p)<.5){
    gsap.to(state,{tempCap:1,duration:still()?0:.25,ease:'power2.out',overwrite:'auto',onUpdate:invalidate});
    tempCapTimer=setTimeout(()=>{
      gsap.to(state,{tempCap:0,duration:still()?0:.45,ease:'power2.inOut',overwrite:'auto',onUpdate:invalidate});
    },1550);
  }
  gsap.killTweensOf(state,'pulse');
  if(!still()&&!fromScroll)gsap.to(state,{spin:Math.round(state.spin/(2*PI))*2*PI,duration:.25,overwrite:'auto',onUpdate:invalidate});
  gsap.fromTo(state,{pulse:.001},{pulse:1,duration:still()?.01:1.45,ease:'none',onUpdate:invalidate});
  if(still()&&!fromScroll){
    spray.firstElementChild.textContent='ورد دمشقي وعنبر';
    setTimeout(()=>spray.firstElementChild.textContent='جرّب الرشّة',1600);
  }
}
spray.onclick=()=>triggerSpray(false);

async function mount(){
  await Promise.all([document.fonts.load('500 100px Couture','ROSÉ'),document.fonts.ready]);
  let mist;
  const pos=new THREE.Vector3(), distance=5/Math.tan(PI/18);
  stage=await createStage(THREE,{canvas,near:1,far:70,fov:20,toneMapping:THREE.NoToneMapping,minRatio:1,maxRatio:1.8,
    setup({camera,scene}){
      camera.position.z=distance;
      flacon=makeFlacon();scene.add(flacon.root);
      const key=new THREE.DirectionalLight(0xfff8f0,2.0);key.position.set(-3,4,7);scene.add(key);
      scene.add(new THREE.AmbientLight(0xffefe8,1.64));
      const geo=new THREE.BufferGeometry(),d=[];
      for(let i=0;i<2300;i++){
        const theta=i*2.39996,r=Math.sqrt(-Math.log(Math.random()))*.213;
        const v=.035+(Math.random()+Math.random()+Math.random())*.465;
        d.push(v,v*r*sin(theta),v*r*cos(theta));
      }
      geo.setAttribute('position',new THREE.Float32BufferAttribute(d,3));
      mist=new THREE.Points(geo,new THREE.PointsMaterial({color:0xd46b5b,transparent:true,size:.067,opacity:.63,depthWrite:false}));
      scene.add(mist);
    },
    frame({pointer,reduced,height,width}){
      const p=state.p,{x,y,H}=positioning, unit=10/height;
      
      flacon.root.scale.setScalar(H*unit/5.177);
      flacon.root.position.set((x-width/2)*unit,(height/2-y)*unit,0);
      const lean=reduced?0:pointer.x*.088;
      flacon.root.rotation.set(pose.pitch(p)+state.tilt+(reduced?0:pointer.y*.046),pose.yaw(p)+lean+state.spin,pose.roll(p),'ZXY');
      const opening=Math.max(pose.open(p),state.tempCap);
      flacon.cap.position.y=opening*1.59;
      flacon.cap.rotation.y=opening*1.6;
      flacon.pump.position.y=state.pulse<.26?-.074*sin(state.pulse*PI/.26):0;
      flacon.refresh(-sin(pose.roll(p))*.26);
      const puff=state.pulse;
      mist.visible=puff>0&&puff<1;
      if(mist.visible){
        flacon.outlet.getWorldPosition(pos);mist.position.copy(pos);
        mist.scale.setScalar((1-(1-puff)**3)*min(4.8,width*unit*.43));
        mist.rotation.z=.25+puff*.16;mist.material.opacity=.62*(1-puff)**1.5;
      }
    }
  });
}
mount().catch(e=>{console.error(e);document.documentElement.classList.add('no-3d')});
