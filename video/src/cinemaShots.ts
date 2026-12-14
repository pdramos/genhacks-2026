// Que plano usa que clip de cinema, e ONDE por o clip quando o plano estica ou encolhe com a voz.
// (Sem JSX nem JSON: tambem corre em Node, para scripts/fit-voice.mjs dizer o que cabe e o que nao cabe.)
import type { ShotId } from "./timeline.ts";

export type ClipInfo = { pre: number; main: number; post: number }; // fotogramas antes / do plano / depois

// O clip de cada plano de cinema (public/cinema/<file>.mp4). O S17a tem duas tomas iguais (A/B) e o S18/S19
// tres (o triptico); aqui fica a toma que manda no tempo.
export const CINEMA_FILES: Partial<Record<ShotId, string>> = {
  S01: "S01", S02: "S02", S03: "S03", S04: "S04", S07: "S07", S08: "S08", S09: "S09", S10: "S10", S11: "S11",
  S12: "S12", S13: "S13", S14: "S14", S17a: "S17a-a", S17b: "S17b", S18: "S18-your-plan", S19: "S18-expert-plan",
  S21: "S21", S23a: "S23a", S27: "S27", S28: "S28",
};

// k no corte (kCut) e k no 1.o fotograma da Sequence (fromK).
//   frames = fotogramas do plano (de corte a corte); lead/tail = meias dissolucoes de entrada/saida;
//   lastK  = (opcional) o k que tem de ser o ULTIMO fotograma do plano (S10: o clique real em Start disaster).
// Se o plano precisar de mais fotogramas do que o clip tem depois do corte, comeca mais cedo (usa o
// handle de antes); "short" = quantos fotogramas faltam mesmo assim (0 = cabe).
// v6 (N7): o k em que o plano PREFERE acabar (se o plano for mais curto, o ponto de entrada passa mais para a frente
// no mesmo clip, ate END_K_MAX_SHIFT fotogramas). S01: no 1.o fotograma o fogo era um ponto pequeno ao longe. A
// saida em k = 209 fica antes da travagem do handle do fim (a velocidade da camara cai abaixo de 90% da de cruzeiro
// so em k = 213; sidecar S01.json) e e o tempo de jogo em que o S02 comeca (S01 k 209 = 7.97 s de jogo; S02 k 0 = 8.0 s):
// o corte S01 -> S02 fica continuo no fogo. A 2.1 palavras/s o S01 entra 0.3 s mais tarde; a 2.3, 0.83 s; a 2.0 e a 1.9
// nada muda (o plano ja e comprido). Nao se regravou nada.
export const END_K: Partial<Record<ShotId, number>> = { S01: 209 };
export const END_K_MAX_SHIFT = 30;
// v10 (N1): startK = o k no corte quando o plano comeca DE PROPOSITO mais cedo no clip (dentro do handle de antes). So o S11:
// a pausa antes da frase 11 cresceu, o corte do S11 recua o mesmo (src/timeline.ts, START_K) e o clip recua com ele, para o
// k em que a voz comeca a frase 11 ficar igual ("lands" continua no toque da beata). O som do jogo segue o mesmo k.
// v14 (S1): A CAUDA DO SOM DO JOGO depois de cada corte (fotogramas): o som de um plano desce por cima do plano seguinte (SOUND_TAIL); antes
// de um grafico sem som do jogo (S05, S22, S23b; v17, E9: o S25 saiu) a descida e mais longa (LONG_TAIL). Estavam em src/SameNight.tsx; aqui, sem JSX, para o
// scripts/timeline-report.mjs somar a cauda ao handle usado de cada plano (o fit-voice e o check-captions avisam quando o som acaba antes).
export const SOUND_TAIL = 8;
export const LONG_TAIL = 22;
export const SILENT_SHOTS = new Set<ShotId>(["S05", "S22", "S23b"]);
export const soundTailOf = (next: ShotId | undefined) => (next && SILENT_SHOTS.has(next) ? LONG_TAIL : SOUND_TAIL);
// v14 (S1): no v13 o vento do S27 parava NUM SO sample no corte para o S28 (um estalido): o respiro do E5 alongou o S27 e o S27.wav acabava 2
// fotogramas depois do corte, mas a descida (8 fotogramas) fazia-se por cima de um som que ja tinha acabado. Agora a descida acaba no
// fim da cauda ou no ULTIMO fotograma que o ficheiro ainda tem (avail = os fotogramas de som que restam depois do corte), o que vier
// primeiro, e tem sempre pelo menos SOUND_FADE_MIN fotogramas: se o som acaba antes do fim da cauda, a descida comeca mais cedo (dentro
// do plano, nos ultimos ~0.3 s). Fotogramas contados desde o inicio da Sequence do som (lead = os fotogramas antes do corte).
// Quando a descida tem de acabar antes do fim da cauda (o ficheiro acaba antes), dura SOUND_FADE_EARLY fotogramas (~0.37 s): o vento desce
// ~10 dB em >= 150 ms (medido no v14: com 8 fotogramas a descida de -1 a -10 dB demorava ~110 ms).
export const SOUND_FADE_MIN = 8;
export const SOUND_FADE_EARLY = 11;
export const soundFadeOf = ({ lead, frames, tail, avail }: { lead: number; frames: number; tail: number; avail: number }) => {
  const to = Math.min(lead + frames + tail, lead + frames + avail - 1);
  const len = to < lead + frames + tail ? SOUND_FADE_EARLY : SOUND_FADE_MIN;
  return { from: Math.min(lead + frames, to - len), to };
};

export const placeClipWith = (c: ClipInfo,{ frames, lead = 0, tail = 0, lastK, endK, startK }: { frames: number; lead?: number; tail?: number; lastK?: number; endK?: number; startK?: number }) => {
  let kCut = lastK !== undefined ? lastK + 1 - frames : endK !== undefined ? Math.min(END_K_MAX_SHIFT, Math.max(0, endK + 1 - frames)) : startK ?? 0;
  const over = kCut + frames + tail - (c.main + c.post);
  if (over > 0) kCut -= over;
  let short = 0;
  if (kCut - lead < -c.pre) {
    short = -c.pre - (kCut - lead);
    kCut = -c.pre + lead;
  }
  return { kCut, fromK: kCut - lead, short };
};
