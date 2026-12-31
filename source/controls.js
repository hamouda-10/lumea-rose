const $=s=>document.querySelector(s);

export function shopping(onSize){
  const dialog=$('dialog'),qty={50:0,100:0},prices={50:55,100:89};
  let volume=100;
  const open=()=>{dialog.showModal();document.documentElement.style.overflow='hidden';};
  dialog.onclose=()=>document.documentElement.style.overflow='';
  $('.dismiss').onclick=$('.continue').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.clientX<dialog.getBoundingClientRect().left)dialog.close()};
  $('.cart').onclick=()=>{render();open()};
  document.querySelectorAll('[data-size]').forEach(btn=>btn.onclick=()=>{
    volume=Number(btn.dataset.size);
    document.querySelector('.sizes [aria-pressed=true]').setAttribute('aria-pressed','false');
    btn.setAttribute('aria-pressed','true');
    $('.price').textContent=prices[volume]+' د.أ';
    onSize(volume);
  });
  function render(){
    const total=qty[50]+qty[100];
    $('.cart b').textContent=total;
    $('.cart').hidden=!total&&$('.order').inert;$('.shop').hidden=!$('.cart').hidden;
    $('.summary strong').textContent=(qty[50]*55+qty[100]*89)+' د.أ';
    $('.items').innerHTML=[50,100].filter(v=>qty[v]).map(v=>
      '<div class="item"><img src="assets/flacon.webp" alt=""><div>روزيه · '+v+' مل<div class="qty">'+
      '<button aria-label="زيادة كمية '+v+' مل" data-v="'+v+'" data-step="1">+</button>'+qty[v]+
      '<button aria-label="تقليل كمية '+v+' مل" data-v="'+v+'" data-step="-1">−</button></div></div>'+
      '<span>'+qty[v]*prices[v]+' د.أ</span></div>').join('')||'<p>حقيبتك فارغة</p>';
  }
  $('.add').onclick=()=>{qty[volume]++;render();open()};
  $('.items').onclick=e=>{
    const b=e.target.closest('[data-step]');if(!b)return;
    qty[b.dataset.v]+=Number(b.dataset.step);render();
    ($('[data-v="'+b.dataset.v+'"][data-step="'+b.dataset.step+'"]')||$('.continue')).focus();
  };
}

let sprayCtx=null;
export function unlockSprayAudio(){
  try{
    if(!sprayCtx){
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC) return null;
      sprayCtx=new AC();
    }
    if(sprayCtx.state==='suspended') sprayCtx.resume().catch(()=>{});
    return sprayCtx;
  }catch{return null;}
}
export function playSpraySound(){
  try{
    const ctx=unlockSprayAudio();
    if(!ctx) return;
    const now=ctx.currentTime, dur=.62;
    // Crisp atomizer click
    const clickOsc=ctx.createOscillator(), clickGain=ctx.createGain();
    clickOsc.type='triangle';
    clickOsc.frequency.setValueAtTime(640,now);
    clickOsc.frequency.exponentialRampToValueAtTime(140,now+.032);
    clickGain.gain.setValueAtTime(.11,now);
    clickGain.gain.exponentialRampToValueAtTime(.0001,now+.038);
    clickOsc.connect(clickGain).connect(ctx.destination);
    clickOsc.start(now); clickOsc.stop(now+.04);
    // Filtered white-noise perfume spritz
    const buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*dur),ctx.sampleRate);
    const data=buf.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    const src=ctx.createBufferSource(); src.buffer=buf;
    const filter=ctx.createBiquadFilter();
    filter.type='bandpass';
    filter.frequency.setValueAtTime(2400,now);
    filter.frequency.exponentialRampToValueAtTime(4800,now+.12);
    filter.frequency.exponentialRampToValueAtTime(1700,now+dur);
    filter.Q.value=.9;
    const highShelf=ctx.createBiquadFilter();
    highShelf.type='highshelf';
    highShelf.frequency.value=3600;
    highShelf.gain.value=6;
    const gain=ctx.createGain();
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.linearRampToValueAtTime(.28,now+.025);
    gain.gain.exponentialRampToValueAtTime(.09,now+.22);
    gain.gain.exponentialRampToValueAtTime(.0001,now+dur);
    src.connect(filter).connect(highShelf).connect(gain).connect(ctx.destination);
    src.start(now+.008); src.stop(now+dur+.02);
  }catch{}
}

// Unlock spray SFX silently on the very first user gesture so scroll auto-spray always plays audio
['pointerdown','touchstart','keydown'].forEach(ev=>{
  window.addEventListener(ev,()=>unlockSprayAudio(),{once:true,passive:true});
});

export function music(){
  let ctx,gain,timer,idx=0,playing=false,wanted=true;
  const button=$('.audio');
  const notes=[293.66,440,554.37,659.25,493.88,440,329.63,246.94,220,329.63,440,554.37,493.88,329.63,277.18,220];
  function syncUI(){
    const label=playing?'كتم الصوت':'تشغيل الصوت';
    button.setAttribute('aria-pressed',String(playing));
    button.setAttribute('aria-label',label);
    button.lastElementChild.textContent=label;
  }
  function chime(){
    if(!ctx||!gain)return;
    const now=ctx.currentTime;
    for(const multiple of [1,.5,2]){
      const synth=ctx.createOscillator(),envelope=ctx.createGain();
      synth.type='sine';synth.frequency.value=notes[idx]*multiple;
      const v=multiple===2?.012:multiple===1?.07:.046;
      envelope.gain.setValueAtTime(0,now);
      envelope.gain.linearRampToValueAtTime(v,now+.24);
      envelope.gain.exponentialRampToValueAtTime(.0001,now+4.2);
      synth.connect(envelope).connect(gain);synth.start();synth.stop(now+4.3);
    }
    idx=(idx+1)%notes.length;
  }
  async function ensureStart(){
    if(!wanted||playing)return;
    try{
      if(!ctx){
        const AC=window.AudioContext||window.webkitAudioContext;
        if(!AC)return;
        ctx=new AC();gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination);
      }
      await ctx.resume();
      if(ctx.state!=='running'||!wanted)return;
      playing=true;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(.75,ctx.currentTime,.25);
      chime();clearInterval(timer);timer=setInterval(chime,830);
      syncUI();
    }catch{}
  }
  function stop(){
    playing=false;
    clearInterval(timer);
    if(ctx&&gain){
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(0,ctx.currentTime,.12);
    }
    syncUI();
  }
  // Try default autoplay immediately; if suspended by browser policy, auto-start on first user interaction
  ensureStart();
  const unlockOnce=e=>{
    if(e.target?.closest?.('.audio,.spray'))return;
    if(wanted&&!playing)ensureStart();
  };
  ['pointerdown','touchstart','keydown'].forEach(ev=>{
    window.addEventListener(ev,unlockOnce,{passive:true});
  });

  button.onclick=async()=>{
    if(playing){
      wanted=false;
      stop();
    }else{
      wanted=true;
      await ensureStart();
    }
  };
  document.addEventListener('visibilitychange',()=>{
    if(!ctx||!playing)return;
    if(document.hidden){clearInterval(timer);ctx.suspend().catch(()=>{})}
    else if(wanted){ctx.resume().catch(()=>{});clearInterval(timer);timer=setInterval(chime,830)}
  });
}
