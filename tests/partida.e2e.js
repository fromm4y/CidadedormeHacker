/* Teste de ponta a ponta com Playwright: simula uma aula inteira.
   Rode com:  node --test tests/partida.e2e.js
   (precisa do pacote playwright com o Chromium instalado; o site é servido
   por um servidor estático embutido neste arquivo, sem dependências extras)
   Screenshots vão para docs/screenshots/. */
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const ROOT=path.join(__dirname,'..');
const SHOTS=path.join(ROOT,'docs','screenshots');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml'};
const NOMES={hacker:'HACKER',antivirus:'ANTIVÍRUS',detetive:'DETETIVE',usuario:'USUÁRIO'};
const PROJ={viewport:{width:1366,height:768},deviceScaleFactor:2};
const CEL={viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true};

let server,base,browser;
test.before(async()=>{
  server=http.createServer((req,res)=>{
    let f=decodeURIComponent(new URL(req.url,'http://x').pathname);if(f.endsWith('/'))f+='index.html';
    const file=path.join(ROOT,path.normalize(f));
    if(!file.startsWith(ROOT)||!fs.existsSync(file)){res.writeHead(404);return res.end()}
    res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  base=`http://127.0.0.1:${server.address().port}/`;
  browser=await chromium.launch();
  fs.mkdirSync(SHOTS,{recursive:true});
});
test.after(async()=>{await browser.close();server.close()});

/* Cada "computador" é um contexto separado do navegador (localStorage próprio). */
async function novaPagina(opts=PROJ){
  const ctx=await browser.newContext(opts),page=await ctx.newPage(),erros=[];
  page.on('pageerror',e=>erros.push(e.message));
  page.on('console',m=>{if(m.type()==='error')erros.push(m.text())});
  page.on('dialog',d=>d.accept());
  await page.goto(base);
  return {ctx,page,erros};
}
async function criarPartida(page,n,{pin=false,hackers}={}){
  await page.click('#goProf');
  await page.fill('#nJog',String(n));
  if(hackers)await page.selectOption('#nHack',String(hackers));
  if(pin)await page.check('#usePin');
  await page.click('#gerar');
  const code=(await page.textContent('#sCode')).trim();
  const estado=await page.evaluate(()=>JSON.parse(localStorage.getItem('cdh-partida')));
  return {code,roles:estado.roles,pins:estado.pins};
}
async function verPapel(page,code,n,pin){
  if(await page.isVisible('#goAluno'))await page.click('#goAluno');
  await page.fill('#aCode',code);
  await page.fill('#aNum',String(n));
  if(pin!=null)await page.fill('#aPin',pin);
  await page.click('#ver');
  await page.waitForSelector('#cardWrap:not(.hide)');
  const sec=page.locator('#secret');
  await sec.dispatchEvent('pointerdown');
  const visivel=await page.evaluate(()=>getComputedStyle(document.querySelector('#front')).visibility);
  const papel=(await page.textContent('#front .role')).trim();
  await sec.dispatchEvent('pointerup');
  return {papel,visivel};
}
const grade=(page,i)=>page.click(`#grid .pl[data-i="${i}"]`);
const shot=(page,nome,full=false)=>page.screenshot({path:path.join(SHOTS,nome+'.png'),fullPage:full});

test('partida completa: 3 alunos, uma rodada inteira e vitória da cidade',async()=>{
  const prof=await novaPagina();
  await shot(prof.page,'01-inicio-1366x768');
  await prof.page.click('#goProf');await prof.page.fill('#nJog','12');
  await shot(prof.page,'02-criar-partida-1366x768');
  await prof.page.click('#home');
  const {code,roles}=await criarPartida(prof.page,12);
  assert.match(code,/^[A-Z]{3}-12-1$/);
  await shot(prof.page,'03-painel-papeis-1366x768');

  // 3 alunos em 3 computadores diferentes, com papéis diferentes
  const H=roles.indexOf('hacker'),AV=roles.indexOf('antivirus'),U=roles.indexOf('usuario');
  const U2=roles.indexOf('usuario',U+1);
  const alunos=[];
  for(const [i,opts] of [[H,CEL],[AV,CEL],[U,CEL]]){
    const a=await novaPagina(opts);
    const r=await verPapel(a.page,code,i+1);
    assert.equal(r.visivel,'visible');
    assert.equal(r.papel,NOMES[roles[i]],`aluno nº ${i+1} viu ${r.papel}, painel diz ${roles[i]}`);
    alunos.push({a,i,papel:r.papel});
  }
  assert.equal(new Set(alunos.map(x=>x.papel)).size,3,'os 3 alunos deveriam ter papéis diferentes');

  // screenshots do aluno no celular: verso e frente do cartão
  const cel=alunos[0].a.page;
  await shot(cel,'10-aluno-cartao-escondido-390x844');
  await cel.locator('#secret').dispatchEvent('pointerdown');
  await shot(cel,'11-aluno-hacker-390x844');
  await cel.locator('#secret').dispatchEvent('pointerup');
  await alunos[1].a.page.locator('#secret').dispatchEvent('pointerdown');
  await shot(alunos[1].a.page,'12-aluno-antivirus-390x844');

  // ---------- Noite ----------
  const p=prof.page;
  await p.click('#startNight');
  assert.match(await p.textContent('#say'),/acorde/);
  await shot(p,'04-noite-1366x768');
  await grade(p,U2);                // hacker ataca um usuário
  await grade(p,AV);                // antivírus protege outra pessoa
  await grade(p,H);                 // detetive aponta o hacker
  assert.match(await p.textContent('#act .answer'),/SIM/);
  await shot(p,'05-noite-detetive-1366x768');
  await p.click('#dawn');

  // ---------- Dia ----------
  assert.match(await p.textContent('#act .result'),new RegExp(`nº ${U2+1} foi desconectado`));
  assert.ok(await p.isVisible('#atk .avoid'),'ataque com "como evitar"');
  assert.equal(await p.textContent('#sAlive'),'11/12');
  await shot(p,'06-dia-ataque-1366x768');
  await p.click('#toVote');

  // ---------- Votação ----------
  for(let k=0;k<6;k++)await grade(p,H);
  for(let k=0;k<3;k++)await grade(p,AV);
  assert.match(await p.textContent('#act .note'),/Votos contados: 9 de 11/);
  assert.equal((await p.textContent(`#grid .pl[data-i="${H}"] .votes`)).trim(),'6');
  await shot(p,'07-votacao-1366x768');
  await p.click('#closeVote');
  assert.match(await p.textContent('#act .result'),/HACKER/);

  // ---------- Vitória + recap ----------
  await p.click('#seeWin');
  assert.equal((await p.textContent('#endT')).trim(),'🏙️ A cidade venceu!');
  assert.equal(await p.locator('#recap .rc-item').count(),1);
  assert.ok(await p.isVisible('#recap .avoid'));
  await shot(p,'08-recap-1366x768',true);

  for(const x of [prof,...alunos.map(y=>y.a)]){assert.deepEqual(x.erros,[]);await x.ctx.close()}
});

test('o hacker também pode vencer (5 alunos)',async()=>{
  const prof=await novaPagina(),p=prof.page;
  const {roles}=await criarPartida(p,5);
  const H=roles.indexOf('hacker'),outros=roles.map((r,i)=>i).filter(i=>roles[i]==='usuario');
  await p.click('#startNight');
  await grade(p,outros[0]);
  // antivírus protege a si mesmo, detetive aponta alguém
  await grade(p,roles.indexOf('antivirus'));await grade(p,roles.indexOf('antivirus'));
  await p.click('#dawn');await p.click('#toVote');
  await grade(p,outros[1]);await p.click('#closeVote');
  await p.click('#nextNight');
  await grade(p,roles.indexOf('detetive'));await grade(p,H);await grade(p,H);
  await p.click('#dawn');
  await p.click('#seeWin');
  assert.equal((await p.textContent('#endT')).trim(),'💻 O hacker venceu!');
  await shot(p,'09-hacker-venceu-1366x768');
  assert.deepEqual(prof.erros,[]);await prof.ctx.close();
});

test('o papel do aluno sempre bate com o painel (todos os números, normal e PIN)',async()=>{
  for(const [n,pin] of [[25,false],[33,true],[8,false]]){
    const prof=await novaPagina();
    const {code,roles,pins}=await criarPartida(prof.page,n,{pin});
    assert.equal(code.endsWith('P'),pin);
    const c={};roles.forEach(r=>c[r]=(c[r]||0)+1);
    if(n===25)assert.deepEqual(c,{hacker:2,antivirus:2,detetive:2,usuario:19});
    if(n===33)assert.deepEqual(c,{hacker:2,antivirus:2,detetive:3,usuario:26});
    const aluno=await novaPagina(CEL);
    for(let i=0;i<n;i++){
      await aluno.page.evaluate(()=>localStorage.removeItem('cdh-travas')); // "outro computador"
      const r=await verPapel(aluno.page,code,i+1,pin?pins[i]:null);
      assert.equal(r.papel,NOMES[roles[i]],`n=${n} pin=${pin} nº ${i+1}`);
      await aluno.page.click('#sair');
    }
    assert.deepEqual([...prof.erros,...aluno.erros],[]);
    await prof.ctx.close();await aluno.ctx.close();
  }
});

test('anti-espião: trava por computador, código de liberação e PIN',async()=>{
  const prof=await novaPagina();
  const {code,roles}=await criarPartida(prof.page,20);
  const unlock=await prof.page.evaluate(c=>CDH.unlockCode(c),code);
  const al=await novaPagina(CEL),a=al.page;
  await verPapel(a,code,3);
  await a.click('#sair');
  await a.fill('#aNum','4');await a.click('#ver');
  assert.match(await a.textContent('#aErr'),/já mostrou o papel do nº 3/);
  assert.ok(await a.isHidden('#cardWrap'));
  await shot(a,'13-aluno-trava-390x844');
  await a.fill('#aNum','3');await a.click('#ver');            // o próprio número continua liberado
  assert.ok(await a.isVisible('#cardWrap'));
  await a.click('#sair');
  await a.fill('#aNum','4');await a.click('#ver');
  await a.fill('#aUnlock','0000'===unlock?'1111':'0000');await a.click('#ver');
  assert.match(await a.textContent('#aErr'),/liberação incorreto/);
  await a.fill('#aUnlock',unlock);await a.click('#ver');
  assert.equal((await a.textContent('#front .role')).trim(),NOMES[roles[3]]);
  await a.click('#sair');
  await a.fill('#aNum','3');await a.click('#ver');            // agora o computador é do nº 4
  assert.match(await a.textContent('#aErr'),/nº 4/);

  // Modo PIN
  const prof2=await novaPagina();
  const P=await criarPartida(prof2.page,20,{pin:true});
  await shot(prof2.page,'14-painel-modo-pin-1366x768');
  await a.click('#home');await a.click('#goAluno');
  await a.fill('#aCode',P.code);
  assert.ok(await a.isVisible('#aPin'),'campo de PIN aparece sozinho');
  await a.fill('#aNum','5');await a.fill('#aPin','');await a.click('#ver');
  assert.match(await a.textContent('#aErr'),/PIN incorreto/);
  const errado=String((+P.pins[4]+1)%10000).padStart(4,'0');
  await a.fill('#aPin',errado);await a.click('#ver');
  const ok=await a.isVisible('#cardWrap');
  if(ok)await a.click('#sair'); // 2% de chance de um PIN errado ser "válido": papel aleatório, sem relação
  await a.fill('#aNum','5');await a.fill('#aPin',P.pins[4]);await a.click('#ver');
  assert.equal((await a.textContent('#front .role')).trim(),NOMES[P.roles[4]]);
  await shot(a,'15-aluno-pin-390x844');
  for(const x of [prof,prof2,al]){assert.deepEqual(x.erros,[]);await x.ctx.close()}
});

test('acessibilidade: contraste AA, foco no teclado e reduced-motion',async()=>{
  const ctx=await browser.newContext({...PROJ,reducedMotion:'reduce'}),p=await ctx.newPage();
  p.on('dialog',d=>d.accept());
  await p.goto(base);
  // Mede o contraste de todo texto visível nas telas principais
  const medir=()=>p.evaluate(()=>{
    const lum=c=>{const m=c.match(/[\d.]+/g).map(Number);const [r,g,b]=m.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
    const bgOf=el=>{for(let e=el;e;e=e.parentElement){const s=getComputedStyle(e);if(s.backgroundImage!=='none')return null;const m=s.backgroundColor.match(/[\d.]+/g);if(m&&(m.length<4||+m[3]>.9))return s.backgroundColor}return 'rgb(13,18,32)'};
    const falhas=[];let total=0;
    for(const el of document.querySelectorAll('body *')){
      if(!el.offsetParent&&getComputedStyle(el).position!=='fixed')continue;
      const s=getComputedStyle(el);if(s.visibility!=='visible'||+s.opacity<1)continue;
      if(![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
      if(el.closest('[disabled],.pl.out,.toast,.sky'))continue;
      const bg=bgOf(el);if(!bg)continue;total++;
      const a=lum(s.color),b=lum(bg),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      const grande=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.66&&+s.fontWeight>=700);
      if(r<(grande?3:4.5))falhas.push(`${el.tagName}.${el.className} "${el.textContent.trim().slice(0,30)}" ${r.toFixed(2)}`);
    }
    return {falhas,total};
  });
  const falhas=[];let medidos=0;
  const m=async()=>{const r=await medir();falhas.push(...r.falhas);medidos+=r.total};
  await m();
  await p.click('#goAluno');await m();
  await p.click('#home');await p.click('#goProf');await m();
  await p.fill('#nJog','12');await p.click('#gerar');await m();
  await p.click('#startNight');await m();
  const roles=await p.evaluate(()=>JSON.parse(localStorage.getItem('cdh-partida')).roles);
  const H=roles.indexOf('hacker'),U=roles.indexOf('usuario');
  await p.click(`#grid .pl[data-i="${U}"]`);await p.click(`#grid .pl[data-i="${U}"]`);await p.click(`#grid .pl[data-i="${U}"]`);
  await p.click('#dawn');await m();
  await p.click('#projBtn');await m();
  await p.click('#projBtn');
  await p.click('#toVote');await p.click(`#grid .pl[data-i="${H}"]`);await m();
  await p.click('#closeVote');await p.click('#seeWin');await m();
  // o próprio verificador precisa acusar um texto ruim de propósito
  await p.evaluate(()=>{const s=document.createElement('span');s.id='ruim';s.textContent='texto apagado';s.style.color='#333';document.querySelector('#recap').append(s)});
  const teste=await medir();
  assert.ok(teste.falhas.some(f=>f.includes('texto apagado')),'o verificador de contraste deveria acusar');
  await p.evaluate(()=>document.querySelector('#ruim').remove());
  assert.ok(medidos>100,'textos medidos: '+medidos);
  assert.deepEqual(falhas,[],'pares com contraste abaixo de AA');

  // Teclado: foco visível com contorno
  await p.keyboard.press('Tab');
  const outline=await p.evaluate(()=>{const s=getComputedStyle(document.activeElement);return [document.activeElement.tagName,s.outlineStyle,parseFloat(s.outlineWidth)]});
  assert.equal(outline[1],'solid');assert.ok(outline[2]>=3);
  // Grade de jogadores é feita de botões (acessível no teclado)
  assert.ok(await p.locator('#grid button.pl').count()>0);
  // prefers-reduced-motion: nada de transição
  const dur=await p.evaluate(()=>getComputedStyle(document.querySelector('.toast')).transitionDuration);
  assert.equal(dur,'0s');
  await ctx.close();
});
