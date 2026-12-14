/* Testes da lógica pura. Rode com: node --test tests/ */
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../js/game.js');

test('composição segue a tabela de equilíbrio e soma n',()=>{
  const exp={5:[1,1,1],11:[1,1,1],12:[1,1,2],20:[1,1,2],21:[2,2,2],30:[2,2,2],31:[2,2,3],40:[2,2,3]};
  for(const [n,[h,av,d]] of Object.entries(exp)){
    const c=G.composition(+n,G.suggestHackers(+n));
    assert.deepEqual([c.hacker,c.antivirus,c.detetive],[h,av,d],'n='+n);
    assert.equal(c.hacker+c.antivirus+c.detetive+c.usuario,+n);
    assert.ok(c.usuario>=2);
  }
  assert.equal(G.composition(6,2).hacker,1,'turma pequena demais para 2 hackers');
});

test('código: parse/format e validações',()=>{
  assert.deepEqual(G.parse('kxp-25-2'),{k:'KXP',n:25,h:2,pin:false});
  assert.deepEqual(G.parse(' KXP 25 2p '),{k:'KXP',n:25,h:2,pin:true});
  assert.equal(G.parse('KXP-4-1'),null);
  assert.equal(G.parse('KXP-41-1'),null);
  assert.equal(G.parse('KXP-6-2'),null);
  assert.equal(G.parse('KX-20-1'),null);
  assert.equal(G.format(G.parse('abc 30 2 p')),'ABC-30-2P');
});

test('aluno e painel veem sempre o mesmo papel (modo normal)',()=>{
  for(let n=G.MIN;n<=G.MAX;n++)for(const h of [1,2]){
    if(h>G.maxHackers(n))continue;
    const p={k:G.newKey(),n,h,pin:false};
    const roles=G.deal(p);
    assert.equal(roles.length,n);
    roles.forEach((r,i)=>assert.equal(G.studentRole(G.format(p),i+1).role,r));
  }
});

test('modo PIN: PIN certo mostra o papel do painel, sem PIN não dá para espiar',()=>{
  for(const n of [5,12,20,25,40]){
    const p={k:G.newKey(),n,h:G.suggestHackers(n),pin:true};
    const secret='seg'+n;
    const roles=G.deal(p,secret),pins=G.makePins(p,roles,secret);
    roles.forEach((r,i)=>{
      assert.equal(G.studentRole(G.format(p),i+1,pins[i]).role,r);
      assert.equal(G.studentRole(G.format(p),i+1,'').error,'pin');
    });
  }
  // PIN aleatório: ~2% válido e, quando válido, papel sem relação com o real
  const p={k:'ABC',n:20,h:1,pin:true};let ok=0;
  for(let pin=0;pin<10000;pin++)if(G.readPin(p,1,String(pin).padStart(4,'0')))ok++;
  assert.ok(ok>100&&ok<300,'PINs válidos: '+ok);
});

test('vitória, noite e votação',()=>{
  const roles=['hacker','antivirus','detetive','usuario','usuario'];
  assert.equal(G.winner(roles,[]),null);
  assert.equal(G.winner(roles,[0]),'cidade');
  assert.equal(G.winner(roles,[1,2,3]),'hacker');
  let r=G.resolveNight(roles,[],3,3);assert.equal(r.saved,true);assert.deepEqual(r.out,[]);
  r=G.resolveNight(roles,[],3,4);assert.equal(r.saved,false);assert.deepEqual(r.out,[3]);
  r=G.resolveNight(roles,[1],3,3);assert.equal(r.saved,false,'antivírus fora não protege');
  assert.equal(G.tally({2:3,4:5}).out,4);
  assert.equal(G.tally({2:5,4:5}).out,null);
  assert.equal(G.tally({}).out,null);
});

test('ataques não se repetem até acabar a lista',()=>{
  const used=[];for(let i=0;i<10;i++)used.push(G.pickAttack(10,used));
  assert.equal(new Set(used).size,10);
});

test('conteúdo: 15+ ataques completos cobrindo todos os tipos',()=>{
  const {ATTACKS,ROLE}=require('../js/data.js');
  assert.ok(ATTACKS.length>=15,'ataques: '+ATTACKS.length);
  for(const a of ATTACKS){
    for(const f of ['tipo','nome','noite','caso','evitar'])assert.ok(a[f]&&a[f].length>=3,a.nome+' sem '+f);
    assert.ok(a.noite.includes('{v}'),a.nome+' sem {v}');
  }
  const tipos=ATTACKS.map(a=>a.tipo).join(' ');
  for(const t of ['VÍRUS','WORM','TROJAN','SPYWARE','RANSOMWARE','PHISHING','ENGENHARIA SOCIAL'])assert.ok(tipos.includes(t),'falta '+t);
  assert.deepEqual(Object.keys(ROLE).sort(),[...G.ROLES].sort());
});
