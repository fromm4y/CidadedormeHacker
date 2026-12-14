/* Lógica pura do jogo: sem DOM, usada pelo painel, pelo aluno e pelos testes. */
(function(root){
'use strict';
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function parse(code){const m=code.toUpperCase().replace(/[^A-Z0-9]/g,'').match(/^([A-Z]{3})(\d{1,2})([12])$/);return m?{k:m[1],n:+m[2],h:+m[3]}:null}
function deal(p){const arr=[];for(let i=0;i<p.h;i++)arr.push('hacker');arr.push('antivirus','detetive');while(arr.length<p.n)arr.push('usuario');const r=rng(hash(p.k+p.n+p.h));for(let i=arr.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr}


const api={hash,rng,parse,deal};
root.CDH=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
