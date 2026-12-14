// A NARRACAO MANDA NO FILME (v4). As frases de video/SCRIPT.md, palavra a palavra.
// v15 (E6, decisao do estudante de 02/12): a frase 6 ("After the fire, you compare three plans.") e o cartao S06 SAIRAM. Ficam 28 frases
// com a numeracao antiga (1-5 e 7-29: a 20 continua a ser "a 20"); por isso o codigo nunca assume que as frases vao de 1 a 29 seguidas
// (LINE_NUMBERS, mais abaixo; e o scripts/fit-voice.mjs atribui os pedacos da gravacao a estes numeros).
// Cada frase tem um INICIO e uma DURACAO; tudo o resto (cortes, legendas, numeros dos graficos,
// aneis) e marcado RELATIVO a uma frase, por isso quando a voz verdadeira chegar so mudam
// 28 duracoes (src/data/voiceTiming.ts, escrito por scripts/fit-voice.mjs) e o filme acerta-se sozinho.
//
//   text   = a legenda (= SCRIPT.md, com os numeros escritos como no guiao: "2018", "68", "120").
//   spoken = o que se DIZ (os numeros por extenso). Conta as palavras ditas e serve para saber
//            em que momento da frase cai cada palavra (proporcional as silabas, com pausas nas virgulas).
//   pause  = o silencio ANTES desta frase (depois do fim da anterior), em segundos. v11 (E4): nas frases que vem
//            depois de um ecra que nao e o jogo (graficos, mapa, cartoes, triptico, terminal), a pausa CRESCE sozinha
//            ate o ecra ficar o tempo de o ler (a regra de leitura do estudante: READ_SCREENS, mais abaixo).
//
// Sem voz, cada frase dura palavras ditas / REF_PACE (2.1 palavras por segundo: um ritmo calmo,
// "como a falar com um amigo"). Ver scripts/fit-voice.mjs para os totais a 2.0 / 2.1 / 2.3.
//
// pos (onde fica a legenda; por omissao em baixo):
//   "top"       = em cima, so quando em baixo tapava algo (o quartel no S13/S14/S28, o "?" no S17a,
//                 os aneis vermelhos no S27);
//   "under-hud" = em cima mas por baixo da barra de cima do jogo (S10, o unico plano com o HUD inteiro);
//   "endcard"   = dentro do cartao final, logo por baixo do titulo (v11, E3: com "  Link in the description" na mesma linha; v12, N4).
import { VOICE as VOICE_FILE, type VoiceTiming } from "./data/voiceTiming.ts";

// So para os scripts de Node (scripts/fit-voice.mjs): a variavel SAME_NIGHT_VOICE (JSON) troca as
// duracoes para testar outros ritmos sem escrever o ficheiro. No Remotion nao existe e usa-se o ficheiro.
const ENV_VOICE = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.SAME_NIGHT_VOICE;
const VOICE: VoiceTiming = ENV_VOICE ? { ...VOICE_FILE, ...JSON.parse(ENV_VOICE) } : VOICE_FILE;

export const REF_PACE = 2.1; // palavras ditas por segundo (sem voz)

export type CaptionPos = "bottom" | "top" | "under-hud" | "endcard";

type LineDef = { n: number; text: string; spoken: string; pause: number };

// v11 (02/12, decisoes do estudante): mudaram as frases 5 (E4), 20 (E2) e 21 a 25 (E4). As outras 22 ficam iguais.
export const LINES: LineDef[] = [
  { n: 1, pause: 0.2, text: "In October 2018, a real wildfire came down these hills, near Lisbon.", spoken: "In October twenty eighteen, a real wildfire came down these hills, near Lisbon." },
  { n: 2, pause: 0.3, text: "347 people had to leave. No one died.", spoken: "Three hundred forty-seven people had to leave. No one died." },
  // v10 (N1): 0.9 s (era 0.5 s): uma respiracao depois de "No one died" (o S02 cresce no fim, so com o som da noite; o
  // corte do S03 continua preso ao inicio da 3). Elastica: o nivel 0 (ELASTIC_LEVEL0) desce-a ate 0.5 s.
  { n: 3, pause: 0.5, text: "What you just saw is a game, for young people in villages near forests.", spoken: "What you just saw is a game, for young people in villages near forests." },
  { n: 4, pause: 0.3, text: "That night's real wind. And this real village, yours to prepare.", spoken: "That night's real wind. And this real village, yours to prepare." },
  // v11 (E4): sem numero (era "Our fire, checked against the official burn map: 0.65 out of 1.")
  { n: 5, pause: 0.3, text: "Our fire is checked against the official map of what really burned.", spoken: "Our fire is checked against the official map of what really burned." },
  // v15 (E6): a frase 6 ("After the fire, you compare three plans.") SAIU com o cartao S06: o S05 (o mapa oficial) corta direto para o S07.
  // 7: + o tempo de ler o mapa do S05 (READ_SCREENS; ate ao v14 era a pausa antes da 6)
  { n: 7, pause: 0.3, text: "Portugal's law says where to clear brush: the glowing strips.", spoken: "Portugal's law says where to clear brush: the glowing strips." },
  { n: 8, pause: 0.3, text: "Each question mark is where a cigarette could land.", spoken: "Each question mark is where a cigarette could land." },
  { n: 9, pause: 0.3, text: "You clear brush between the question marks and the houses, because the wind comes from the north.", spoken: "You clear brush between the question marks and the houses, because the wind comes from the north." },
  { n: 10, pause: 0.3, text: "Plan ready. Now, the night.", spoken: "Plan ready. Now, the night." },
  // v10 (N1): 0.8 s (era 0.3 s): a entrada da noite respira. O S10 NAO cresce: o corte do S11 recua o que a pausa ganha
  // (src/timeline.ts, EXTRA11) e o S11 abre mais cedo, dentro do handle de antes, so com o som do jogo. Elastica (nivel 0).
  { n: 11, pause: 0.5, text: "A cigarette from a passing car lands in dry brush.", spoken: "A cigarette from a passing car lands in dry brush." },
  { n: 12, pause: 0.3, text: "The real wind drives the fire toward the houses.", spoken: "The real wind drives the fire toward the houses." },
  { n: 13, pause: 0.3, text: "This time, your plan saves most of the village.", spoken: "This time, your plan saves most of the village." },
  { n: 14, pause: 0.3, text: "Two stars. The fire station is safe.", spoken: "Two stars. The fire station is safe." },
  // 15, 16, 17: + o tempo de ler o inset das estrelas (S14: "181/194 houses saved" nao e dito), a licao (S15) e o botao (S16)
  { n: 15, pause: 0.3, text: "But the expert plan saved 13 more houses.", spoken: "But the expert plan saved thirteen more houses." },
  { n: 16, pause: 0.3, text: "So, try again. Same night.", spoken: "So, try again. Same night." },
  { n: 17, pause: 0.3, text: "Same wind, same cigarette. The expert cleared around every question mark, this one too.", spoken: "Same wind, same cigarette. The expert cleared around every question mark, this one too." },
  // v11 (N1): 1.2 s (era 0.9 s) e o corte do S18 passa de 0.15 para 0.45 s antes da frase (src/timeline.ts): o S17b (a beata do
  // perito a aterrar) nao muda e a voz da 18 entra ~0.45 s DEPOIS do acento da revelacao, que fica sozinho no corte.
  { n: 18, pause: 1.2, text: "Same night, three plans.", spoken: "Same night, three plans." },
  // 1.5 s de silencio + o tempo de ler o triptico (os tres nomes e as tres caixas "houses saved": READ_SCREENS)
  { n: 19, pause: 1.5, text: "On this night, the expert plan saved the whole village.", spoken: "On this night, the expert plan saved the whole village." },
  // v10 (N1): 0.85 s: "Village saved!" respira (elastica, nivel 0). v11: + o tempo de ler o cartao "Village saved!" (S20).
  // v11 (E2): a frase 20 e a escolha do estudante (era "One night can be luck. So we replayed it 120 times, with new luck.").
  { n: 20, pause: 0.85, text: "Was that the plan, or just luck? So we played the same night 120 times.", spoken: "Was that the plan, or just luck? So we played the same night a hundred and twenty times." },
  // v11 (E4): so o 68 contra o 10, por palavras simples (sai "tuned on other replays": fica no Devpost)
  { n: 21, pause: 0.3, text: "The expert plan saved the whole village 68 times out of 100. Doing nothing: only 10.", spoken: "The expert plan saved the whole village sixty-eight times out of a hundred. Doing nothing: only ten." },
  // v11 (E4): 0.5 s + o tempo de ler o grafico do S22 (o "10" fica >= 2.5 s depois de "ten"). No v9/v10 era 1.2 s fixo.
  { n: 22, pause: 0.5, text: "Is our fire like the real one?", spoken: "Is our fire like the real one?" },
  { n: 23, pause: 0.3, text: "It burns in the same direction, pushed by the real wind.", spoken: "It burns in the same direction, pushed by the real wind." },
  { n: 24, pause: 0.3, text: "But not in the exact same shape.", spoken: "But not in the exact same shape." },
  // v17 (E9, decisao do estudante a 03/12: "Sim, tirar"): a frase 25 ("Anyone can rerun our tests.") e o terminal do S25 SAIRAM. O mapa do
  // S23b corta direto para o S27 ("Remember the opening?"). A pausa antes da 26 e o respiro do mapa (um momento-chave): 0.5 s no guiao, e a
  // regra de leitura do S23b (READ_SCREENS) e os respiros (BREATH_STAGES) fazem-na crescer.
  { n: 26, pause: 0.5, text: "Remember the opening? Nobody prepared the village.", spoken: "Remember the opening? Nobody prepared the village." },
  { n: 27, pause: 0.3, text: "Each red ring is a house lost. Even the fire station was lost.", spoken: "Each red ring is a house lost. Even the fire station was lost." },
  // v8 (R1): 1.9 s = 1.0 s no S27 parado depois de "lost" (a perda respira; so o vento do jogo) + o corte para a aldeia
  // intacta + ~0.9 s de silencio antes da frase pessoal. Os 0.7 s novos sao elasticos (o 1.o passo do nivel 2).
  // (27/11, pedido do estudante: o video nao fala de IA; isso fica escrito no Devpost e no README)
  { n: 28, pause: 1.9, text: "I'm 16, from Portugal. I designed Same Night.", spoken: "I'm sixteen, from Portugal. I designed Same Night." },
  // 0.7 s: um respirar entre a frase pessoal e o convite (o cartao final entra com o drone ja a abrir o vale)
  { n: 29, pause: 0.5, text: "Play the same night, free, in your browser.", spoken: "Play the same night, free, in your browser." },
];
// v15 (E6): os numeros das frases que se gravam, por ordem (v17, E9: 1-5, 7-24 e 26-29). A gravacao de ensaio (uma so, com os numeros ditos) corta-se em
// LINE_NUMBERS.length pedacos e cada pedaco vai para o numero desta lista na mesma posicao (scripts/fit-voice.mjs).
export const LINE_NUMBERS = LINES.map((l) => l.n);
// v15 (E6): as frases que sairam do guiao (o SCRIPT.md mostra-as como "*(tirada ...)*"; nao se gravam nem tem legenda)
// v17 (E9): tambem a 25 ("Anyone can rerun our tests.")
export const REMOVED_LINES = [6, 25];
// a frase dita logo antes da frase n (a anterior na lista: antes da 7 e a 5)
export const prevLine = (n: number) => {
  const i = LINES.findIndex((l) => l.n === n);
  if (i <= 0) throw new Error(`nao ha frase antes da ${n}`);
  return LINES[i - 1].n;
};

// O fim do filme depois da ultima frase: o cartao final fica sozinho, escurece e fica preto.
// v11 (E3 + E4): o tempo do cartao final sozinho (hold) ja NAO e fixo: e o da regra de leitura (READ_SCREENS, "S28": o titulo
// e a linha de chamada inteira, desde que a linha aparece ate ao inicio do escurecimento), e nunca menos de holdMin. Numa voz
// lenta encolhe sozinho (a voz ja da o tempo), mas nenhum nivel elastico nem o --squeeze o poe abaixo da regra.
// v16 (E7/E8): fade 0.9 -> 0.7 s e preto 0.5 -> 0.3 s (eram 0.4 s para o S25; v17, E9: o S25 saiu, o fim fica igual)
export const END = { holdMin: 1.5, limit: 178, fade: 0.7, black: 0.3 };
// v10 (R3): --squeeze no fit-voice (voiceTiming.ts: squeeze = true) deixa as pausas protegidas descer ate aos minimos do
// v9 (as viragens ate 0.22 s), sem cortar palavras. Por omissao, desligado. v11: nunca abaixo da regra de leitura.
export const SQUEEZE = VOICE.squeeze === true;
// O cartao final entra ENDCARD_LEAD segundos antes de a voz dizer "Play the same night" (src/scenes/EndCard.tsx);
// a legenda de antes (a 28) sai nesse momento, para nao ficar por cima do titulo a entrar (src/timeline.ts).
export const ENDCARD_LEAD = 0.25;

// ---------------------------------------------------------------------------------------------
// Palavras e silabas
const tokensOf = (spoken: string) => spoken.split(/\s+/).filter(Boolean);
export const wordsOf = (n: number) => tokensOf(lineDef(n).spoken).length;
export const lineDef = (n: number) => {
  const l = LINES.find((x) => x.n === n);
  if (!l) throw new Error(`Frase desconhecida: ${n}`);
  return l;
};

// Silabas aproximadas de uma palavra inglesa (grupos de vogais; o "e" mudo no fim nao conta).
const syllables = (word: string) => {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 1;
  let g = (w.match(/[aeiouy]+/g) ?? []).length;
  if (g > 1 && /[^aeiouy]e$/.test(w) && !/le$/.test(w)) g--;
  if (g > 1 && /[^aeiouy]es$/.test(w) && !/(ses|zes|ces|ges)$/.test(w)) g--;
  return Math.max(1, g);
};
// O "peso" de cada palavra no tempo da frase: silabas + a pausa da pontuacao que a segue.
const PUNCT_PAUSE: Record<string, number> = { ",": 0.8, ";": 1.2, ":": 1.2, ".": 1.5, "?": 1.5, "!": 1.5 };
const weightsOf = (spoken: string) => {
  const toks = tokensOf(spoken);
  return toks.map((t, i) => {
    const p = i < toks.length - 1 ? PUNCT_PAUSE[t.slice(-1)] ?? 0 : 0; // a pontuacao final fica fora da frase
    return { word: t.replace(/[^A-Za-z0-9'-]/g, ""), w: syllables(t), pause: p };
  });
};

// Fracao da frase (0..1) em que COMECA a palavra/expressao "phrase" (a ocorrencia nth, a contar de 1).
// v24 (11/12): com a voz gravada, o inicio MEDIDO de cada expressao (voiceTiming.ts "words", de public/voice/words.json: segundos
// desde o inicio do line-NN.wav, que e quando a frase comeca no filme) passa a valer mais do que a estimativa pelas silabas.
export const fractionOf = (n: number, phrase: string, nth = 1) => {
  const measured = VOICE.words?.[String(n)]?.[nth > 1 ? `${phrase}#${nth}` : phrase];
  if (measured !== undefined) return Math.min(1, Math.max(0, measured / lineDur(n)));
  const ws = weightsOf(lineDef(n).spoken);
  const want = tokensOf(phrase).map((t) => t.replace(/[^A-Za-z0-9'-]/g, "").toLowerCase());
  const total = ws.reduce((s, x) => s + x.w + x.pause, 0);
  let seen = 0;
  let acc = 0;
  for (let i = 0; i < ws.length; i++) {
    if (want.every((w, j) => ws[i + j] && ws[i + j].word.toLowerCase() === w)) {
      seen++;
      if (seen === nth) return acc / total;
    }
    acc += ws[i].w + ws[i].pause;
  }
  throw new Error(`"${phrase}" nao esta na frase ${n}`);
};

// ---------------------------------------------------------------------------------------------
// Duracao e inicio de cada frase
export const refDur = (n: number) => wordsOf(n) / REF_PACE;
export const lineDur = (n: number) => VOICE.lines[String(n)]?.dur ?? wordsOf(n) / (VOICE.pace ?? REF_PACE);

// Um MOMENTO relativo a uma frase:
//   { line, word }          = quando a voz diz essa palavra (proporcional as silabas);
//   { line, at }            = "at" segundos depois do inicio, ao ritmo de referencia (escala com a voz);
//   { line, edge: "end" }   = quando a frase acaba;  off = segundos a somar (nao escala).
export type Anchor = { line: number; word?: string; nth?: number; at?: number; edge?: "start" | "end"; off?: number };
type Times = { start: Record<number, number>; end: Record<number, number> };
// os inicios e os fins das frases com estas pausas
const timesWith = (P: Record<number, number>): Times => {
  const start: Record<number, number> = {};
  const end: Record<number, number> = {};
  let t = 0;
  for (const l of LINES) {
    t += P[l.n];
    start[l.n] = t;
    t += lineDur(l.n);
    end[l.n] = t;
  }
  return { start, end };
};
const anchorWith = (a: Anchor, T: Times) => {
  const s = T.start[a.line];
  const d = lineDur(a.line);
  let t: number;
  if (a.word) t = s + d * fractionOf(a.line, a.word, a.nth);
  else if (a.at !== undefined) t = s + a.at * (d / refDur(a.line));
  else t = a.edge === "end" ? T.end[a.line] : s;
  return t + (a.off ?? 0);
};
const plus = (a: Anchor, s: number): Anchor => ({ ...a, off: (a.off ?? 0) + s });

// v11 (E4): os CORTES dos planos que a regra de leitura mede (src/timeline.ts usa estes mesmos momentos).
export const CUT_AT = {
  // v11 (E4): a vista de cima vira o mapa oficial 0.25 s depois de "official map" (era "burn map")
  S05: { line: 5, word: "official map", off: 0.25 },
  // v15 (E6): o S06 (o cartao dos tres planos) saiu com a frase 6: o S05 corta direto para o S07, no mesmo sitio de sempre (0.07 s antes
  // da frase 7)
  S07: { line: 7, off: -0.07 },
  // v14 (E5): os cortes do S08, do S12 e do S13 tambem vivem aqui (src/timeline.ts usa-os), porque os respiros do jogo medem a toma
  // gravada de cada plano a partir do seu corte (BREATH_TAKE, mais abaixo). v15 (E5): tambem o S09 e o S10 (o respiro do S09).
  S08: { line: 8, off: -0.03 },
  S09: { line: 9, off: -0.03 },
  S10: { line: 10, off: -0.03 },
  S12: { line: 12, off: -0.03 },
  S13: { line: 13, off: -0.03 },
  S14: { line: 14, off: -0.15 },
  S15: { line: 15, off: -0.05 },
  S16: { line: 16, off: -0.05 },
  S17a: { line: 17, off: -0.03 },
  // v16 (E5, Ronda 12): o corte S17a -> S17b (o mesmo de sempre: 0.25 s antes de "this one too"; a legenda "this one too." entra nele).
  // Vive aqui porque o respiro do S17b mede a toma gravada a partir deste corte (BREATH_TAKE).
  S17b: { line: 17, word: "this one too", off: -0.25 },
  // v11 (N1): 0.45 s antes da frase 18 (era 0.15): o acento da revelacao fica sozinho no corte, antes da voz
  S18: { line: 18, off: -0.45 },
  S19: { line: 19, off: -0.03 },
  S20: { line: 19, word: "plan saved", off: 0.1 },
  // v16 (E7/E8): o corte entra COM a voz (era 0.1 s antes): 0.1 s para o S25 (E8; v17, E9: o S25 saiu, o corte fica)
  S21: { line: 20, off: 0 },
  // v16 (E7, o estudante: "eu nao vejo isso acontecendo"): o S22 entra com "So we played" (era 0.03 s antes da frase 21), no mesmo
  // fotograma da troca da legenda 20 ("So we played the same night 120 times."): as 120 noites jogam-se no ecra ENQUANTO a voz o diz
  // (src/scenes/Nights.tsx). O S21 fica so com a pergunta ("Was that the plan, or just luck?"); os seis aneis e a etiqueta sairam.
  S22: { line: 20, word: "So we played", off: 0.05 },
  // v16 (E7/E8): o corte entra COM a voz (era 0.1 s antes): 0.1 s para o S25 (E8; v17, E9: o S25 saiu, o corte fica)
  S23a: { line: 22, off: 0 },
  // v12 (M1): 0.6 s mais cedo (era +0.15): o morph para o mapa oficial acaba antes e o mapa real fica SOZINHO >= 1.5 s antes de
  // "It burns" (READ_SCREENS "S23b-real")
  // v24 (11/12): com a voz verdadeira a frase 22 e curta ("the real one" 0.85 s depois do inicio) e a vista de cima do S23a ficava so 0.2 s
  // (um clarao entre dois ecras escuros). Agora o S23a fica >= 0.7 s ate ao meio da dissolucao (0.5 s limpo): o mapa real fica todo
  // assente 0.05 s depois de comecar "the real one" (o real chega COM as palavras), e nunca mais cedo do que os -0.45 de antes.
  S23b: { line: 22, word: "the real one", off: Math.max(-0.45, 0.7 - lineDur(22) * fractionOf(22, "the real one")) },
  // v17 (E9): o S25 saiu. O mapa do S23b corta direto para o S27 0.03 s antes da frase 26 (um corte seco no fim do respiro do mapa, como os
  // outros cortes do fecho; a ideia do mapa acaba antes, com o mapa sozinho e sem legenda)
  S27: { line: 26, off: -0.03 },
} satisfies Record<string, Anchor>;

// ---------------------------------------------------------------------------------------------
// v11 (E4): A REGRA DE LEITURA do estudante, em TODOS os ecras que nao sao o jogo (graficos, mapa, cartoes, triptico, terminal,
// cartao final): "fica no ecra pelo menos 1.5 s + 1 s por cada 3 palavras ou numeros visiveis, e nunca menos de 3 s. Um numero
// grande fica pelo menos 2.5 s depois de a voz o dizer."
// O LEITOR SIMULADO (igual a formula dele quando o ecra e parado): os blocos de texto vao por ordem de entrada (t_i = quando o
// bloco fica legivel, w_i = palavras e numeros); r = t_1 + 1.5; para cada bloco r = max(r, t_i) + w_i / 3. Tem de dar:
// saida >= r, saida - t_1 >= 3 s e, para cada numero grande dito, saida >= dito + 2.5 s (hold). "saida" e o 1.o fotograma em que
// o texto comeca a sair (o corte seguinte; no cartao final, o inicio do escurecimento).
// NAO contam: as legendas (tem a sua regra), as etiquetas de honestidade do canto ("Game footage", "Real output", a velocidade...)
// e os creditos dos dados do cartao final (interpretacao do editor-chefe; o coordenador confirma com o estudante).
// O tempo que falta vem da PAUSA antes da frase seguinte (pauseLine): extra = max(0, precisa - o que a voz ja da). Numa voz lenta
// o extra encolhe sozinho. Estes minimos sao PROTEGIDOS: nenhum nivel elastico nem o --squeeze os poe abaixo da regra.
// v13 (E5): hold.secE5 = o tempo do mesmo "hold" na regra E5 (o ideal); sem ele fica o da E4.
export type ReadBlock = { at: Anchor | Anchor[]; words: number; what: string; hold?: { from: Anchor; sec: number; secE5?: number } };
// v12 (M1): exitShot null = a saida nao e um corte mas um momento da voz (o "S23b-real": o mapa real sozinho ate "It burns");
// min/orient = um minimo proprio (por omissao READ.min e READ.orient); v13 (E5): minE5/orientE5 = o mesmo na regra E5
export type ReadScreen = { id: string; what: string; exit: Anchor | "end"; exitShot: string | null; pauseLine: number | "end"; blocks: ReadBlock[]; min?: number; orient?: number; minE5?: number; orientE5?: number };
// A regra E4 (02/12): e o MINIMO (nunca se desce abaixo dela, nem com uma voz lenta, nem com o --squeeze).
export const READ = { orient: 1.5, perWord: 1 / 3, min: 3.0, bigNumber: 2.5, margin: 1.2 / 30 };
// v13 (E5, 02/12 a noite: "aumentar o tempo pra pessoa que ta vendo o video conseguir analisar"): a regra de leitura sobe. Tudo o que nao
// e o jogo fica no ecra 2 s + 1 s por cada 2.5 palavras ou numeros visiveis, nunca menos de 4 s, e um numero grande fica >= 3 s depois de
// dito. E o IDEAL: os respiros enchem ate ela enquanto o filme couber (BREATH_FILL, mais abaixo) e encolhem ate a E4 numa voz lenta.
export const READ_E5 = { orient: 2.0, perWord: 1 / 2.5, min: 4.0, bigNumber: 3.0, margin: 1.2 / 30 };
export type ReadRule = typeof READ;
const SCORES18: Anchor = { line: 18, edge: "end", off: 0.1 }; // as caixas do triptico (src/scenes/Triptych.tsx)
// o 2.o cartao da frase 21 ("68 times out of 100.") entra com "sixty-eight", mas nunca antes de o 1.o cumprir a regra das
// legendas (7 palavras: 3.3 s): o 68 do grafico entra no mesmo instante (src/timeline.ts, CARD_FROM)
// v16 (E7): o S22 ja nao comeca na frase 21: o 1.o cartao entra 0.1 s antes da voz (era no corte do S22, 0.03 s antes)
// v24 (11/12): sem o minimo de 3.3 s do 1.o cartao: com a voz verdadeira (mais rapida do que a regra de 2.5 palavras/s) o minimo fazia o
// 68 e o cartao entrarem 0.95 s DEPOIS de "sixty-eight" (a voz ja dizia "times"), e o 3.o cartao 0.9 s depois de "Doing nothing". A regra
// E4 "cada numero so entra quando a voz o diz" ganha: o 1.o cartao fica o tempo que a voz o diz (2.4 s).
const SIXTY_CARD: Anchor[] = [{ line: 21, word: "sixty-eight", off: -0.05 }];
// v16 (E7): AS 120 NOITES do S22 (src/scenes/Nights.tsx; os tempos exatos em src/timeline.ts, NIGHTS). Os momentos da voz:
//   fillFrom: a 1.a noite comeca a jogar; fillTo: a 120.a noite comeca (o contador "Played 120 times" chega a 120 com "twenty");
//   frames: "saved the whole village": as 82 noites do perito com a aldeia toda salva ganham moldura verde, as outras escurecem;
//   morph: as 120 noites do perito voam para a barra (que acaba antes do 68) e o titulo substitui o contador;
//   doing / doingMorph: "Doing nothing": as 12 noites salvas ganham moldura e as 120 voam para a 2.a barra (acaba antes do "ten").
// v17 (E7, o estudante: a 1.a noite em grande e ao centro; "cada vez o fogo comeca num ? ao acaso"): AS PRIMEIRAS NOITES, em segundos DEPOIS
// DO CORTE do S22. So dependem da frase 20 (o corte, "So we played", e "twenty" estao nela): A = do corte a "twenty" (3.80 s a 2.1 palavras/s).
// Numa voz mais rapida tudo encolhe na mesma proporcao (s = A / 3.8); numa mais lenta fica igual e o resto vai para o enchimento da grelha.
//   bridge: o mapa da 1.a noite do perito NASCE em cima do fim do S21 (a dissolucao de 12 fotogramas, alinhada pelos cantos: a malha exata
//           dos 32x32 quadrados vista pela camara do S21, src/data/bridge21.json) e assenta em grande a esquerda (morph); o de "Doing
//           nothing" aparece a direita (nothingIn);
//   p1: a 1.a noite comeca (o "?" escolhido pulsa nos dois mapas: um anel laranja que cresce 2x em 0.4 s); big1End: acaba a fase em grande
//       (v17: os dois mapas em grande 1.8 s, de nothingIn[1] a big1End; o do perito 1.95 s. v18: 1.51 s e 1.645 s, ver abaixo);
//   toMedium: os dois mapas encolhem para o tamanho medio e passam a 2.a noite; p2: a 2.a noite comeca (o seu "?" pulsa; entra o rotulo
//       "Each time, the fire starts at a random ?"); n2End: acaba;
//   toCell: os mapas medios voam para a casa da 2.a noite na grelha, que aparece (a 1.a noite ja esta na 1.a casa); gridFrom: a 3.a noite
//       comeca na grelha e as outras cada vez mais depressa, ate a 120.a em "twenty".
//   A 3.a noite em medio (o pedido "noites 2 e 3 em medio, se so couber uma, fica a 2") so entra se A >= 3.8 + 0.75 s (nunca, entre 1.9 e 2.4
//   palavras/s): fica o parametro (third).
// v18 (E5, o estudante: "uma coisa de cada vez"; o v17 juntava, em ~0.35 s, a troca da etiqueta, a da legenda e a malha a encolher ~5x em 7
// fotogramas): A PONTE PASSO A PASSO.
//   1. a dissolucao do S21 para a malha (12 fotogramas) acaba 3 fotogramas ANTES do corte (src/timeline.ts, DISSOLVE_LEAD.S21 = 15), na cauda
//      assente do S21 e na pausa depois de "luck?"; a etiqueta troca DENTRO dela ("Game footage" sai no 1.o terco, "Game simulation" entra
//      quando a malha ja se ve: nunca uma imagem da simulacao com "Game footage"); a legenda troca no corte, com a malha parada;
//   2. a malha fica opaca e PARADA em cima da vila ate morph[0] (>= 0.3 s desde que fica >= 80% opaca: "e a mesma aldeia");
//   3. so depois DESDOBRA (morph), 0.455 s, a comecar 0.21 s depois da troca da legenda, com uma Bezier cubica ease-in-out (MORPH_EASE em
//      src/scenes/Nights.tsx: nenhum fotograma muda a escala do mapa mais de ~22%: 21.5%);
//   4. depois entra o "Doing nothing" (nothingIn) e so depois o pulso da 1.a noite (p1).
// v18: A 1.a NOITE: os dois mapas em grande 1.51 s (de nothingIn[1] a big1End; big1End passa de 2.3 para 2.31 s e o encolher de 0.18 para
// 0.17 s, p2 nao muda) e o fogo acaba ANTES, em n1Flip (a ultima mudanca
// visivel: o "Doing nothing" fica com a aldeia ardida e as casas perdidas a vermelho), com >= 0.3 s de mapa parado antes de encolher.
// Medido no v17 (corretor-v18/look/v17-n1-tail.jpg): o "Doing nothing" da 1.a noite MUDA ate 120.50 s (0.1 s antes de encolher), por isso a
// cauda nao estava parada e o fogo tem de jogar mais depressa (1.38x o v17: 30.4 -> 41.9 passos/s) para caber: ver review-v18/CORRECOES.md (E5, a 1.a noite).
// A 2.a noite (N1): o fogo pequeno no "?" nos primeiros n2Birth s (so os quadrados dos passos 0 e 2: <= 13), depois alastra ate n2Flip; o
// pulso (p2) e o fim da fase (n2End) nao mudam.
export const NIGHTS_PLAN = (() => {
  const A = lineDur(20) * (fractionOf(20, "twenty") - fractionOf(20, "So we played")) - (CUT_AT.S22.off ?? 0);
  const NOM = 3.8;
  const s = Math.min(1, A / NOM);
  const o = (x: number) => x * s;
  const third = A >= NOM + 0.75;
  const n3 = third ? 0.75 : 0; // o tempo da 3.a noite em medio (0.15 s de troca + 0.6 s)
  return {
    A, s, third,
    // v18 (E5): o desdobrar (era [0.05, 0.35]); antes de morph[0] a malha esta parada em cima da vila
    // (os valores nominais tem ~1% de folga: a 2.1 palavras/s s = 0.998 e os fotogramas arredondam; ver o check-captions, a ponte)
    morph: [o(0.21), o(0.665)] as [number, number],
    nothingIn: [o(0.665), o(0.8)] as [number, number],
    p1: o(0.82),
    // v18: a ultima mudanca da 1.a noite (o fim do fogo), >= 0.3 s antes de os mapas encolherem (2.31 - 2.0 = 0.31 s, >= 10 fotogramas)
    // v24 (11/12): a cauda parada nunca abaixo de 0.3 s (a voz verdadeira diz "So we played ... twenty" em 2.35 s, s = 0.61, e a cauda
    // escalada ficava 0.19 s): o fogo da 1.a noite joga um pouco mais depressa
    n1Flip: o(2.31) - Math.max(o(0.31), 0.3),
    big1End: o(2.31),
    toMedium: [o(2.31), o(2.48)] as [number, number],
    p2: o(2.48),
    // v18 (N1): a 2.a noite: o fogo pequeno no "?" (n2Birth s depois do pulso) e o fim do fogo (n2Flip; o v17 acabava em p2 + 0.44 s)
    n2Birth: o(0.2),
    n2Flip: o(2.48 + 0.47),
    n2End: o(3.02),
    p3: third ? o(3.02) + 0.15 : null,
    n3End: third ? o(3.02) + n3 : null,
    toCell: [o(3.02) + n3, o(3.2) + n3] as [number, number],
    gridFrom: o(3.17) + n3,
  };
})();
export const NIGHTS_AT = {
  // v17 (E7): a 1.a noite comeca 0.6 s depois do corte (era 0.35 s), quando os dois mapas ja estao em grande
  fillFrom: plus(CUT_AT.S22, NIGHTS_PLAN.p1),
  // v17 (E7): o rotulo "Each time, the fire starts at a random ?" entra com o pulso da 2.a noite (0.25 s de fade) e sai 0.55 s antes de as
  // noites voarem para a barra (0.25 s de fade), antes de o contador subir (S1)
  label: plus(CUT_AT.S22, NIGHTS_PLAN.p2 + 0.25),
  labelOut: { line: 21, word: "sixty-eight", off: -0.95 - 0.55 },
  // v17 (S1): o contador sobe e encolhe (0.3 s) antes de o titulo entrar; fica por cima das barras ate ao fim do S22
  counterMove: { line: 21, word: "sixty-eight", off: -0.95 - 0.3 },
  fillTo: { line: 20, word: "twenty" },
  frames: { line: 21, word: "saved the whole", off: -0.1 },
  morph: { line: 21, word: "sixty-eight", off: -0.95 },
  doing: { line: 21, word: "Doing nothing", off: -0.05 },
  doingMorph: { line: 21, word: "Doing nothing", off: 0.7 },
} satisfies Record<string, Anchor>;
// v17 (E9): o S25 (E8_TEXT, E8_AT) saiu com a frase 25.
// v17 (E7): o rotulo das noites (o texto da Ronda 9; o "?" desenha-se como o "?" do jogo: um disco dourado com o "?" escuro)
export const NIGHTS_LABEL = { text: "Each time, the fire starts at a random", glyph: "?" } as const;
// palavras e numeros visiveis (o "=" e o "✔" nao contam; v17: o "?" desenhado do rotulo tambem nao, como pede o v17-FIXES: W = 8)
const wordsIn = (s: string) => s.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;

export const READ_SCREENS: ReadScreen[] = [
  {
    // v12 (S1): so o mapa oficial e o titulo (sairam o 2.o mapa "Our fire, real wind", a bussola e a linha creme): W 8 -> 3
    // v15 (E6): o S05 corta direto para o S07 (o S06 saiu): a saida e o corte do S07 e o tempo de ler vem da pausa antes da 7
    id: "S05", what: "o mapa oficial (frase 5)", exit: CUT_AT.S07, exitShot: "S07", pauseLine: 7,
    blocks: [{ at: plus(CUT_AT.S05, 0.8), words: 3, what: "What really burned" }],
  },
  // v15 (E6): o ecra "S06" (o cartao dos tres planos e o rotulo "Houses saved") SAIU com a frase 6
  {
    id: "S14", what: "o inset das estrelas (181/194 nao e dito)", exit: CUT_AT.S15, exitShot: "S15", pauseLine: 15,
    blocks: [{ at: { line: 14, word: "Two stars", off: -0.1 + 0.35 }, words: 6, what: "181/194 · Houses saved · Safe · Fire station" }],
  },
  {
    id: "S15", what: "a licao do jogo (recorte ate \"13 more houses\")", exit: CUT_AT.S16, exitShot: "S16", pauseLine: 16,
    blocks: [{ at: CUT_AT.S15, words: 11, what: "On this same night the expert plan saved 13 more houses", hold: { from: { line: 15, word: "thirteen" }, sec: 2.5, secE5: 3.0 } }],
  },
  {
    id: "S16", what: "o botao \"Try again (same night)\"", exit: CUT_AT.S17a, exitShot: "S17a", pauseLine: 17,
    blocks: [{ at: CUT_AT.S16, words: 4, what: "Try again (same night)" }],
  },
  {
    id: "S18", what: "o triptico: os nomes e as tres caixas", exit: CUT_AT.S19, exitShot: "S19", pauseLine: 19,
    blocks: [
      { at: CUT_AT.S18, words: 6, what: "Doing nothing · Your plan · Expert plan" },
      { at: plus(SCORES18, 0.25), words: 6, what: "100/194 houses saved · fire station lost" },
      { at: plus(SCORES18, 0.5), words: 3, what: "181/194 houses saved" },
      { at: plus(SCORES18, 0.75), words: 3, what: "194/194 houses saved" },
    ],
  },
  {
    id: "S20", what: "o cartao \"Village saved!\" (depois da dissolucao)", exit: CUT_AT.S21, exitShot: "S21", pauseLine: 20,
    blocks: [{ at: plus(CUT_AT.S20, 4 / 30), words: 8, what: "Village saved! · 194/194 · Houses saved · Safe · Fire station" }],
  },
  {
    // v16 (E7): AS 120 NOITES a jogar, antes das barras. O contador ("Played 120 times") e os nomes dos dois blocos ("Expert plan", "Doing
    // nothing") entram no corte; o 120 fica >= 2.5 s (E5: 3 s) depois de a voz o dizer, ate o titulo o substituir (NIGHTS_AT.morph). A saida
    // e um momento da voz (a frase 21), por isso o tempo que faltar vem da pausa antes da 21. A 2.1 palavras/s sobra ~1 s.
    // v17 (E7 + S1): o contador entra com a 1.a noite (NIGHTS_PLAN.p1) e os nomes dos dois mapas grandes antes dele; a saida e quando o
    // contador comeca a subir (NIGHTS_AT.counterMove, 0.3 s antes de as noites voarem): depois fica por cima das barras, mais pequeno.
    id: "S22-nights", what: "as 120 noites a jogar (frase 20)", exit: NIGHTS_AT.counterMove, exitShot: null, pauseLine: 21,
    blocks: [
      { at: plus(CUT_AT.S22, NIGHTS_PLAN.p1 + 0.1), words: 7, what: "Played 120 times · Expert plan · Doing nothing", hold: { from: { line: 20, word: "a hundred and twenty" }, sec: 2.5, secE5: 3.0 } },
    ],
  },
  {
    // v17 (E7): o rotulo "Each time, the fire starts at a random ?" (W 8: E4 >= 4.17 s, E5 5.2 s), um ecra de leitura a parte. Entra com o
    // pulso da 2.a noite e sai antes de o contador subir; o tempo que faltar vem da pausa antes da 21.
    id: "S22-label", what: "o rotulo do \"?\" das noites", exit: NIGHTS_AT.labelOut, exitShot: null, pauseLine: 21,
    blocks: [{ at: NIGHTS_AT.label, words: wordsIn(NIGHTS_LABEL.text), what: `${NIGHTS_LABEL.text} ${NIGHTS_LABEL.glyph}` }],
  },
  {
    id: "S22", what: "as 120 noites e as barras 68 contra 10 (frases 20-21)", exit: CUT_AT.S23a, exitShot: "S23a", pauseLine: 22,
    blocks: [
      // v16 (E7): o contador e os nomes dos blocos (os mesmos do "S22-nights"; v17: com a 1.a noite)
      { at: plus(CUT_AT.S22, NIGHTS_PLAN.p1 + 0.1), words: 7, what: "Played 120 times · Expert plan · Doing nothing" },
      // v12 (M2): o titulo passa a "Whole village saved, per 100 nights played" (words 8 -> 10, como pede o v12-FIXES; contadas uma a
      // uma sao 9: o bloco fica com 1 de folga)
      // v16 (N2): "Whole village saved, out of every 100 nights played" (words 10 -> 12, como pede o v16-FIXES; contadas uma a uma sao 11:
      // continua 1 de folga). v16 (E7): o titulo entra quando as noites voam para a barra (NIGHTS_AT.morph), no lugar do contador.
      { at: plus(NIGHTS_AT.morph, 0.3), words: 12, what: "Whole village saved, out of every 100 nights played · Expert plan" },
      { at: SIXTY_CARD.map((a) => plus(a, 0.2)), words: 1, what: "68" },
      { at: { line: 21, word: "Doing nothing", off: 0.1 }, words: 2, what: "Doing nothing" },
      // v12 (S2): o 10 fica >= 3.5 s depois de "ten" (era 2.5 s). v16 (E7/E8): volta a regra do estudante (E4: 2.5 s; E5: 3 s).
      { at: { line: 21, word: "ten", off: 0.2 }, words: 1, what: "10", hold: { from: { line: 21, word: "ten" }, sec: 2.5, secE5: 3.0 } },
    ],
  },
  {
    // v12 (M1): o mapa real SOZINHO (so a 1.a linha da legenda) desde o fim do morph (0.75 s depois do corte) ate "It burns", quando
    // entra a linha laranja do nosso fogo: >= 1.5 s. A saida e um momento da voz (o inicio da frase 23), nao um corte.
    // v13 (E5): o ideal e 2.0 s sozinho (um momento-chave: a prova)
    id: "S23b-real", what: "o mapa real sozinho, antes de \"It burns\"", exit: { line: 23 }, exitShot: null, pauseLine: 23, min: 1.5, orient: 1.5, minE5: 2.0, orientE5: 2.0,
    blocks: [{ at: plus(CUT_AT.S23b, 0.75), words: 0, what: "(o real sozinho)" }],
  },
  {
    // v12 (M1): o real e um preenchimento vermelho por baixo; o nosso fogo uma LINHA laranja por cima, em "It burns"; o hold e "o fim
    // da frase 24 + 0.5 s (a legenda 24 sai) + 1.5 s": o mapa completo fica >= 1.5 s SEM legenda antes do corte
    // v17 (E9): o corte e para o S27 ("Remember the opening?"): o tempo vem da pausa antes da 26
    id: "S23b", what: "o mapa: o real (vermelho) e a linha do nosso fogo (frases 22-24)", exit: CUT_AT.S27, exitShot: "S27", pauseLine: 26,
    blocks: [
      { at: plus(CUT_AT.S23b, 0.75), words: 8, what: "What really burned (within the game area) · N" },
      // v14 (S3): "near the real start" (era "where our fire starts"): as mesmas 4 palavras, o mesmo W
      { at: { line: 23, off: 0.3 }, words: 6, what: "Our fire · near the real start" },
      { at: { line: 23, word: "pushed", off: 0.3 }, words: 4, what: "wind from the north" },
      // v13 (E5): o ideal e 2.0 s sem legenda (2.5 s de imagem depois da frase 24: o respiro de um momento-chave, ~2-3 s)
      { at: { line: 24, edge: "end", off: 0.5 }, words: 0, what: "(o mapa sem legenda)", hold: { from: { line: 24, edge: "end", off: 0.5 }, sec: 1.5, secE5: 2.0 } },
    ],
  },
  {
    id: "S28", what: "o cartao final: o titulo e a linha de chamada", exit: "end", exitShot: "fade", pauseLine: "end",
    blocks: [
      { at: { line: 29, off: -0.1 }, words: 12, what: "Play the same night, free, in your browser.  Link in the description" },
      { at: { line: 29, off: -ENDCARD_LEAD + 0.3 }, words: 2, what: "Same Night" },
    ],
  },
];
// O que a regra pede num ecra, com estas pausas: { t1, r, need (a saida minima), exit, slack }.
// v13 (E5): rule = READ (E4, o minimo) ou READ_E5 (o ideal)
export const readScreenWith = (sc: ReadScreen, T: Times, hold = 0, rule: ReadRule = READ) => {
  const e5 = rule === READ_E5;
  const at = (b: ReadBlock) => Math.max(...(Array.isArray(b.at) ? b.at : [b.at]).map((a) => anchorWith(a, T)));
  const bs = sc.blocks.map((b) => ({ ...b, t: at(b) })).sort((a, b) => a.t - b.t);
  const t1 = bs[0].t;
  let r = t1 + ((e5 ? sc.orientE5 : sc.orient) ?? rule.orient);
  for (const b of bs) r = Math.max(r, b.t) + b.words * rule.perWord;
  let need = Math.max(r, t1 + ((e5 ? sc.minE5 : sc.min) ?? rule.min));
  for (const b of bs) if (b.hold) need = Math.max(need, anchorWith(b.hold.from, T) + (e5 ? b.hold.secE5 ?? b.hold.sec : b.hold.sec));
  const exit = sc.exit === "end" ? T.end[LINES[LINES.length - 1].n] + hold : anchorWith(sc.exit, T);
  return { t1, r, need, exit, slack: exit - need, words: bs.reduce((s, b) => s + b.words, 0) };
};
// o tempo minimo do cartao final sozinho pela regra (s depois do fim da frase 29); nao depende das pausas
const endHoldRule = (T: Times, rule: ReadRule = READ) => {
  const sc = READ_SCREENS.find((s) => s.exit === "end")!;
  const x = readScreenWith(sc, T, 0, rule);
  return Math.max(END.holdMin, x.need + rule.margin - T.end[LINES[LINES.length - 1].n]);
};
// sobe as pausas que faltam (ponto fixo: um ecra so depende das frases antes da sua pausa)
const raiseForReading = (P: Record<number, number>, floors: Record<number, number>, rule: ReadRule = READ) => {
  for (let it = 0; it < 6; it++) {
    const T = timesWith(P);
    let moved = false;
    for (const sc of READ_SCREENS) {
      if (sc.pauseLine === "end") continue;
      const x = readScreenWith(sc, T, 0, rule);
      const extra = -x.slack + rule.margin;
      if (extra > 1e-6) { P[sc.pauseLine] += extra; moved = true; }
      floors[sc.pauseLine] = Math.max(floors[sc.pauseLine] ?? 0, P[sc.pauseLine] - Math.max(0, x.slack - rule.margin));
    }
    if (!moved) break;
  }
};

// v6 (C1): PAUSAS ELASTICAS para uma voz lenta. Encolhem por niveis, cada nivel so se o anterior nao chegar para o filme
// ficar dentro de END.limit (2:58), e so o que for preciso. v10 (R3): cada pausa especial tem um MINIMO PROTEGIDO que guarda
// o motivo dela; sem --squeeze nenhum passo as leva abaixo disso. v11 (E4): por cima de tudo, a REGRA DE LEITURA (READ_FLOOR):
// nenhuma pausa desce abaixo do tempo de ler o ecra antes dela, nem com --squeeze.
//   nivel 0 (v10, N1): as tres respiracoes das viragens (antes da 3, da 11 e da 20) descem ate 0.5 s;
//   nivel 1: (v11) o cartao final ja e o minimo da regra de leitura: nao encolhe mais;
//   nivel 2: as pausas especiais descem ate ao seu minimo, por esta ordem (ELASTIC_STEPS);
//   nivel 3: as pausas de 0.3 s DENTRO das cenas (as que nao sao protegidas) descem ate 0.22 s.
// Protegidas (PROTECTED): antes da 3, 11 e 20 >= 0.5 s; 28 >= 0.9 s; 19 >= 1.2 s; 18 >= card17; 29 >= 0.5 s;
// e a regra de leitura (7, 15, 16, 17, 19, 20, 21, 22, 23, 26 e o cartao final; v15, E6: a 6 saiu; v17, E9: a 25 saiu e a 26 ja nao tem os
// 1.2 s do terminal: o minimo dela e a regra de leitura do mapa do S23b).
// So com --squeeze (SQUEEZE): as viragens ate 0.3 e depois as pausas de 0.3 s ate 0.22 s (os minimos do v9), nunca abaixo da
// regra de leitura. Se nem assim couber, o scripts/fit-voice.mjs para e diz o que se pode fazer (nunca corta palavras sozinho).
export const ELASTIC_LEVEL0 = { lines: [3, 11, 20], min: 0.5, why: "as respiracoes das viragens (depois de 'No one died', a entrada da noite, depois de 'Village saved!')" };
export const ELASTIC_STEPS: { lines: number[]; min: number | "card17"; why: string }[] = [
  // v8 (R1): o 1.o: o corte do S28 volta a 0.3 s depois de "lost" e os 0.9 s de dia em silencio antes da 28 ficam
  { lines: [28], min: 1.2, why: "o S27 parado depois de 'lost' (a perda respira)" },
  { lines: [29], min: 0.5, why: "o respirar antes do convite" },
  { lines: [18], min: "card17", why: "a beata do perito continua a aterrar (>= 0.6 s) e a legenda \"this one too.\" fica >= 1.7 s" },
  { lines: [28], min: 0.9, why: "o silencio da revelacao continua >= 0.6 s" },
  { lines: [2, 24], min: 0.3, why: "as pausas de 0.4-0.5 s que nao sao viragens" },
  { lines: [19], min: 1.2, why: "os numeros do triptico e as tres notas cabem (a ultima a cortar)" },
];
export const ELASTIC_LEVEL3 = { from: 0.3, min: 0.22 };
// v10 (R3): so com --squeeze, depois de tudo o resto: os minimos do v9 (v11: sem baixar a regra de leitura)
export const SQUEEZE_STEPS: { lines: number[]; min: number; why: string }[] = [
  { lines: [3, 11, 20], min: 0.3, why: "as respiracoes das viragens ate 0.3 s" },
];
// ---------------------------------------------------------------------------------------------
// v13 (E5, pedido do estudante depois de ver o v11: "aumentar o tempo pra pessoa que ta vendo o video conseguir analisar").
// OS RESPIROS ELASTICOS. Um respiro e o silencio ANTES de uma frase: a imagem da frase anterior fica mais tempo no ecra antes do corte,
// sem voz nova. Cada respiro tem:
//   - um MINIMO: a E4 (as pausas do guiao + a regra de leitura E4, como no v12);
//   - um IDEAL: a E5. Nos ecras que nao sao o jogo, a regra de leitura E5 (READ_E5). Nos planos do jogo com coisas novas, BREATH_GAME: a
//     imagem fica `ideal` segundos depois do fim da frase (antes do corte): 1.5 s ("~1-2 s") e 2.5 s nos momentos-chave ("~2-3 s").
// Tres grupos (BREATH_TIER): "key" = os momentos-chave (S14 as estrelas, S18 o triptico, S20 a aldeia salva, S22 as barras, S23b o mapa da
// prova, S27 os aneis vermelhos); "game" = os outros planos do jogo com coisas novas (S07 as faixas, S08 os "?", S09 a parcela limpa
// (v15), S12 o fogo a avancar, S13 a faixa limpa, S17b a beata do perito (v16), S21 os seis "?"); "read" = os outros ecras (S05, S15, S16 e o cartao final; v15,
// E6: o S06 saiu).
// O filme ENCHE os respiros, do minimo para o ideal, ate BREATH_FILL (2:55 com a voz simulada; 2:58 com a voz gravada), pelas etapas de
// BREATH_STAGES (v14: os pisos que o estudante escreveu antes dos ideais; ver mais abaixo). Numa voz mais lenta encolhem pela ordem inversa:
// O PISO DOS MOMENTOS-CHAVE POR ULTIMO. Se nem o minimo couber em 2:58, continuam os niveis elasticos do v6-v12 (acima).
// Teste: scripts/breaths-check.mjs (node --test).
export type BreathTier = "key" | "game" | "read";
// cutOff = onde fica o corte, em segundos, a partir do INICIO da frase seguinte (o mesmo de CUT_AT / src/timeline.ts): imagem depois da
// frase = pausa + cutOff. S27: o corte do S28 fica 0.9 s antes da frase 28 (src/timeline.ts), por isso a imagem e a pausa - 0.9.
export const BREATH_GAME: { shot: string; pauseLine: number; cutOff: number; ideal: number; what: string }[] = [
  { shot: "S07", pauseLine: 8, cutOff: -0.03, ideal: 1.5, what: "as faixas a brilhar" },
  { shot: "S08", pauseLine: 9, cutOff: -0.03, ideal: 1.5, what: "os seis \"?\"" },
  // v15 (E5, Ronda 11): o S09 entra nos planos do jogo. No v14 ficava 0.28 s de imagem depois da frase 9 e o contorno da parcela limpa
  // entrava ~1.25 s antes da dissolucao, ainda com a voz. O respiro usa o handle de depois que ja esta gravado (a camara esta parada; o
  // contorno creme segue os pontos do mundo ate k 296). cutOff = o do corte do S10 (CUT_AT.S10).
  { shot: "S09", pauseLine: 10, cutOff: -0.03, ideal: 1.5, what: "a parcela limpa entre os ? e as casas" },
  { shot: "S12", pauseLine: 13, cutOff: -0.03, ideal: 1.5, what: "o vento empurra o fogo" },
  { shot: "S13", pauseLine: 14, cutOff: -0.15, ideal: 1.5, what: "a faixa limpa segura o fogo" },
  { shot: "S14", pauseLine: 15, cutOff: -0.05, ideal: 2.5, what: "as estrelas e o quartel salvo" },
  // v16 (E5, Ronda 12): o S17b ("this one too.": a beata do perito aterra DENTRO do anel limpo) entra nos planos do jogo. No v15 ficava 0.74 s
  // de imagem depois da frase 17 e a camara ainda ia depressa. A toma foi regravada (public/cinema/S17b.json: o relogio 1.1 s mais cedo e o
  // plano entra 0.5 s dentro do mesmo movimento de camara, START_K em src/timeline.ts): a beata aterra logo depois de "too" e fica a fumegar
  // ~1.4-1.5 s antes do corte, SEM a 1.a chama (teto: BREATH_TAKE). cutOff = o corte do S18 (0.45 s antes da frase 18, CUT_AT.S18).
  { shot: "S17b", pauseLine: 18, cutOff: -0.45, ideal: 1.5, what: "a beata do perito aterra dentro do anel limpo" },
  // v16 (E7): o S21 saiu daqui: o corte para o S22 passou para o meio da frase 20 ("So we played"), e a pausa antes da 21 fica no ecra das
  // 120 noites (READ_SCREENS "S22-nights": o 120 fica >= 2.5 s; E5: 3 s)
  { shot: "S27", pauseLine: 28, cutOff: -0.9, ideal: 2.5, what: "os aneis vermelhos (a perda)" },
];
// o grupo de cada respiro (pela pausa onde fica; "end" = o cartao final sozinho)
// v15 (E6): o respiro de leitura do S05 passa a ser a pausa antes da 7 (era antes da 6); o do S06 saiu. (E5): o 10 e o S09.
export const BREATH_TIER: Record<string, { tier: BreathTier; shot: string }> = {
  7: { tier: "read", shot: "S05" }, 8: { tier: "game", shot: "S07" }, 9: { tier: "game", shot: "S08" }, 10: { tier: "game", shot: "S09" },
  13: { tier: "game", shot: "S12" }, 14: { tier: "game", shot: "S13" }, 15: { tier: "key", shot: "S14" }, 16: { tier: "read", shot: "S15" },
  17: { tier: "read", shot: "S16" }, 18: { tier: "game", shot: "S17b" }, 19: { tier: "key", shot: "S18" }, 20: { tier: "key", shot: "S20" }, 21: { tier: "read", shot: "S22" },
  // v17 (E9): o respiro do mapa (S23b) passa a ser a pausa antes da 26 (era antes da 25); a leitura do S25 (antes da 26) saiu
  22: { tier: "key", shot: "S22" }, 23: { tier: "key", shot: "S23b" }, 26: { tier: "key", shot: "S23b" },
  28: { tier: "key", shot: "S27" }, end: { tier: "read", shot: "S28" },
};
// v14 (E5, Ronda 10): A IMAGEM DEPOIS DA FRASE em cada respiro que acaba num corte = a pausa + BREATH_CUT (segundos; o corte fica antes
// do inicio da frase seguinte). Sao os mesmos momentos de CUT_AT e de BREATH_GAME. O 23 nao tem corte (e o mapa real sozinho do S23b, que a
// regra de leitura mede) e os ecras de leitura medem-se pela regra de leitura.
export const BREATH_CUT: Record<string, number> = {
  ...Object.fromEntries(BREATH_GAME.map((g) => [String(g.pauseLine), g.cutOff])),
  19: CUT_AT.S19.off, 20: CUT_AT.S21.off, 22: CUT_AT.S23a.off, 26: CUT_AT.S27.off,
};
// a imagem depois da frase com uma pausa p (o S27: o corte do S28 fica 0.9 s antes da frase 28, mas nunca menos de 0.3 s depois de "lost")
export const breathImage = (key: string, p: number) => (key === "28" ? Math.max(0.3, p + BREATH_CUT[key]) : p + BREATH_CUT[key]);
// v14 (E5): A TOMA GRAVADA de cada plano do jogo com respiro, em fotogramas (public/cinema/<clip>.json: framesMain + postFrames). Um respiro
// nunca pede mais imagem do que a toma tem depois do corte; o plano so pode comecar `recede` fotogramas mais cedo no clip (o handle de antes).
// So o S27 recua (ate 8 fotogramas = 0.27 s, a Ronda 10: os aneis seguem os pontos do mundo e mudam <= 0.27 s face as palavras). Passando
// disso, o respiro fica no maximo que a toma da (sem congelar a imagem e sem regravar) e o tempo passa aos outros respiros da mesma etapa.
// O breaths-check confirma estes numeros contra src/data/overlays.json (clips).
export const BREATH_TAKE: Record<string, { shot: string; from: Anchor; frames: number; recede: number }> = {
  8: { shot: "S07", from: CUT_AT.S07, frames: 145 + 60, recede: 0 },
  9: { shot: "S08", from: CUT_AT.S08, frames: 129 + 60, recede: 0 },
  // v15 (E5): o S09 (public/cinema/S09.json: framesMain 237, postFrames 60). A 2.1 palavras/s o plano passa a ~289 fotogramas: fica a
  // dissolucao de saida (5) e a cauda do som (8) dentro dos 297 gravados.
  10: { shot: "S09", from: CUT_AT.S09, frames: 237 + 60, recede: 0 },
  13: { shot: "S12", from: CUT_AT.S12, frames: 129 + 60, recede: 0 },
  14: { shot: "S13", from: CUT_AT.S13, frames: 129 + 60, recede: 0 },
  15: { shot: "S14", from: CUT_AT.S14, frames: 111 + 60, recede: 0 },
  // v16 (E5): o S17b (public/cinema/S17b.json: framesMain 93, o plano entra em k 15 = START_K). O teto e o ULTIMO FOTOGRAMA SEM CHAMA (k 92 =
  // T0+6.367; a beata acende um fogo pequeno ~T0+6.41 e esse fogo nunca se mostra: Rondas 3 e 4), nao o fim do handle de depois (o post so
  // serve a cauda do som). Por isso conta so o main depois do corte: 93 - 15 = 78 fotogramas (o breaths-check confere-o no sidecar).
  18: { shot: "S17b", from: CUT_AT.S17b, frames: 93 - 15, recede: 0 },
  28: { shot: "S27", from: CUT_AT.S27, frames: 276 + 75, recede: 8 },
};
// v14 (E5, Ronda 10): A ORDEM NOVA, pelos numeros que o estudante escreveu ("pelo menos ~1.5 s" nos planos do jogo; "~2-3 s" nos
// momentos-chave): OS PISOS ANTES DOS IDEAIS. (No v13 enchia "metade dos momentos-chave" primeiro: a 2.1 palavras/s o S18 crescia acima do
// que ele pediu e os planos do jogo ficavam com 0.7 s.)
//   1. cada momento-chave com >= 2.0 s de imagem depois da frase (falta no S14, no S20 e no S27; os outros ja tem);
//   2. cada plano do jogo com >= 1.5 s de imagem depois da frase (S07, S08, S09 (v15), S12, S13, S21: e o ideal deles);
//   3. os momentos-chave ate ao ideal, MENOS o S18 e o S22 (o minimo E4 deles ja da >= 3 s de silencio); v15: primeiro o S14 e o S27 ate ao
//      maximo das suas tomas, depois o S20 e o S23b;
//   4. a regra de leitura E5 dos ecras, UM DE CADA VEZ, por esta ordem: o mapa real sozinho (S23b), o mapa oficial (S05),
//      o triptico (S18), "Village saved!" (S20), a licao (S15), "Try again" (S16) e o cartao final (v15, E6: os tres planos do S06 sairam);
//   5. o resto.
// v15 (E6 + E5): com a frase 6 fora, a 2.1 palavras/s e a voz simulada as etapas 1 e 2 enchem (o jogo com 1.5 s, com o S09) e a 3 recebe o
// que sobra. O custo do S09 (Ronda 11): ~1.2 s a menos para a etapa 3 (o S20 fica ~2.3-2.6 s em vez de 2.86 s; nunca abaixo de 2.0 s).
// image = o piso da etapa (s de imagem depois da frase: so conta nos respiros com corte); keys vazio = todos os respiros.
// Numa etapa com varios respiros o tempo reparte-se na proporcao do que falta a cada um. Numa voz mais lenta encolhem pela ordem inversa.
export type BreathStage = { keys: string[]; image?: number; why: string };
export const BREATH_FLOOR = { key: 2.0, game: 1.5 };
// meio fotograma de folga no piso: o corte cai no fotograma mais perto, e assim a imagem medida no fotograma nunca fica abaixo do piso
export const BREATH_FLOOR_MARGIN = 0.5 / 30;
export const BREATH_STAGES: BreathStage[] = [
  // v17 (E9): o respiro do mapa (S23b) e a pausa antes da 26 (era a 25)
  { keys: ["15", "19", "20", "22", "26", "28"], image: BREATH_FLOOR.key, why: "cada momento-chave com >= 2.0 s de imagem depois da frase" },
  // v16 (E7): sem o S21 (o corte para as 120 noites passou para o meio da frase 20)
  { keys: ["8", "9", "10", "13", "14"], image: BREATH_FLOOR.game, why: "cada plano do jogo com >= 1.5 s de imagem depois da frase" },
  // v16 (E5, Ronda 12): o S17b e o 7.o plano do jogo, numa etapa SO DELE logo a seguir: os outros 6 nunca descem dos 1.5 s por causa dele (os
  // pisos ficam) e ele fica com o que sobra, ate 1.5 s (teto: a toma sem chama). A 2.1 palavras/s com a voz simulada sobram ~0.70 s (~1.45 s
  // de imagem); com a voz gravada chega ao 1.5 s. O custo: as etapas 3 e 4 (S14, S20, S27 ficam perto do piso de 2.0 s).
  { keys: ["18"], image: BREATH_FLOOR.game, why: "o S17b (a beata do perito) ate 1.5 s de imagem depois da frase, com o que sobra dos outros planos do jogo" },
  // v15 (E5, Ronda 11: "o S14 e o S27 no maximo das tomas"): a etapa 3 parte-se em duas. Primeiro o S14 e o S27 ate onde a toma gravada
  // deixa (~2.18 e ~2.08 s a 2.1 palavras/s: faltam-lhes so ~0.15 s depois do piso); depois os outros momentos-chave ate ao ideal. Sem isto,
  // repartido na proporcao, o S14 e o S27 ficavam ~0.1 s abaixo do maximo da toma.
  { keys: ["15", "28"], why: "o S14 e o S27 ate ao maximo da toma gravada (o ideal deles nao cabe na toma)" },
  { keys: ["20", "23", "26"], why: "os outros momentos-chave ate ao ideal (o S18 e o S22 nao: ja tem >= 3 s no minimo)" },
  // v17 (E9): a etapa "leitura E5: o terminal (S25)" saiu com o S25
  { keys: ["23"], why: "leitura E5: o mapa real sozinho (S23b)" },
  { keys: ["7"], why: "leitura E5: o mapa oficial (S05)" },
  { keys: ["19"], why: "leitura E5: o triptico (S18)" },
  { keys: ["20"], why: "leitura E5: \"Village saved!\" (S20)" },
  { keys: ["16"], why: "leitura E5: a licao (S15)" },
  { keys: ["17"], why: "leitura E5: \"Try again\" (S16)" },
  { keys: ["end"], why: "leitura E5: o cartao final" },
  { keys: [], why: "o resto (todos ate ao ideal)" },
];
// ate onde os respiros enchem: 2:55 com a voz simulada (o ritmo de referencia ou um teste), 2:58 com a voz gravada (END.limit)
export const BREATH_FILL = { simulated: 175, voice: 178 };
const FILL_LIMIT = VOICE.source === "voice" ? BREATH_FILL.voice : BREATH_FILL.simulated;
const PAUSE: Record<number, number> = Object.fromEntries(LINES.map((l) => [l.n, l.pause]));
// v11 (E4): o minimo de cada pausa pela regra de leitura (s) e o cartao final sozinho pela regra
export const READ_FLOOR: Record<number, number> = {};
let END_HOLD = END.holdMin;
// v14: image = a imagem depois da frase com a pausa final (so nos respiros com corte); cap = o maximo que a toma gravada da (BREATH_TAKE)
export type BreathRow = { key: string; line: number | "end"; tier: BreathTier; shot: string; min: number; ideal: number; final: number; image: number | null; cap: number | null };
export type StageRow = { why: string; keys: string[]; want: number; given: number };
// level: o nivel mais alto que encolheu alguma coisa (-1 = nada; 4 = --squeeze); protected = os minimos protegidos (s)
export const ELASTIC = {
  level: -1, cut: 0, left: 0, squeeze: SQUEEZE, protected: {} as Record<number, number>,
  changed: [] as { n: number; from: number; to: number }[],
  reading: [] as { n: number; from: number; to: number }[], // v11: as pausas que a regra de leitura fez crescer
  takeCut: [] as { n: number; from: number; to: number }[], // v15: as pausas minimas que desceram ate ao que a toma gravada da (voz lenta)
  // v13 (E5): os respiros (minimo E4, ideal E5, o que ficou) e quanto encheu cada grupo
  breaths: [] as BreathRow[],
  fill: { limit: FILL_LIMIT, minTotal: 0, idealTotal: 0, used: 0, tiers: {} as Record<BreathTier, { extra: number; given: number }>, stages: [] as StageRow[],
    // v16: os pisos ao fotograma (passo 3b): o que cada piso poupou (exact), a quem foi (gave) e o que sobrou sem dono (left), em segundos
    frameExact: { saved: 0, left: 0, exact: [] as { n: number; from: number; to: number }[], gave: {} as Record<string, number> } },
};
{
  const voiceSum = LINES.reduce((s, l) => s + lineDur(l.n), 0);
  // a pausa "do guiao" (antes da regra de leitura), para os relatorios
  const SCRIPT_PAUSE: Record<number, number> = { ...PAUSE };
  // 1. o MINIMO (E4): a regra de leitura E4 faz crescer as pausas que faltam (como no v11/v12)
  raiseForReading(PAUSE, READ_FLOOR);
  const HOLD_MIN = endHoldRule(timesWith(PAUSE));
  END_HOLD = HOLD_MIN;
  ELASTIC.reading = LINES.filter((l) => PAUSE[l.n] - SCRIPT_PAUSE[l.n] > 1e-6).map((l) => ({ n: l.n, from: SCRIPT_PAUSE[l.n], to: PAUSE[l.n] }));
  const total = () => LINES.reduce((s, l) => s + PAUSE[l.n], 0) + voiceSum + END_HOLD + END.fade + END.black;
  // 2. v13 (E5): o IDEAL: os respiros dos planos do jogo e a regra de leitura E5
  const MIN: Record<number, number> = { ...PAUSE };
  // v14 (E5): o maximo de cada respiro dos planos do jogo pela toma gravada (BREATH_TAKE): o plano vai do seu corte ao corte seguinte
  // (o fim da frase + a pausa + BREATH_CUT), e nunca passa de frames + recede fotogramas (menos 1 de folga para o arredondamento)
  const CAP: Record<string, number> = {};
  {
    const Tm = timesWith(MIN);
    // (v15, E6: a frase de antes e a anterior na lista, nunca "k - 1": a 6 saiu)
    for (const [k, tk] of Object.entries(BREATH_TAKE)) CAP[k] = (tk.frames + tk.recede - 1) / 30 - (Tm.end[prevLine(+k)] - anchorWith(tk.from, Tm)) - BREATH_CUT[k];
  }
  // v15: numa voz lenta (a partir de ~1.87 palavras/s, que com a frase 6 fora ja cabe sem os niveis elasticos) a pausa MINIMA do guiao podia
  // pedir mais imagem do que a toma tem: antes da 28 (1.9 s), o S27 passava 2 fotogramas do recuo permitido. Essa pausa desce ate ao que a
  // toma da, mas nunca abaixo do minimo do que ela guarda (TAKE_FLOOR: o S27 parado >= 0.3 s depois de "lost" = 1.2 s de pausa; os outros,
  // a pausa de 0.3 s das cenas) nem da regra de leitura. (Uma pausa so encolhe aqui; o cap so muda o que a toma ja nao tinha.)
  // v16: antes da 18 (o S17b) nunca abaixo de 0.9 s (o minimo protegido da legenda "this one too.", ELASTIC_STEPS "card17")
  const TAKE_FLOOR: Record<string, number> = { 28: 1.2, 18: 0.9 };
  for (const k of Object.keys(CAP)) {
    const lo = Math.max(TAKE_FLOOR[k] ?? ELASTIC_LEVEL3.from, READ_FLOOR[+k] ?? 0);
    if (CAP[k] < MIN[+k] - 1e-9 && MIN[+k] > lo + 1e-9) {
      const to = Math.max(lo, CAP[k]);
      ELASTIC.takeCut.push({ n: +k, from: MIN[+k], to });
      MIN[+k] = to;
      PAUSE[+k] = to;
    }
  }
  const IDEAL: Record<number, number> = { ...MIN };
  // v16: o que cada respiro ainda queria em cada etapa depois de a encher (para os pisos ao fotograma, passo 3b)
  const STAGE_ROOM: Record<string, number>[] = [];
  // v15: + meio fotograma (BREATH_FLOOR_MARGIN), como nos pisos: o ideal dos planos do jogo (1.5 s) e igual ao piso, e sem a folga o corte
  // arredondado ao fotograma deixava 1.49 s em alguns planos (medido no fotograma do corte: E5-tabela.md, 1b)
  for (const g of BREATH_GAME) IDEAL[g.pauseLine] = Math.max(IDEAL[g.pauseLine], g.ideal + BREATH_FLOOR_MARGIN - g.cutOff);
  raiseForReading(IDEAL, {}, READ_E5);
  const HOLD_IDEAL = Math.max(HOLD_MIN, endHoldRule(timesWith(IDEAL), READ_E5));
  const extra: Record<string, number> = { end: Math.max(0, HOLD_IDEAL - HOLD_MIN) };
  for (const l of LINES) if (IDEAL[l.n] - MIN[l.n] > 1e-9) extra[l.n] = IDEAL[l.n] - MIN[l.n];
  for (const k of Object.keys(extra)) if (!BREATH_TIER[k] && extra[k] > 1e-9) throw new Error(`respiro sem grupo (BREATH_TIER): antes da frase ${k}`);
  const given: Record<string, number> = Object.fromEntries(Object.keys(extra).map((k) => [k, 0]));
  ELASTIC.fill.minTotal = total();
  ELASTIC.fill.idealTotal = ELASTIC.fill.minTotal + Object.values(extra).reduce((a, b) => a + b, 0);
  // 3. encher por etapas ate FILL_LIMIT (menos 1 fotograma de folga para os arredondamentos)
  let room = FILL_LIMIT - 1 / 30 - ELASTIC.fill.minTotal;
  for (const st of BREATH_STAGES) {
    const keys = (st.keys.length ? st.keys : Object.keys(BREATH_TIER)).filter((k) => k in extra);
    const want = keys.map((k) => {
      let top = extra[k];
      // o piso da etapa (s de imagem depois da frase); um respiro sem corte nao cresce numa etapa com piso
      if (st.image !== undefined) top = BREATH_CUT[k] !== undefined ? Math.min(top, Math.max(0, st.image + BREATH_FLOOR_MARGIN - BREATH_CUT[k] - MIN[+k])) : 0;
      if (CAP[k] !== undefined) top = Math.min(top, Math.max(0, CAP[k] - MIN[+k]));
      return Math.max(0, top - given[k]);
    });
    const W = want.reduce((a, b) => a + b, 0);
    const take = Math.max(0, Math.min(room, W));
    if (W > 1e-9) keys.forEach((k, i) => { given[k] += (take * want[i]) / W; });
    room -= take;
    ELASTIC.fill.stages.push({ why: st.why, keys, want: W, given: take });
    STAGE_ROOM.push(Object.fromEntries(keys.map((k, i) => [k, W > 1e-9 ? want[i] - (take * want[i]) / W : 0])));
  }
  for (const l of LINES) PAUSE[l.n] += given[l.n] ?? 0;
  END_HOLD = HOLD_MIN + given.end;
  // 3b. v16 (E5, Ronda 12: "podes tirar a folga de meio fotograma se faltar um bocadinho"): OS PISOS AO FOTOGRAMA. Os pisos das etapas 1 e 2
  // levam meio fotograma de folga (BREATH_FLOOR_MARGIN) porque o corte cai no fotograma mais perto. Aqui, pela ordem do filme, cada respiro
  // que ficou EXATAMENTE no piso desce para a pausa mais pequena com que o fotograma do corte ainda da >= o piso (a mesma conta de
  // src/timeline.ts: Math.round(segundos x 30)); em media poupa meio fotograma por plano. O que se poupa vai, pela ordem das etapas, para o
  // primeiro respiro que ainda queria tempo e que vem DEPOIS no filme (o S17b; depois o S27 ate ao maximo da toma; depois o cartao final);
  // um respiro de uma etapa mais baixa nunca recebe antes de um de uma etapa mais alta. Assim os pisos medem-se no fotograma do corte
  // (>= 1.5 s e >= 2.0 s) e o total do filme nao muda. Como tudo o que vem antes ja esta decidido, a conta e exata.
  {
    const FLOOR_OF: Record<string, number> = {};
    for (const st of BREATH_STAGES) if (st.image !== undefined) for (const k of st.keys) FLOOR_OF[k] ??= st.image;
    // quem ainda queria tempo, pela ordem das etapas (si = a etapa)
    const wants = STAGE_ROOM.flatMap((m, si) => Object.entries(m).filter(([, r]) => r > 1e-9).map(([k, r]) => ({ si, k, room: r })));
    // so bloqueia quem ainda pode receber: um respiro de uma etapa mais alta que vem DEPOIS no filme (os de antes ja passaram)
    const posOf = (k: string) => (k === "end" ? LINES.length : LINES.findIndex((l) => String(l.n) === k));
    const blocked = (w: { si: number; k: string }) => wants.some((x) => x.si < w.si && x.room > 1e-9 && posOf(x.k) >= posOf(w.k));
    // a pausa mais pequena antes da frase n com que o fotograma do corte da >= fl de imagem depois da frase anterior
    const exactPause = (n: number, fl: number) => {
      const k = String(n);
      const endPrev = timesWith(PAUSE).end[prevLine(n)];
      const N = Math.ceil((endPrev + fl) * 30 - 1e-6); // o 1.o fotograma do plano seguinte
      // o corte em segundos = o fim da frase + a pausa + BREATH_CUT (o S27: max(0.3, pausa - 0.9)); Math.round(x) = N se x >= N - 0.5
      const p = (N - 0.48) / 30 - endPrev - BREATH_CUT[k];
      return k === "28" ? Math.max(p, 1.2) : p;
    };
    const FX = ELASTIC.fill.frameExact;
    let saved = 0;
    for (const l of LINES) {
      const k = String(l.n);
      // (a) um respiro que ainda queria tempo recebe o que se poupou antes dele (se nenhum de uma etapa mais alta esta a espera)
      const w = wants.find((x) => x.k === k && x.room > 1e-9);
      if (w && saved > 1e-9 && !blocked(w)) {
        let room2 = w.room;
        // numa etapa com piso (o S17b), so ate ao piso medido no fotograma
        const stFloor = BREATH_STAGES[w.si].image;
        if (stFloor !== undefined && BREATH_CUT[k] !== undefined) room2 = Math.min(room2 + BREATH_FLOOR_MARGIN, Math.max(0, exactPause(l.n, stFloor) - PAUSE[l.n]));
        if (CAP[k] !== undefined) room2 = Math.min(room2, Math.max(0, CAP[k] - PAUSE[l.n]));
        const add = Math.max(0, Math.min(saved, room2));
        PAUSE[l.n] += add; saved -= add; w.room = Math.max(0, w.room - add);
        if (add > 1e-9) FX.gave[k] = (FX.gave[k] ?? 0) + add;
        // chegou ao piso medido no fotograma: ja nao quer mais nesta etapa
        if (stFloor !== undefined && Math.abs(add - room2) < 1e-9) w.room = 0;
        continue;
      }
      // (b) um respiro EXATAMENTE no piso (com a folga de meio fotograma): desce para o piso ao fotograma
      const fl = FLOOR_OF[k];
      if (fl === undefined || BREATH_CUT[k] === undefined) continue;
      if (Math.abs(breathImage(k, PAUSE[l.n]) - (fl + BREATH_FLOOR_MARGIN)) > 1e-6) continue;
      const to = exactPause(l.n, fl);
      if (to >= PAUSE[l.n] - 1e-9) continue;
      FX.exact.push({ n: l.n, from: PAUSE[l.n], to });
      saved += PAUSE[l.n] - to;
      FX.saved += PAUSE[l.n] - to;
      PAUSE[l.n] = to;
    }
    // o cartao final (a ultima etapa de leitura) fica com o resto, se nenhuma etapa mais alta esta a espera
    const wEnd = wants.find((x) => x.k === "end" && x.room > 1e-9);
    if (wEnd && saved > 1e-9 && !blocked(wEnd)) { const add = Math.min(saved, wEnd.room); END_HOLD += add; saved -= add; FX.gave.end = add; }
    FX.left = saved;
  }
  ELASTIC.fill.used = Object.values(given).reduce((a, b) => a + b, 0);
  const tiers: Record<BreathTier, { extra: number; given: number }> = { key: { extra: 0, given: 0 }, game: { extra: 0, given: 0 }, read: { extra: 0, given: 0 } };
  for (const k of Object.keys(extra)) { const t = BREATH_TIER[k].tier; tiers[t].extra += extra[k]; tiers[t].given += given[k]; }
  ELASTIC.fill.tiers = tiers;
  const BASE: Record<number, number> = { ...PAUSE };
  // 4. se nem o minimo couber (> END.limit), os niveis elasticos do v6-v12, como antes.
  // O minimo da pausa antes da 18: a legenda "this one too." (de "this one too" - 0.25 s ate ao corte do S18, que v11 (N1) fica
  // 0.45 s antes da 18) tem 3 palavras e precisa de 3 / 2.5 + 0.5 = 1.7 s, mais um fotograma de folga; e a beata do perito
  // continua a aterrar (v11: 0.9 s, porque o corte recuou 0.3 s)
  const card17Min = Math.max(0.9, 1.7 + 0.034 + 0.2 - lineDur(17) * (1 - fractionOf(17, "this one too")));
  const minOf = (n: number, m: number | "card17") => Math.max(m === "card17" ? card17Min : m, READ_FLOOR[n] ?? 0);
  // v17 (E9): sem o 26: 1.2 (era o terminal do S25); o minimo da 26 e a regra de leitura do mapa (READ_FLOOR)
  ELASTIC.protected = { 3: 0.5, 11: 0.5, 20: 0.5, 28: 0.9, 19: 1.2, 18: card17Min, 29: 0.5 };
  for (const [n, v] of Object.entries(READ_FLOOR)) ELASTIC.protected[+n] = Math.max(ELASTIC.protected[+n] ?? 0, v);
  let excess = 0;
  const shrink = (lines: number[], min: number | "card17", level: number) => {
    const room2 = lines.map((n) => Math.max(0, PAUSE[n] - minOf(n, min)));
    const avail = room2.reduce((a, b) => a + b, 0);
    if (excess <= 1e-9 || avail <= 1e-9) return;
    const take = Math.min(excess, avail);
    lines.forEach((n, i) => { PAUSE[n] -= (take * room2[i]) / avail; });
    excess -= take;
    ELASTIC.level = Math.max(ELASTIC.level, level);
  };
  const atLevel3 = (protect: boolean) => LINES.filter((l) => l.n !== LINES[0].n && Math.abs(PAUSE[l.n] - ELASTIC_LEVEL3.from) < 1e-6 && !(protect && l.n in ELASTIC.protected) && !(l.n in READ_FLOOR)).map((l) => l.n);
  excess = total() - END.limit;
  shrink(ELASTIC_LEVEL0.lines, ELASTIC_LEVEL0.min, 0);
  for (const st of ELASTIC_STEPS) shrink(st.lines, st.min, 2);
  shrink(atLevel3(true), ELASTIC_LEVEL3.min, 3);
  if (SQUEEZE) {
    if (excess > 1e-9) ELASTIC.level = 4;
    for (const st of SQUEEZE_STEPS) shrink(st.lines, st.min, 4);
    shrink(atLevel3(false), ELASTIC_LEVEL3.min, 4);
  }
  // 5. depois de encolher, a regra E4 outra vez (uma pausa dentro de um ecra pode ter encolhido): nunca abaixo dela
  raiseForReading(PAUSE, READ_FLOOR);
  excess = total() - END.limit;
  ELASTIC.left = Math.max(0, excess);
  ELASTIC.changed = LINES.filter((l) => Math.abs(PAUSE[l.n] - BASE[l.n]) > 1e-6).map((l) => ({ n: l.n, from: BASE[l.n], to: PAUSE[l.n] }));
  ELASTIC.cut = ELASTIC.changed.reduce((s, c) => s + c.from - c.to, 0);
  ELASTIC.breaths = Object.keys(BREATH_TIER).map((k) => {
    const line: number | "end" = k === "end" ? "end" : +k;
    const min = k === "end" ? HOLD_MIN : MIN[+k];
    const final = k === "end" ? END_HOLD : PAUSE[+k];
    return {
      key: k, line, tier: BREATH_TIER[k].tier, shot: BREATH_TIER[k].shot, min, ideal: min + (extra[k] ?? 0), final,
      image: BREATH_CUT[k] !== undefined ? breathImage(k, final) : null, cap: CAP[k] ?? null,
    };
  }).sort((a, b) => (a.line === "end" ? 99 : a.line) - (b.line === "end" ? 99 : b.line));
}
// A pausa que fica antes da frase n (a do guiao + a regra de leitura, a nao ser que uma voz lenta ligue os niveis elasticos).
export const pauseOf = (n: number) => PAUSE[n];

const TIMES = timesWith(PAUSE);
export const lineStart = (n: number) => TIMES.start[n];
export const lineEnd = (n: number) => TIMES.end[n];
export const voiceFile = (n: number) => VOICE.lines[String(n)]?.file ?? null;
// O cartao final sozinho depois da ultima frase (s): v11 (E3/E4) o tempo da regra de leitura (o titulo e a linha de chamada),
// nunca menos de END.holdMin.
export const endHold = () => END_HOLD;
// Fim do filme (segundos): a ultima frase + o cartao final sozinho + o escurecimento + o preto.
export const filmEnd = () => lineEnd(LINES[LINES.length - 1].n) + endHold() + END.fade + END.black;
// v11 (E4): o que a regra de leitura da em cada ecra, com os tempos finais (para o check-captions e os relatorios)
export const readReport = () => READ_SCREENS.map((sc) => ({ ...sc, ...readScreenWith(sc, TIMES, END_HOLD) }));
// v13 (E5): o mesmo com a regra E5 (o ideal; so informacao: o minimo e a E4)
export const readReportE5 = () => READ_SCREENS.map((sc) => ({ ...sc, ...readScreenWith(sc, TIMES, END_HOLD, READ_E5) }));

export const timeOf = (a: Anchor) => anchorWith(a, TIMES);

// OS MOMENTOS DA VOZ que fazem coisas no ecra. As cenas leem CUE.<nome> (segundos do filme).
// Com a voz gravada, um momento pode ser acertado a mao em voiceTiming.ts (cues: segundos depois do
// inicio da frase), sem mexer aqui.
export const CUE_DEFS = {
  game: { line: 3, word: "game" }, // o titulo "Same Night" entra no ceu
  and: { line: 4, word: "And this" }, // a fonte da aldeia
  official: { line: 5, word: "official map" }, // v11 (E4): o morph 3D -> mapa oficial (o corte do S05 e 0.25 s depois)
  question8: { line: 8, word: "question mark" }, // aneis nos "?" do quadro (e um pulso no "?" perto do quartel)
  question9: { line: 9, word: "the question marks" }, // v5: aneis nos "?" do S09, de "question" ...
  houses9: { line: 9, word: "houses" }, // ... ate "houses"
  yourPlan: { line: 13, word: "your plan" }, // o contorno da faixa limpa
  two: { line: 14, word: "Two stars" }, // o inset das estrelas
  expert15: { line: 15, word: "expert plan" }, // o sublinhado comeca
  houses15: { line: 15, word: "houses" }, // ... e acaba
  try16: { line: 16, word: "try again" }, // o botao e "carregado"
  sameCig: { line: 17, word: "same cigarette" }, // o anel no "?"
  but17: { line: 17, word: "The expert" }, // a cortina do teu plano para o do perito
  every: { line: 17, word: "every question mark" }, // aneis nos outros "?"
  scores18: SCORES18, // as tres caixas "houses saved" do triptico
  played: { line: 20, word: "played" }, // v11 (E2): aneis nos seis "?" (era "replayed")
  // a barra do perito comeca a encher durante o 1.o cartao da frase 21 (v11: "saved the whole village")
  saved21: { line: 21, word: "saved the whole", off: -0.1 },
  sixty: { line: 21, word: "sixty-eight" },
  doing: { line: 21, word: "Doing nothing" },
  ten: { line: 21, word: "ten" },
  realOne: { line: 22, word: "the real one" }, // a dissolucao S23a -> S23b (o mapa oficial)
  itBurns: { line: 23 }, // v12 (M1): "It burns": a linha laranja do nosso fogo desenha-se por cima do vermelho (e a 2.a linha da legenda)
  direction: { line: 23, word: "same direction" }, // v11 (E4): a seta da direcao desenha-se no mapa
  pushed: { line: 23, word: "pushed" }, // v11 (E4): "wind from the north" e um pulso
  // v12 (M1): em "not" (era em "exact same shape") pulsam 2 vezes so os trocos da linha laranja que ficam fora do vermelho
  not24: { line: 24, word: "not" },
  redRing: { line: 27, word: "Each red ring" },
  even: { line: 27, word: "Even the fire station" }, // o cartao do jogo "Lost"
  play: { line: 29, word: "Play the same night" }, // o cartao final
} satisfies Record<string, Anchor>;

export type CueName = keyof typeof CUE_DEFS;
export const CUE = Object.fromEntries(
  Object.entries(CUE_DEFS).map(([name, a]) => {
    const manual = VOICE.cues[name];
    return [name, manual !== undefined ? lineStart(a.line) + manual : timeOf(a)];
  }),
) as Record<CueName, number>;

// ---------------------------------------------------------------------------------------------
// AS LEGENDAS: uma ou duas por frase (a segunda comeca numa pausa da frase, "from").
// O texto aparece COMPLETO desde o 1.o fotograma do cartao; so os GRAFICOS esperam pela voz.
// "\n" = a quebra de linha, escolhida a mao na pontuacao (nunca a meio de uma ideia nem de "Same Night").
// Os tempos (inicio, fim) saem da frase: ver captionCards() em src/timeline.ts.
// v11: from pode ser uma LISTA de momentos (o cartao entra no mais tardio): a frase 21 troca no numero, mas nunca antes de o
// cartao de antes cumprir a regra das legendas.
// chain = nunca antes de o cartao de antes (da mesma frase) cumprir a regra das legendas (2.5 palavras/s + 0.5 s).
export type CardDef = { line: number; text: string; pos?: CaptionPos; from?: Anchor | Anchor[]; chain?: boolean };

export const CARD_DEFS: CardDef[] = [
  { line: 1, text: "In October 2018, a real wildfire\ncame down these hills, near Lisbon." },
  { line: 2, text: "347 people had to leave. No one died." },
  { line: 3, text: "What you just saw is a game,\nfor young people in villages near forests." },
  { line: 4, text: "That night's real wind.\nAnd this real village, yours to prepare." },
  // v11 (E4): um cartao de 2 linhas, sem numero
  { line: 5, text: "Our fire is checked against\nthe official map of what really burned." },
  // v15 (E6): o cartao da frase 6 ("After the fire, you compare three plans.") saiu com a frase: ficam 34 cartoes
  { line: 7, text: "Portugal's law says where to clear brush:\nthe glowing strips." },
  { line: 8, text: "Each question mark is where\na cigarette could land." },
  // v5: "between" passa para a 2.a linha (nao fica pendurado no fim da 1.a)
  { line: 9, text: "You clear brush\nbetween the question marks and the houses," },
  { line: 9, text: "because the wind comes from the north.", from: { line: 9, word: "because", off: -0.15 } },
  { line: 10, text: "Plan ready. Now, the night.", pos: "under-hud" },
  { line: 11, text: "A cigarette from a passing car\nlands in dry brush." },
  // v17 (N3): 48 letras numa linha passavam do limite habitual (42): 2 linhas pelas unidades de sentido
  { line: 12, text: "The real wind drives the fire\ntoward the houses." },
  { line: 13, text: "This time, your plan saves\nmost of the village.", pos: "top" },
  { line: 14, text: "Two stars. The fire station is safe.", pos: "top" },
  { line: 15, text: "But the expert plan saved 13 more houses." },
  { line: 16, text: "So, try again. Same night." },
  // v5: dois cartoes com troca seca na cortina (antes era um so cartao de 2 linhas, a 2.a com 47 letras)
  { line: 17, text: "Same wind, same cigarette.", pos: "top" },
  { line: 17, text: "The expert cleared around\nevery question mark,", pos: "top", from: { line: 17, word: "The expert", off: -0.05 } }, // = o inicio da cortina
  // muda no corte S17a -> S17b (o anel de 1 quadrado, a beata do perito)
  { line: 17, text: "this one too.", pos: "top", from: { line: 17, word: "this one too", off: -0.25 } },
  { line: 18, text: "Same night, three plans." },
  { line: 19, text: "On this night,\nthe expert plan saved the whole village." },
  // v11 (E2): a pergunta e a resposta, em 2 cartoes (a troca entra com "So we played")
  { line: 20, text: "Was that the plan, or just luck?" },
  { line: 20, text: "So we played the same night 120 times.", from: { line: 20, word: "So we played", off: 0.05 } },
  // v11 (E4): 3 cartoes; cada numero so entra quando a voz o diz. O 2.o entra com "sixty-eight" (com o 68 do grafico), mas nunca
  // antes de o 1.o ter os seus 3.3 s; o 3.o com "Doing nothing", mas nunca antes de o 2.o ter os seus 2.5 s.
  // Excecao aceite (N6): "Doing nothing: only 10." mostra o 10 antes de "ten" (partido, ficava um cartao de 2 palavras).
  { line: 21, text: "The expert plan saved the whole village" },
  { line: 21, text: "68 times out of 100.", from: SIXTY_CARD }, // v24: sem chain (ver SIXTY_CARD)
  { line: 21, text: "Doing nothing: only 10.", from: { line: 21, word: "Doing nothing", off: -0.1 }, chain: true },
  { line: 22, text: "Is our fire like the real one?" },
  { line: 23, text: "It burns in the same direction,\npushed by the real wind." },
  { line: 24, text: "But not in the exact same shape." },
  { line: 26, text: "Remember the opening?\nNobody prepared the village.", pos: "top" },
  { line: 27, text: "Each red ring is a house lost.\nEven the fire station was lost.", pos: "top" },
  { line: 28, text: "I'm 16, from Portugal.\nI designed Same Night.", pos: "top" },
  { line: 29, text: "Play the same night, free, in your browser.", pos: "endcard" },
];
// v11 (E3): no cartao final, a legenda 29 leva este sufixo na MESMA linha (laranja, mais pequeno; nao faz parte da legenda nem do SRT)
// v12 (N4): "  Link in the description" (dois espacos e "L" maiusculo; era " · link in the description": ficava um ponto final seguido
// de um ponto medio). Os dois espacos ficam porque o <span> do sufixo tem white-space: pre (src/components/Captions.tsx).
export const ENDCARD_SUFFIX = "  Link in the description";
