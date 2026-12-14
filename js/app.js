/* Interface: painel do narrador e tela do aluno.
   Tudo roda no navegador. A partida do professor fica salva só neste computador
   (localStorage), para sobreviver a um recarregar de página. */
(function(){
'use strict';
const G=window.CDH,{ROLE,ICON,ATTACKS}=window.CDH_DATA;
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={
  get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  del(k){try{localStorage.removeItem(k)}catch(e){}}
};
const KEY='cdh-partida',LOCKS='cdh-travas';
const pl=(n,s,p)=>n===1?s:p;
const num=i=>'nº '+(i+1);

let toastT;
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600)}

/* ---------- Telas ---------- */
const VIEWS=['v-home','v-setup','v-game','v-end','v-aluno'];
function show(id){
  VIEWS.forEach(v=>$('#'+v).classList.toggle('hide',v!==id));
  document.body.classList.toggle('is-prof',['v-setup','v-game','v-end'].includes(id));
  window.scrollTo(0,0);$('#main').focus({preventScroll:true});
}

/* Skyline decorativo */
{let s='',x=0;const r=G.rng(7);while(x<1200){const w=50+r()*70,h=60+r()*100;s+=`<rect x="${x|0}" y="${(170-h)|0}" width="${w|0}" height="${h|0}" fill="#070a12"/>`;for(let wy=170-h+12;wy<160;wy+=18)for(let wx=x+8;wx<x+w-10;wx+=16)if(r()<.3)s+=`<rect x="${wx|0}" y="${wy|0}" width="7" height="9" fill="${r()<.15?'#e63946':'#f2c14e'}" opacity=".85"/>`;x+=w+4}$('#sky').innerHTML=s}

$('#home').onclick=()=>{stopTimer();show('v-home')};
$('#goAluno').onclick=()=>{show('v-aluno');resetAluno();$('#aCode').focus()};
$('#goProf').onclick=()=>{
  const saved=store.get(KEY,null);
  if(saved&&saved.v===2){S=saved;openGame(true)}else{show('v-setup');updCompo();$('#nJog').focus()}
};

/* =====================================================================
   PROFESSOR: CRIAR PARTIDA
   ===================================================================== */
const ROLE_DOT={hacker:'#e63946',antivirus:'#4fb3a9',detetive:'#f2c14e',usuario:'#aab3c5'};
let hackTouched=false;
const nJog=()=>Math.max(G.MIN,Math.min(G.MAX,Math.round(+$('#nJog').value)||25));
function updCompo(){
  const n=nJog(),sel=$('#nHack'),max=G.maxHackers(n);
  sel.options[1].disabled=max<2;
  if(!hackTouched||+sel.value>max)sel.value=String(G.suggestHackers(n));
  const c=G.composition(n,+sel.value);
  const lab={hacker:['hacker','hackers'],antivirus:['antivírus','antivírus'],detetive:['detetive','detetives'],usuario:['usuário','usuários']};
  $('#compo').innerHTML=G.ROLES.map(r=>`<span class="chip"><i style="background:${ROLE_DOT[r]}" aria-hidden="true"></i>${c[r]} ${pl(c[r],...lab[r])}</span>`).join('')+
    `<span class="sug">Sugestão para ${n} alunos: ${G.suggestHackers(n)} ${pl(G.suggestHackers(n),'hacker','hackers')}.${max<2?' Com menos de 8 alunos, só 1 hacker.':''}</span>`;
}
$('#nJog').addEventListener('input',updCompo);
$('#nHack').addEventListener('change',()=>{hackTouched=true;updCompo()});

function randomSecret(){const a=new Uint32Array(4);crypto.getRandomValues(a);return Array.from(a,x=>x.toString(36)).join('')}
const secs=(id,d,min,max)=>Math.max(min,Math.min(max,Math.round(+$(id).value)||d));

$('#setupForm').addEventListener('submit',e=>{
  e.preventDefault();
  const n=nJog(),h=G.composition(n,+$('#nHack').value).hacker,pin=$('#usePin').checked;
  const p={k:G.newKey(),n,h,pin},secret=pin?randomSecret():'';
  const roles=G.deal(p,secret);
  S={v:2,code:G.format(p),p,secret,roles,pins:pin?G.makePins(p,roles,secret):null,
     out:[],round:1,phase:'lobby',nightStep:0,night:{},votes:{},voteStack:[],lastVote:null,
     log:[],votesLog:[],used:[],winner:null,ended:false,
     times:{night:secs('#tNight',60,10,600),day:secs('#tDay',120,10,900),vote:secs('#tVote',60,10,600)},
     showRoles:false,fix:false};
  openGame(false);
});

/* =====================================================================
   PROFESSOR: PAINEL
   ===================================================================== */
let S=null;
function save(){store.set(KEY,S)}
function openGame(restored){
  show(S.phase==='end'?'v-end':'v-game');
  enterPhase(S.phase,true);
  if(restored)toast('Partida '+S.code+' restaurada.');
}
function aliveIdx(){return G.alive(S.roles,S.out)}
function aliveRole(r){return aliveIdx().some(i=>S.roles[i]===r)}
function comp(){return G.composition(S.p.n,S.p.h)}

function enterPhase(ph,restoring){
  S.phase=ph;save();
  const t={night:S.times.night,day:S.times.day,vote:S.times.vote}[ph];
  if(t){if(!restoring||!T.total){setTimer(t);startTimer()}}else{stopTimer();setTimer(0)}
  if(!restoring)sfxFor(ph);
  if(ph==='end'){$('#toast').classList.remove('on');show('v-end');renderEnd();return}
  render();
}

const say=(lbl,lines,tip)=>`<span class="lbl">${lbl}</span>${lines.map(l=>`<q>${l}</q>`).join(' ')}${tip?`<span class="tip">${tip}</span>`:''}`;
const btn=(id,txt,cls='')=>`<button class="btn ${cls}" id="${id}" type="button">${txt}</button>`;

function render(){
  if(!S)return;
  const c=comp(),a=aliveIdx();
  $('#sCode').textContent=S.code;
  $('#sRound').textContent=S.round;
  $('#sAlive').textContent=`${a.length}/${S.p.n}`;
  const ph={voteResult:'vote'}[S.phase]||S.phase;
  document.querySelectorAll('#phases li').forEach(li=>{const on=li.dataset.p===ph;li.classList.toggle('on',on);on?li.setAttribute('aria-current','step'):li.removeAttribute('aria-current')});
  $('#slipsBtn').classList.toggle('hide',!S.p.pin);
  $('#showRoles').setAttribute('aria-pressed',S.showRoles);
  $('#fixBtn').setAttribute('aria-pressed',S.fix);

  let sayH='',act='';
  const H=pl(c.hacker,'Hacker','Hackers'),AV=pl(c.antivirus,'Antivírus','Antivírus'),D=pl(c.detetive,'Detetive','Detetives');
  const acordem=n=>pl(n,'acorde','acordem'),durmam=n=>pl(n,'durma','durmam');

  if(S.phase==='lobby'){
    sayH=say('Fale para a turma',[`Abram o site, toquem em “Sou aluno(a)” e digitem o código ${S.code} e o seu número da chamada.${S.p.pin?' Depois, o PIN da tirinha que vocês receberam.':''}`],
      'Para ver o papel, é só segurar o cartão. Ninguém mostra a tela para ninguém!');
    act=`<p class="bigcode" aria-label="Código ${S.code.split('').join(' ')}">${S.code}</p>`+
      (S.p.pin?btn('slips2','Imprimir tirinhas com PIN'):'')+
      btn('startNight','Todo mundo viu o papel? Começar a 1ª noite 🌙','gold big');
  }
  else if(S.phase==='night'){
    const st=S.nightStep;
    if(st===0){
      sayH=say('Noite · passo 1 de 3 · fale devagar',['Cidade, durmam. Todo mundo de olhos fechados e cabeça baixa.',`${H}, ${acordem(c.hacker)}… ${c.hacker>1?'escolham juntos':'escolha'} quem vai ser atacado e ${pl(c.hacker,'aponte','apontem')}.`],
        'Toque na grade o número apontado. A tela não mostra qual foi, porque os outros papéis vão acordar depois.');
      act=`<p class="note">👉 Toque na <b>vítima</b> na grade de jogadores.</p>`;
    }else if(st===1){
      const ok=aliveRole('antivirus');
      sayH=say('Noite · passo 2 de 3',[`${H}, ${durmam(c.hacker)}.`,`${AV}, ${acordem(c.antivirus)}… ${pl(c.antivirus,'escolha','escolham')} alguém para proteger esta noite.`],
        ok?'Toque no número que o antivírus apontou.':'Todos os antivírus foram desconectados. Chame assim mesmo, espere uns segundos (ninguém pode perceber) e toque em Continuar.');
      act=(ok?`<p class="note">👉 Toque em quem foi <b>protegido</b>.</p>`:btn('skipStep','Continuar','gold'))+btn('backStep','↩ Voltar um passo','ghost sm');
    }else if(st===2){
      const ok=aliveRole('detetive');
      sayH=say('Noite · passo 3 de 3',[`${AV}, ${durmam(c.antivirus)}.`,`${D}, ${acordem(c.detetive)}… ${pl(c.detetive,'aponte','apontem')} um suspeito.`],
        ok?'Toque no número que o detetive apontou para ver a resposta.':'Todos os detetives foram desconectados. Chame assim mesmo, espere uns segundos e toque em Continuar.');
      act=(ok?`<p class="note">👉 Toque no <b>suspeito</b>.</p>`:btn('skipStep','Continuar','gold'))+btn('backStep','↩ Voltar um passo','ghost sm');
    }else{
      const s=S.night.suspect;
      if(s!=null){
        const yes=S.roles[s]==='hacker';
        sayH=say('Noite · resposta para o detetive',['Responda balançando a cabeça (ou deixe o detetive olhar a tela).',`${D}, ${durmam(c.detetive)}.`]);
        act=`<div class="answer ${yes?'yes':'no'}" role="status">${yes?'👍 SIM: o '+num(s)+' é hacker':'👎 NÃO: o '+num(s)+' não é hacker'}</div>`;
      }else{sayH=say('Noite',[`${D}, ${durmam(c.detetive)}.`])}
      act+=btn('dawn','☀️ Amanhecer: cidade, acordem!','gold big')+btn('backStep','↩ Voltar um passo','ghost sm');
    }
  }
  else if(S.phase==='day'){
    const L=S.log[S.log.length-1];
    sayH=say('Dia · leia o ataque em voz alta',['Cidade, acordem! Esta noite aconteceu um ataque…'],
      'Depois pergunte: que tipo de ataque foi esse? Como dava para evitar? Quem está agindo estranho? Discutam até o fim do cronômetro.');
    act=L.saved
      ?`<div class="result good" role="status">🛡️ O antivírus bloqueou o ataque! O ${num(L.victim)} continua conectado.</div>`
      :`<div class="result bad" role="status">💀 O ${num(L.victim)} foi desconectado. Papel: <b>${ROLE[L.role].n}</b>.</div>`;
    if(!S.winner)act+=btn('toVote','Ir para a votação 🗳️','gold big')+btn('reroll','Sortear outro ataque','ghost sm');
  }
  else if(S.phase==='vote'){
    const tot=Object.values(S.votes).reduce((x,y)=>x+y,0);
    sayH=say('Votação',['Hora de votar! Vou falar os números: levante a mão quando chegar no seu suspeito. Cada pessoa conectada vota uma vez.'],
      'Toque no número para somar 1 voto. Desconectados não votam. Empate: ninguém sai.');
    act=`<p class="note" aria-live="polite">Votos contados: <b>${tot}</b> de ${a.length} pessoas conectadas.</p>`+
      btn('closeVote','Encerrar votação','gold big')+btn('undoVote','Desfazer último voto','ghost sm')+btn('zeroVote','Zerar votos','ghost sm');
  }
  else if(S.phase==='voteResult'){
    const V=S.lastVote;
    sayH=say('Resultado da votação',[V.out!=null?`O ${num(V.out)} foi desconectado com ${V.max} ${pl(V.max,'voto','votos')}.`:V.tie?'Empate! Ninguém foi desconectado nesta rodada.':'Ninguém recebeu votos. Ninguém sai nesta rodada.']);
    act=V.out!=null
      ?`<div class="result ${V.role==='hacker'?'good':'bad'}" role="status">${V.role==='hacker'?'🎯 Acertaram! O '+num(V.out)+' era <b>HACKER</b>.':'😬 O '+num(V.out)+' era <b>'+ROLE[V.role].n+'</b>. O hacker continua solto…'}</div>`
      :`<div class="result neutral" role="status">⚖️ Ninguém saiu.</div>`;
    if(!S.winner)act+=btn('nextNight',`🌙 Começar a noite ${S.round+1}`,'gold big');
  }
  if(S.winner)act=act+btn('seeWin','🏁 Fim de jogo! Ver quem venceu','main big');

  $('#say').innerHTML=sayH;
  $('#act').innerHTML=act;
  renderAttack();
  renderGrid();
}

/* Ficha do ataque */
function attackHTML(L,full=true){
  const A=ATTACKS[L.a];
  const txt=esc(A.noite).replaceAll('{v}',`<b class="vn">${num(L.victim)}</b>`);
  return `<span class="type">${esc(A.tipo)}</span><h4>${esc(A.nome)}${A.ano?' ('+A.ano+')':''}</h4>
    <p>${L.saved?'O hacker tentou: '+txt+' <b>Mas o antivírus bloqueou!</b>':txt}</p>
    ${full?`<p class="case"><b>Caso real:</b> ${esc(A.caso)}</p>`:''}
    <p class="avoid"><b>Como evitar:</b> ${esc(A.evitar)}</p>`;
}
function renderAttack(){
  const box=$('#atk'),on=S.phase==='day'&&S.log.length;
  box.classList.toggle('hide',!on);
  if(on)box.innerHTML=attackHTML(S.log[S.log.length-1]);
}

/* Grade de jogadores */
function gridMode(){
  if(S.fix)return 'fix';
  if(S.phase==='night'&&S.nightStep<3){
    if(S.nightStep===1&&!aliveRole('antivirus'))return 'none';
    if(S.nightStep===2&&!aliveRole('detetive'))return 'none';
    return 'pick';
  }
  if(S.phase==='vote')return 'vote';
  return 'none';
}
function renderGrid(){
  const mode=gridMode(),t=mode==='vote'?G.tally(S.votes):null;
  const hint={fix:'Modo correção: toque num número para marcar ou desmarcar como desconectado.',pick:'Toque no número apontado.',vote:'Toque para somar 1 voto.',none:'Os papéis ficam escondidos até a pessoa ser desconectada.'}[mode];
  $('#gridHint').textContent=hint;
  const g=$('#grid');g.className='grid'+(mode==='pick'?' pick':'');
  g.innerHTML=S.roles.map((r,i)=>{
    const out=S.out.includes(i),v=S.votes[i]||0;
    const dis=mode==='none'||(mode!=='fix'&&out);
    const sub=out?'fora · '+ROLE[r].n:(S.showRoles?ROLE[r].n:'');
    const cls=['pl'];if(out||S.showRoles)cls.push('r-'+r);if(out)cls.push('out');if(t&&v&&t.top.includes(i))cls.push('lead');
    const label=`Número ${i+1}, ${out?'desconectado, era '+ROLE[r].n.toLowerCase():'conectado'}${mode==='vote'&&!out?`, ${v} ${pl(v,'voto','votos')}`:''}`;
    return `<button type="button" class="${cls.join(' ')}" data-i="${i}" ${dis?'disabled':''} aria-label="${label}"><b>${i+1}</b><small class="${S.showRoles&&!out?'r':''}">${sub}</small>${mode==='vote'&&v?`<span class="votes" aria-hidden="true">${v}</span>`:''}</button>`;
  }).join('');
}
$('#grid').addEventListener('click',e=>{
  const b=e.target.closest('.pl');if(!b||b.disabled)return;
  const i=+b.dataset.i,mode=gridMode();
  if(mode==='fix'){
    S.out=S.out.includes(i)?S.out.filter(x=>x!==i):S.out.concat(i);
    S.winner=G.winner(S.roles,S.out);
  }else if(mode==='pick'){
    const f=['victim','protect','suspect'][S.nightStep];
    S.night[f]=i;S.nightStep++;
    toast(['Vítima registrada ✓','Proteção registrada ✓','Suspeito registrado ✓'][S.nightStep-1]);
  }else if(mode==='vote'){
    S.votes[i]=(S.votes[i]||0)+1;S.voteStack.push(i);
  }
  save();render();
  if(mode==='vote'||mode==='fix'){const nb=$(`.pl[data-i="${i}"]`);nb&&nb.focus()}
});

/* Ações contextuais */
$('#act').addEventListener('click',e=>{
  const id=e.target.closest('button')?.id;if(!id)return;
  const go={
    startNight(){S.nightStep=0;S.night={};enterPhase('night')},
    slips2:printSlips,
    skipStep(){S.nightStep++;save();render()},
    backStep(){S.nightStep=Math.max(0,S.nightStep-1);const f=['victim','protect','suspect'][S.nightStep];delete S.night[f];save();render()},
    dawn,
    toVote(){S.votes={};S.voteStack=[];enterPhase('vote')},
    reroll(){const L=S.log[S.log.length-1];const i=G.pickAttack(ATTACKS.length,S.used);S.used.push(i);L.a=i;save();render();sfx('attack')},
    undoVote(){const i=S.voteStack.pop();if(i!=null){S.votes[i]--;if(!S.votes[i])delete S.votes[i]}save();render()},
    zeroVote(){S.votes={};S.voteStack=[];save();render()},
    closeVote,
    nextNight(){S.round++;S.nightStep=0;S.night={};S.votes={};S.voteStack=[];enterPhase('night')},
    seeWin(){S.prev=S.phase;enterPhase('end')}
  }[id];
  if(go){go();const f=$('#act .btn.gold,#act .btn.main');if(f&&id!=='undoVote'&&id!=='zeroVote')f.focus()}
});

function dawn(){
  const n=S.night;
  if(n.victim==null){toast('Toque na vítima primeiro.');return}
  const r=G.resolveNight(S.roles,S.out,n.victim,n.protect);
  const a=G.pickAttack(ATTACKS.length,S.used);S.used.push(a);
  S.log.push({round:S.round,a,victim:n.victim,saved:r.saved,role:r.saved?null:S.roles[n.victim]});
  S.out=r.out;S.winner=G.winner(S.roles,S.out);
  enterPhase('day');
}
function closeVote(){
  const t=G.tally(S.votes);
  S.lastVote={out:t.out,max:t.max,tie:t.top.length>1,role:t.out!=null?S.roles[t.out]:null};
  if(t.out!=null)S.out=S.out.concat(t.out);
  S.votesLog.push({round:S.round,...S.lastVote});
  S.winner=G.winner(S.roles,S.out);
  enterPhase('voteResult');
}

$('#showRoles').onclick=()=>{S.showRoles=!S.showRoles;save();render();if(S.showRoles)toast('Cuidado: se a TV estiver ligada, a turma está vendo!')};
$('#fixBtn').onclick=()=>{S.fix=!S.fix;save();render()};
$('#novaBtn').onclick=$('#novaBtn2').onclick=()=>{
  if(S&&!S.ended&&S.phase!=='end'&&!confirm('Começar uma nova partida? A partida atual será apagada deste computador.'))return;
  store.del(KEY);S=null;stopTimer();show('v-setup');updCompo();
};
$('#recapBtn').onclick=()=>{if(confirm('Encerrar a partida agora e mostrar o recap?')){S.ended=true;S.prev=S.phase;enterPhase('end')}};
$('#backGame').onclick=()=>{S.ended=false;show('v-game');enterPhase(S.prev||'lobby',true)};

/* Código de liberação: só aparece enquanto o botão está pressionado */
{const b=$('#unlockBtn');
 const on=e=>{if(!S)return;e.preventDefault();b.dataset.code=G.unlockCode(S.code);b.classList.add('show')},off=()=>b.classList.remove('show');
 b.addEventListener('pointerdown',on);['pointerup','pointerleave','pointercancel','blur'].forEach(ev=>b.addEventListener(ev,off));
 b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')on(e)});b.addEventListener('keyup',off);
 b.addEventListener('contextmenu',e=>e.preventDefault());}

/* Tirinhas com PIN para imprimir e recortar */
function printSlips(){
  if(!S||!S.pins)return;
  $('#printArea').innerHTML=`<div class="slips">${S.pins.map((p,i)=>`<div class="slip"><span>Cidade Dorme Hacker · código <b>${S.code}</b></span><span>Nº <b>${i+1}</b></span><span>PIN <b>${p}</b></span></div>`).join('')}</div>`;
  doPrint('slips');
}
$('#slipsBtn').onclick=printSlips;
function doPrint(kind){document.body.dataset.print=kind;window.print()}
window.addEventListener('afterprint',()=>{delete document.body.dataset.print});

/* ---------- Fim de jogo ---------- */
function renderEnd(){
  const w=S.winner,c=comp(),box=$('#winBox');
  box.className='win '+(w||'neutral');
  $('#endT').textContent=w==='cidade'?'🏙️ A cidade venceu!':w==='hacker'?(c.hacker>1?'💻 Os hackers venceram!':'💻 O hacker venceu!'):'Partida encerrada';
  $('#endSub').textContent=w==='cidade'?`Todos os hackers foram desconectados em ${S.round} ${pl(S.round,'rodada','rodadas')}.`
    :w==='hacker'?(c.hacker>1?'Os hackers ficaram em igualdade com o resto da cidade. Não sobrou quem impedisse.':'O hacker ficou em igualdade com o resto da cidade. Não sobrou quem impedisse.'):'A partida foi encerrada antes de alguém vencer.';
  renderRecap();
}
function renderRecap(){
  const c=comp();
  const atk=S.log.map(L=>`<li class="rc-item"><p class="rc-meta">Noite ${L.round} · ${L.saved?'🛡️ bloqueado pelo antivírus':'💀 '+num(L.victim)+' desconectado'}</p><div class="attack">${attackHTML(L)}</div></li>`).join('');
  const tipos=[...new Set(S.log.map(L=>ATTACKS[L.a].tipo))];
  const votos=S.votesLog.map(V=>`<li>Rodada ${V.round}: ${V.out!=null?`${num(V.out)} votado para fora (era ${ROLE[V.role].n.toLowerCase()})`:V.tie?'empate, ninguém saiu':'ninguém recebeu votos'}</li>`).join('');
  const papeis=S.roles.map((r,i)=>`<li class="r-${r}"><b>${i+1}</b> ${ROLE[r].n}</li>`).join('');
  $('#recap').innerHTML=`
    <h3>Ataques desta partida</h3>
    ${atk?`<ol class="rc-list">${atk}</ol>`:'<p class="small">Nenhuma noite foi jogada, então não houve ataques.</p>'}
    ${tipos.length?`<div class="card rc-box"><h3>Para fechar a aula</h3>
      <p>Tipos de ataque que apareceram: <b>${tipos.map(esc).join(', ')}</b>.</p>
      <ol class="rc-q">
        <li>Qual desses ataques dependeu mais de <b>enganar uma pessoa</b> do que de uma falha técnica?</li>
        <li>Qual dica de proteção você consegue aplicar <b>ainda hoje</b> no seu celular ou computador?</li>
        <li>O hacker do jogo fingia ser um usuário comum. Onde isso acontece na vida real?</li>
      </ol></div>`:''}
    ${votos?`<h3>Votações</h3><ul class="rc-votes">${votos}</ul>`:''}
    <h3>Papéis da partida <span class="small">(${c.hacker} ${pl(c.hacker,'hacker','hackers')} · ${c.antivirus} antivírus · ${c.detetive} ${pl(c.detetive,'detetive','detetives')})</span></h3>
    <ul class="rc-roles">${papeis}</ul>`;
}
$('#printRecap').onclick=()=>{
  $('#printArea').innerHTML=`<h1>Cidade Dorme Hacker · recap da partida ${esc(S.code)}</h1><h2>${esc($('#endT').textContent)}</h2>${$('#recap').innerHTML}`;
  doPrint('recap');
};

/* ---------- Cronômetro ---------- */
const T={left:0,total:0,run:false,end:0,id:null};
function setTimer(sec){clearInterval(T.id);T.total=sec;T.left=sec*1000;T.run=false;drawTimer()}
function startTimer(){if(T.left<=0)return;T.run=true;T.end=Date.now()+T.left;clearInterval(T.id);T.id=setInterval(tick,250);drawTimer()}
function stopTimer(){if(T.run)T.left=Math.max(0,T.end-Date.now());T.run=false;clearInterval(T.id);drawTimer()}
function tick(){T.left=Math.max(0,T.end-Date.now());if(T.left<=0){T.run=false;clearInterval(T.id);toast('⏰ Tempo esgotado!');sfx('end')}drawTimer()}
function drawTimer(){
  const s=Math.ceil(T.left/1000);
  $('#tTxt').textContent=T.total?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:'—';
  $('.timer').classList.toggle('done',T.total>0&&T.left<=0);
  const p=$('#tPlay');p.textContent=T.run?'❚❚':'▶';p.setAttribute('aria-label',T.run?'Pausar cronômetro':'Iniciar cronômetro');p.disabled=!T.total;
  $('#tAdd').disabled=$('#tReset').disabled=!T.total;
  $('#tLabel').textContent={night:'Noite',day:'Dia',vote:'Votação'}[S&&S.phase]||'Tempo';
}
$('#tPlay').onclick=()=>T.run?stopTimer():startTimer();
$('#tAdd').onclick=()=>{if(T.run)T.end+=30000;else T.left+=30000;T.total+=30;drawTimer()};
$('#tReset').onclick=()=>{setTimer(T.total);startTimer()};

/* ---------- Modo projetor e tela cheia ---------- */
function setProj(on){document.body.classList.toggle('proj',on);const b=$('#projBtn');b.setAttribute('aria-pressed',on);b.querySelector('.lbl').textContent=on?'Modo projetor ligado':'Modo projetor';store.set('cdh-projetor',on)}
setProj(store.get('cdh-projetor',false));
$('#projBtn').onclick=()=>setProj(!document.body.classList.contains('proj'));
{const fs=$('#fsBtn'),de=document.documentElement;
 if(!de.requestFullscreen)fs.classList.add('hide');
 fs.onclick=()=>document.fullscreenElement?document.exitFullscreen():de.requestFullscreen().catch(()=>toast('Este navegador não deixou entrar em tela cheia. Tente a tecla F11.'));
 document.addEventListener('fullscreenchange',()=>{fs.querySelector('.lbl').textContent=document.fullscreenElement?'Sair da tela cheia':'Tela cheia'});}

/* ---------- Sons: desligados por padrão ---------- */
const SOM=window.CDH_SOM;
function sfx(n){SOM.play(n)}
function sfxFor(ph){
  if(ph==='night')sfx('night');
  else if(ph==='day'){const L=S.log[S.log.length-1];sfx(L&&L.saved?'shield':'attack')}
  else if(ph==='end')sfx(S.winner==='hacker'?'lose':S.winner?'win':'');
}
function setSom(on){SOM.set(on);const b=$('#somBtn');b.setAttribute('aria-pressed',on);b.firstElementChild.textContent=on?'🔊':'🔇';b.querySelector('.lbl').textContent=on?'Som ligado':'Som desligado';store.set('cdh-som',on)}
setSom(store.get('cdh-som',false)===true);
$('#somBtn').onclick=()=>{setSom(!SOM.on);if(SOM.on)sfx('shield')};

/* =====================================================================
   ALUNO
   ===================================================================== */
function resetAluno(){
  $('#alunoForm').classList.remove('hide');$('#cardWrap').classList.add('hide');
  $('#aNum').value='';$('#aPin').value='';$('#aUnlock').value='';$('#aErr').textContent='';
  $('#lockWrap').classList.add('hide');$('#front').innerHTML='';updPin();
}
function updPin(){const p=G.parse($('#aCode').value);$('#pinWrap').classList.toggle('hide',!(p&&p.pin))}
$('#aCode').addEventListener('input',updPin);
function fail(msg,field){$('#aErr').textContent=msg;$(field).setAttribute('aria-invalid','true');$(field).focus()}

$('#alunoForm').addEventListener('submit',e=>{
  e.preventDefault();
  ['#aCode','#aNum','#aPin'].forEach(f=>$(f).removeAttribute('aria-invalid'));$('#aErr').textContent='';
  const code=$('#aCode').value,n=+$('#aNum').value;
  const r=G.studentRole(code,n,$('#aPin').value);
  if(r.error==='codigo')return fail('Código inválido. Confira com o professor (ex.: KXP-25-2).','#aCode');
  if(r.error==='numero')return fail(`Digite um número de 1 a ${r.max}.`,'#aNum');
  if(r.error==='pin')return fail('PIN incorreto. Confira a sua tirinha.','#aPin');
  /* Trava: no modo normal, cada computador revela só 1 número por partida */
  if(!r.p.pin){
    const key=G.format(r.p),locks=store.get(LOCKS,{});
    if(locks[key]&&locks[key]!==n){
      const typed=$('#aUnlock').value.trim();
      if(!typed||typed!==G.unlockCode(key)){
        $('#lockWrap').classList.remove('hide');
        return fail(typed?'Código de liberação incorreto.':`Este computador já mostrou o papel do nº ${locks[key]} nesta partida. Cada computador revela só 1 número. Se vocês dividem o computador, chame o professor.`,typed?'#aUnlock':'#aNum');
      }
    }
    delete locks[key];locks[key]=n;
    const keys=Object.keys(locks);keys.slice(0,Math.max(0,keys.length-20)).forEach(k=>delete locks[k]);
    store.set(LOCKS,locks);
  }
  showCard(r.role,G.format(r.p),n);
});

function showCard(role,code,n){
  const R=ROLE[role];
  $('#whoAmI').innerHTML=`Partida <b>${esc(code)}</b> · Nº <b>${n}</b>`;
  $('#front').innerHTML=`<span class="band" style="background:${R.c}">${R.time}</span>
    <span class="body"><svg viewBox="0 0 96 96" style="color:${R.c}" aria-hidden="true">${ICON[role]}</svg>
    <span class="role" style="color:${R.c}">${R.n}</span><span class="mis">${R.m}</span><span class="w">${R.w}</span></span>`;
  $('#alunoForm').classList.add('hide');$('#lockWrap').classList.add('hide');$('#cardWrap').classList.remove('hide');
  $('#secret').focus();
}

/* Cartão: aparece só enquanto pressionado */
{const sec=$('#secret'),front=$('#front');let peekT;
 const on=e=>{if(e)e.preventDefault();sec.classList.add('show');front.setAttribute('aria-hidden','false')};
 const off=()=>{clearTimeout(peekT);sec.classList.remove('show');front.setAttribute('aria-hidden','true');$('#peek5').textContent='Mostrar por 5 segundos'};
 sec.addEventListener('pointerdown',on);['pointerup','pointerleave','pointercancel','blur'].forEach(ev=>sec.addEventListener(ev,off));
 sec.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')on(e)});sec.addEventListener('keyup',off);
 sec.addEventListener('contextmenu',e=>e.preventDefault());
 $('#peek5').onclick=()=>{on();$('#peek5').textContent='Mostrando…';peekT=setTimeout(off,5000)};
 $('#sair').onclick=()=>{off();resetAluno();toast('Papel escondido. Até a próxima!');$('#aNum').focus()};}

})();
