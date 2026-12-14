// O RELATORIO DA LINHA DO TEMPO (JSON), para scripts/fit-voice.mjs.
// Corre a mesma conta que o Remotion (src/narration.ts + src/timeline.ts) com as duracoes das frases
// que vierem em SAME_NIGHT_VOICE (JSON) ou, sem ela, as de src/data/voiceTiming.ts.
// Para cada plano de cinema diz se o clip gravado (com os handles) chega para a duracao pedida.
// Uso (na pasta video/): node scripts/timeline-report.mjs     (escreve o JSON no stdout)
import { readFileSync, existsSync } from 'node:fs';
import { SHOTS, LINE_TIMES, CARDS, CARD_GAPS, DISSOLVE_AFTER, START_K, framesOf, totalFrames, FPS } from '../src/timeline.ts';
import { LINES, wordsOf, lineDur, refDur, END, endHold, pauseOf, ELASTIC, readReport } from '../src/narration.ts';
import { CINEMA_FILES, END_K, placeClipWith, soundTailOf } from '../src/cinemaShots.ts';

const CINEMA = new URL('../public/cinema/', import.meta.url);
const sidecar = (file) => {
  const p = new URL(`${file}.json`, CINEMA);
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
};
const s10 = sidecar('S10');
const S10_CLICK_K = s10 ? Math.round(s10.actions[0].t * 30) : 78;

const shots = SHOTS.map((s, i) => {
  const prev = SHOTS[i - 1];
  const lead = prev ? (DISSOLVE_AFTER[prev.id] ?? 0) / 2 : 0;
  const tail = (DISSOLVE_AFTER[s.id] ?? 0) / 2;
  const frames = framesOf(s.id);
  const row = { id: s.id, what: s.what, seconds: frames / FPS };
  const file = CINEMA_FILES[s.id];
  if (!file) return row;
  const j = sidecar(file);
  if (!j) return { ...row, cinema: { file, missing: true } };
  const info = { pre: j.clock.preFrames, main: j.clock.framesMain, post: j.clock.postFrames };
  let need = frames, kStart = 0;
  if (s.id === 'S19') kStart = framesOf('S18'); // o S19 continua a toma do perito do S18
  if (s.id === 'S18') need = frames + framesOf('S19'); // a toma do perito tem de chegar ao fim do S19
  const place = s.id === 'S19' || s.id === 'S18'
    ? placeClipWith({ ...info, main: info.main - kStart }, { frames: need, lead, tail })
    : placeClipWith(info, { frames, lead, tail, lastK: s.id === 'S10' ? S10_CLICK_K : undefined, endK: END_K[s.id], startK: START_K[s.id] });
  const usedPost = Math.max(0, place.kCut + need + tail - info.main);
  // v14 (S1): o som do jogo do plano (o mesmo clip) desce por cima do plano seguinte durante soundTail fotogramas; soundAvail = os
  // fotogramas de som que o ficheiro ainda tem depois do corte. Se soundAvail < soundTail, a descida faz-se mais cedo (src/cinemaShots.ts,
  // soundFadeOf): o fit-voice e o check-captions avisam. (S18: as tres tomas acabam no corte para o S19; S19: a toma do perito continua.)
  const soundTail = soundTailOf(SHOTS[i + 1]?.id);
  const soundAvail = info.main + info.post - (kStart + place.kCut + frames);
  return {
    ...row,
    cinema: {
      file, pre: info.pre, main: info.main, post: info.post,
      kCut: place.kCut, short: place.short, startK: START_K[s.id] ?? null,
      usesPostSec: usedPost / FPS, usesPreSec: Math.max(0, -(place.kCut - lead)) / FPS,
      recordedSec: info.main / FPS,
      soundTail, soundAvail, soundShort: Math.max(0, soundTail - soundAvail),
    },
  };
});

const words = LINES.reduce((sum, l) => sum + wordsOf(l.n), 0);
console.log(JSON.stringify({
  totalSec: totalFrames() / FPS,
  words,
  end: END,
  endHold: endHold(),
  elastic: ELASTIC,
  lines: LINE_TIMES.map((l) => ({ ...l, dur: lineDur(l.n), ref: refDur(l.n), words: wordsOf(l.n), pause: pauseOf(l.n), scriptPause: LINES.find((x) => x.n === l.n).pause })),
  shots,
  cards: CARDS,
  cardGaps: CARD_GAPS,
  // v11 (E4): a regra de leitura em cada ecra que nao e o jogo
  reading: readReport().map((x) => ({ id: x.id, what: x.what, words: x.words, t1: x.t1, need: x.need, exit: x.exit, slack: x.slack, pauseLine: x.pauseLine })),
}));
