// A ORDEM DOS PLANOS e ONDE CADA UM COMECA (os mesmos ids do src/data/shotlist.json).
// v4: os cortes ja nao estao em segundos fixos. Cada corte e um MOMENTO DE UMA FRASE (src/narration.ts):
// por exemplo { line: 9, edge: "start" } = o S09 comeca quando a voz comeca a frase 9.
// A duracao de cada plano = do seu corte ao corte seguinte. Quando a voz verdadeira chegar,
// scripts/fit-voice.mjs escreve as duracoes das frases e os planos esticam ou encolhem sozinhos
// (os planos de cinema tem margens gravadas a mais no fim: "handles").
// Nas dissolucoes, o corte e o MEIO da dissolucao.
import { CARD_DEFS, CUE, CUT_AT, END, ENDCARD_LEAD, LINES, NIGHTS_AT, NIGHTS_PLAN, endHold, filmEnd, lineEnd, lineStart, pauseOf, timeOf, type Anchor, type CaptionPos } from "./narration.ts";

export const FPS = 30;

export type ShotId =
  | "S01" | "S02" | "S03" | "S04" | "S05" | "S07" | "S08" | "S09" | "S10"
  | "S11" | "S12" | "S13" | "S14" | "S15" | "S16" | "S17a" | "S17b" | "S18" | "S19"
  | "S20" | "S21" | "S22" | "S23a" | "S23b" | "S27" | "S28";

type ShotDef = { id: ShotId; cut: Anchor | "start"; what: string };

// v10 (N1): o que a pausa antes da frase 11 tem a mais do que os 0.3 s do v9 (no maximo 0.5 s; numa voz lenta encolhe com ela)
const EXTRA11 = Math.min(0.5, Math.max(0, pauseOf(11) - 0.3));

// cut: { line, edge: "start", off } = o inicio da frase (+ off segundos); { line, word } = quando a voz diz a palavra.
// v11 (E4): os cortes que a regra de leitura mede vem de CUT_AT (src/narration.ts): o mesmo momento nos dois sitios.
export const SHOT_DEFS: ShotDef[] = [
  { id: "S01", cut: "start", what: "Noite sem plano: o fogo desce a ravina (helicoptero)" },
  { id: "S02", cut: { line: 2, off: -0.1 }, what: "Casas intactas a frente, o nucleo em chamas atras (drone)" },
  { id: "S03", cut: { line: 3, off: -0.15 }, what: "De dia: grua que revela o vale e o titulo" },
  { id: "S04", cut: { line: 4, off: -0.05 }, what: "A manga do vento e a subida ate a vista de cima" },
  // a vista de cima vira o mapa oficial (dissolucao alinhada) logo depois de "official map" (v11; era "burn map")
  { id: "S05", cut: CUT_AT.S05, what: "Mapa oficial e o nosso fogo, lado a lado (sem numero)" },
  // v15 (E6): o S06 (o cartao do jogo com os tres planos) saiu com a frase 6: o S05 corta direto para o S07 (o triptico S18 mostra os tres
  // planos). O id S06 nao se reaproveita (os outros planos ficam com os seus ids).
  { id: "S07", cut: CUT_AT.S07, what: "As faixas da lei a brilhar" },
  { id: "S08", cut: CUT_AT.S08, what: "Os seis ?" },
  // v15 (E5): o S09 fica >= 1.5 s depois da frase 9 (o respiro antes da 10, no handle de depois: a camara parada e o contorno da parcela)
  { id: "S09", cut: CUT_AT.S09, what: "Seis cliques reais de Clear brush" },
  { id: "S10", cut: CUT_AT.S10, what: "O ecra do jogo inteiro e o clique em Start disaster" },
  // v10 (N1): a pausa antes da 11 passou de 0.3 para 0.8 s, mas o S10 nao pode crescer (2.67 s + 0.5 s de handle): o corte
  // do S11 recua o que a pausa ganha (EXTRA11, ate 0.5 s) e o S11 abre mais cedo, dentro do handle de antes do clip (START_K),
  // so com o som do jogo (vento, carro), antes de a voz da 11 entrar. O S10 fica igual e "lands" continua no toque da beata.
  // v11 (R1): no handle de antes a camara ja nao esta parada: arranca do repouso numa rampa de 0.5 s (camera.preRamp do S11).
  { id: "S11", cut: { line: 11, off: -0.03 - EXTRA11 }, what: "A beata (dramatizacao)" },
  { id: "S12", cut: CUT_AT.S12, what: "O vento real empurra o fogo para sul" },
  { id: "S13", cut: CUT_AT.S13, what: "A faixa limpa segura o fogo" },
  { id: "S14", cut: CUT_AT.S14, what: "Manha: o quartel salvo, 2 estrelas" },
  { id: "S15", cut: CUT_AT.S15, what: "Cartao do jogo: o perito salvou mais 13 casas" },
  { id: "S16", cut: CUT_AT.S16, what: "Cartao do jogo: Try again (same night)" },
  { id: "S17a", cut: CUT_AT.S17a, what: "Vista de cima do ?: o teu plano -> o do perito" },
  // v16 (E5): o corte vem de CUT_AT (o mesmo momento); o plano entra em k 15 da toma regravada (START_K, mais abaixo)
  { id: "S17b", cut: CUT_AT.S17b, what: "A beata aterra cercada (perito)" },
  { id: "S18", cut: CUT_AT.S18, what: "Triptico: a mesma noite, tres planos" },
  { id: "S19", cut: CUT_AT.S19, what: "A coluna do perito alarga" },
  { id: "S20", cut: CUT_AT.S20, what: "Cartao do jogo: Village saved! 194/194" },
  // v16 (E7): o S21 fica so com a pergunta "Was that the plan, or just luck?" (os seis aneis e a etiqueta sairam)
  { id: "S21", cut: CUT_AT.S21, what: "Orbita alta: a pergunta (plano ou sorte?)" },
  // v16 (E7): entra com "So we played": as 120 noites a jogar (dados reais do simulador), que voam para as barras 68 e 10
  { id: "S22", cut: CUT_AT.S22, what: "As 120 noites a jogar e as barras 68 contra 10, em 100" },
  { id: "S23a", cut: CUT_AT.S23a, what: "Vista de cima, de dia (a pergunta)" },
  { id: "S23b", cut: CUT_AT.S23b, what: "O mapa oficial com o nosso fogo por cima: a direcao, nao a forma" },
  // v17 (E9, decisao do estudante: "Sim, tirar"): o S25 (o terminal) saiu com a frase 25. O mapa do S23b corta direto para o S27.
  { id: "S27", cut: CUT_AT.S27, what: "Fecho: a noite sem plano, aneis vermelhos" },
  // v8 (R1): o S27 fica parado 1.0 s depois de "lost" (a perda respira; era 0.3 s), depois o match cut queimado ->
  // intacto e ~0.9 s de silencio antes da frase 28 (pausa da frase 28 = 1.9 s). Os 0.7 s a mais sao elasticos: numa voz
  // lenta a pausa da 28 desce primeiro ate 1.2 s (ELASTIC_STEPS em src/narration.ts) e o corte volta a +0.3 s; o dia
  // continua com 0.9 s de silencio enquanto a pausa for >= 1.2 s.
  // v13 (E5): o S27 e um momento-chave: o respiro da pausa 28 (BREATH_GAME em src/narration.ts) fica TODO no S27 parado (o corte fica sempre
  // 0.9 s antes da frase 28; o dia continua com 0.9 s de silencio). Ate 1.9 s de pausa da o mesmo que a conta do v8; abaixo de 1.2 s, +0.3 s.
  // v14 (E5): o S27 tem >= 2.0 s depois de "lost" (o piso dos momentos-chave); a toma (9.2 s + 2.5 s) nao chega, por isso o clip comeca ate 8
  // fotogramas mais cedo (BREATH_TAKE em src/narration.ts; placeClipWith recua o kCut sozinho), e o som do jogo desce antes do corte (S1).
  { id: "S28", cut: { line: 27, edge: "end", off: Math.max(0.3, pauseOf(28) - 0.9) }, what: "A aldeia intacta, de dia, e o cartao final" },
];

// v9 (R6): as tres caixas "houses saved" do triptico (v11: sem "by morning") (S18) entram uma a uma, pela ordem da historia (sem plano, o teu plano,
// o perito): a caixa i comeca em CUE.scores18 + i x step e demora "in" (src/scenes/Triptych.tsx). As tres notas da musica
// caem nas mesmas entradas (scripts/score.mjs). A 3.a fica completa em CUE.scores18 + 0.75 s; a frase 19 comeca, no minimo,
// 1.2 s depois do fim da 18 (ELASTIC_STEPS), ou seja CUE.scores18 + 1.1 s.
export const TRIPTYCH_SCORES = { step: 0.25, in: 0.25 };

// Dissolucoes (em fotogramas), centradas no corte ENTRE este plano e o seguinte.
export const DISSOLVE_AFTER: Partial<Record<ShotId, number>> = {
  S04: 12, // a vista de cima do 3D vira o mapa oficial (alinhado pelos cantos)
  S09: 10, // os 6 cliques -> o plano inteiro pronto (o porta-moedas salta de EUR 18,500 para EUR 1,410: elipse de tempo)
  S19: 8, // a coluna do perito -> o cartao "Village saved!"
  // v17 (E7): a ponte: o fim do S21 (a orbita parada sobre a aldeia do perito) funde-se no mapa da 1.a noite do perito, alinhado pelos
  // cantos (homografia: src/data/bridge21.json, scripts/bridge21.mjs), que depois assenta em grande (src/scenes/Nights.tsx)
  S21: 12,
  S23a: 12, // de novo: a vista de cima -> o mapa oficial
};
// v18 (E5, "uma coisa de cada vez"): quantos fotogramas ANTES do corte comeca a dissolucao (por omissao, metade dela: centrada no corte).
// S21 -> S22: a dissolucao (12 fotogramas) comeca 15 antes do corte e acaba 3 antes: a malha da aldeia ja esta inteira e PARADA quando a
// legenda antiga sai (2 fotogramas antes do corte, N3) e quando a nova entra (no corte), e so desdobra 0.21 s depois (src/narration.ts,
// NIGHTS_PLAN). Com 14 a legenda antiga saia no ultimo fotograma da dissolucao.
export const DISSOLVE_LEAD: Partial<Record<ShotId, number>> = { S21: 15 };
export const dissolveLeadOf = (id: ShotId) => DISSOLVE_LEAD[id] ?? (DISSOLVE_AFTER[id] ?? 0) / 2;

const f = (sec: number, fps = FPS) => Math.round(sec * fps);
const CUT_SEC: Record<string, number> = Object.fromEntries(SHOT_DEFS.map((s) => [s.id, s.cut === "start" ? 0 : timeOf(s.cut)]));

export const SHOTS = SHOT_DEFS.map((s, i) => {
  const from = CUT_SEC[s.id];
  const to = i + 1 < SHOT_DEFS.length ? CUT_SEC[SHOT_DEFS[i + 1].id] : filmEnd();
  return { id: s.id, what: s.what, seconds: (f(to) - f(from)) / FPS };
});

// v10 (N1): o k do clip no corte, quando o plano comeca DE PROPOSITO mais cedo no clip (src/cinemaShots.ts, placeClipWith).
// S11: menos os fotogramas que o corte recuou, para o clip estar no mesmo k quando a voz comeca a frase 11 (igual ao v9).
// v16 (E5, Ronda 12): S17b = 15 (0.5 s): a toma foi regravada com o relogio 1.1 s mais cedo (T0+3.3; public/cinema/S17b.json) e o plano entra
// 0.5 s DENTRO do mesmo movimento de camara (os mesmos keyframes, outCubic de 2.8 s, a mesma deriva): no corte o jogo esta em T0+3.8 (0.6 s mais
// cedo do que no v15, por isso a beata aterra ~0.6 s mais tarde no plano, logo depois de "too") e a camara ja vai lanca (o corte esconde o
// arranque, como pedia a Ronda 12). Assim a camara fica abaixo de 20% da velocidade maxima do plano desde o fim da frase 17 ate ao corte
// (medido: E5-tabela.md, secao 3; a curva por fotograma no pacote). O ultimo fotograma do plano nunca passa do k 92 (T0+6.367, sem chama:
// BREATH_TAKE em src/narration.ts).
export const START_K: Partial<Record<ShotId, number>> = {
  S11: -(f(timeOf({ line: 11, off: -0.03 })) - f(CUT_SEC.S11)),
  S17b: 15,
};

// Fotograma do filme em que o plano comeca (no corte).
export const cutAt = (id: ShotId, fps = FPS) => f(CUT_SEC[id], fps);
export const framesOf = (id: ShotId, fps = FPS) => {
  const i = SHOT_DEFS.findIndex((s) => s.id === id);
  const next = SHOT_DEFS[i + 1];
  return (next ? cutAt(next.id, fps) : f(filmEnd(), fps)) - cutAt(id, fps);
};
export const totalFrames = (fps = FPS) => f(filmEnd(), fps);
// Os ultimos fotogramas: escurecer (END.fade) e preto parado (END.black).
export const fadeFrames = (fps = FPS) => ({ fade: f(END.fade, fps), black: f(END.black, fps) });

// ---------------------------------------------------------------------------------------------
// AS LEGENDAS COM TEMPOS (segundos do filme), a partir das frases.
//  - o 1.o cartao de uma frase entra 0.1 s antes da voz (ou exatamente no corte, se houver um corte perto);
//  - o 2.o cartao (frases partidas) entra na pausa marcada em CARD_DEFS ("from");
//  - o ultimo cartao fica ate 0.5 s depois do fim da voz, mas nunca passa o inicio do cartao
//    seguinte nem um corte que venha depois do fim da voz (nao atravessa cortes de forma estranha);
//  - v10 (N1): se o cartao seguinte entra NUM CORTE e o intervalo e de 0.15-0.3 s, o cartao ja nao se cola ao seguinte: sai
//    com a voz (LINGER) e os ultimos fotogramas do plano ficam sem legenda (a respiracao antes da frase 3 e da 20);
//  - v10 (N3): dois cartoes seguidos no MESMO sitio, com a troca FORA de um corte: 2 fotogramas vazios entre eles (GAP_FRAMES,
//    a norma de broadcast; sobre fundo escuro, a troca seca quase nao se via). As trocas nos cortes ficam no fotograma do corte.
export type Card = { line: number; from: number; to: number; text: string; pos?: CaptionPos };
const LEAD = 0.1;
const LINGER = 0.5;
// v16 (E5): um cartao curto demais para a regra das legendas fica ate ao corte seguinte, se esse corte vier ate SHORT_CARD_HOLD s depois da voz
// (no v11-v15 era 1.0 s; o unico cartao curto e o "this one too." do S17b, e o corte do S18 passou a ~1.5 s depois da frase 17)
const SHORT_CARD_HOLD = 1.6;
const CUTS = SHOT_DEFS.slice(1).map((s) => CUT_SEC[s.id]);
export const GAP_FRAMES = 2;
// v17 (N2): o intervalo maximo entre dois cartoes do mesmo plano que ainda se fecha (s) e os cartoes que se estenderam
const N2_GAP = 0.5;
export const CARD_N2: { n: number; line: number; fromTo: number; to: number; text: string }[] = [];
// v18 (N3): as trocas de 0 fotogramas que passaram a 2 (CARD_N3) e as que ficaram por causa da regra de leitura (CARD_N3_KEPT)
export const CARD_N3: { n: number; line: number; text: string; at: number; toWas: number }[] = [];
export const CARD_N3_KEPT: { n: number; line: number; text: string; at: number; dur: number; durWith: number; need: number }[] = [];
// as regras de leitura do scripts/check-captions.mjs (2.5 palavras/s + 0.5 s): o intervalo nunca deixa um cartao curto demais
const READ = { wordsPerSec: 2.5, margin: 0.5 };
// v10 (N3): as trocas que ganharam o intervalo (para os relatorios)
export const CARD_GAPS: { line: number; atSec: number; text: string }[] = [];

export const CARDS: Card[] = (() => {
  const need = (c: { text: string }) => c.text.split(/\s+/).filter(Boolean).length / READ.wordsPerSec + READ.margin;
  const starts: number[] = [];
  CARD_DEFS.forEach((c, i) => {
    const first = i === 0 || CARD_DEFS[i - 1].line !== c.line;
    if (!first) {
      // v11: "from" pode ser uma lista de momentos (entra no mais tardio)
      let t = Math.max(...(Array.isArray(c.from) ? c.from : [c.from!]).map(timeOf));
      // v11 (chain): nunca antes de o cartao de antes cumprir a regra das legendas (em fotogramas inteiros, como o check)
      if (c.chain) t = Math.max(t, (f(starts[i - 1]) + Math.ceil(need(CARD_DEFS[i - 1]) * FPS - 1e-6)) / FPS);
      starts.push(t);
      return;
    }
    let t = Math.max(0, lineStart(c.line) - LEAD);
    // um corte perto do inicio da frase: o cartao entra no corte
    const near = CUTS.find((cut) => cut >= t - 0.3 && cut <= t + 0.15);
    if (near !== undefined) t = near;
    starts.push(t);
  });
  const atCut = (sec: number) => CUTS.some((cut) => Math.abs(f(cut) - f(sec)) <= GAP_FRAMES);
  const cards: Card[] = CARD_DEFS.map((c, i) => {
    const from = starts[i];
    const next = CARD_DEFS[i + 1];
    let to: number;
    if (next && next.line === c.line) to = starts[i + 1];
    else {
      const end = lineEnd(c.line);
      to = end + LINGER;
      const cutAfter = CUTS.find((cut) => cut > end - 0.05 && cut < to);
      if (cutAfter !== undefined) to = Math.max(cutAfter, end + 0.1);
      // v11 (N1): um cartao que ficaria abaixo da regra das legendas fica ate ao corte seguinte (no maximo 1 s depois da voz e
      // nunca por cima do cartao seguinte): o "this one too." do S17b fica ate ao corte do S18, que agora e 0.45 s antes da 18
      // v16 (E5): ate 1.6 s depois da voz (era 1.0 s): o respiro do S17b cresceu para ~1.5 s e o "this one too." continua ate ao corte do S18
      else if (f(to) - f(from) < Math.ceil(need(c) * FPS - 1e-6)) {
        const later = CUTS.find((cut) => cut >= to - 1e-6 && cut <= end + SHORT_CARD_HOLD && (!next || cut <= starts[i + 1] + 1e-6));
        if (later !== undefined) to = later;
      }
      if (next?.pos === "endcard") {
        // a legenda antes do cartao final acaba quando o cartao comeca a entrar (o titulo nao fica por baixo dela)
        to = Math.min(to, starts[i + 1], CUE.play - ENDCARD_LEAD);
      } else if (next) {
        if (starts[i + 1] < to) to = starts[i + 1];
        const gap = starts[i + 1] - to;
        // colado ao seguinte (sem piscar), a nao ser que o seguinte entre num corte depois de uma respiracao (v10, N1) e o
        // cartao continue a cumprir a regra de leitura sem o tempo a mais (o "this one too." do S17b precisa dele: fica colado)
        const words = c.text.split(/\s+/).filter(Boolean).length;
        const breath = gap >= 0.15 && atCut(starts[i + 1]) && f(to) - f(from) >= Math.ceil((words / READ.wordsPerSec + READ.margin) * FPS - 1e-6);
        if (gap < 0.3 && !breath) to = starts[i + 1];
      }
      if (!next) to = Math.min(filmEnd() - END.black, end + endHold() + END.fade);
    }
    return { line: c.line, from: f(from) / FPS, to: f(to) / FPS, text: c.text, pos: c.pos };
  });
  // v10 (N3): 2 fotogramas vazios nas trocas encadeadas no mesmo sitio, fora dos cortes
  for (let i = 0; i + 1 < cards.length; i++) {
    const a = cards[i], b = cards[i + 1];
    const swap = f(b.from);
    if (f(a.to) !== swap || (a.pos ?? "bottom") !== (b.pos ?? "bottom") || atCut(b.from)) continue;
    const words = a.text.split(/\s+/).filter(Boolean).length;
    if ((swap - GAP_FRAMES - f(a.from)) / FPS + 1e-6 < words / READ.wordsPerSec + READ.margin) continue; // ficaria curto: fica colado
    a.to = (swap - GAP_FRAMES) / FPS;
    CARD_GAPS.push({ line: b.line, atSec: b.from, text: b.text });
  }
  // v17 (N2): dois cartoes seguidos no MESMO plano com um intervalo < 0.5 s: o 1.o fica ate 2 fotogramas antes do seguinte (a caixa nao
  // "pisca"). Nunca por cima de um corte (o 19 -> 20, o corte S17b -> S18, fica) nem antes do cartao final (a legenda 28 sai quando o
  // titulo do cartao final comeca a entrar: nunca texto por cima de texto). Os que ficam < 0.5 s estao no relatorio (CARD_SHORT_GAPS).
  for (let i = 0; i + 1 < cards.length; i++) {
    const a = cards[i], b = cards[i + 1];
    const gap = f(b.from) - f(a.to);
    if (gap <= GAP_FRAMES || gap >= N2_GAP * FPS || b.pos === "endcard") continue;
    if (CUTS.some((cut) => f(cut) >= f(a.to) && f(cut) <= f(b.from))) continue;
    CARD_N2.push({ n: i + 1, line: a.line, fromTo: a.to, to: (f(b.from) - GAP_FRAMES) / FPS, text: a.text });
    a.to = (f(b.from) - GAP_FRAMES) / FPS;
  }
  // v18 (N3, novo-acessibilidade): as trocas que ainda ficavam com 0 fotogramas (nos cortes, ou onde o v10 nao as abria) ganham 2 fotogramas
  // vazios (o minimo da Netflix; conta sobretudo no SRT): o cartao de ANTES acaba 2 fotogramas mais cedo e a entrada do seguinte NAO mexe
  // (esta presa a voz ou ao corte). Guarda: nenhum cartao fica abaixo da regra de leitura (palavras/2.5 + 0.5 s, em fotogramas inteiros);
  // se ficasse, a troca fica como estava e vai para o relatorio (CARD_N3_KEPT).
  for (let i = 0; i + 1 < cards.length; i++) {
    const a = cards[i], b = cards[i + 1];
    if (f(a.to) !== f(b.from) || b.pos === "endcard") continue;
    const words = a.text.split(/\s+/).filter(Boolean).length;
    const needF = Math.ceil((words / READ.wordsPerSec + READ.margin) * FPS - 1e-6);
    if (f(b.from) - GAP_FRAMES - f(a.from) < needF) {
      CARD_N3_KEPT.push({ n: i + 1, line: a.line, text: a.text, at: b.from, dur: (f(b.from) - f(a.from)) / FPS, durWith: (f(b.from) - GAP_FRAMES - f(a.from)) / FPS, need: needF / FPS });
      continue;
    }
    CARD_N3.push({ n: i + 1, line: a.line, text: a.text, at: b.from, toWas: a.to });
    a.to = (f(b.from) - GAP_FRAMES) / FPS;
  }
  return cards;
})();
// v17 (N2): os intervalos entre cartoes seguidos que ficaram < 0.5 s (e > 2 fotogramas), com o motivo
export const CARD_SHORT_GAPS = CARDS.slice(0, -1).map((a, i) => ({ n: i + 1, a, b: CARDS[i + 1], gap: CARDS[i + 1].from - a.to }))
  .filter((x) => x.gap > GAP_FRAMES / FPS + 1e-6 && x.gap < N2_GAP)
  .map((x) => ({ cards: `${x.n} -> ${x.n + 1}`, gap: x.gap, why: CUTS.some((cut) => f(cut) >= f(x.a.to) && f(cut) <= f(x.b.from)) ? "corte entre os dois (fica)" : x.b.pos === "endcard" ? "antes do cartao final (o titulo entra; a legenda sai antes)" : "?" }));

// v11 (E4): o momento em que o 68 entra (o 2.o cartao da frase 21 e o numero do grafico, no mesmo fotograma: src/scenes/Nights.tsx)
export const CARD_FROM = (line: number, includes: string) => {
  const c = CARDS.find((x) => x.line === line && x.text.includes(includes));
  if (!c) throw new Error(`nao ha cartao da frase ${line} com "${includes}"`);
  return c.from;
};
export const NUM68_AT = CARD_FROM(21, "68");

// v15 (S2, novo-tipografo): no triptico (S18) a etiqueta "Game footage · 2.5× speed" ficava so por baixo de "● Doing nothing" e, a 390 px,
// parecia o subtitulo desse painel (os tres estao a 2.5x). Passa para baixo, ao centro, no sitio da legenda (src/components/Label.tsx,
// "bottom-center"), quando a legenda 18 ja saiu e as tres caixas dos numeros ja entraram: >= 0.5 s depois de a ultima caixa acabar de entrar
// (E5: uma coisa de cada vez). Fica ate ao corte do S19 (que nao muda: a etiqueta volta ao canto de cima, onde sempre esteve, e a legenda 19
// entra em baixo). Se o S18 for curto demais (uma voz muito lenta), nao troca.
export const S18_SPEED_SWAP = (() => {
  const boxesIn = CUE.scores18 + 2 * TRIPTYCH_SCORES.step + TRIPTYCH_SCORES.in;
  const card18 = CARDS.filter((c) => c.line === 18).at(-1)!;
  const at = Math.max(boxesIn + 0.5, card18.to + 0.5);
  const until = cutAt("S19") / FPS;
  return { at, until, boxesIn, on: until - at >= 1.5 };
})();

// v16 (E7): AS 120 NOITES do S22 (src/scenes/Nights.tsx), em segundos do filme. Substitui os seis aneis e a etiqueta do S21 (v11-v15).
// v17 (E7): as primeiras noites tem um plano proprio (NIGHTS_PLAN em src/narration.ts, em segundos depois do corte do S22):
//  - big: a 1.a noite em GRANDE (o mapa do perito a esquerda, vindo da ponte do S21; o de "Doing nothing" a direita), com os seis "?" e o
//    pulso do "?" escolhido (pulses[0]) quando o fogo nasce; joga mais devagar (rate) para o fogo se ver a espalhar;
//  - medium: a 2.a noite (e a 3.a, se couber) em MEDIO, cada uma com o seu pulso; o rotulo "Each time, the fire starts at a random ?" entra
//    com o pulso da 2.a (label) e sai antes de o contador subir (labelOut);
//  - starts[j]: quando a noite j+1 comeca. Depois das noites em medio, a grelha aparece (toCell) e as outras comecam cada vez mais depressa
//    (curva x^GAMMA) ate a 120.a, que comeca com "twenty" (fillTo). O contador "Played N times" conta as noites que ja comecaram;
//  - frames: as noites com a aldeia toda salva ganham moldura ("saved the whole village"); counterMove: o contador sobe e encolhe (S1: fica
//    por cima das barras); morph: as 120 do perito voam para a barra (MORPH s, nunca depois do 68: NUM68_AT); titleIn: o titulo entra
//    (depois de o contador subir: nunca texto por cima de texto); doing / doingMorph: o mesmo para "Doing nothing" (nunca depois de "ten");
//  - plucks: as seis notas da musica (N1): uma no pulso de cada noite em medio ou grande, as outras com intervalos a encolher, a ultima em
//    "twenty".
export const NIGHTS = (() => {
  const GAMMA = 0.55, MORPH = 0.8, COUNT = 120;
  const P = NIGHTS_PLAN;
  const c = cutAt("S22") / FPS; // o fotograma do corte
  const fillTo = timeOf(NIGHTS_AT.fillTo);
  const p1 = c + P.p1, p2 = c + P.p2, p3 = P.p3 !== null ? c + P.p3 : null;
  // as noites em grande/medio: [inicio, fim da fase] (o pulso no inicio)
  // v18: e o RELOGIO de cada uma (src/scenes/Nights.tsx, stepAt): birth = os primeiros segundos com o fogo pequeno no "?" (so os passos 0 e 2);
  // flip = a ultima mudanca visivel (o fim do fogo: os quadrados ainda a arder ficam ardidos); depois o mapa fica parado ate ao fim da fase.
  // A 1.a noite acaba 0.3 s antes de encolher (v17: jogava ate 0.1 s antes); a 2.a como no v17 (0.07 s), com o fogo a nascer devagar (N1).
  type Shown = { j: number; from: number; to: number; size: "big" | "medium"; birth: number; flip: number };
  const shown: Shown[] = [
    { j: 0, from: p1, to: c + P.big1End, size: "big", birth: 0, flip: c + P.n1Flip },
    { j: 1, from: p2, to: c + P.n2End, size: "medium", birth: P.n2Birth, flip: c + P.n2Flip },
  ];
  if (p3 !== null) shown.push({ j: 2, from: p3, to: c + P.n3End!, size: "medium", birth: P.n2Birth, flip: c + P.n3End! - 0.07 });
  const gridFrom = c + P.gridFrom;
  const first = shown.length; // a 1.a noite que joga so na grelha
  const span = Math.max(0.3, fillTo - gridFrom);
  const starts = Array.from({ length: COUNT }, (_, j) => (j < first ? shown[j].from : gridFrom + span * Math.pow((j - first) / (COUNT - 1 - first), GAMMA)));
  const frames = timeOf(NIGHTS_AT.frames);
  const morphTo = Math.min(timeOf(NIGHTS_AT.morph) + MORPH, NUM68_AT - 0.05);
  const morph = Math.max(frames + 0.5, morphTo - MORPH);
  // S1: o rotulo sai, o contador sobe (0.3 s), o titulo entra (0.2 s): uma coisa de cada vez
  const labelOut = Math.min(timeOf(NIGHTS_AT.labelOut), morph - 0.55);
  const counterMove = labelOut + 0.25;
  const titleIn = Math.max(morph + 0.05, counterMove + 0.35);
  const doing = timeOf(NIGHTS_AT.doing);
  const doingMorphTo = Math.min(timeOf(NIGHTS_AT.doingMorph) + 0.7, CUE.ten - 0.05);
  const doingMorph = Math.max(doing + 0.3, doingMorphTo - 0.7);
  // N1: as seis notas: uma no pulso de cada noite mostrada, as outras com intervalos a encolher (3, 2.2, 1.6, 1.2...), a ultima em "twenty"
  const pulses = shown.map((x) => x.from);
  const rest = 6 - pulses.length;
  const w = Array.from({ length: rest }, (_, i) => Math.pow(0.72, i));
  const W = w.reduce((a, b) => a + b, 0);
  const last = pulses[pulses.length - 1];
  let acc = 0;
  const plucks = [...pulses, ...w.map((x) => { acc += x; return last + ((fillTo - last) * acc) / W; })];
  return {
    COUNT, GAMMA, c, P, shown, first, fillFrom: p1, fillTo, gridFrom, starts, frames, morph, morphTo: Math.max(morph + 0.3, morphTo),
    label: c + P.p2, labelOut, counterMove, titleIn, doing, doingMorph, doingMorphTo: Math.max(doingMorph + 0.3, doingMorphTo), plucks, pulses, tail: 0.9,
  };
})();

// Para os relatorios: onde cada frase comeca e acaba.
export const LINE_TIMES = LINES.map((l) => ({ n: l.n, start: lineStart(l.n), end: lineEnd(l.n) }));
