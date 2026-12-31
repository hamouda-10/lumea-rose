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

export function music(){
  let ctx,gain,timer,idx=0,playing=false;
  const button=$('.audio');
  const notes=[293.66,440,554.37,659.25,493.88,440,329.63,246.94,220,329.63,440,554.37,493.88,329.63,277.18,220];
  function chime(){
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
  button.onclick=async()=>{
    if(!ctx){
      ctx=new AudioContext();gain=ctx.createGain();gain.connect(ctx.destination);
    }
    playing=!playing;
    if(playing){
      await ctx.resume();gain.gain.setTargetAtTime(.75,ctx.currentTime,.25);chime();timer=setInterval(chime,830);
    }else{
      clearInterval(timer);gain.gain.setTargetAtTime(0,ctx.currentTime,.12);
    }
    const label=playing?'كتم الصوت':'تشغيل الصوت';
    button.setAttribute('aria-pressed',String(playing));button.setAttribute('aria-label',label);
    button.lastElementChild.textContent=label;
  };
  document.addEventListener('visibilitychange',()=>{
    if(!ctx||!playing)return;
    if(document.hidden){clearInterval(timer);ctx.suspend()}
    else {ctx.resume();timer=setInterval(chime,830)}
  });
}
