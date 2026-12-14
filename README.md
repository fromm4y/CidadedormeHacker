# Cidade Dorme Hacker

Jogo de sala de aula (variação de "cidade dorme") sobre ataques cibernéticos reais.
O professor projeta o painel do narrador na TV e cada aluno abre o site no próprio
computador para ver o papel secreto. Feito para aulas de 50 minutos do 9º ano.

**Sem servidor, sem login, sem banco de dados e sem coleta de dados.** Tudo roda no
navegador, e o número da chamada nunca sai do computador do aluno. As fontes são
servidas pelo próprio site (nada de Google Fonts).

## Como usar em sala (roteiro de 50 min)

1. **Antes da aula (2 min):** abra o site no computador ligado à TV, toque em
   **Sou professor(a)**, informe quantos alunos vão jogar e toque em **Gerar código**.
   O site sugere quantos hackers, antivírus e detetives usar.
2. **Distribuir papéis (5 min):** os alunos abrem o site, tocam em **Sou aluno(a)** e
   digitam o código que aparece na TV e o número da chamada. Para ver o papel, eles
   **seguram** o cartão.
3. **Jogar (30 min):** o painel diz exatamente o que falar em cada fase:
   - **Noite:** 3 passos guiados. Você toca no número que cada papel apontou, e a
     tela não mostra a escolha, para quem acorda depois não ver.
   - **Dia:** o painel sorteia um ataque real (WannaCry, ILOVEYOU, golpe do WhatsApp…)
     com o caso verdadeiro e como evitar. Leia em voz alta e puxe a discussão.
   - **Votação:** toque no número para somar votos e depois em **Encerrar votação**.
   - A vitória é verificada sozinha: **a cidade vence** quando todos os hackers saem e
     **o hacker vence** quando os hackers ficam em igualdade com o resto.
4. **Fechar a aula (10 min):** a tela final mostra o **recap**, com os ataques da
   partida, a dica de proteção de cada um, perguntas para a conversa e todos os
   papéis. Dá para imprimir.

Barra de cima do painel: **Modo projetor** (letras grandes e contraste máximo),
**Tela cheia** e **Som** (desligado por padrão).

### Tamanho da turma

| Alunos | Hackers | Antivírus | Detetives |
|-------:|:-------:|:---------:|:---------:|
| 5–11   | 1       | 1         | 1         |
| 12–20  | 1       | 1         | 2         |
| 21–30  | 2 (sugerido) | 2    | 2         |
| 31–40  | 2 (sugerido) | 2    | 3         |

Com 8 alunos ou mais, dá para escolher 1 ou 2 hackers.

### Contra espiar o papel do colega

O sorteio é calculado no próprio navegador, então sem proteção bastaria digitar o
número de outra pessoa. Há duas camadas:

- **Padrão: trava por computador.** Cada computador revela só 1 número por partida.
  Se dois alunos dividem a máquina, segure **Código de liberação** no painel e digite
  o código no computador do aluno. *Limitação:* dá para burlar com uma aba anônima ou
  outro navegador. Barra a curiosidade, não quem está determinado.
- **Modo PIN (reforçado).** Marque ao criar a partida. O código passa a terminar
  em `P`, o painel imprime **tirinhas** com um PIN de 4 dígitos por aluno, e o sorteio
  usa um segredo que só existe no computador do professor. Sem o PIN certo, o número
  do colega não revela nada, nem com as ferramentas do navegador. *Custo:* precisa de
  impressora e de 5 min para recortar e entregar.

A partida do professor fica salva no navegador. Se a página recarregar, ela volta
de onde parou. No modo PIN, **não limpe os dados do navegador** durante a aula.

## Desenvolvimento

Site estático puro (HTML, CSS e JS, sem build). Para rodar localmente:

```bash
python3 -m http.server 8000
```

- `js/game.js`: lógica pura (sorteio, PIN, regras de vitória), sem DOM
- `js/data.js`: papéis e os 22 ataques reais
- `js/app.js`: interface do painel e do aluno
- `js/sound.js`: efeitos sonoros sintetizados (Web Audio)

### Testes

```bash
node --test tests/game.test.js
```

```bash
node --test tests/partida.e2e.js
```

O primeiro testa a lógica. O segundo (precisa do pacote `playwright` com o Chromium)
simula uma aula inteira:
- partida com 3 alunos em computadores separados e uma rodada completa
- vitória da cidade e vitória do hacker
- conferência de **todos os números** contra o painel, nos modos normal e PIN
- trava anti-espião e código de liberação
- contraste AA, foco visível e `prefers-reduced-motion`

As capturas de tela em 1366×768 e 390×844 vão para `docs/screenshots/`.

Deploy: Vercel como site estático. O `.vercelignore` deixa testes e docs fora do ar.
