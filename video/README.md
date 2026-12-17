# Vídeo de demonstração (Same Night)

O vídeo é feito em [Remotion](https://www.remotion.dev/) (React): cada fotograma é uma página desenhada em código.
As imagens do jogo são **planos de cinema gravados dentro do próprio jogo** (uma câmara de cinema que anda dentro
do jogo, fotograma a fotograma, com um relógio virtual), em 4K. O som é o **som do próprio jogo**, uma **cama de
vento** do jogo e, desde o v5, uma **banda sonora composta em código** (sem samples e sem IA).

| O quê | Onde |
|---|---|
| As 27 frases (o guião, as legendas e o que se diz; numeradas 1-5, 7-24 e 26-29: a 6 saiu no v15, E6, e a 25 no v17, E9) | `SCRIPT.md` e `src/narration.ts` |
| Os cortes e as legendas com tempos (guiados pelas frases) | `src/timeline.ts` |
| A duração de cada frase (voz ou ritmo de referência) | `src/data/voiceTiming.ts` (escrito por `scripts/fit-voice.mjs`) |
| A lista de planos (o que cada um mostra e porquê) | `src/data/shotlist.json` |
| O motor que grava os planos dentro do jogo | `scripts/cinema/capture.mjs` |
| Os desenhos por cima dos planos (anéis, contornos) | `scripts/v2/make-overlays.mjs` → `src/data/overlays.json` |
| O som do próprio jogo por baixo (e a cama de vento) | `scripts/game-sound.mjs` → `public/sound/` |
| A música (composta em código, presa às frases) | `scripts/score.mjs` → `public/sound/score.wav` e `score.json` |
| Verificar as legendas | `node scripts/check-captions.mjs` |
| O storyboard (plano a plano) | `node scripts/storyboard.mjs > storyboard.md` |
| O render final (aos pedaços, com verificação) | `bash scripts/render-chunks.sh out/same-night-final.mp4` |
| As legendas para o YouTube (.srt) | `node scripts/export-srt.mjs` → `out/same-night.en.srt` |

## Como a linha do tempo funciona

Cada frase tem um **início** e uma **duração**. Tudo o resto está marcado **relativo a uma frase**:
o corte para o S09 é "quando a voz começa a frase 9"; o número 68 do gráfico aparece "quando a voz diz
*sixty-eight*" (proporcional às sílabas da frase). Por isso, quando a voz verdadeira chegar,
só mudam **27 durações** e o filme acerta-se sozinho: os cortes, as legendas, os gráficos, os anéis e a música.

Os planos de cinema foram gravados com **margens** (handles): cerca de 1 s antes e 2 s depois do plano
(2.5 s no S27, 5 s no S28). Se a voz for mais lenta, o plano estica para dentro da margem; a câmara continua
o movimento e trava devagar. Os gráficos e os cartões do jogo esticam à vontade.

**v11 (E4, decisão do estudante): a regra de leitura.** Tudo o que não é o jogo (os gráficos, o mapa, os cartões do jogo, o
tríptico, o terminal, o cartão final) fica no ecrã **pelo menos 1.5 s + 1 s por cada 3 palavras ou números visíveis, e nunca
menos de 3 s; um número grande fica pelo menos 2.5 s depois de a voz o dizer**. Mede-se com um "leitor simulado"
(`READ_SCREENS` e `readReport()` em `src/narration.ts`; para um ecrã parado é a fórmula do estudante; quando o texto entra aos
poucos, um bloco não se lê antes de aparecer). Não contam as legendas (têm a sua regra), as etiquetas de honestidade do canto
nem os créditos. O tempo que falta vem da **pausa antes da frase seguinte**, que cresce sozinha (antes das frases 6, 7, 15, 16,
17, 19, 20, 22, 25, 26 e o cartão final); numa voz lenta encolhe sozinha, porque a voz já dá tempo. Estes mínimos são
**protegidos**: nenhum nível elástico nem o `--squeeze` os põe abaixo da regra. O `check-captions.mjs` tem uma secção "Leitura
dos ecrãs" e o storyboard também.

Depois da frase 29, o cartão final fica sozinho o tempo da regra de leitura (o título e a linha de chamada: ~2.3 s a 2.1
palavras/s; nunca menos de 1.5 s; `endHold()` em `src/narration.ts`).

Sem voz, cada frase dura *palavras ditas / 2.1* (um ritmo calmo). Totais (v17, sem as frases 6 e 25: 27 frases, 273 palavras ditas e
266 escritas, com os respiros elásticos do E5): **2:55.0 a 2.1 palavras/s** com a voz simulada (os respiros enchem até 2:55; sem eles, o
mínimo E4, é 2:37.0), 2:55.0 a 2.0, 2:48.4 a 2.3 (tudo no ideal). Com a voz GRAVADA os respiros enchem até 2:58 (`BREATH_FILL` em
`src/narration.ts`): 2:56.7 a 2.1, 2:58.0 a 2.0. Cabe sem `--squeeze` até ~1.72 palavras/s (2:59.7; até 2:58: ~1.74). Teste dos
respiros: `node --test scripts/breaths-check.mjs`.

v14 (E5, Ronda 10): a ORDEM dos respiros segue os números que o estudante escreveu, os pisos antes dos ideais
(`BREATH_STAGES` em `src/narration.ts`): (1) cada momento-chave com >= 2.0 s de imagem depois da frase (S14, S20, S27);
(2) cada plano do jogo com >= 1.5 s (S07, S08, S12, S13, S21); (3) os momentos-chave até ao ideal (sem o S18 e o S22, que já
têm >= 3 s no mínimo); (4) a regra de leitura E5, um ecrã de cada vez (S25, o mapa real do S23b, S05, tríptico, S20, S15,
S16, cartão final); (5) o resto. Nenhum respiro pede mais imagem do que a toma gravada tem (`BREATH_TAKE`; só o S27 pode
começar até 8 fotogramas mais cedo no clip). A 2.1 palavras/s com a voz simulada: 2:55.0, os momentos-chave com 2.0 s e os
planos do jogo com ~0.9 s depois da frase; com a voz gravada a 2.1, os planos do jogo chegam a ~1.5 s. O som do jogo nunca
acaba a seco num corte (S1): a descida acaba antes do fim do ficheiro (`soundFadeOf` em `src/cinemaShots.ts`) e cada wav do
jogo acaba com 10 ms de descida (`scripts/game-sound.mjs --refilter`).

v15 (E6 + E5, Ronda 11): o estudante tirou a frase 6 ("After the fire, you compare three plans.") e o cartão S06; o S05 (o mapa
oficial) corta direto para o S07. Ficam 28 frases com a numeração antiga (1-5 e 7-29) e os ids dos planos. O tempo ganho foi para
os respiros: com a voz simulada a 2.1 palavras/s (2:55.0), os **6 planos do jogo** (agora também o S09, a parcela limpa depois dos
cliques) ficam com **1.5 s** de imagem depois da frase, as estrelas (S14) e os anéis vermelhos (S27) no máximo que a toma gravada dá
(~2.18 e ~2.08 s; a etapa 3 dá-lhes isso primeiro) e "Village saved!" (S20) com ~2.2 s; com a voz gravada a 2.1, o S20 ~2.9 s e os
gráficos recebem um terço do tempo de leitura E5.

v12: mais folga onde os gráficos pesam (S2): o "10" do gráfico 68 contra 10 fica **3.5 s** depois de "ten"; o mapa da prova
(S23b) fica **≥ 1.5 s sem legenda** antes do corte e, na frase 22, o mapa real fica **≥ 1.5 s sozinho** antes de "It burns"
(`READ_SCREENS` "S23b-real", com a saída num momento da voz e não num corte).

v8: depois de "Even the fire station was lost." o S27 fica **1.0 s parado** antes do corte para a aldeia intacta (a perda
respira, só com o vento do jogo; antes eram 0.3 s). Esses 0.7 s também são elásticos: numa voz lenta são os primeiros a
sair, logo a seguir ao cartão final (`ELASTIC_STEPS` em `src/narration.ts`).

v9: antes de "Is our fire like the real one?" o gráfico 68% / 10% fica **+0.7 s** completo no ecrã (a pausa antes da
frase 22 passou de 0.5 para 1.2 s: o "10%" fica ~1.7 s antes do corte). Esses 0.7 s são os **primeiros** a sair numa voz
lenta (o 1.º passo do nível 2), por isso a 1.9 palavras/s o filme continua em 2:59.3.

v10: **três respirações** nas viragens: depois de "No one died" (pausa antes da frase 3: 0.9 s, era 0.5), na entrada da
noite (antes da 11: 0.8 s, era 0.3; o S10 não cresce: o S11 abre 0.5 s mais cedo, dentro do handle de antes do clip, só com
o som do jogo) e depois de "Village saved!" (antes da 20: 0.85 s, era 0.4). São as **primeiras** a encolher numa voz lenta
(o nível 0, até 0.5 s cada). Cada pausa especial tem agora um **mínimo protegido** que guarda o motivo dela (`ELASTIC.protected`
em `src/narration.ts`): antes da 3, da 11, da 20 e da 22 ≥ 0.5 s; antes da 26 ≥ max(tabela, 1.2 s); antes da 28 ≥ 0.9 s;
antes da 19 ≥ 1.2 s; antes da 18 ≥ o mínimo do "this one too."; antes da 29 ≥ 0.5 s; cartão final ≥ 1.5 s. Na música e no
som do jogo, as três respirações contam como voz no ducking (o fundo não sobe e volta a descer em 0.8 s).

## A música e os efeitos (v5, v6)

A música é **sintetizada em código** por `scripts/score.mjs` (Node puro, sem bibliotecas): piano e "plucks"
feitos de senos que decaem, pads e drone de tabelas de onda, um baixo, uma batida grave, um "tique" de ruído filtrado
e uma reverberação (Freeverb). (v12, N3: os "whoosh" e o sopro do título saíram; já não se ouviam.) Não há samples descarregados nem música gerada por IA. O resultado é
sempre o mesmo (números aleatórios com semente).

A música está **presa à linha do tempo das frases**: as secções e os acentos começam em momentos das frases ou
nos cortes. O arco segue a história: abertura com tensão baixa (drone em lá menor); o motivo (mi-lá-si-dó) entra
com o título; leve e curioso a preparar a aldeia (ostinato em dó maior); a tensão sobe na noite (pulso grave);
resolve no resultado; o motivo volta no tríptico; calma a pensar na prova; o drone da abertura volta em
"Remember the opening?" e acaba **antes** do corte para a aldeia intacta (um silêncio com intenção); o tema volta,
quente, em dó maior, nas frases 28 e 29, e **resolve no fim da frase 29**, a descer com o escurecimento da imagem.

- `node scripts/score.mjs --plan` mostra o mapa das secções contra as frases (e verifica que nenhuma nota é
  cortada, que o silêncio antes da frase 28 existe e que a resolução cai no cartão final).
- Mistura (v11, E1, decisão do estudante: o vento e o fogo estavam "muito altos e desconfortáveis"): a **música ouve-se
  primeiro** e o som do jogo é **fundo**. Sem voz, a música sozinha mede **-26 LUFS**; nos planos com fogo o som do jogo fica
  **4 a 8 LU abaixo** da música (no v10 ficava 3 a 7 LU acima) e nos calmos **10 LU ou mais abaixo** (`SHOT_DB` em
  `scripts/score.mjs` e `GAME_DB` em `src/SameNight.tsx`). Um **nivelador** suave na música (`LEVELER`, no máximo 3 dB) não
  deixa a mistura subir mais de ~4 LU em 1 s fora dos acentos da história (a abertura, o título, "safe", a revelação do
  tríptico e as suas notas, "Village saved!", a volta da música antes da frase 28 e a resolução final). Com voz, o
  **bus principal** (pads, drone, ostinato, melodia, baixo) baixa **6 dB** enquanto alguém fala, e as frases com
  pausas < 0.6 s ficam numa só janela (a música não "bombeia"); o **bus de acentos** (o título, a revelação do
  tríptico e as suas três notas, o "Village saved!", o acorde final) baixa no máximo **3 dB** (v7: o "Village
  saved!", que cai a meio da frase 19, baixa **5 dB**). O ducking está no
  próprio `score.wav`, porque o script lê a mesma linha do tempo. O som do jogo, por baixo da voz, fica a 0.3 nos
  planos com fogo e a 0.2 no resto.
- Para altifalantes pequenos (telemóvel, portátil): o drone tem uma camada duas oitavas acima e harmónicos, o pulso
  da noite tem um "tique" que sobe até ao fim da tensão (v12, S5: mais macio e mais baixo: ataque de 4 ms, banda de 1.2-2.1 kHz,
  passa-baixo a 3 kHz, -6.5 dB; o pico em 2-4 kHz fica a -38 dBFS). v12 (S4): na prova e no fecho os pads têm uma camada uma oitava
  acima, baixa e escura (`padUp`: médios para um portátil).
- v12 (S4), com voz: nas **pausas de leitura** longas (≥ 1.5 s, não antes da 28) o bus principal sobe **+4.5 dB** (`READ_LIFT`,
  rampas de 0.7 s; somado ao ducking, nunca mais de 2 dB por 0.1 s), para a pausa não soar a buraco quando a voz pára; e uma
  respiração só conta como voz no ducking se a pausa for < 1.2 s (`BREATH_MAX`, na música e no som do jogo).
- v12 (N1): a noite entra numa rampa em dB (o drone de -30 a 0 dB em 4 s; a 1.ª batida 0.3 s mais tarde; o pulso forte depois da
  ignição em 1.4 s; o som do jogo do S11 sobe em 4 s): ≤ 6 LU em qualquer segundo.
- Efeitos: um acento no título (grave + sino no mi5). v12 (N3): o sopro do título e os dois "whoosh" das dissoluções 3D → mapa
  **saíram** (desde o E1 ficavam 28-31 dB abaixo do resto e já não se ouviam). v11 (N3): o "riser" para o tríptico **saiu**. O clique em "Start
  disaster" e o acorde das estrelas são **sons do próprio jogo** (não se duplicam; v11: o acorde leva o mesmo ganho do S14).
- Com voz (v11, N1, N2): a **cauda** dos acentos desce até -12 dB por baixo da voz (os primeiros 120 ms do impacto ficam a
  -3/-5 dB); por baixo das frases 28 e 29 o motivo fica ao nível da secção da prova (o crescendo e o acorde final só depois da
  29); as rampas do ducking são mais lentas (0.7 s), porque as pausas de leitura do E4 são longas.
- O fim: o acorde final entra 0.3 s depois da frase 29 (com a música já aberta) e desce numa curva exponencial; a
  cauda entra no preto e acaba a ≈ -63 dBFS no último fotograma. O som do jogo e a cama de vento acabam com a imagem
  (descem também numa reta em dB durante o escurecimento: nenhum bloco de 0.1 s da mistura cai mais de 4 dB).

Para mudar a música: as secções estão por ordem em `scripts/score.mjs` (procura `section(`); o nível de cada plano
está em `SHOT_DB`; a mistura dos instrumentos em `MIX_DB`. Depois: `node scripts/score.mjs`.

## Como juntar a voz

A voz é a do estudante (nada gerado por IA). O procedimento:

0. **Ensaio cronometrado primeiro** (o `SCRIPT.md` já o sugere): ler o guião inteiro uma vez, com calma, e
   cronometrar. v13: com a voz gravada o filme enche os respiros até 2:58 (a 1.9 palavras/s ficam no mínimo E4; v14: abaixo de
   ~2.0 palavras/s quase todos ficam no mínimo, ver "Treino e tempo" no `SCRIPT.md`). Se o ensaio der **menos
   de ~1.87 palavras/s** (mais de ~2:32 só de voz), falar com o estudante **antes** de gravar: o filme pode passar das 3:00.
   (O tempo de leitura dos gráficos nunca se corta: primeiro tiram-se palavras dos ecrãs.)
   O `fit-voice.mjs` encolhe sozinho as pausas, por níveis e só até aos **mínimos protegidos** (v10, R3): primeiro as
   três respirações das viragens, depois o cartão final (até 1.5 s), depois as pausas especiais até ao mínimo de cada
   uma e por fim as pausas de 0.3 s dentro das cenas até 0.22 s (ver `ELASTIC_LEVEL0` e `ELASTIC_STEPS` em
   `src/narration.ts`). Se nem assim couber, o script **pára, não escreve o `voiceTiming.ts`** e diz o que se pode fazer,
   com o tempo que cada opção poupa nessa gravação: ler um pouco mais depressa (e a partir de que ritmo cabe), regravar as
   frases lentas, `--squeeze` e, só se o estudante escolher, tirar a frase 5 e o S05 ou a frase 28 (a 1.9 palavras/s:
   faltam 1.3 s, cabe a partir de ~1.92 palavras/s, `--squeeze` poupa 2.0 s e chega, 2:59.3). **Nunca corta palavras
   sozinho**.

1. **Gravar** (ver `SCRIPT.md`): uma gravação só, no telemóvel; antes de cada frase diz-se o **número** ("Five."),
   1 s de silêncio, a frase, e 2 s de silêncio. Num engano: 2 s de silêncio e outra vez o número e a frase.
   Pôr o ficheiro em `public/voice/` (por exemplo `public/voice/gravacao.m4a`; esta pasta não vai para o GitHub).
   **Guia em vídeo** (04/12): `node scripts/voice-guide.mjs` faz `out/guia-voz/00-tudo.mp4` e um vídeo por parte
   (número a dizer 1 s, 1.6 s calado, a frase em karaoke ao ritmo de referência, 2.5 s de pausa; a 2.ª toma da 18 e a reserva
   da 9 no fim, depois da 29, para o palpite do `--rehearsal` não trocar as frases). Numa simulação da gravação com o guia
   o palpite acertou 27/27 com uma voz normal, a ler à risca o karaoke, mais depressa, ou com a 2.ª toma da 18 lenta; falha se
   o número for dito devagar (~1.25 s), tarde, com uma respiração colada, ou com pausas de 0.65 s dentro da frase: **confirmar
   sempre o mapa** (a linha do tempo do guia, nos `.ass`, diz onde cada número e cada frase devem estar).

2. **Cortar** as frases (o `silencedetect` do ffmpeg encontra as pausas):

   ```
   node scripts/fit-voice.mjs --rehearsal public/voice/gravacao.m4a --dry
   ```

   Escreve `public/voice/voice-rehearsal-cuts.json` com um palpite (que pedaço de som é que frase).
   **Confirmar** cada frase (ouvir os tempos `from`/`to`; um engano ou uma repetição mudam a conta) e corrigir o
   ficheiro se for preciso. Para ouvir um pedaço: `ffplay -ss 12.3 -t 4 public/voice/gravacao.m4a`.

3. **Limpar e exportar** (v5). Primeiro limpa-se a **gravação inteira de uma vez**, e só depois se corta. Só filtros
   do próprio ffmpeg (nada descarregado): `highpass=f=80` (tira o ronco grave), `afftdn` (reduz o chiado; v22: primeiro
   **aprende o ruído do quarto** num silêncio antes da fala, para não abafar os agudos da voz), um
   ganho, um **compressor suave e um de-esser** (v7), outro ganho pequeno, um **EQ dinâmico para os "s"** e **+2 dB
   à volta de 1.1 kHz** (v23, medidos a 07/12: com o compressor, os "s" ficavam ~1 dB mais fortes do que na gravação
   original; agora ficam ~1 dB abaixo, e os agudos das vogais iguais), um **expansor suave** (v22: baixa o ruído
   e as respirações entre palavras), um limitador de picos e `loudnorm` em
   **2 passagens** (a 1.ª mede, a 2.ª aplica um ganho fixo) para **-16 LUFS** e true peak ≤ -1.5 dBTP. Depois corta
   cada frase para `public/voice/line-01.wav` … `line-29.wav` (sem `line-06.wav` nem `line-25.wav`, v15 E6 e v17 E9; os 27 pedaços da
   gravação vão, por ordem, para as frases 1-5, 7-24 e 26-29: o 6.º pedaço é a frase 7 e o 24.º é a frase 26), com um fade de 25 ms à entrada e de 60 ms à saída (v22)
   (sem estalidos). Assim todas as frases ficam com o mesmo nível e o mesmo fundo (antes cada frase era limpa sozinha).
   A cadeia nova (v7): quem lê em voz alta costuma perder 8–10 dB até ao fim de cada frase; o compressor
   (`acompressor`, limiar -13 dB, 2.5:1, depois do ganho que põe a fala a ~-16 LUFS) baixa ~4 dB as palavras fortes
   e ~1 dB as fracas. Assim o fim das frases não cai para perto da música. v23: um estalo (sopro no microfone) marca-se
   no mapa, na frase onde está, com `"pops": [[início, fim]]` em segundos da gravação (como o `from`/`to`). Só nesse
   trecho os graves abaixo de 300 Hz descem 20 dB; o resto da frase fica igual.
   Para comparar duas limpezas: `python -I scripts/measure-voice.py <pasta A> <pasta B>` (precisa de numpy; a 1.ª pasta
   marca os instantes dos "s" e das vogais, por isso as pastas têm de ter os mesmos cortes).

   ```
   node scripts/fit-voice.mjs --rehearsal public/voice/gravacao.m4a --map public/voice/voice-rehearsal-cuts.json --export
   ```

   Testado com uma gravação sintética (ruído de sala, zumbido de 50 Hz, 29 frases; v15: outra vez com 28 pedaços, as frases
   1-5 e 7-29, e cada pedaço cai na frase certa): a gravação limpa fica a
   -16.0 LUFS com ganho fixo, as frases ficam a ±1.5 LU umas das outras e as pontas de cada `line-NN.wav` abaixo
   de -63 dBFS. v7: também com uma voz sintética que **desce 9 dB em cada frase**, misturada com a música e o som do
   jogo: nenhum bloco de 400 ms das frases 3, 18 e 19 (as que têm música mais perto da voz) fica a menos de +8 dB do
   fundo (o pior: +9.0 dB, na frase 19).

4. **Encaixar**: medir cada `line-NN.wav` e escrever `src/data/voiceTiming.ts`:

   ```
   node scripts/fit-voice.mjs --files
   ```

   **`--squeeze`** (v10): deixa as pausas protegidas descer até aos mínimos do v9 (as respirações das viragens e a pausa do
   gráfico do S22 até 0.22 s, o cartão final até 0.6 s), sem cortar palavras: `node scripts/fit-voice.mjs --files --squeeze`.
   Só quando o relatório disser que não cabe sem ele (decide o coordenador; fica escrito no `voiceTiming.ts`).

   O relatório diz a duração total (tem de ficar ≤ 3:00), a pausa do cartão final e, para cada plano de cinema,
   se o clip gravado chega ("cabe", "usa x s do handle" ou "**NÃO CABE: faltam x s**"). No fim corre
   `scripts/score.mjs`: **a música volta a encaixar nas frases** e passa a baixar por baixo da voz.
   Se alguma coisa não couber: encurtar uma pausa (`pause` em `src/narration.ts`), regravar esse plano com mais
   margem (`handles` em `src/data/shotlist.json` e `node scripts/cinema/capture.mjs --shots S27`), ou, por
   último e só com a escolha do estudante, tirar uma frase (o relatório mostra quanto poupa a frase 5 e a 28).
   Se a voz disser uma palavra diferente do guião, mudar a frase em `SCRIPT.md` **e** em `src/narration.ts`
   (`text` e `spoken`): a legenda tem de ser igual ao que se diz.

5. **Verificar**: `node scripts/check-captions.mjs` (legendas iguais ao guião, tempos, nada tapado) e ver a
   pré-visualização a 1080p:

   ```
   bash scripts/render-chunks.sh out/same-night-preview.mp4 preview
   ```

   A composição põe cada frase no seu início (um `<Audio>` por frase), baixa o som do jogo e a cama de vento
   por baixo da voz (cerca de 20 dB abaixo, e mais um pouco enquanto alguém fala); a música já vem com o ducking.

   **O anel do clique em "Start disaster" (S10)** (v10, N4): tem de **fechar depois do fim de "night"** e antes do corte
   para o S11. Está preso ao clip (o S10 acaba no fotograma do clique real) e, com ele, ao corte do S11 (o início da frase
   11 menos 0.03 s e menos o que a pausa antes da 11 tem acima de 0.3 s): fecha ~0.24 s depois do fim da voz da frase 10
   (0.17 s com `--squeeze`), 1 fotograma antes do corte. Com a voz verdadeira, ver na pré-visualização que o anel aparece
   em "night" e fecha sobre "START DISASTER" depois de a voz acabar; se uma frase 10 muito arrastada acabar depois do
   corte, encurtar o fim dessa gravação (o silêncio do fim) e correr o `fit-voice.mjs` outra vez.

6. **Render final em 4K**, aos pedaços (um render inteiro já parou a meio num plano 4K):

   ```
   bash scripts/render-chunks.sh out/same-night-final.mp4
   ```

   Demora cerca de 40 minutos. Faz um bundle, o som do filme inteiro num wav, a imagem em pedaços de 1020
   fotogramas (um pedaço que falhe repete-se sozinho) e junta tudo sem recodificar. A cache dos pedaços é
   invalidada por um hash de tudo o que muda a imagem ou o som (o `src/`, os planos, o som do jogo, a voz,
   o `score.mjs` e o `score.wav`). No fim verifica o número de fotogramas e, com voz, que o som fica entre
   **-15 e -13.5 LUFS** (v6: com voz, o master é levado a **-14 LUFS**, o nível do YouTube, com um ganho fixo e
   true peak ≤ -1.5 dBTP; fora disso: wav antigo, voz em falta ou música alta demais).
   Não é possível "colar" a voz no vídeo 4K antigo sem o voltar a fazer: a voz muda os tempos dos cortes e das
   legendas.

7. **Legendas do YouTube**: `node scripts/export-srt.mjs` escreve `out/same-night.en.srt` (o texto exato das
   legendas e os tempos finais). **Atenção (v11, N5):** o vídeo **já tem as legendas queimadas na imagem**. Se carregares o
   .srt como faixa de legendas, quem as tiver ligadas vê-as **em duplicado**. Recomendação: **não carregar o .srt como faixa**;
   o texto pode ir, se quiseres, como transcrição na descrição ou no Devpost.

Para testar sem voz: `node scripts/fit-voice.mjs --synthetic 2.0 --dry` (ou 2.3). Para voltar ao ritmo de
referência: `node scripts/fit-voice.mjs --reference`.

## O som do jogo

O jogo não tem ficheiros de som: o vento, os pássaros, o fogo, a sirene e os cliques são sintetizados em código
(`src/render/audio.js`). O motor grava em cada fotograma o estado do som do jogo (fase do vento, nível do fogo,
último som pedido) e `scripts/game-sound.mjs` corre o **mesmo** `audio.js` num `OfflineAudioContext` com esse estado.
Os sons curtos são os que o jogo pediu nesse fotograma (a ignição, a sirene, o carro da cena do cigarro, os cliques
de "Clear brush" e, desde o v5, o clique real em "Start disaster"); só os acordes de fim de noite ("win"/"lose")
ficam fora do tríptico, porque o cartão de resultado não aparece. O acorde das estrelas ("win") entra no S14,
quando aparece o cartão das estrelas.

- `public/sound/bed.wav` (v5): a **cama de vento**, o vento calmo do jogo do início ao fim do filme (v11: **-49 LUFS** e mais
  escura). Garante que o fundo nunca cai a zero digital (por baixo dos gráficos e nos silêncios da música).
- **v11 (E1c): o filtro do chiado.** O vento e o fogo do jogo são quase ruído branco (24-40% da energia entre 2 e 8 kHz). O
  `game-sound.mjs` faz agora dois passos: (1) o ganho e o limitador de sempre → `public/sound/raw/<nome>.wav`; (2) um filtro do
  ffmpeg → `public/sound/<nome>.wav`: `highshelf=f=2500:g=-6` e um passa-baixo suave (`lowpass ... p=2`) a **3.2 kHz** nos planos de
  fogo, a **6 kHz** nos calmos e no `result.wav`, a **2.5 kHz** na cama; o `sfx-win.wav` (o acorde das estrelas) não é filtrado.
  `node scripts/game-sound.mjs --refilter` refaz só o 2.º passo a partir de `raw/` (sem o browser). Mudar o nível e o timbre do
  som do jogo é mistura, como o ganho por clip: o rótulo "Game footage" não muda.
- `public/sound/sfx-win.wav` (v5): o acorde das estrelas do jogo, sozinho, com o mesmo ganho do S14.
- **v12 (S6): o S09 e o S10 também em duas pistas**, com a mesma semente e o mesmo ganho do ficheiro inteiro: `S09-amb.wav` /
  `S10-amb.wav` (só o `ambienceBus` do jogo: vento e pássaros, com o filtro dos calmos) e `S09-sfx.wav` / `S10-sfx.wav` (só o
  `sfxBus`: os cliques de "Clear brush", o clique de "Start disaster" e o carro; sem filtro). A soma das duas é o ficheiro inteiro
  (resíduo -65 dB). No Remotion o `-amb` leva o ducking de sempre (0.2) e os cliques do S09 não baixam por baixo da voz (1.0); o
  `S10-sfx` fica a 0.2, como antes (o carro continua no S11). `node scripts/game-sound.mjs S09 S10` refaz os quatro (e os inteiros).

```
node scripts/game-sound.mjs                     # tudo, depois de gravar planos novos (precisa do servidor do jogo)
node scripts/game-sound.mjs S10 S14 bed sfx-win # so estes
node scripts/game-sound.mjs --refilter          # v11: so o filtro (2.o passo), a partir de public/sound/raw/
```

## Honestidade

- "Game footage" em todos os planos do jogo; "2.5× speed" no tríptico; "Dramatization" na beata;
  "Real output" no terminal; números só de `docs/devpost.md` ou do ecrã do jogo.
- O quartel é um substituto do jogo (Malveira não tem quartel): o S04 diz "Fire station: added for the game" e o S27 "not the
  2018 fire · invented station" (v12, S3: "stand-in" era ambíguo para um nativo). As etiquetas do canto não têm números que a voz
  não diga (v12, S3: saíram "100 m", "~130 m", "6" e "44"; as fontes com siglas ficam nos créditos do cartão final).
- A câmara mexe-se livremente, mas o mundo, o fogo e as cores são os do jogo. O jogo só recebe o parâmetro
  `?capture=hq`. Duas regras do motor, documentadas no sidecar de cada plano:
  - os anéis vermelhos do próprio jogo ficam maiores no S27 (CSS só na página filmada);
  - **regra da lente** (S04, S12, S13 e S14: câmaras baixas): os segmentos das riscas de vento a menos de 2 u da câmara de cinema não se
    desenham (entre 2 e 3 u desvanecem). A câmara do jogador nunca vai tão baixo; uma risca colada à lente vira
    uma mancha branca. Nos outros planos escolheu-se o momento da gravação para as riscas não passarem perto
    da lente (S09, S28: a sonda `scripts/cinema/streak-probe.mjs` e `streak-score.mjs`).
- Os cartões S15/S16 são o cartão do jogo capturado com a janela do jogo estreita (400 px): é o próprio CSS do
  jogo que parte o texto em mais linhas, para se ler no telemóvel.
- A música e os efeitos não mudam nenhum rótulo ("Game footage" diz respeito à imagem).

## A versão antiga (v1)

A composição `SameNightV1` (pasta `src/v1/`, gravações do ecrã com zoom) fica **só para comparação** no Remotion
Studio. **Não se publica.**

## Descrição do YouTube (rascunho para o coordenador colar)

O cartão final diz "Play the same night, free, in your browser.  Link in the description" (v12, N4). Rascunho em inglês (o vídeo é em
inglês). **O link para jogar só entra com a aprovação do estudante** (tem o utilizador do GitHub). A descrição não fala de
ferramentas de IA: isso fica escrito na página do Devpost e no README da raiz.
v11 (E3, E4, N5): o que saiu do vídeo está aqui: o subtítulo, para quem é, "on a computer; English for now, Portuguese next"
(do cartão final) e uma linha a apontar para o Devpost sobre como foi construído e verificado (os números da prova ficam lá).
v13 (S2): uma linha sobre o FireSmart Canada (o cartão "The law" do jogo já o mostra; "advice, not a law"); no vídeo, a etiqueta do canto
do S07 diz "FireSmart Canada: similar advice". Nada no cartão final (E3).
v17 (E9, decisão do estudante a 03/12): a frase 25 e o terminal dos testes (S25) saíram do vídeo; a linha dos testes ficou aqui
(e no Devpost). O 251 confere-se com `npm test` no congelamento do código (13/12).

```
Same Night: one real wildfire, three plans.

In October 2018, a real wildfire came down the Serra de Sintra, past the village of Malveira da Serra (Cascais), near Lisbon.
Around 700 firefighters fought it; no one died.
Same Night is a free 3D browser game: prepare that real village, then face that night's real wind.
Made for 12- to 17-year-olds in Portuguese villages next to forest. The aim: they take what they learn home, to the adults
who own the land and have to clear it.

Play it free in your browser (on a computer; in English for now, Portuguese next): https://pdramos.github.io/genhacks-2026/?seed=1960

About this video
- Filmed inside the real game with a scripted camera, rendered frame by frame; the map, fire, game sounds and
  results are the game's own (some markers drawn larger for the video).
- "Your plan" is a sensible example plan from our tests (181/194).
- The game's "The law" card also shows FireSmart Canada's advice for the ground around homes (advice, not a law).
- The fire station was added for the game.
- Music and sound accents: composed in code for this video.
- Every 3D piece is built in code.

Credits
- Map data © OpenStreetMap contributors, ODbL 1.0
- Elevation: Copernicus DEM GLO-90 (© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018,
  provided under COPERNICUS by the European Union and ESA), via the Open-Meteo Elevation API (CC BY 4.0)
- Wind: ERA5 (Copernicus Climate Change Service) via the Open-Meteo historical weather API (CC BY 4.0)
- Official burned-area map: ICNF (Instituto da Conservação da Natureza e das Florestas)
- Burned area (cross-check): Copyright (C) European Union, 1995-2025, EFFIS, Copernicus Emergency Management Service,
  CC BY 4.0 (changed: cut into the game grid)
- 3D: Three.js (MIT) · font: Fredoka (SIL Open Font License)

251 automated tests, 0 failing: each one is a game rule the computer checks by itself, like "a strong wind makes
the same fire stronger". Rerun them with npm test.
How it is built, and how it was checked against the real fire: see the Devpost page.
How it was made, tools and credits: https://devpost.com/software/same-night-one-real-wildfire-three-plans
```

Legendas: o vídeo já tem as legendas queimadas na imagem; **não carregar** o `out/same-night.en.srt` como faixa (ficavam em
duplicado; ver o passo 7).

v9 (R1): a linha "Every 3D piece is built in code" saiu do cartão final e ficou aqui na descrição (o devpost também o
diz). v11 (E3, decisão do estudante: "muito texto desnecessário"): o cartão final só tem o título, UMA linha de chamada, os
créditos dos dados (pequenos) e "Game footage". O subtítulo ("Same Night: one real wildfire, three plans." é a 1.ª linha da
descrição), para quem é (a frase do devpost) e "on a computer; in English for now, Portuguese next" ficam só aqui.

## O resultado do questionário de 12/12 (v11, E3)

A ranhura `playtestLine` do cartão final (v9, R7) **saiu**: o estudante disse "não se volta a pôr mais texto no cartão final".
Se o questionário de 12/12 der resultado (N >= 5, os números crus com o N e os limites, e o OK do estudante), a linha vai para a
**descrição do YouTube** (acima) e para o **Devpost** (coordenador e estudante), não para o vídeo.
