/* Interface: painel do narrador e tela do aluno. */
(function(){
'use strict';
const {hash,rng,parse,deal}=window.CDH;
const $=s=>document.querySelector(s);
const ROLE={
 hacker:{n:'HACKER',c:'#e63946',m:'À noite, abra os olhos e aponte uma vítima. De dia, finja ser um usuário comum. Não seja descoberto!'},
 antivirus:{n:'ANTIVÍRUS',c:'#4fb3a9',m:'À noite, abra os olhos e aponte quem você quer proteger. Se o hacker atacar essa pessoa, o ataque falha.'},
 detetive:{n:'DETETIVE',c:'#c99a1b',m:'À noite, aponte um suspeito. O narrador balança a cabeça: sim, é o hacker, ou não. Use a pista com cuidado!'},
 usuario:{n:'USUÁRIO',c:'#3a4567',m:'Durma à noite. De dia, discuta com a turma, observe e vote em quem parece ser o hacker.'}
};
const ICON={
 hacker:'<path d="M20 70 Q48 10 76 70 Z" fill="#222"/><rect x="34" y="44" width="28" height="10" rx="3" fill="#e63946"/>',
 antivirus:'<path d="M48 10 L82 22 V48 Q82 74 48 86 Q14 74 14 48 V22 Z" fill="#4fb3a9"/><path d="M33 48 L44 59 L64 36" stroke="#fff" stroke-width="7" fill="none"/>',
 detetive:'<circle cx="42" cy="42" r="22" fill="none" stroke="#c99a1b" stroke-width="8"/><path d="M58 58 L80 80" stroke="#c99a1b" stroke-width="10" stroke-linecap="round"/>',
 usuario:'<circle cx="48" cy="32" r="16" fill="#3a4567"/><path d="M18 84 Q48 44 78 84 Z" fill="#3a4567"/>'
};
const ATKS=[
 {t:'RANSOMWARE',x:'Um ransomware sequestrou os arquivos de {v} e pediu um resgate para devolvê-los. Foi assim com o WannaCry, em 2017.',d:'Mantenha o sistema atualizado e faça backup dos arquivos.'},
 {t:'WORM',x:'Um worm se copiou sozinho pela rede e travou o computador de {v}, igual ao Worm Morris de 1988, que deixou milhares de máquinas lentas.',d:'Atualizações e firewall bloqueiam a porta que o worm usa.'},
 {t:'VÍRUS',x:'{v} colocou um pendrive achado no chão… e um vírus pulou para o computador. O vírus Brain, de 1986, viajava assim, em disquetes.',d:'Nunca use pendrives desconhecidos e tenha um antivírus ligado.'},
 {t:'PHISHING',x:'{v} recebeu uma mensagem de "PRÊMIO GRÁTIS", clicou no link e digitou a própria senha num site falso.',d:'Desconfie de urgência e prêmio; confira o endereço do site.'},
 {t:'SPYWARE',x:'Um spyware passou a noite espionando o celular de {v}, lendo mensagens sem ninguém perceber.',d:'Só instale apps da loja oficial e revise as permissões.'},
 {t:'TROJAN',x:'{v} baixou um "jogo pirata"… era um cavalo de Troia, que abriu a porta do computador para o hacker.',d:'Baixe programas só de fontes oficiais.'},
 {t:'WORM POR E-MAIL',x:'{v} abriu um anexo chamado "CARTA DE AMOR". O ILOVEYOU, de 2000, fez exatamente isso: se reenviava para todos os contatos.',d:'Não abra anexos inesperados, mesmo de conhecidos.'}
];
const SAY=['"A cidade digital vai dormir… todos fechem os olhos." → Hacker, acorde e aponte sua vítima. → Antivírus, acorde e aponte quem quer proteger. → Detetive, acorde e aponte um suspeito.',
'"A cidade acorda!" Leia o ataque sorteado com a vítima escolhida. Se o antivírus protegeu, o ataque falhou. Se não, a vítima está desconectada. Pergunte: que tipo de ataque foi esse?',
'A turma discute por 1 minuto e vota em um suspeito. O mais votado revela o papel. Se for o hacker, a cidade vence! Se não, volte para a noite.'];
/* skyline */
{let s='';let x=0;const r=rng(7);while(x<1200){const w=50+r()*70,h=60+r()*100;s+=`<rect x="${x}" y="${170-h}" width="${w}" height="${h}" fill="#070a12"/>`;for(let wy=170-h+12;wy<160;wy+=18)for(let wx=x+8;wx<x+w-10;wx+=16)if(r()<.3)s+=`<rect x="${wx}" y="${wy}" width="7" height="9" fill="${r()<.15?'#e63946':'#f2c14e'}" opacity=".85"/>`;x+=w+4}$('#sky').innerHTML=s}

$('#goProf').onclick=()=>{$('#prof').classList.remove('hide');$('#aluno').classList.add('hide');$('#prof').scrollIntoView({behavior:'smooth'})};
$('#goAluno').onclick=()=>{$('#aluno').classList.remove('hide');$('#prof').classList.add('hide');$('#aluno').scrollIntoView({behavior:'smooth'})};

let game=null,out=new Set();
function renderRoles(){if(!game)return;$('#roles').innerHTML=game.r.map((ro,i)=>`<div class="rc r-${ro}${out.has(i)?' out':''}" data-i="${i}"><b>${i+1}</b><span>${ROLE[ro].n}</span></div>`).join('')}
$('#gerar').onclick=()=>{let n=Math.max(5,Math.min(40,+$('#nJog').value||20));const h=+$('#nHack').value;const L='ABCDEFGHJKLMNPQRSTUVWXYZ';const k=Array.from({length:3},()=>L[Math.floor(Math.random()*L.length)]).join('');
 const code=`${k}-${n}-${h}`;game={code,r:deal({k,n,h})};out=new Set();$('#codeTxt').textContent=code;$('#nTxt').textContent=n;$('#codeBox').classList.remove('hide');renderRoles()};
$('#roles').onclick=e=>{const c=e.target.closest('.rc');if(!c)return;const i=+c.dataset.i;out.has(i)?out.delete(i):out.add(i);renderRoles()};
$('#toggleR').onclick=()=>{const b=$('#roles').classList.toggle('blur');$('#toggleR').textContent=b?'Mostrar papéis':'Esconder papéis'};
document.querySelectorAll('.steps .btn').forEach(b=>b.onclick=()=>{document.querySelectorAll('.steps .btn').forEach(x=>x.classList.remove('on'));b.classList.add('on');$('#say').textContent=SAY[+b.dataset.s]});
let last=-1;
$('#sortAtk').onclick=()=>{let i;do{i=Math.floor(Math.random()*ATKS.length)}while(i===last&&ATKS.length>1);last=i;const a=ATKS[i];const box=$('#atk');box.innerHTML='';const t=document.createElement('span');t.className='type';t.textContent=a.t;const p=document.createElement('div');p.textContent=a.x.replace('{v}','a vítima');const d=document.createElement('div');d.className='tip';d.textContent='Como evitar: '+a.d;box.append(t,p,d)};

$('#ver').onclick=()=>{const p=parse($('#aCode').value),num=+$('#aNum').value;$('#err').textContent='';
 if(!p){$('#err').textContent='Código inválido. Confira com o professor (ex.: KXP-20-1).';return}
 if(!num||num<1||num>p.n){$('#err').textContent=`Digite um número de 1 a ${p.n}.`;return}
 const ro=deal(p)[num-1],R=ROLE[ro];
 $('#front').innerHTML=`<svg viewBox="0 0 96 96">${ICON[ro]}</svg><div class="who" style="color:${R.c}">${R.n}</div><div class="mis">${R.m}</div>`;
 $('#cardWrap').classList.remove('hide');$('#form').classList.add('hide');$('#ver').classList.add('hide')};
const sec=$('#secret');const on=e=>{e.preventDefault();sec.classList.add('show')},off=()=>sec.classList.remove('show');
sec.addEventListener('pointerdown',on);['pointerup','pointerleave','pointercancel'].forEach(ev=>sec.addEventListener(ev,off));
sec.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')on(e)});sec.addEventListener('keyup',off);sec.tabIndex=0;})();
