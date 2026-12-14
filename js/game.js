/* Lógica pura do jogo: sem DOM, usada pelo painel, pelo aluno e pelos testes.
   Nada aqui sai do navegador: não há servidor nem coleta de dados. */
(function(root){
'use strict';

const ROLES=['hacker','antivirus','detetive','usuario'];
const MIN=5,MAX=40;
const PIN_MOD=50; // só 1 em cada 50 PINs é válido: erro de digitação quase sempre é pego

/* FNV-1a + mistura final (murmur3 fmix32) para espalhar bem os bits */
function hash(s){let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function mix(h){h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return h>>>0}
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- Equilíbrio ---------- */
function suggestHackers(n){return n>=21?2:1}
function maxHackers(n){return n>=8?2:1}
/* A composição depende só do tamanho da turma (n) e do nº de hackers (h). */
function composition(n,h){
  n=clamp(Math.round(+n)||20,MIN,MAX);
  h=clamp(Math.round(+h)||1,1,maxHackers(n));
  const antivirus=n>=21?2:1;
  const detetive=n>=31?3:n>=12?2:1;
  return {n,hacker:h,antivirus,detetive,usuario:n-h-antivirus-detetive};
}

/* ---------- Código da partida: XYZ-N-H (ou XYZ-N-HP no modo PIN) ---------- */
function parse(code){
  const m=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'').match(/^([A-Z]{3})(\d{1,2})([12])(P?)$/);
  if(!m)return null;
  const p={k:m[1],n:+m[2],h:+m[3],pin:m[4]==='P'};
  if(p.n<MIN||p.n>MAX||p.h>maxHackers(p.n))return null;
  return p;
}
function format(p){return `${p.k}-${p.n}-${p.h}${p.pin?'P':''}`}
function newKey(rand=Math.random){const L='ABCDEFGHJKLMNPQRSTUVWXYZ';return Array.from({length:3},()=>L[Math.floor(rand()*L.length)]).join('')}

function roleList(n,h){
  const c=composition(n,h),arr=[];
  for(const r of ROLES)for(let i=0;i<c[r];i++)arr.push(r);
  return arr;
}
function shuffle(arr,r){for(let i=arr.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr}

/* Sorteio dos papéis. Modo normal: só depende do código (o aluno recalcula sozinho).
   Modo PIN: depende também de um segredo que fica apenas no computador do professor. */
function deal(p,secret){
  const seed=p.pin?`${p.k}${p.n}${p.h}P|${secret}`:`${p.k}${p.n}${p.h}`;
  return shuffle(roleList(p.n,p.h),rng(hash(seed)));
}

/* ---------- Modo PIN ----------
   O papel de cada aluno sai de (código, número, PIN). Sem o PIN certo, o número de um
   colega dá "PIN incorreto" ou um papel aleatório: não dá para descobrir nada. */
function pinHash(p,num,pin){return mix(hash(`${format(p)}|${num}|${pin}`))}
function readPin(p,num,pin){
  pin=String(pin||'').trim();
  if(!/^\d{4}$/.test(pin))return null;
  const h=pinHash(p,num,pin);
  if(h%PIN_MOD!==0)return null;
  return ROLES[Math.floor(h/PIN_MOD)%ROLES.length];
}
function makePins(p,roles,secret){
  const r=rng(hash('pins|'+secret));
  return roles.map((role,i)=>{
    for(let t=0;t<500000;t++){
      const pin=String(Math.floor(r()*10000)).padStart(4,'0');
      if(readPin(p,i+1,pin)===role)return pin;
    }
    throw new Error('Não achei PIN para o nº '+(i+1));
  });
}

/* Papel que o ALUNO vê. Devolve {role} ou {error}. */
function studentRole(code,num,pin){
  const p=parse(code);
  if(!p)return {error:'codigo'};
  num=+num;
  if(!Number.isInteger(num)||num<1||num>p.n)return {error:'numero',max:p.n};
  if(p.pin){const role=readPin(p,num,pin);return role?{role,p}:{error:'pin'}}
  return {role:deal(p)[num-1],p};
}

/* Código de liberação: o professor digita no computador do aluno quando
   duas pessoas precisam usar a mesma máquina. */
function unlockCode(code){const p=parse(code);return p?String(mix(hash('libera|'+format(p)))%10000).padStart(4,'0'):null}

/* ---------- Regras da partida ---------- */
const isHacker=r=>r==='hacker';
function alive(roles,out){return roles.map((_,i)=>i).filter(i=>!out.includes(i))}
function counts(roles,out){
  const a=alive(roles,out);const h=a.filter(i=>isHacker(roles[i])).length;
  return {alive:a.length,hackers:h,cidade:a.length-h};
}
/* 'cidade' quando não sobra hacker; 'hacker' quando hackers >= resto da cidade. */
function winner(roles,out){
  const c=counts(roles,out);
  if(c.hackers===0)return 'cidade';
  if(c.hackers>=c.cidade)return 'hacker';
  return null;
}
/* Resultado da noite: a vítima sai, a não ser que o antivírus tenha protegido ela.
   O antivírus só protege se ainda estiver conectado. */
function resolveNight(roles,out,victim,protect){
  const avAlive=alive(roles,out).some(i=>roles[i]==='antivirus');
  const saved=victim!=null&&avAlive&&protect===victim;
  return {victim,saved,out:victim!=null&&!saved?out.concat(victim):out.slice()};
}
/* Contagem de votos: {índice: votos}. Empate ou zero votos = ninguém sai. */
function tally(votes){
  let max=0,top=[];
  for(const [k,v] of Object.entries(votes)){if(v>max){max=v;top=[+k]}else if(v===max&&v>0)top.push(+k)}
  return {max,top,out:top.length===1?top[0]:null};
}
function pickAttack(total,used,rand=Math.random){
  let pool=[...Array(total).keys()].filter(i=>!used.includes(i));
  if(!pool.length)pool=[...Array(total).keys()];
  return pool[Math.floor(rand()*pool.length)];
}

const api={ROLES,MIN,MAX,hash,mix,rng,suggestHackers,maxHackers,composition,parse,format,newKey,roleList,deal,
  readPin,makePins,studentRole,unlockCode,alive,counts,winner,resolveNight,tally,pickAttack};
root.CDH=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
