/* Efeitos sonoros sintetizados na hora (Web Audio): nenhum arquivo para baixar,
   leve para computador fraco. Começam DESLIGADOS; só tocam depois que o
   professor liga o som. */
(function(root){
'use strict';
const st={on:false,ctx:null};
function ac(){
  if(!st.ctx){const C=root.AudioContext||root.webkitAudioContext;if(!C)return null;st.ctx=new C()}
  if(st.ctx.state==='suspended')st.ctx.resume();
  return st.ctx;
}
function tone(f,at,dur,o={}){
  const c=ac(),t=c.currentTime+at,osc=c.createOscillator(),g=c.createGain();
  osc.type=o.type||'sine';osc.frequency.setValueAtTime(f,t);
  if(o.to)osc.frequency.exponentialRampToValueAtTime(o.to,t+dur);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(o.vol||.15,t+.02);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  osc.connect(g).connect(c.destination);osc.start(t);osc.stop(t+dur+.05);
}
function noise(at,dur,vol){
  const c=ac(),t=c.currentTime+at,b=c.createBuffer(1,Math.floor(c.sampleRate*dur),c.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);
  const s=c.createBufferSource(),g=c.createGain();s.buffer=b;g.gain.value=vol;s.connect(g).connect(c.destination);s.start(t);
}
const SFX={
  night(){tone(392,0,.9,{vol:.14,to:196});tone(196,.5,1.6,{vol:.12,to:98})},
  attack(){[0,.18,.36].forEach((t,i)=>tone(i%2?660:880,t,.16,{type:'square',vol:.06}));noise(.55,.3,.07)},
  shield(){tone(440,0,.18,{type:'triangle'});tone(660,.15,.35,{type:'triangle'})},
  win(){[523,659,784,1047].forEach((f,i)=>tone(f,i*.14,.4,{type:'triangle',vol:.16}))},
  lose(){[392,311,262,196].forEach((f,i)=>tone(f,i*.22,.45,{type:'sawtooth',vol:.05}))},
  end(){tone(880,0,.15,{type:'square',vol:.07});tone(880,.25,.15,{type:'square',vol:.07})}
};
root.CDH_SOM={
  play(n){if(!st.on||!SFX[n])return;try{if(ac())SFX[n]()}catch(e){}},
  set(on){st.on=!!on;if(on)try{ac()}catch(e){}},
  get on(){return st.on}
};
})(window);
