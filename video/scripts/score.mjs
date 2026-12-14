// A BANDA SONORA DO VIDEO (v5), COMPOSTA EM CODIGO.
// Como o som do jogo, a musica e sintetizada com contas (Node puro): nao ha samples descarregados,
// nem musica gerada por IA, nem bibliotecas. Os "instrumentos" sao feitos aqui:
//   - piano e "plucks": parciais (senos) que decaem, com uma pancada curta de ruido (o martelo);
//   - pads e drone: ondas com poucos harmonicos (tabelas de onda), 3 vozes um pouco desafinadas;
//   - baixo: seno com 2 harmonicos; batida grave (o pulso da noite): seno que desce de tom;
//   - efeitos: "whoosh" e "riser" (ruido filtrado), acento grave do titulo; reverberacao (Freeverb).
// A musica esta PRESA A LINHA DO TEMPO DAS FRASES (src/narration.ts e src/timeline.ts): cada secao
// e cada acento comeca num momento de uma frase ou num corte. Quando a voz real mudar as duracoes,
// basta correr este script outra vez: as secoes esticam (os pads seguram mais tempo, o ostinato
// acerta o compasso a secao) e nenhuma nota e cortada a meio.
//
// O arco (o mesmo da historia): abertura com tensao baixa; o motivo entra no titulo; leve e curioso
// a preparar a aldeia; a tensao sobe na noite; resolve no resultado; o motivo volta no triptico;
// calma a pensar na prova; o tema volta, quente, no fecho e resolve no cartao final.
// Tonalidade: la menor (o fogo) -> do maior (a esperanca). O acorde das estrelas do proprio jogo
// (do-mi-sol-do) e os sons de construir do jogo (do e sol) ficam dentro desta tonalidade.
//
// Mistura (v5-FIXES, "Musica e efeitos"): sem voz, a musica sozinha mede ~-26 LUFS; v11 (E1, decisao do estudante): a musica
// ouve-se PRIMEIRO e o fogo e o vento do jogo sao fundo (SHOT_DB, mais abaixo); com voz (ficheiros em public/voice/), baixa
// 6 dB enquanto alguem fala (ducking; v6: era 9 dB e a musica quase nao se ouvia num portatil).
// v6: DOIS "BUS" (duas mesas): o bus principal (pads, drone, ostinato, melodia, baixo) e o BUS DE ACENTOS
// (o titulo, a revelacao do triptico e as suas tres notas, o "Village saved!", o ataque do acorde final).
// Por baixo da voz o bus de acentos baixa no maximo 3 dB: os momentos importantes ouvem-se sempre.
// O fim: a musica desce numa curva exponencial e a cauda do acorde final entra no preto (ate <= -60 dBFS
// no ultimo fotograma); o som do jogo e a cama de vento acabam com a imagem (SameNight.tsx).
//
// Uso (na pasta video/):
//   node scripts/score.mjs                    escreve public/sound/score.wav (+ score.json, o mapa)
//   node scripts/score.mjs --plan             so o mapa das secoes contra as frases (sem audio)
//   node scripts/score.mjs --duck on --out x.wav   forca o ducking (teste da voz simulada)
//   node scripts/score.mjs --only bus:acc ...  so um bus (ou --only piano,pad,...: so estes instrumentos; v7: bus:acc5)
// O fit-voice.mjs corre-o sozinho depois de escrever src/data/voiceTiming.ts.
import { writeFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CUE, END, ELASTIC_LEVEL0, LINES, endHold, filmEnd, lineEnd, lineStart, timeOf, voiceFile } from '../src/narration.ts';
import { SHOTS, cutAt, framesOf, FPS, DISSOLVE_AFTER, START_K, TRIPTYCH_SCORES, NUM68_AT, NIGHTS } from '../src/timeline.ts';
import { placeClipWith } from '../src/cinemaShots.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const VIDEO = join(HERE, '..');
const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : fallback; };
const flag = (name) => argv.includes(`--${name}`);
const OUT = opt('out', join(VIDEO, 'public/sound/score.wav'));
const PLAN_ONLY = flag('plan');
const HAS_VOICE = LINES.some((l) => voiceFile(l.n));
const DUCK = { auto: HAS_VOICE, on: true, off: false }[opt('duck', 'auto')];
const TARGET_LUFS = -26; // a musica sozinha, sem voz (v5-FIXES)
const DUCK_DB = -6; // v6: por baixo da voz, o bus principal (era -9: com voz, a musica ficava 18-20 dB abaixo dela)
const ACC_DUCK_DB = -3; // v6: o bus de acentos, por baixo da voz, baixa no maximo isto
// v7 (R6): o acento do "Village saved!" (cai A MEIO da frase 19) fica num bus proprio, "acc5", que baixa ate -5 dB (e
// nao -3) por baixo da voz. Motivo (review-v7/som/voz-dinamica.txt): com uma voz que desce 9 dB por frase, o bloco de
// 400 ms da frase 19 por cima desse acento ficava a +7.9 dB do fundo (meta >= +8); com -5 dB fica a +9.0. O titulo
// (frase 3, +9.6 dB) e a revelacao do triptico (frase 18, +11.8 dB) ja passavam e ficam a -3 dB: com -5 dB o degrau da
// revelacao no fundo descia para +3.1 dB (a regra do v6, A1, e >= +4) e o do titulo para +5.3 (era +6.6).
// As janelas e as rampas sao as do bus de acentos.
const ACC_STRONG_DUCK_DB = -5;
// v11 (N1): a CAUDA dos acentos (o sino, o grave, os pads), por baixo da voz, desce mais: os primeiros ACC_TAIL.after s do
// impacto ficam com o ducking de cima (-3 / -5 dB) e depois, numa rampa de ACC_TAIL.ramp s, a cauda vai ate -9 dB enquanto houver
// voz (na voz simulada, em blocos de 200 ms, a voz ficava so +2.3 a +7.3 dB acima do fundo nas frases 3, 18 e 19).
// (medido na voz simulada: com -9 dB ainda ficavam blocos de +8.7 dB nas frases 3 e 19, logo a seguir ao impacto: a cauda vai a
// -12 dB, numa rampa de 0.2 s: mais depressa, a entrada da voz depois da revelacao do triptico baixava a cauda ~5 dB por 0.1 s)
const ACC_TAIL_DUCK_DB = -12;
// v12: ramp 0.2 -> 0.1 s. O sopro do titulo saiu (N3) e era ele o "inicio" do grupo de acentos do titulo: a cauda do titulo ja estava a
// -12 dB quando o titulo batia. Agora o impacto fica os seus 120 ms a -3 dB (como diz a regra) e a cauda desce mais depressa: com 0.2 s o
// bloco de 200 ms logo a seguir ficava a +9.0 dB da voz simulada (meta >= +10). So muda os acentos que caem com a voz ja a falar (o titulo e
// o "Village saved!"): nos outros a voz entra depois de a rampa acabar.
const ACC_TAIL = { after: 0.12, ramp: 0.1 };
// As janelas de ducking (v6): a musica baixa ate DUCK_DB entre (inicio da frase - PRE_HOLD) e (fim + POST_HOLD),
// com rampas de ATK s antes e REL s depois. Duas frases com uma pausa < MERGE_GAP ficam numa so janela (a musica
// nao "bombeia" nas pausas curtas). A janela da frase 29 fecha mais cedo (LAST_HOLD, LAST_REL): o acorde final
// entra com a musica ja aberta.
// v11 (E1g): ATK 0.3 -> 0.7 s e REL 0.45 -> 0.8 s: com as pausas de leitura novas (o E4: 1.2-5.2 s) a musica sobe e volta a descer
// nelas, e a 0.3 s o declive maximo era ~3 dB por 0.1 s (meta <= 2; medido na voz simulada)
const DUCKW = { PRE_HOLD: 0.1, ATK: 0.7, POST_HOLD: 0.1, REL: 0.8, MERGE_GAP: 0.6, LAST_HOLD: 0.1, LAST_REL: 0.25 };
// O bus de acentos so baixa enquanto se dizem palavras (janelas mais justas e rampas mais curtas): um acento numa
// pausa da voz (os numeros do triptico) toca sem ducking.
// v11 (E1g + N1): ATK 0.15 -> 0.4 e REL 0.2 -> 0.4: com a cauda a -12 dB (N1), a entrada da voz depois de um acento numa pausa (a
// revelacao do triptico, as tres notas) baixava a cauda ~3.7 dB por 0.1 s (meta <= 2)
const DUCKW_ACC = { PRE_HOLD: 0.05, ATK: 0.4, POST_HOLD: 0.0, REL: 0.4, MERGE_GAP: 0.6, LAST_HOLD: 0.0, LAST_REL: 0.2 };

const SR = 48000;
const TOTAL = filmEnd();
const NS = Math.ceil((TOTAL + 0.5) * SR);

// ---------- momentos do filme (segundos) ----------
const cut = (id) => cutAt(id) / FPS;
const L0 = (n) => lineStart(n);
const L1 = (n) => lineEnd(n);
const W = (line, word, nth) => timeOf({ line, word, nth });
const blackAt = TOTAL - END.black; // o preto parado
const fadeAt = blackAt - END.fade; // a imagem comeca a escurecer
// O fotograma do clip em que o jogo pediu um som (para o acento da musica cair com a ignicao do S11).
const overlays = JSON.parse(readFileSync(join(VIDEO, 'src/data/overlays.json'), 'utf8'));
function clipEventTime(shot, file, soundName) {
  const sc = JSON.parse(readFileSync(join(VIDEO, `public/cinema/${file}.json`), 'utf8'));
  let last = null, k = null;
  for (const f of sc.frames) { if (f.audio && f.audio.last === soundName && last !== soundName && k === null) k = f.k; last = f.audio?.last; }
  if (k === null) return null;
  const c = overlays.clips[file];
  const i = SHOTS.findIndex((s) => s.id === shot);
  const prev = SHOTS[i - 1];
  const lead = prev ? (DISSOLVE_AFTER[prev.id] ?? 0) / 2 : 0;
  // v10 (N1): o S11 comeca de proposito mais cedo no clip (START_K): a ignicao fica no mesmo sitio da frase 11
  const { kCut } = placeClipWith(c, { frames: framesOf(shot), lead, tail: (DISSOLVE_AFTER[shot] ?? 0) / 2, startK: START_K[shot] });
  return cut(shot) + (k - kCut) / FPS;
}

// v12 (S6): os instantes (s do filme) dos cliques reais de "Clear brush" do S09 (public/cinema/S09.json, actions), como o som do jogo
// os toca (scripts/game-sound.mjs, eventsOf: o fotograma do clique, k = round(t x 30)) e como o Remotion poe o clip (placeClipWith)
const S09_CLICKS = (() => {
  const sc = JSON.parse(readFileSync(join(VIDEO, 'public/cinema/S09.json'), 'utf8'));
  const c = overlays.clips.S09;
  const i = SHOTS.findIndex((x) => x.id === 'S09');
  const prev = SHOTS[i - 1];
  const lead = prev ? (DISSOLVE_AFTER[prev.id] ?? 0) / 2 : 0;
  const { kCut } = placeClipWith(c, { frames: framesOf('S09'), lead, tail: (DISSOLVE_AFTER.S09 ?? 0) / 2 });
  return sc.actions.filter((a) => a.ok !== false && a.tile).map((a) => cut('S09') + (Math.round(a.t * 30) - kCut) / FPS);
})();

// v16 (N8): o que o ostinato fez em cada nota que caiu na janela de um clique (para o relatorio)
const CARRY_LOG = [];

// ---------- notas ----------
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (name) => {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`nota? ${name}`);
  return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const chord = (s) => s.split(/\s+/).filter(Boolean);

// numeros aleatorios com semente (o mesmo render da sempre o mesmo som)
function mulberry32(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rng = mulberry32(1960);
// v15 (S3): as camadas novas de meios-graves (layer "mid") tiram as fases de OUTRO gerador: assim nao mudam os numeros aleatorios de todas as
// notas que vem depois (sem isto, juntar uma nota mudava a fase dos pads seguintes e o nivel de cada plano variava +-1-2 dB ao acaso)
const rngMid = mulberry32(2015);
// v19 (N1): o pad que enche o vale do S18 (layer "n1") tira as fases de um TERCEIRO gerador: assim o resto do filme fica igual amostra a amostra
const rngN1 = mulberry32(2019);

// ---------- a partitura: secoes e acontecimentos ----------
const SECTIONS = [];
const EV = [];
let cur = null;
// silenceAfter = as notas desta secao tem de acabar (com a cauda) antes do fim dela (um silencio com intencao)
function section(name, from, to, why, opts = {}) {
  cur = { name, from, to, why, silenceAfter: !!opts.silenceAfter, events: 0 };
  SECTIONS.push(cur);
}
// v6: o bus de cada acontecimento ("main" ou "acc"). accent(() => { ... }) escreve no bus de acentos.
let BUS = 'main';
const accent = (fn) => { const before = BUS; BUS = 'acc'; try { fn(); } finally { BUS = before; } };
const accentStrong = (fn) => { const before = BUS; BUS = 'acc5'; try { fn(); } finally { BUS = before; } }; // v7 (R6)
const isAcc = (bus) => bus === 'acc' || bus === 'acc5';
const accDuckDb = (bus) => (bus === 'acc5' ? ACC_STRONG_DUCK_DB : bus === 'acc' ? ACC_DUCK_DB : DUCK_DB);
const push = (e) => {
  if (e.t < cur.from - 1e-6 || e.t >= cur.to + 1e-6) return; // nunca fora da sua secao
  EV.push({ ...e, sec: cur.name, bus: BUS });
  cur.events++;
};
// Os instrumentos (so se escreve o acontecimento; o som faz-se no fim).
// o.lp (v6) = um passa-baixo suave (Hz) nos parciais (os plucks por baixo das frases que explicam as regras)
const piano = (t, n, vel, dur = 1.5, o = {}) => push({ kind: 'strike', t, m: midi(n), vel, dur, rel: o.rel ?? 0.45, pan: o.pan ?? (midi(n) - 64) / 40, send: o.send ?? 0.32, tone: 'piano', lp: o.lp ?? null });
const pluck = (t, n, vel, o = {}) => push({ kind: 'strike', t, m: midi(n), vel, dur: o.dur ?? 1.2, rel: o.rel ?? 0.6, pan: o.pan ?? (midi(n) - 64) / 30, send: o.send ?? 0.38, tone: 'pluck', lp: o.lp ?? null, layer: o.layer ?? null });
const bell = (t, n, vel, o = {}) => push({ kind: 'strike', t, m: midi(n), vel, dur: o.dur ?? 2.5, rel: o.rel ?? 1.2, pan: o.pan ?? 0.15, send: o.send ?? 0.5, tone: 'bell', lp: o.lp ?? null });
// pad: um acorde seguro de t0 a t1 (o "release" passa para la de t1)
// v12 (S4): a mesma harmonia uma oitava acima, baixa e escura (300 Hz-2 kHz), na prova e no fecho: num portatil (passa-alto a 250 Hz)
// a musica dessas secoes perdia 4.8-5.5 dB (92% da energia abaixo de 1 kHz). O brilho fica baixo (bright 0.22-0.28: o corte da tabela
// em ~600-760 Hz) para nao subir os 2-8 kHz dos graficos.
const PAD_UP = { vel: 0.75, bright: [0.22, 0.28] };
const up12 = (notes) => chord(notes).map((n) => { const m = midi(n) + 12; const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']; return `${names[m % 12]}${Math.floor(m / 12) - 1}`; }).join(' ');
function padUp(t0, t1, notes, vel, o = {}) {
  pad(t0, t1, up12(notes), vel * PAD_UP.vel, { ...o, bright: PAD_UP.bright, voices: 2, detune: 5, send: 0.5 });
}
function pad(t0, t1, notes, vel, o = {}) {
  const atk = o.atk ?? 1.2, rel = o.rel ?? 1.6;
  chord(notes).forEach((n, i, all) => push({
    kind: 'pad', t: t0, m: midi(n), vel: vel * (o.weights?.[i] ?? 1), dur: Math.max(0.05, t1 - t0), atk, rel,
    bright: o.bright ?? [0.45, 0.45], pan: (i / Math.max(1, all.length - 1) - 0.5) * (o.width ?? 0.7), send: o.send ?? 0.42,
    voices: o.voices ?? 3, detune: o.detune ?? 6, trem: o.trem ?? null, timbre: o.timbre ?? 'pad', atkDb: o.atkDb ?? null, layer: o.layer ?? null,
    gainEnv: o.gainEnv ?? null,
  }));
}
// v6: o drone tem uma CAMADA DE CIMA (as mesmas notas duas oitavas acima, a o.hi dB, mais clara), porque um
// altifalante de telemovel ou de portatil quase nao toca abaixo de ~250-300 Hz: sem ela, a abertura, a noite e o
// fecho perdiam 8-16 dB no telemovel. A tabela do proprio drone tambem tem os 2.o e 3.o harmonicos mais fortes
// (uma "saturacao" suave; makeTable, timbre "drone").
// v15 (S3, som-novo-sala-de-aula): MEIOS-GRAVES nas secoes da abertura, da noite e do fecho. Em colunas sem graves (projetor, portatil: soma
// mono, passa-alto a ~180 Hz) 50-61% da musica destas secoes estava abaixo de 200 Hz (o drone e o pulso): perdia 2.3-3.0 LU e o fogo do
// jogo (que quase nao tem graves) ficava a -2.2 LU dela no S11. So na musica (o fogo e o som do jogo nao mudam), em tres partes:
//   - o baixo leva uma camada uma oitava acima (timbre "bassUp", com os harmonicos 2-4 mais fortes: uma "saturacao" suave) a bassUpDb;
//   - o drone leva uma camada uma oitava acima (o mesmo timbre do drone) a droneUpDb, e a camada de cima (droneHi) sobe droneHiDb;
//   - um low-shelf de shelfDb abaixo de shelfHz nessas secoes (src: mix), para a loudness em colunas grandes quase nao mudar.
// Os graves continuam ao centro (o passo M/S do v14). Nao muda o silencio da entrada da noite (o drone continua a subir de -30 dB em 4 s:
// as camadas novas seguem o mesmo ataque) nem o silencio depois de "lost" (o fecho acaba onde acabava).
// (por secao: bassUpDb / droneUpDb = o nivel da camada uma oitava acima, em dB contra a camada de baixo; droneHiDb = quanto sobe a camada de
// cima do drone; shelfDb = o low-shelf abaixo de shelfHz. SCORE_MID (JSON) troca os valores para medir, sem mexer no ficheiro.)
// Os valores (medidos com o modelo de projetor do som-novo-sala-de-aula: corretor-v15/tools/sala15.py e try-mid.sh, review-v15/som/): a noite
// precisa de mais (o pulso e o drone da entrada da noite sao quase so graves); o low-shelf mexe pouco na loudness (a ponderacao K ja conta
// pouco os graves), por isso o nivel de cada plano acerta-se no SHOT_DB (S01, S02, S11, S12, S13), para a musica em colunas grandes ficar a
// <= 0.5 LU do v14. Resultado (a 2.1 palavras/s): a perda da musica no projetor passa de 2.3-3.0 LU para 0.9-1.5 LU.
const MID_SECTIONS = {
  abertura: { bassUpDb: -9, droneUpDb: -12, droneHiDb: 2, shelfDb: -4 },
  noite: { bassUpDb: -4, droneUpDb: -6, droneHiDb: 6.5, shelfDb: -6 },
  fecho: { bassUpDb: -9, droneUpDb: -12, droneHiDb: 2, shelfDb: -3 },
};
const MID = { sections: MID_SECTIONS, shelfHz: 160, ...(process.env.SCORE_MID ? JSON.parse(process.env.SCORE_MID) : {}) };
const midOf = () => MID.sections[cur?.name] ?? null;
const drone = (t0, t1, notes, vel, o = {}) => {
  const { hi = -6, hiBright = [0.35, 0.5], ...rest } = o;
  pad(t0, t1, notes, vel, { atk: 2.2, rel: 2.0, bright: [0.12, 0.3], send: 0.3, detune: 4, ...rest, timbre: 'drone' });
  // v15 (S3): a camada uma oitava acima (timbre "droneMid": o do drone com menos fundamental, para a energia cair acima de ~200 Hz)
  const mid = midOf();
  if (mid && mid.droneUpDb !== null) pad(t0, t1, up12(notes), vel * Math.pow(10, mid.droneUpDb / 20), { atk: 2.2, rel: 2.0, bright: [0.12, 0.3], send: 0.3, detune: 4, ...rest, timbre: 'droneMid', layer: 'mid' });
  if (hi !== null) {
    const hiDb = hi + (mid ? mid.droneHiDb : 0);
    const up = chord(notes).map((n) => { const m = midi(n) + 24; return m; });
    up.forEach((m, i, all) => push({
      kind: 'pad', t: t0, m, vel: vel * Math.pow(10, hiDb / 20), dur: Math.max(0.05, t1 - t0), atk: rest.atk ?? 2.2, rel: rest.rel ?? 2.0,
      bright: hiBright, pan: (i / Math.max(1, all.length - 1) - 0.5) * 0.5, send: 0.4, voices: 3, detune: 5, trem: null, timbre: 'droneHi', atkDb: rest.atkDb ?? null,
    }));
  }
};
// v6: o "tique" da noite (1-3 kHz, como um relogio abafado): sobe de volume e de brilho ate ao fim da tensao.
const tick = (t, vel, bright) => push({ kind: 'tick', t, vel, bright });
// v6: o "sopro" curto acima de 1 kHz que cresce antes do titulo (A6)
const breath = (tEnd, vel, dur = 0.45) => push({ kind: 'breath', t: tEnd - dur, dur, vel });
const shimmer = (t0, t1, notes, vel, o = {}) => pad(t0, t1, notes, vel, { atk: 2.5, rel: 1.4, bright: [0, 0], send: 0.7, voices: 2, detune: 3, trem: { rate: 0.23, depth: 0.35 }, ...o, timbre: 'sine' });
const bass = (t0, t1, n, vel, o = {}) => {
  push({ kind: 'pad', t: t0, m: midi(n), vel, dur: Math.max(0.05, t1 - t0), atk: o.atk ?? 0.12, rel: o.rel ?? 0.9, bright: [0.2, 0.2], pan: 0, send: 0.08, voices: 1, detune: 0, trem: null, timbre: 'bass' });
  // v15 (S3): a camada uma oitava acima, nas secoes da abertura, da noite e do fecho
  const mid = midOf();
  // (o.upScale: um fator so para a camada de cima; a noite usa-o para ela entrar devagar depois da ignicao)
  if (mid && mid.bassUpDb !== null) push({ kind: 'pad', t: t0, m: midi(n) + 12, vel: vel * (o.upScale ?? 1) * Math.pow(10, mid.bassUpDb / 20), dur: Math.max(0.05, t1 - t0), atk: o.atk ?? 0.12, rel: o.rel ?? 0.9, bright: [0.2, 0.2], pan: 0, send: 0.08, voices: 1, detune: 0, trem: null, timbre: 'bassUp', layer: 'mid' });
};
const thump = (t, vel) => push({ kind: 'thump', t, vel });
const whoosh = (t, vel, dur = 1.2) => push({ kind: 'whoosh', t: t - dur * 0.55, dur, vel }); // pico perto do meio
const riser = (tEnd, vel, dur = 1.2) => push({ kind: 'riser', t: tEnd - dur, dur, vel });
const boom = (t, vel) => push({ kind: 'boom', t, vel });
// uma frase de piano: notas a "step" segundos; a ultima segura "last" s, mas nunca passa de "until"
function phrase(t, notes, vel, step = 0.42, last = 1.6, until = Infinity, o = {}) {
  const ns = chord(notes);
  ns.forEach((n, i) => {
    const at = t + i * step;
    const dur = i === ns.length - 1 ? Math.min(last, until - at) : Math.min(step * 1.6, until - at);
    if (dur > 0.12) piano(at, n, vel * (i === ns.length - 1 ? 1 : 0.85 + 0.15 * rng()), dur, o);
  });
}

// ======================================================================================
// 1. ABERTURA: a noite real, tensao baixa (S01, S02 e o inicio do S03)
const tTitle = CUE.game - 0.1; // o titulo "Same Night" entra (src/scenes/Opening.tsx)
section('abertura', 0, tTitle, 'frase 1 ate "game" (frase 3): drone grave em la, um brilho dissonante muito baixo');
drone(0, tTitle + 0.3, 'A1 E2 A2', 0.55, { bright: [0.08, 0.28] });
shimmer(2.6, tTitle - 0.5, 'B4 C5', 0.1);
piano(0.35, 'A2', 0.32, 3.0);
piano(0.37, 'A3', 0.22, 3.0);
piano(W(2, 'No one died'), 'E4', 0.26, 2.4);
piano(W(2, 'No one died') + 0.02, 'C4', 0.16, 2.4);
// v6 (A6): um sopro curto acima de 1 kHz crescia nos 0.4 s antes do titulo. v12 (N3): SAIU (desde o E1f ficava 28-31 dB abaixo do
// resto da mistura e ja nao se ouvia).

// 2. TITULO: o motivo entra (S03 o vale de dia, S04 a manga do vento)
const tS05 = cut('S05');
section('titulo', tTitle, tS05, '"game" (frase 3) ate a dissolucao 3D -> mapa: acento (grave + sino no mi5), o motivo (mi-la-si-do) e pads de dia');
// v6 (A1, A6): o acento do titulo vai para o bus de acentos, e ao golpe grave junta-se uma camada brilhante
// (o sino e o piano no mi5, a nota do motivo): ouve-se num telemovel e por baixo da voz
// (os acentos sao CURTOS: o ataque ouve-se, a cauda nao fica por baixo da frase 3 a competir com a voz)
accent(() => {
  boom(tTitle, 0.62);
  piano(tTitle, 'A1', 0.38, 1.0, { rel: 0.5 });
  piano(tTitle + 0.01, 'A2', 0.32, 1.0, { rel: 0.5 });
  bell(tTitle + 0.01, 'E5', 0.38, { dur: 0.9, rel: 0.6, pan: 0.1 });
  piano(tTitle + 0.02, 'E5', 0.34, 0.9, { pan: -0.1, rel: 0.5 });
  bell(tTitle + 0.03, 'E6', 0.12, { dur: 0.7, rel: 0.5, pan: 0.25 });
});
{
  const len = tS05 - tTitle, s = (i) => tTitle + (i * len) / 4;
  pad(s(0), s(1) + 0.3, 'F2 C3 A3 C4 G4', 0.42, { bright: [0.35, 0.55] });
  pad(s(1), s(2) + 0.3, 'E2 C3 G3 C4 E4', 0.42, { bright: [0.5, 0.55] });
  pad(s(2), s(3) + 0.3, 'D2 A2 F3 C4 E4', 0.42, { bright: [0.5, 0.5] });
  pad(s(3), s(3) + len * 0.15, 'E2 B2 A3 B3 E4', 0.4, { bright: [0.45, 0.4] });
  pad(s(3) + len * 0.15, tS05 + 0.2, 'E2 B2 G#3 B3 E4', 0.38, { bright: [0.4, 0.3], rel: 1.2 });
  ['F2', 'E2', 'D2', 'E2'].forEach((n, i) => bass(s(i) + 0.05, s(i + 1) - 0.1, n, 0.42));
  phrase(tTitle + 0.7, 'E4 A4 B4 C5', 0.5, 0.42, 1.8, s(2));
  phrase(s(2) + 0.3, 'D5 C5 A4', 0.44, 0.42, 1.6, s(3));
  // v12 (E1e): a ultima frase do titulo, cuja cauda entra no S05 (o mapa), com um passa-baixo suave de 2.2 kHz: era o que sobrava nos 2-8 kHz
  // do grafico (meta <= -58 dBFS)
  phrase(s(3) + 0.25, 'C5 B4', 0.38, 0.5, 2.0, tS05 - 0.3, { lp: 2200 });
}
// v12 (N3): o 1.o "whoosh" (a vista de cima do 3D a virar o mapa oficial) SAIU: desde o E1f ficava 28-31 dB abaixo do resto.

// 3. MINI-PROVA (S05): calma, a pensar
// v15 (E6): o cartao dos tres planos (S06) saiu com a frase 6: o S05 (o mapa oficial) corta direto para o S07. A secao fica so no mapa: la
// menor ate ao corte do S07 (o ostinato em do maior do S07 entra como antes). Sairam o pad e o baixo em fa e as tres notas das tres linhas
// do cartao (presas ao S06). O "ping" do mapa fica. (O motivo das tres notas do triptico, no S18, nao muda.)
const tS07 = cut('S07');
section('mini-prova', tS05, tS07, 'frase 5 ("official map") ate ao corte do S07: la menor e um "ping" quando o mapa oficial assenta (v15: o S06 saiu)');
pad(tS05, tS07 + 0.2, 'A2 E3 B3 C4', 0.36, { atk: 0.8, bright: [0.35, 0.4] });
bass(tS05 + 0.05, tS07 - 0.05, 'A1', 0.36);
// v11 (E4): o "ping" ja nao cai num numero (o 0.65 saiu do video): cai quando o mapa oficial assenta (v12, S1: e entra o titulo
// "What really burned"; o 2.o mapa saiu)
// (v11, E1e: com um passa-baixo de 2 kHz nos parciais: nos graficos a mistura fica <= -58 dBFS entre 2 e 8 kHz)
// v12 (E1e): passa-baixo de 1.2 kHz (era 2 kHz): no S05 mais curto, o "ping" era o que mais pesava nos 2-8 kHz do grafico (meta <= -58 dBFS)
pluck(tS05 + 0.8, 'E5', 0.3, { lp: 1200 });
pluck(tS05 + 0.89, 'A5', 0.18, { lp: 1200 });

// 4. PREPARAR A ALDEIA: leve e curioso (S07 as faixas, S08 os "?", S09 os cliques, S10 "Start disaster")
const tS11 = cut('S11');
const tNight = W(10, 'Now the night');
section('preparar', tS07, tS11, 'frase 7 ate ao clique em "Start disaster": ostinato de plucks em do maior; para em "Now, the night"');
{
  const t0 = tS07 + 0.05, t1 = tNight - 0.2;
  const nb = Math.max(1, Math.round((t1 - t0) / 2.4)); // compassos inteiros: o compasso estica com a voz
  const bar = (t1 - t0) / nb, e8 = bar / 8;
  const CH = [
    { pad: 'C3 G3 D4 E4', bass: 'C2', arp: ['C4', 'G4', 'D5', 'E5'] },
    { pad: 'B2 D3 G3 A3', bass: 'B1', arp: ['D4', 'G4', 'A4', 'B4'] },
    { pad: 'A2 E3 G3 C4', bass: 'A1', arp: ['A3', 'E4', 'G4', 'C5'] },
    { pad: 'F2 C3 G3 A3', bass: 'F1', arp: ['F3', 'C4', 'G4', 'A4'] },
  ];
  const PAT = [0, 1, 2, 3, 1, 2, 3, 2];
  const VEL = [0.36, 0.22, 0.28, 0.24, 0.3, 0.22, 0.27, 0.22];
  const s09 = cut('S09'), s10 = cut('S10');
  // v6 (N1): por baixo das frases 7, 8 e 9 (as regras do jogo) o ostinato fica mais leve: as notas fracas a 0.6x
  // e um passa-baixo de ~2 kHz nos plucks. O ostinato inteiro volta nas pausas e no S10 ("Plan ready").
  const rules = [7, 8, 9].map((n) => [L0(n) - 0.1, L1(n) + 0.1]);
  const underRules = (t) => rules.some(([a, b]) => t >= a && t <= b);
  let carry = 0; // v14: a forca de uma nota que saltou por causa de um clique (passa a nota seguinte)
  let lastPlayed = -1; // v15: o tempo da ultima nota do ostinato que tocou
  // v15 (E5): 0.24. v16: 0.27 (os tempos novos do v16 mudaram outra vez a grelha sobre os cliques: com 0.24 a subida em 1 s do S09 era
  // +4.11 LU, 49.65 -> 50.04 s; com 0.27, +3.95; so nos compassos dos cliques)
  const PAD_S09 = Number(process.env.SCORE_PAD_S09 ?? 0.27);
  const MOVE_GAP = Number(process.env.SCORE_MOVE_GAP ?? 0.09); // v15 (E5): a distancia minima de uma nota movida as notas vizinhas (s)
  for (let b = 0; b < nb; b++) {
    const c = CH[b % 4], tb = t0 + b * bar;
    // v15 (E5): nos compassos dos cliques do S09 o pad fica mais cheio (PAD_S09 em vez de 0.2): com as notas que saltam (ou que tocam logo a
    // seguir a janela de cada clique) o ostinato deixa buracos, e um fundo mais cheio faz a musica cavar menos entre eles (a subida em 1 s
    // fica <= 4 LU). So nesses compassos.
    const nearClicks = S09_CLICKS.some((ck) => ck >= tb - 0.5 && ck <= tb + bar + 0.5);
    pad(tb, tb + bar + 0.15, c.pad, nearClicks ? PAD_S09 : 0.2, { atk: 0.5, rel: 0.9, bright: [0.35, 0.4], send: 0.35 });
    bass(tb + 0.02, tb + bar * 0.92, c.bass, 0.3);
    for (let i = 0; i < 8; i++) {
      const t = tb + i * e8;
      // v12 (S6): nenhum pluck de -0.15 a +0.20 s de um clique real de "Clear brush" (S09_CLICKS: os instantes do sidecar, com a conta do
      // game-sound.mjs). Ate ao v11 o S09 so tocava as notas fortes (as fracas saltavam todas, para dar espaco aos cliques); agora que os
      // cliques tem a sua janela, as fracas voltam (a 0.6x e com passa-baixo, como por baixo das regras): sem elas, cada clique deixava ~1 s
      // sem notas e a musica subia +5-7 LU a voltar (medido).
      // v14 (E1): com os respiros novos do S07/S08 a grelha do ostinato caiu de outra maneira sobre os cliques: saltavam dois tempos FORTES
      // seguidos e ficavam so as notas fracas (a 0.6x): a musica cavava ~1 s (-33.6 LUFS) e subia +7.1 LU a voltar (48.4 -> 49.8 s). Agora a
      // nota que vem logo a seguir a uma que saltou toca com a forca da que saltou (carry; sem o 0.6x), para o nivel nao cavar. A janela do
      // clique continua livre e a grelha nao muda.
      // v15 (E5): os respiros novos mudaram outra vez a grelha sobre os cliques e o "carry" ja nao chegava: entre 43.95 e 44.81 s saltavam
      // duas notas seguidas (os cliques de 44.33 e 45.00 s) e a mistura subia +8.0 LU a voltar. Agora a nota que cai na janela de um clique
      // toca na BORDA da janela mais perto do seu tempo (logo antes, clique - 0.16 s, ou logo a seguir, clique + 0.21 s: uma "resposta" ao
      // clique), com a forca da que saltou, se ficar a >= MOVE_GAP (0.09 s) das notas vizinhas da grelha e fora das outras janelas; duas notas que
      // calham no mesmo sitio juntam-se numa so. So se nao couber em nenhuma borda e que salta (com o carry do v14). As janelas dos
      // cliques (-0.15 a +0.20 s) continuam livres.
      // v16 (N8, recusado pela condicao da lista): sem a borda de antes (a nota da janela toca no tempo seguinte da grelha, ~clique + 0.23-0.34 s,
      // ou so na borda de depois) a mistura sobe +6.5 / +4.9 LU em 1 s a voltar do buraco do 1.o clique (44.3 s; meta <= +4; medido com as
      // pistas do v16, corretor-v16/tools/m16.py). A regra dos +4 LU so fecha com a borda de antes: fica como no v15.
      const inWin = (x) => S09_CLICKS.some((ck) => x >= ck - 0.15 && x <= ck + 0.2);
      const ckIn = S09_CLICKS.find((ck) => t >= ck - 0.15 && t <= ck + 0.2);
      if (ckIn !== undefined) {
        carry = Math.max(carry, VEL[i]);
        const t2 = [ckIn - 0.16, ckIn + 0.21].sort((x, y) => Math.abs(x - t) - Math.abs(y - t))
          .find((x) => !inWin(x) && x >= t - e8 + MOVE_GAP && x <= t + e8 - MOVE_GAP && x > lastPlayed + MOVE_GAP);
        CARRY_LOG.push({ t: +t.toFixed(3), click: +ckIn.toFixed(3), to: t2 === undefined ? null : +t2.toFixed(3) });
        if (t2 !== undefined) {
          // (layer "mid": o ruido do martelo vem do outro gerador, para nao mudar os numeros aleatorios do resto do filme)
          pluck(t2, c.arp[PAT[i]], carry, { dur: e8 * 1.6, pan: (i % 2 ? 0.25 : -0.25), lp: underRules(t2) ? 2000 : null, layer: 'mid' });
          lastPlayed = t2;
          carry = 0;
        }
        continue;
      }
      const soft = underRules(t);
      const v = carry > 0 ? Math.max(VEL[i], carry) : VEL[i] * (soft && i % 2 === 1 ? 0.6 : 1);
      if (carry > 0) CARRY_LOG.push({ carryAt: +t.toFixed(3) });
      carry = 0;
      pluck(t, c.arp[PAT[i]], v, { dur: e8 * 1.6, pan: (i % 2 ? 0.25 : -0.25), lp: soft ? 2000 : null });
      lastPlayed = t;
    }
  }
  bell(CUE.question8 + 0.05, 'G5', 0.2); // o "?" (com o pulso do anel perto do quartel)
  // "Now, the night.": o ostinato para; um acorde escuro que se apaga antes do clique (o clique e do jogo)
  pad(tNight - 0.05, tS11 - 0.75, 'D2 A2 E3 F3', 0.34, { atk: 0.35, rel: 0.7, bright: [0.35, 0.12] });
  bass(tNight, tS11 - 0.8, 'D2', 0.3, { rel: 0.7 });
}

// 5. A NOITE: a tensao sobe (S11 a beata, S12 o fogo, S13 a faixa segura)
const tYour = CUE.yourPlan;
const tTwo = CUE.two;
const tIgn = clipEventTime('S11', 'S11', 'ignite') ?? tS11 + 3.5;
section('noite', tS11, tTwo, 'clique em "Start disaster" ate "Two stars": drone e pulso grave, a sobir ate "your plan" (frase 13), e depois a abrir');
// v12 (N1): a entrada do drone da noite e uma rampa em dB, de -30 a 0 dB em 4 s (era um ataque sin^2 de 2.6 s: em dB subia ~26 dB nos
// primeiros 0.4 s e a noite subia +11.5 LU num segundo). So neste drone (atkDb; a forma da curva esta em renderPad).
drone(tS11 + 0.15, tYour + 0.6, 'A1 E2 A2', 0.6, { bright: [0.1, 0.55], atk: 4.0, atkDb: -30 });
shimmer(tIgn, tYour + 0.2, 'A4 Bb4', 0.085, { atk: 1.2 });
{
  // v12 (N1): a 1.a batida 0.3 s mais tarde (era tS11 + 0.45): entra com o drone ja a subir
  let t = tS11 + 0.75, k = 0;
  const tickFrom = tS11 + 0.75, tickTo = tYour - 0.25;
  while (t < tYour - 0.25) {
    const after = t > tIgn;
    // v11 (E1d): as primeiras batidas entram mais baixas (0.3, 0.45, 0.6, ... ate 1 na 6.a), para a noite nao subir mais de ~4 LU
    // em 1 s (sem o som do jogo alto por cima, o pulso a sair do silencio ouvia-se como um salto)
    const ramp = Math.min(1, 0.22 + 0.13 * k); // v12 (N1): 0.22, 0.35, 0.48, ... (era 0.3 + 0.15 k): a entrada da noite <= 6 LU em 1 s
    // v12 (N1): depois da ignicao o pulso passa ao nivel forte em 1.4 s (era de uma batida para a outra: com o som do jogo a fundo, a
    // ignicao subia +6.1 LU em 1 s)
    const blend = after ? Math.min(1, (t - tIgn) / 1.4) : 0;
    const v = (0.26 + 0.02 * k + (Math.min(0.62, 0.42 + 0.03 * k) - (0.26 + 0.02 * k)) * blend) * ramp;
    thump(t, v);
    // v6 (A3): o "tique" no pulso (1-3 kHz) sobe de volume e de brilho ate "your plan" (o fim da tensao).
    // E o que um telemovel toca desta secao (o pulso grave, 44-72 Hz, quase nao se ouve la).
    const u = Math.min(1, Math.max(0, (t - tickFrom) / (tickTo - tickFrom)));
    tick(t + 0.004, (0.16 + 0.34 * u * u) * ramp, u);
    if (after) tick(t + 0.36, (0.16 + 0.34 * u * u) * 0.3, u * 0.8); // o contratempo, mais baixo, depois da ignicao (v12, S5: x 0.3; era 0.45)
    t += after ? 0.72 : 0.9;
    k++;
  }
  const UP_RAMP = { from: Number(process.env.SCORE_UP_FROM ?? 0), sec: Number(process.env.SCORE_UP_SEC ?? 3.6) }; // v15 (S3)
  // um "violoncelo" grave a meio tom (la - si bemol), da ignicao ate "your plan"
  let c = tIgn, alt = 0;
  while (c < tYour - 0.6) {
    const e = Math.min(c + 1.8, tYour - 0.1);
    // v15 (S3): a camada de cima do "violoncelo" (bassUp) entra devagar depois da ignicao (0.3 -> 1 em 2.4 s): com ela inteira logo na
    // ignicao a mistura subia +5.2 LU em 0.5 s (60.9 -> 61.4 s)
    bass(c, e, alt % 2 ? 'Bb1' : 'A1', 0.26, { atk: 0.25, rel: 0.5, upScale: Math.min(1, UP_RAMP.from + ((1 - UP_RAMP.from) * (c - tIgn)) / UP_RAMP.sec) });
    c += 1.8; alt++;
  }
  const mid = tYour + (tTwo - tYour) * 0.55;
  // v16 (N7): o 1.o pad depois de "your plan" 0.36 -> 0.50: so com o NIGHT_COMP.after a 1.0 s o fogo ficava -3.2 LU abaixo da musica nos
  // ultimos 3 s do S13 (projetor, sem voz); com 0.45, -3.85; com 0.50, -4.2 (meta <= -4). O acorde das estrelas no corte do S14 sobe +4.95 LU.
  // (Medidas do tempo de antes dos cortes das pausas 2, 3 e 11. No filme final: ver o NIGHT_COMP, mais abaixo: o db passou a -3.65.)
  pad(tYour, mid + 0.3, 'F2 C3 G3 A3', Number(process.env.SCORE_YOUR_PAD ?? 0.5), { atk: 0.7, bright: [0.3, 0.5] });
  pad(mid, tTwo + 0.1, 'G2 D3 C4 D4', 0.34, { atk: 0.6, bright: [0.5, 0.55], rel: 0.8 });
  // v17 (N4): o baixo F1 depois de "your plan" -3 dB (0.34 -> 0.24): o grave abaixo de 60 Hz no fim do S13 tinha voltado a ~-41 dBFS com o N7
  bass(tYour + 0.05, mid, 'F1', Number(process.env.SCORE_YOUR_BASS ?? 0.24));
  bass(mid, tTwo - 0.05, 'G1', 0.34, { rel: 0.6 });
  phrase(tYour + 0.4, 'C5 D5 E5', 0.34, 0.45, 1.4, mid + 0.4);
}

// 6. O RESULTADO: resolve em do maior (S14 as estrelas, S15 o perito, S16 "try again")
// O acorde das estrelas e o do PROPRIO JOGO (public/sound/sfx-win.wav, em "Two stars"): a musica nao o
// repete; entra devagar por baixo dele.
const tS15 = cut('S15'), tS16 = cut('S16'), tS17a = cut('S17a');
section('resultado', tTwo, tS17a, '"Two stars" ate a frase 17: do maior por baixo do acorde do jogo; "But the expert..." pergunta; "try again" prepara (mi sus)');
pad(tTwo + 0.15, tS15 + 0.3, 'C3 G3 C4 E4', 0.4, { atk: 1.1, bright: [0.45, 0.55] });
bass(tTwo + 0.5, tS15 - 0.05, 'C2', 0.36);
piano(W(14, 'safe'), 'C4', 0.22, 2.0);
piano(W(14, 'safe') + 0.02, 'E4', 0.24, 2.0);
piano(W(14, 'safe') + 0.04, 'G4', 0.26, 2.0);
pad(tS15, tS16 + 0.3, 'A2 E3 G3 C4', 0.36, { atk: 0.6, bright: [0.4, 0.45] });
bass(tS15 + 0.05, tS16 - 0.05, 'A1', 0.34);
phrase(CUE.expert15, 'E5 D5', 0.32, 0.45, 0.8, CUE.houses15);
// v14 (N5): o C5 de "houses" mais baixo: sem voz subia +5.9 LU em 0.5 s (no v12 ~+2), porque o nivelador cavava o vale antes da nota; com a
// janela EXEMPT de "houses" (mais abaixo) o nivelador deixa de o fazer. A lista pedia vel 0.32 -> 0.22; medido com 0.22, a subida ainda era
// +5.4 LU (a musica esta a ~-31.7 LUFS antes da nota: o vale e o do proprio pad). 0.16 (-2.8 dB) da ~+3.7 LU. Meta: <= +4 LU.
piano(CUE.houses15, 'C5', 0.16, 1.5);
pad(tS16, CUE.try16 + 0.2, 'D3 A3 C4 F4', 0.34, { atk: 0.4, bright: [0.4, 0.45] });
pad(CUE.try16, tS17a + 0.15, 'E2 B2 D3 A3', 0.34, { atk: 0.3, rel: 0.6, bright: [0.45, 0.55] });
bass(tS16 + 0.05, CUE.try16, 'D2', 0.32);
bass(CUE.try16, tS17a - 0.05, 'E2', 0.34, { rel: 0.5 });

// 7. OUTRA VEZ, A MESMA NOITE (S17a o teu plano -> o do perito, S17b a beata cercada)
const tS17b = cut('S17b'), tS18 = cut('S18');
const tBut = CUE.but17;
section('outra-vez', tS17a, tS18, 'frase 17: o ostinato volta em la menor (o motivo); em "The expert" passa a fa (v11: sem o riser)');
drone(tS17a, tS18 - 0.1, 'A1 E2', 0.35, { atk: 0.8, rel: 0.4, bright: [0.2, 0.3] });
{
  const e8 = 0.3;
  const A = ['E4', 'A4', 'B4', 'C5', 'B4', 'A4', 'E4', 'A4'];
  const F = ['F4', 'A4', 'C5', 'E5', 'C5', 'A4', 'G4', 'A4'];
  for (let t = tS17a + 0.1, i = 0; t < tS17b - 0.15; t += e8, i++) pluck(t, (t < tBut ? A : F)[i % 8], i % 4 === 0 ? 0.3 : 0.21, { dur: 0.5 });
  pad(tS17a, tBut + 0.2, 'A2 E3 B3 C4', 0.26, { atk: 0.4, rel: 0.6, bright: [0.35, 0.4] });
  pad(tBut, tS18 - 0.35, 'F2 C3 G3 A3', 0.3, { atk: 0.5, rel: 0.3, bright: [0.4, 0.6] });
  bass(tS17a + 0.05, tBut, 'A1', 0.3);
  bass(tBut, tS18 - 0.4, 'F1', 0.32, { rel: 0.3 });
  // v11 (N3): o "riser" para o triptico SAIU. Depois do E1 (o fogo mais baixo e filtrado), no pico ficava 8.7 dB ABAIXO do fundo
  // na sua banda (300 Hz-3 kHz; a regra era >= 6 dB acima, ou sai). Nao se sobe (E1: nada de ruido novo): a revelacao fica com o
  // acento de piano e sino no corte.
}

// 8. O TRIPTICO: a revelacao e o motivo outra vez (S18, S19, S20 "Village saved!")
const tS19 = cut('S19'), tS20 = cut('S20'), tS21 = cut('S21');
section('triptico', tS18, tS21, '"Same night, three plans" (frase 18) ate a frase 20: acento da revelacao no corte (sem o nivel baixo do S18 no 1.o 1.2 s; v11: a voz entra 0.45 s depois), o motivo em la menor; tres notas a subir nas tres caixas; o motivo baixo enquanto se le o triptico; resolve em do maior no "Village saved!"');
// v6 (A1, A7): a revelacao vai para o bus de acentos e nao leva o SHOT_DB.S18 no 1.o 1.2 s (levelDb)
// (curtos: v11 (N1) a frase 18 comeca 0.45 s depois do corte: o ataque marca a revelacao sozinho e a cauda nao tapa a voz)
accent(() => {
  piano(tS18, 'A2', 0.5, 0.5, { rel: 0.4 });
  piano(tS18 + 0.01, 'E3', 0.42, 0.5, { rel: 0.4 });
  piano(tS18 + 0.02, 'A3', 0.4, 0.5, { rel: 0.4 });
  bell(tS18 + 0.03, 'E5', 0.4, { dur: 0.55, rel: 0.45 });
});
pad(tS18, CUE.scores18 + 0.3, 'A1 E2 B2 C3 E3', 0.42, { atk: 0.06, rel: 1.4, bright: [0.6, 0.4] });
phrase(tS18 + 0.6, 'E4 A4 B4 C5', 0.42, 0.42, 1.4, CUE.scores18 + 0.6);
// v6 (A7): tres notas curtas a subir nos numeros "by morning" (100, 181 e 194 de 194): la-si-do, as ultimas do motivo
// mi-la-si-do; a 3.a resolve. Sinos curtos entre ~880 Hz e ~2 kHz, notas soltas: nao imitam os acordes win/lose do jogo
// (que continuam fora do triptico).
// v9 (R6): as tres caixas ja nao entram juntas: entram uma a uma (Triptych.tsx, TRIPTYCH_SCORES em src/timeline.ts), e cada
// nota cai na entrada da SUA caixa (era um arpejo a 0.14 s por cima de uma entrada unica). A caixa i comeca em
// CUE.scores18 + i x step e chega a meia opacidade ~0.05 s depois (ease-out em 0.25 s): o ataque cai ai.
const BELL_AT = 0.05;
accent(() => {
  [['A5', 0.3], ['B5', 0.32], ['C6', 0.42]].forEach(([n, v], i) => bell(CUE.scores18 + BELL_AT + i * TRIPTYCH_SCORES.step, n, v, { dur: i === 2 ? 0.9 : 0.35, rel: i === 2 ? 1.0 : 0.5, pan: -0.35 + 0.35 * i, send: 0.45 }));
});
// v18 (N5, som-novo-compositor-cinema): o motivo baixo ancorado ao FIM da pausa (era CUE.scores18 + 2.0): com a pausa de 6.9 s ficavam ~3 s
// sem ataques e a musica a -33 LUFS antes da frase 19; agora o ultimo ataque fica <= 1.8 s antes do corte do S19
const N5_MOTIF = Math.max(CUE.scores18 + 2.0, tS19 - 3.6);
// v19 (N1; som-engenheiro-mistura, som-ouvido-sensivel, som-novo-compositor-cinema, som-novo-auscultadores, som-novo-sala-de-aula): o N5 adiou
// o motivo para N5_MOTIF e de ~102 a ~103.6 s a musica ficava so com o pad 'F2 C3 G3 A3', e o nivelador ainda o cavava ~3 dB antes da 1.a nota
// (a janela EXEMPT do N5 so comecava 0.4 s depois dela): a musica descia a -37.5/-39.7 LUFS e o fogo do triptico ficava 0-6 dB ACIMA dela
// durante ~1.3 s (contra a E1: "o fogo nunca e o som principal"). Duas partes, so na musica (o som do jogo, GAME_DB.S18, nao muda):
//   - a janela EXEMPT do nivelador passa a comecar depois das tres notas das caixas (exemptFrom) e vai ate ao fim do motivo: o pad nao e
//     puxado para baixo antes da 1.a nota;
//   - o pad 'F2 C3 G3 A3' sobe lift.db no vale (rampas de lift.ramp s; um envelope de ganho por cima da nota: nao gasta numeros aleatorios);
//   - um pad suave a encher o vale (fill), de depois das tres notas ate a 1.a nota do motivo, sem ataques (atk/rel lentos), no layer "n1" (as
//     fases vem de outro gerador: o resto do filme fica igual).
// A sugestao da lista (so 'C4 F4' a 0.22 e a janela EXEMPT) nao chegava: o vale ficava a -36 LUFS (o pad e o baixo sozinhos, sem o corte do
// nivelador) e o fogo 1.5-2.5 dB acima da musica. Varrido: so EXEMPT +3.4 dB (o pior), + 'C4 F4' 0.22 +2.4 dB, + pad +4 dB -0.6 dB, e este
// (pad +4 dB e 'C4 F4 A4' a 0.6, uma voz) -4.1 dB (projetor -3.5 LU) (corretor-v19/tmp/sc-*.md).
// SCORE_N1 (JSON) troca os valores para medir, sem mexer no ficheiro. Medido com corretor-v19/tools/n1.py (review-v19/som/N1-vale-do-S18.md).
const N1 = {
  exemptFrom: 1.4, // segundos depois de CUE.scores18 (as tres notas das caixas vao ate +1.4)
  // o pad 'F2 C3 G3 A3' +4 dB de CUE.scores18 + 1.6 (o fim das tres notas) ate N5_MOTIF (a rampa de descida acaba na 1.a nota do motivo)
  lift: { db: 4, from: 1.6, to: 0.0, ramp: 0.3 }, // from: depois de CUE.scores18 (o inicio da rampa); to: depois de N5_MOTIF (o fim da rampa)
  // o pad que enche: 'C4 F4 A4' (fa maior, dentro do 'F2 C3 G3 A3'), UMA voz (sem batimentos: as tres vozes desafinadas do pad faziam o nivel
  // ondular +-2 dB em ~1.3 s), escuro (bright 0.25-0.3: os 2-8 kHz nao sobem), a entrar em 1 s logo depois das notas das caixas e a sair em
  // 0.8 s a partir de 0.3 s antes da 1.a nota do motivo (a nota continua a ser um ataque: +6.8 dB em 10 ms, como a 2.a, +6.6)
  fill: { notes: 'C4 F4 A4', vel: 0.6, from: 1.0, to: -0.3, atk: 1.0, rel: 0.8, bright: [0.25, 0.3], o: { voices: 1, detune: 0 } }, // from: depois de CUE.scores18; to: depois de N5_MOTIF
  ...(process.env.SCORE_N1 ? JSON.parse(process.env.SCORE_N1) : {}),
};
const N1_LIFT = tS19 - CUE.scores18 > 3.2 && N1.lift ? [[CUE.scores18 + N1.lift.from, 0], [CUE.scores18 + N1.lift.from + N1.lift.ramp, N1.lift.db], [N5_MOTIF + N1.lift.to - N1.lift.ramp, N1.lift.db], [N5_MOTIF + N1.lift.to, 0]] : null;
pad(CUE.scores18, tS19 + 0.3, 'F2 C3 G3 A3', 0.36, { atk: 0.7, bright: [0.4, 0.5], gainEnv: N1_LIFT });
// v11 (E4): o triptico fica o tempo de ler os nomes e as tres caixas (~7.5 s; a pausa antes da 19 cresce para ~5 s): o motivo
// volta, baixo e lento, depois das tres notas, para o silencio de voz nao ficar so com um pad parado
// v12 (S4): vel 0.3 -> 0.42 (o nivel que tem por baixo da frase 18): com a voz, a leitura do triptico ficava um buraco (-15.9 LU)
if (tS19 - CUE.scores18 > 3.2) phrase(N5_MOTIF, 'E4 A4 B4 C5', 0.42, 0.6, 1.6, tS19 - 0.1);
if (tS19 - CUE.scores18 > 3.2 && N1.fill) {
  const F = N1.fill;
  pad(CUE.scores18 + F.from, N5_MOTIF + F.to, F.notes, F.vel, { atk: F.atk, rel: F.rel, bright: F.bright, layer: 'n1', ...(F.o ?? {}) });
}
pad(tS19, tS19 + (tS20 - tS19) * 0.5, 'G2 D3 C4 D4', 0.36, { atk: 0.6, bright: [0.45, 0.5] });
pad(tS19 + (tS20 - tS19) * 0.5, tS20 + 0.2, 'G2 D3 B3 D4', 0.34, { atk: 0.4, rel: 0.8, bright: [0.5, 0.55] });
pad(tS20, tS21 + 0.4, 'C3 G3 D4 E4', 0.38, { atk: 0.6, bright: [0.5, 0.55] });
bass(CUE.scores18 + 0.05, tS19, 'F1', 0.34);
bass(tS19 + 0.05, tS20 - 0.05, 'G1', 0.34);
bass(tS20 + 0.05, tS21 - 0.05, 'C2', 0.34);
// v6 (A8): o acento do cartao "Village saved!" vai para o bus de acentos (ouve-se por baixo da voz)
// v7 (R6): no bus "acc5" (-5 dB por baixo da voz, e nao -3): ver ACC_STRONG_DUCK_DB
accentStrong(() => {
  piano(tS20, 'C3', 0.34, 0.9, { rel: 0.5 });
  piano(tS20 + 0.01, 'G3', 0.3, 0.9, { rel: 0.5 });
  piano(tS20 + 0.02, 'E4', 0.34, 0.9, { rel: 0.5 });
  bell(tS20 + 0.03, 'C6', 0.22, { dur: 0.9, rel: 0.5 });
});
// v11 (E1g): a ultima nota segura ate ao corte do S21 (a pausa antes da 20 cresceu com o cartao; a nota acabava a meio da pausa)
phrase(tS20 + 0.3, 'E5 D5 C5', 0.38, 0.45, 3.5, tS21 + 0.4);

// 9. A PROVA: calma, a pensar (S21 as 120 repeticoes, S22 o grafico, S23a/b a prova; v17, E9: o S25, o terminal, saiu)
const tS22 = cut('S22'), tS23a = cut('S23a'), tS23b = cut('S23b'), tS27 = cut('S27');
section('prova', tS21, tS27, 'frases 20 a 24: pads lentos que mudam ao seu proprio ritmo (nos cortes, nas molduras das 120 noites, no mapa, na direcao e na forma; nao em cada numero); seis notas enquanto as 120 noites jogam (v16, E7); tres notas quando a linha do nosso fogo se desenha (v12); sem chegar a do maior');
{
  // v6 (N2): a harmonia muda nos cortes e a meio (no TEMPO) dos planos longos, e nao em cada palavra-chave
  // (antes mudava em "luck", "sixty-eight", "doing", "ten", "matters", "direction": parecia um desenho animado).
  // Lamenor -> re menor -> fa -> sol suspenso; "the direction" ja nao resolve em do maior: a unica chegada a do
  // maior depois do triptico e a do cartao final.
  const chordAt = (t0, t1, notes, b, vel = 0.3, o = {}) => {
    pad(t0, t1 + 0.3, notes, vel, { atk: 0.9, bright: [0.35, 0.42], ...o });
    padUp(t0, t1 + 0.3, notes, vel, { atk: 0.9, ...o });
    bass(t0 + 0.05, t1, b, 0.29);
  };
  // v16 (E7): o S21 ficou so com a pergunta (~3.6 s): um acorde so. O S22 sao as 120 noites a jogar (fa) e, a partir das molduras
  // ("saved the whole village"), a contagem e as barras (re menor) ate a pergunta do S23a; o S23a ate ao mapa (la menor).
  chordAt(tS21, tS22, 'A2 E3 G3 B3 C4', 'A1', 0.3, { atk: 1.0 });
  chordAt(tS22, NIGHTS.frames, 'F2 C3 E3 A3', 'F1');
  // v16 (E7) "So we played the same night 120 times": as seis notas (eram os seis aneis do S21, v11-v15) acompanham as noites a jogar.
  // v17 (N1): uma no pulso de cada noite mostrada (a 1.a em grande, a 2.a em medio: NIGHTS.pulses) e as outras quatro com intervalos a
  // encolher ate a ultima em "twenty" (NIGHTS.plucks em src/timeline.ts); as mesmas notas, o mesmo nivel e o mesmo passa-baixo
  // v16: com o passa-baixo suave de 2 kHz (como os plucks de "It burns"): sem ele, o S22 (um grafico) ficava com -57.5 dB nos 2-8 kHz (meta
  // dos graficos <= -58; no S21 do v15 a meta era a dos planos, <= -48)
  ['C5', 'E5', 'A4', 'D5', 'G4', 'E5'].forEach((n, i) => pluck(NIGHTS.plucks[i], n, 0.22, { dur: NIGHTS.tail, send: 0.5, lp: 2000 }));
  // as molduras, as barras (68 contra 10, em 100) e o S23a (a pergunta). v11: o 68 entra com o 2.o cartao da frase 21 (NUM68_AT)
  chordAt(NIGHTS.frames, tS23a, 'D2 A2 E3 F3 C4', 'D2', 0.3, { atk: 0.8, bright: [0.3, 0.4] });
  chordAt(tS23a, tS23b, 'A2 E3 G3 C4', 'A1', 0.28, { atk: 0.8 });
  pluck(NUM68_AT + 0.05, 'G4', 0.2);
  pluck(NUM68_AT + 0.1, 'C5', 0.22);
  pluck(CUE.ten + 0.05, 'A3', 0.18);
  // v12 (N3): o 2.o "whoosh" (a vista de cima a virar o mapa oficial) SAIU: ja nao se ouvia.
  // S23b (v11, E4: UM mapa): um acorde em cada momento do mapa: o oficial com o nosso fogo por cima, a direcao, a forma
  chordAt(tS23b, CUE.direction, 'A2 E3 B3 C4', 'A1', 0.3, { atk: 0.9, bright: [0.35, 0.45] });
  // v12 (M1): a linha do nosso fogo desenha-se por cima do mapa oficial em "It burns" (era 0.8-1.3 s depois do corte): tres notas soltas
  // v15: x IT_BURNS_K (a mistura subia +4.3 LU em 0.9 s nestas tres notas, sem ser um acento da lista do nivelador; o nivel do v14 era o mesmo,
  // mas as fases dos pads mudaram com a E6)
  const IT_BURNS_K = Number(process.env.SCORE_ITB ?? 0.8);
  ['E5', 'C5', 'A4'].forEach((n, i) => pluck(CUE.itBurns + 0.05 + i * 0.22 + 0.04 * rng(), n, (0.16 + 0.05 * rng()) * IT_BURNS_K, { dur: 0.8, send: 0.55, pan: -0.4 + 0.4 * i, lp: 2000 }));
  // "same direction" (a seta) e "pushed" (o vento): re menor com nona
  chordAt(CUE.direction, CUE.not24, 'D2 A2 E3 F3 C4', 'D2', 0.3, { atk: 0.5, bright: [0.4, 0.45] });
  // "exact same shape": fa com nona (nao resolve)
  // v12 (M1): em "not" (era "exact same shape"; os trocos da linha laranja fora do vermelho pulsam)
  // v17 (E9): o S25 (o terminal) saiu e com ele o sol suspenso (pad e baixo) que segurava o corte para o fecho. O fa com nona de "not"
  // segura o respiro do mapa inteiro e passa o corte S23b -> S27 como o sol suspenso passava (v11, E1d): o pad ate 0.9 s DEPOIS do corte, a
  // sair devagar (rel 1.4 s), e o baixo ate 0.6 s depois, por baixo do drone do fecho a entrar (sem isto a mistura subia > 4 LU em 1 s no corte).
  // Nao resolve: a unica chegada a do maior continua a ser a do cartao final.
  chordAt(CUE.not24, tS27 + 0.6, 'F2 C3 G3 A3', 'F1', 0.3, { atk: 0.5, rel: 1.4, bright: [0.4, 0.45] });
}

// 10. O FECHO: "Remember the opening?" (S27 a noite sem plano). Volta o drone da abertura, triste.
// Acaba ANTES do corte para o S28: a revelacao da aldeia intacta e um silencio com intencao.
// v8 (R1): o S27 fica parado ~1.0 s depois de "lost" antes do corte (era 0.3 s). A musica do fecho acaba onde acabava em
// relacao a VOZ (0.2 s depois do fim da frase 27) e nao ao corte: nesse segundo so se ouve o som do jogo do S27 (o vento
// calmo) e a cama de vento, e o silencio com intencao antes da 28 fica mais comprido. Numa voz lenta (a pausa da 28 no
// minimo, ELASTIC_STEPS) o corte volta a +0.3 s e da o mesmo que antes (tS28 - 0.1).
const tS28 = cut('S28');
section('fecho', tS27, tS28, 'frases 26 e 27: o drone e o brilho da abertura voltam; o motivo devagar; tudo acaba 0.2 s depois de "lost" (a perda respira so com o vento do jogo) e antes do corte para a aldeia intacta', { silenceAfter: true });
{
  const tOut = Math.min(tS28, L1(27) + 0.3) - 0.1; // tudo (com a cauda) acaba aqui
  // v6 (A3/A4): a camada de cima do drone um pouco mais baixa e escura do que na abertura, para o motivo
  // (mi-la-si-do, no piano) continuar a reconhecer-se por cima dela
  drone(tS27, tOut - 1.7, 'A1 E2 A2', 0.5, { bright: [0.12, 0.22], atk: 2.5, rel: 1.6, hi: -7, hiBright: [0.3, 0.38] }); // v11 (E1d): ataque 2.5 s
  shimmer(L0(26) + 0.2, CUE.redRing, 'B4 C5', 0.09, { rel: 1.2 });
  phrase(L0(26) + 0.4, 'E4 A4 B4 C5', 0.28, 0.7, 1.6, CUE.redRing + 0.3); // v11 (E1d): 0.28 (era 0.34)
  pad(CUE.redRing, CUE.even + 0.2, 'F2 C3 A3', 0.3, { atk: 0.8, rel: 1.0, bright: [0.25, 0.25] });
  pad(CUE.even, tOut - 1.2, 'D2 A2 E3 F3', 0.3, { atk: 0.6, rel: 1.1, bright: [0.25, 0.12] });
  // v12 (S4): a camada de cima (medios para um portatil) tambem no fecho, desde o inicio do S27
  padUp(tS27 + 0.4, CUE.redRing + 0.2, 'A2 E3 A3', 0.3, { atk: 1.6, rel: 1.0 });
  padUp(CUE.redRing, CUE.even + 0.2, 'F2 C3 A3', 0.3, { atk: 0.8, rel: 1.0 });
  padUp(CUE.even, tOut - 1.2, 'D2 A2 E3 F3', 0.3, { atk: 0.6, rel: 1.1 });
  bass(CUE.redRing + 0.05, CUE.even, 'F1', 0.28, { rel: 0.6 });
  bass(CUE.even, tOut - 0.9, 'D2', 0.26, { rel: 0.8 });
  piano(CUE.even + 0.5, 'D4', 0.2, Math.min(1.6, tOut - CUE.even - 1.4), { rel: 0.35 });
  piano(CUE.even + 0.52, 'F4', 0.18, Math.min(1.6, tOut - CUE.even - 1.4), { rel: 0.35 });
}

// 11. O FINAL: o tema volta, quente e com esperanca (do maior), e resolve no cartao final.
// A resolucao fica presa ao FIM da frase 29 e a cauda desce com o escurecimento da imagem.
// v6 (A1): a resolucao entra 0.30 s DEPOIS do fim da frase 29 (antes: 0.1 s antes, dentro do ducking, e depois
// "inchava" +7/+9 dB quando o ducking abria). A janela de ducking da 29 fecha em L1 + 0.10 (rampa de 0.25 s).
// v6 (A5): o acorde e as notas seguram ate depois do fim do filme: so a curva de endGain() os faz descer.
const t28 = L0(28), t29 = L0(29), tRes = L1(29) + 0.30;
section('final', t28, TOTAL, 'frases 28 e 29 e o cartao final: o motivo em do maior; resolve 0.3 s depois do fim da frase 29; desce numa curva exponencial ate ao preto');
{
  const b = t28 + 0.5 * (t29 - t28);
  const c = t29 - 0.05;
  const d = c + 0.55 * (tRes - c);
  const e = d + 0.55 * (tRes - d);
  // v11 (N2): por baixo das frases 28 e 29 o motivo fica ao nivel da secao da prova (pads a 0.3, mais escuros) e sem a
  // duplicacao aguda dos pads (sairam as notas de cima): era a musica mais cheia do filme por baixo da voz (na voz simulada,
  // +13.2 e +14.0 dB). O crescendo e o acorde de do maior so vem depois do fim da frase 29 (tRes).
  pad(t28, b + 0.3, 'C3 G3 C4', 0.3, { atk: 1.0, bright: [0.35, 0.42] });
  pad(b, c + 0.3, 'C3 F3 A3', 0.3, { atk: 0.8, bright: [0.35, 0.42] });
  pad(c, d + 0.3, 'A2 E3 G3', 0.3, { atk: 1.1, bright: [0.35, 0.42] });
  pad(d, e + 0.2, 'G2 D3 C4', 0.3, { atk: 0.9, bright: [0.35, 0.45] });
  pad(e, tRes + 0.15, 'G2 D3 B3 D4', 0.3, { atk: 0.6, rel: 0.6, bright: [0.4, 0.5] });
  const hold = TOTAL + 0.6 - tRes; // segura para la do fim do filme (a descida e a de endGain)
  bass(t28 + 0.05, b, 'C2', 0.34);
  bass(b, c, 'F1', 0.34);
  bass(c, d, 'A1', 0.34);
  bass(d, tRes - 0.05, 'G1', 0.34, { rel: 0.4 });
  bass(tRes, tRes + hold, 'C2', 0.4);
  phrase(t28 + 0.3, 'G4 C5 D5 E5', 0.34, 0.42, 1.6, b + 0.2);
  phrase(b + 0.2, 'F5 E5 C5', 0.32, 0.42, 1.4, c + 0.25);
  phrase(c + 0.25, 'A4 C5 D5', 0.26, 0.42, 1.2, d + 0.2);
  phrase(d + 0.2, 'D5 B4', 0.3, 0.45, 1.0, tRes);
  // o ataque do acorde final (o piano e o pad) no bus de acentos (A1)
  accent(() => {
    pad(tRes, tRes + hold, 'C2 G2 C3 G3 C4 E4 G4', 0.42, { atk: 0.12, rel: 0.5, bright: [0.6, 0.45] });
    piano(tRes, 'C4', 0.4, hold);
    piano(tRes + 0.01, 'E4', 0.38, hold);
    piano(tRes + 0.02, 'G4', 0.38, hold);
    piano(tRes + 0.03, 'C5', 0.46, hold);
    piano(tRes, 'C2', 0.36, hold);
  });
}

// ======================================================================================
// O NIVEL da musica por plano (dB). v11 (E1, decisao do estudante, 02/12): a musica ouve-se primeiro; o fogo e o vento sao
// fundo. Nos planos com fogo a musica sobe um pouco (S01 -7 -> -4, S02 -6 -> -3, S11 -5 -> -3, S12 -9.5 -> -6.5, S13 -7 -> -4,
// S17b -4 -> -2) e o som do jogo desce (GAME_DB em src/SameNight.tsx) e perde o chiado (scripts/game-sound.mjs): jogo - musica
// fica entre -4 e -8 LU nos planos de fogo (no v10 era +3 a +7 LU). Medido no pacote review-v11/som/. v6 (A4): no S27 o jogo so tem vento calmo (fase de resultado), por isso a musica do
// fecho ("Remember the opening?") pode ficar por cima dele: -6 (era -16, 10 dB abaixo da abertura; com voz o fundo
// das frases 26 e 27 ficava a -43 LUFS contra ~-34 nas outras). Continua abaixo do tema final do S28.
// v11 (E1e): S05 0 -> -2 e S23b 0 -> -0.6: nos graficos a mistura tem de ficar <= -58 dBFS entre 2 e 8 kHz; o jogo e a cama ja estao a
// -63/-66, o que sobrava era a musica (a ultima nota do piano do titulo no 1.o segundo do S05; os pads do mapa).
// v11 (N1): S03 -3.3 -> -4 e S20 -1 -> -2: na voz simulada, os blocos de 200 ms das frases 3 e 19 logo a seguir aos acentos (o
// titulo, "Village saved!") ficavam a +9.6/+9.8 dB da voz (meta >= +10); o que pesa ai sao os pads do bus principal.
// v10 (N1): S03 -3.3 (era -3). Com a respiracao antes da frase 3, a sintese desloca-se no tempo absoluto (fases e ruido com
// semente) e o titulo ficou ~0.2 dB mais alto por baixo da frase 3: na voz simulada a frase 3 dava +11.9 dB (meta >= +12;
// v9 +12.0). -0.3 dB no S03 repoe a margem sem se ouvir a diferenca.
// v12 (E1e): S05 -2 -> -2.5, a ultima frase do titulo e o "ping" do mapa com passa-baixo (mais acima). O S05 ficou mais curto (so o mapa
// oficial, S1) e os 2-8 kHz do grafico subiram para -56.9 dBFS (meta <= -58). So com o nivel (-4.5 dB) chegava, mas a entrada do S06 subia
// +4.9 LU em 1 s.
// v15 (E5): S09 -3 -> -4: o pad mais cheio e as notas que tocam na borda das janelas dos cliques (o carry novo, mais acima) subiam a musica do
// S09 +1.3 LU (os cliques do jogo ficavam 1.3 dB mais baixos em relacao a ela); assim fica a ~+0.4 LU do v14 e a subida em 1 s fica em +3.9 LU.
// v15 (S3): S01 -4 -> -4.45, S02 -3 -> -3.6, S11 -3 -> -3.1, S13 -4 -> -4.4 (e a noite, S11-S13, com NIGHT_COMP, mais abaixo): as camadas de meios-graves novas (MID, mais acima)
// sobem a musica destas secoes; estes niveis poem-na outra vez a <= 0.5 LU do v14 em colunas grandes (o que sobe e o que se ouve num projetor).
// v17 (E5): S14 -2 -> -1.9: o S14 ficou no maximo da toma (2.18 s de imagem depois da frase, era 2.03 no v16) e a E1 (jogo - musica) ficava
// em -9.99 LU (meta <= -10); com +0.1 dB fica -10.09. O acorde das estrelas (do jogo) nao muda.
const SHOT_DB = {
  S01: -4.45, S02: -3.6, S03: -4, S04: -3, S05: -2.5, S07: -2, S08: -2, S09: -4, S10: -3,
  S11: -3.1, S12: -6.5, S13: -4.4, S14: -1.9, S15: -1, S16: -1, S17a: -2, S17b: -2, S18: -7, S19: -6,
  S20: -2, S21: -2, S22: 0, S23a: -1, S23b: -0.6, S27: -6, S28: -2,
};
// (so para medir: SCORE_SHOTDB (JSON) troca alguns valores sem mexer no ficheiro)
if (process.env.SCORE_SHOTDB) Object.assign(SHOT_DB, JSON.parse(process.env.SCORE_SHOTDB));
const shotAt = (t) => { let id = SHOTS[0].id; for (const s of SHOTS) if (t >= cut(s.id) - 1e-9) id = s.id; return id; };
function shotDb(t) {
  // passagem suave de 0.6 s entre planos (centrada no corte)
  const id = shotAt(t);
  const i = SHOTS.findIndex((s) => s.id === id);
  let db = SHOT_DB[id] ?? 0;
  const c0 = cut(id), next = SHOTS[i + 1];
  if (t - c0 < 0.3 && i > 0) { const p = SHOT_DB[SHOTS[i - 1].id] ?? 0; db = p + (db - p) * (0.5 + (t - c0) / 0.6); }
  if (next && cut(next.id) - t < 0.3) { const n2 = SHOT_DB[next.id] ?? 0; db = db + (n2 - db) * (0.5 - (cut(next.id) - t) / 0.6); }
  return db;
}
// v6 (A7): no bus de acentos, a revelacao do triptico NAO leva o SHOT_DB.S18 no 1.o 1.2 s; depois entra numa rampa
// de 0.4 s. (A passagem normal de 0.6 s no corte S17b -> S18 vai para 0 dB em vez de -7.)
// (S18_FREE_DB: o nivel da revelacao nessa janela. 0 dB passava por cima do inicio da frase 18 com voz (medido: a voz
// ficava so +7.5 dB acima do fundo); a -3 dB continua 4 dB acima do v5 e a frase 18 fica >= +12 dB.)
const S18_FREE = 1.2, S18_RAMP = 0.4, S18_FREE_DB = -3;
function accShotDb(t) {
  const a = tS18 - 0.3, b = tS18 + S18_FREE, c = b + S18_RAMP;
  if (t < a || t >= c) return shotDb(t);
  if (t < tS18 + 0.3) { const p = SHOT_DB.S17b ?? 0; return p + (S18_FREE_DB - p) * ((t - a) / 0.6); }
  if (t < b) return S18_FREE_DB;
  const u = (t - b) / S18_RAMP;
  return S18_FREE_DB + ((SHOT_DB.S18 ?? 0) - S18_FREE_DB) * (0.5 - 0.5 * Math.cos(Math.PI * u));
}
// v6 (A2): as janelas de ducking, juntas quando a pausa entre duas frases e < MERGE_GAP (a musica nao "bombeia").
// v10 (N1): as tres respiracoes das viragens (antes das frases 3, 11 e 20; 0.8-0.9 s) tambem ficam numa so janela: na voz
// simulada, a musica subia e voltava a descer nelas (degraus de 2.2-3.5 dB por 0.1 s). A respiracao e da voz e da imagem.
const BREATHS = new Set(ELASTIC_LEVEL0.lines);
const BREATH_MAX = 1.2;
const spansOf = (W) => {
  const spans = [];
  for (const l of LINES) {
    const last = l.n === LINES[LINES.length - 1].n;
    const s = { from: L0(l.n) - W.PRE_HOLD, to: L1(l.n) + (last ? W.LAST_HOLD : W.POST_HOLD), rel: last ? W.LAST_REL : W.REL, lines: [l.n] };
    const prev = spans[spans.length - 1];
    // v12 (S4): uma respiracao (BREATHS) so se junta a janela de antes se a pausa for < BREATH_MAX (1.2 s): antes da 20 a pausa cresceu para
    // 1.97 s (a regra de leitura do S20) e a musica ficava a -6 dB durante 1.97 s sem ninguem a falar
    const gap = L0(l.n) - L1(prev?.lines[prev.lines.length - 1] ?? l.n);
    if (prev && (gap < W.MERGE_GAP || (BREATHS.has(l.n) && gap < BREATH_MAX))) { prev.to = s.to; prev.rel = s.rel; prev.lines.push(l.n); }
    else spans.push(s);
  }
  return spans;
};
const DUCK_SPANS = { main: spansOf(DUCKW), acc: spansOf(DUCKW_ACC) };
const smooth = (u) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));
// quanto do ducking esta ligado (0..1) no momento t, num bus
function duckAmount(t, bus = 'main') {
  const W = isAcc(bus) ? DUCKW_ACC : DUCKW;
  let d = 0;
  for (const s of DUCK_SPANS[isAcc(bus) ? 'acc' : 'main']) {
    if (t >= s.from && t <= s.to) return 1;
    if (t < s.from && t > s.from - W.ATK) d = Math.max(d, smooth((t - (s.from - W.ATK)) / W.ATK));
    if (t > s.to && t < s.to + s.rel) d = Math.max(d, 1 - smooth((t - s.to) / s.rel));
  }
  return d;
}
// v11 (N1): os inicios dos acentos (o ataque de cada grupo de acentos), para a cauda baixar mais por baixo da voz
let ACC_ONSETS = null;
const accOnsets = () => {
  if (ACC_ONSETS) return ACC_ONSETS;
  const ts = EV.filter((e) => isAcc(e.bus)).map((e) => e.t).sort((a, b) => a - b);
  ACC_ONSETS = ts.filter((t, i) => i === 0 || t - ts[i - 1] >= 0.5);
  return ACC_ONSETS;
};
function accTailDuckDb(t, bus) {
  const head = accDuckDb(bus);
  let onset = -Infinity;
  for (const o of accOnsets()) if (o <= t) onset = o;
  const dt = t - onset;
  if (dt <= ACC_TAIL.after) return head;
  return head + (ACC_TAIL_DUCK_DB - head) * smooth((dt - ACC_TAIL.after) / ACC_TAIL.ramp);
}
// v12 (S4): READ_LIFT. Com voz, nas pausas de leitura longas (>= 1.5 s; o E4) a mistura ficava 14-18 LU abaixo da fala (~20 LU num
// telemovel): um buraco. O bus principal sobe READ_LIFT.db nessas pausas, de L1 + 0.3 s ate L0(seguinte) - 0.5 s, com rampas cos de
// 0.6 s (no maximo ~0.8 dB por 0.1 s: somado ao ducking fica <= 2 dB por 0.1 s, medido com --duckreport). Nao no silencio de proposito
// antes da 28. So com ducking (com voz): sem voz a musica ja esta inteira nas pausas.
// (v12: +4.5 dB, a partir de L1 + 0.4 s, rampas de 0.7 s: com +3 dB as pausas de 1.9-3.4 s ficavam 12.9-13.4 LU abaixo da fala; meta 9-12)
const READ_LIFT = { db: 4.5, min: 1.5, after: 0.4, before: 0.5, ramp: 0.7, not: [28] };
const LIFT_SPANS = LINES.slice(1).map((l, i) => ({ n: l.n, a: L1(LINES[i].n) + READ_LIFT.after, b: L0(l.n) - READ_LIFT.before, gap: L0(l.n) - L1(LINES[i].n) }))
  .filter((x) => x.gap >= READ_LIFT.min && !READ_LIFT.not.includes(x.n) && x.b > x.a);
const readLiftDb = (t) => {
  for (const x of LIFT_SPANS) if (t > x.a && t < x.b) return READ_LIFT.db * Math.min(smooth((t - x.a) / READ_LIFT.ramp), smooth((x.b - t) / READ_LIFT.ramp));
  return 0;
};
// v15 (S3): o nivel da NOITE com as camadas de meios-graves (MID): em vez de baixar o S11, o S12 e o S13 inteiros (no SHOT_DB), baixa so
// enquanto o drone e o pulso da noite tocam (do corte do S11 ate ~2.6 s depois de "your plan", com 1 s de rampa a sair). Assim o fim do S13
// (so os pads, depois de "your plan") e a entrada do S14 ficam ao nivel do v14: com o S13 inteiro mais baixo, o acorde das estrelas do jogo e
// o "safe" subiam mais (+5.5 e +8.2 LU, contra +4.4 e +5.6 no v14).
// v16 (N7): after 3.2 -> 1.0 s (a compensacao acaba com o drone e o pulso, logo depois de "your plan"): com 3.2 s, no respiro que a E5
// alongou, os pads ficavam -2.8 dB e, sem voz, o fogo ficava ~2.5 s ao nivel da musica no fim do S13 (-1.2 LU no projetor; meta <= -4).
// v16 (N7 contra a E1, medido no filme final): com o after a 1.0 s e o pad a 0.50 o fim do S13 cumpria o N7 (-3.97 LU) mas a musica do S13
// inteiro subia +0.74 LU contra o v15 e a E1 do S13 (jogo - musica) caia para -8.47 (meta -8..-4); a do S11 +0.64. Com db -2.8 -> -3.65 a
// noite (do S11 ate "your plan" + 1 s) volta ao nivel do v15 (S11 -0.11, S12 -0.34, S13 +0.22 LU) e cumpre-se tudo: N7 -4.05 LU, E1 do S13
// -7.95, S11 -6.37, S12 -7.16; o corte do S14 sobe +4.46 LU (corretor-v16/tools/e1-s13.py e m16.py; review-v16/som/provas-N7-N8-S09-S14.md).
const NIGHT_COMP = { db: Number(process.env.SCORE_NIGHT_DB ?? -3.65), ramp: 1.0, after: Number(process.env.SCORE_NIGHT_AFTER ?? 1.0) };
const nightCompDb = (t) => {
  const a = tS11 - 0.3, b = tYour + NIGHT_COMP.after;
  if (t < a || t > b + NIGHT_COMP.ramp) return 0;
  const u = t < a + 0.3 ? (t - a) / 0.3 : t > b ? 1 - (t - b) / NIGHT_COMP.ramp : 1;
  return NIGHT_COMP.db * smooth(u);
};
function levelDb(t, duck = DUCK, bus = 'main') {
  let db = (isAcc(bus) ? accShotDb(t) : shotDb(t)) + nightCompDb(t);
  // ducking por baixo da voz (so quando ha voz, ou forcado para o teste); v11 (N1): nos acentos, a cauda baixa ate -9 dB
  if (duck) db += (isAcc(bus) ? accTailDuckDb(t, bus) : accDuckDb(bus)) * duckAmount(t, bus);
  // v12 (S4): o bus principal sobe nas pausas de leitura longas (so com voz)
  if (duck && bus === 'main') db += readLiftDb(t);
  return db;
}
// v6 (A5): o fim da MUSICA. A descida comeca em max(fadeAt - 0.8, tRes + 0.5) e segue uma curva exponencial ate ao
// ultimo fotograma do filme. A cauda entra nos 0.5 s de preto que ja existem: o filme NAO fica mais comprido.
// A curva acerta-se depois de sintetizar (endTable, em "nivel"): mede-se o som SEM a descida (a cada 10 ms, em janelas
// de 50 ms) e escolhe-se o ganho para o que se OUVE descer numa reta em dB (exponencial), do nivel em endFrom ate
// END_LAST_DBFS no ultimo fotograma. Assim a queda e igual em qualquer bloco de 0.1 s (a 2.1 palavras/s ~1.8 dB; com o
// cartao final curto de uma voz lenta ~3.6 dB), nunca um degrau, e o ultimo fotograma fica a ~-63 dBFS.
const END_LAST_DBFS = -63;
// v14 (N4): no v13 o ultimo fotograma ainda tinha a musica a -61 dBFS e o ficheiro cortava para o silencio digital. Agora, nos ultimos
// END_SILENT.sec segundos (ja no preto), a descida leva mais uma rampa em dB que chega a END_SILENT.db no fim: o ultimo bloco de 100 ms fica
// <= -80 dBFS. A reta de antes (ate -63 dBFS no ultimo fotograma) nao muda, por isso as quedas por 0.1 s ate ai continuam iguais; so a
// cauda, abaixo de ~-57 dBFS, desce mais depressa.
const END_SILENT = { sec: 0.3, db: -90 };
// (Retoma do v6) a descida dura pelo menos END_MIN_DUR s: com o cartao final curto de uma voz lenta (1.9 palavras/s),
// 1.2 s davam ~3.6 dB por 0.1 s e um bloco chegava a cair 4.0-4.3 dB (a regra do A5 e <= 4). Para isso, so nesse
// caso, o acorde segura 0.4 s em vez de 0.5 s (nunca menos de 0.3 s). A 2.0 e a 2.1 palavras/s nada muda.
const END_MIN_DUR = 1.3;
const endFrom = Math.max(fadeAt - 0.8, Math.max(tRes + 0.3, Math.min(tRes + 0.5, TOTAL - END_MIN_DUR)));
let endTable = null; // [[t, dB], ...]: o ganho da descida (centros dos blocos), acertado em "nivel"
const endGain = (t) => {
  if (t <= endFrom || !endTable) return 1;
  let prev = [endFrom, 0];
  for (const p of endTable) {
    if (t <= p[0]) { const u = (t - prev[0]) / Math.max(1e-9, p[0] - prev[0]); return Math.pow(10, (prev[1] + (p[1] - prev[1]) * u) / 20); }
    prev = p;
  }
  return Math.pow(10, prev[1] / 20);
};

// ======================================================================================
// O MAPA (para o pacote de revisao e para verificar com outros ritmos de voz)
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
function tailOf(e) {
  if (e.kind === 'pad') return e.t + e.dur + e.rel;
  if (e.kind === 'strike') return e.t + e.dur + e.rel * 2;
  if (e.kind === 'thump') return e.t + 0.6;
  if (e.kind === 'tick') return e.t + 0.14;
  if (e.kind === 'whoosh' || e.kind === 'riser' || e.kind === 'breath') return e.t + e.dur;
  if (e.kind === 'boom') return e.t + 2.5;
  return e.t;
}
function planReport() {
  const out = [];
  out.push(`Musica (scripts/score.mjs): ${fmt(TOTAL)} (${TOTAL.toFixed(2)} s); voz: ${HAS_VOICE ? 'sim' : 'nao (ritmo de referencia ou sintetico)'}; ducking: ${DUCK ? 'sim' : 'nao'}`);
  out.push(`Cartao final sozinho: ${endHold().toFixed(2)} s; escurece em ${fadeAt.toFixed(2)} s; preto em ${blackAt.toFixed(2)} s.`);
  out.push('| secao | de | a | dur | acontecimentos | ancora |');
  out.push('|---|---|---|---|---|---|');
  for (const s of SECTIONS) out.push(`| ${s.name} | ${fmt(s.from)} | ${fmt(s.to)} | ${(s.to - s.from).toFixed(1)} s | ${s.events} | ${s.why} |`);
  const problems = [];
  for (const s of SECTIONS.filter((x) => x.silenceAfter)) {
    const late = EV.filter((e) => e.sec === s.name && tailOf(e) > s.to + 1e-3);
    if (late.length) problems.push(`secao ${s.name}: ${late.length} nota(s) ainda soam depois de ${s.to.toFixed(2)} s (o silencio antes da frase 28)`);
  }
  const silence = { from: Math.max(...EV.filter((e) => e.sec === 'fecho').map(tailOf)), to: Math.min(...EV.filter((e) => e.sec === 'final').map((e) => e.t)) };
  const resEv = EV.filter((e) => e.sec === 'final').sort((a, b) => b.t - a.t)[0];
  const cardIn = CUE.play - 0.25;
  if (!(resEv.t >= cardIn && resEv.t < fadeAt)) problems.push(`a resolucao (${resEv.t.toFixed(2)} s) nao cai no cartao final (${cardIn.toFixed(2)}-${fadeAt.toFixed(2)} s)`);
  const tooShort = EV.filter((e) => e.kind === 'strike' && e.dur < 0.12);
  if (tooShort.length) problems.push(`${tooShort.length} nota(s) de piano com menos de 0.12 s (cortadas)`);
  // v6 (A1): o bus de acentos. Mede-se COM o ducking ligado (como se houvesse voz), em qualquer ritmo:
  //  - nenhum acento leva mais de 3 dB de ducking no seu ataque (o bus de acentos funciona);
  //  - o acorde final (tRes) entra com a musica ja aberta: o bus principal (os pads) nao pode estar a mais de -3 dB
  //    de ducking no ataque (antes caia dentro da janela e depois "inchava").
  const duckDb = (t, bus) => accDuckDb(bus) * duckAmount(t, bus);
  const accEv = EV.filter((e) => isAcc(e.bus));
  const groups = [];
  for (const e of accEv.sort((a, b) => a.t - b.t)) {
    const g = groups[groups.length - 1];
    if (g && e.t - g.t < 0.5 && g.sec === e.sec) g.n++; else groups.push({ t: e.t, sec: e.sec, n: 1, kind: e.kind, bus: e.bus });
  }
  const rows = groups.map((g) => `${g.sec}@${g.t.toFixed(2)}s (${g.n}${g.bus === 'acc5' ? ', bus acc5' : ''}): acentos ${duckDb(g.t, g.bus).toFixed(1)} dB, pads ${duckDb(g.t, 'main').toFixed(1)} dB`);
  const badAcc = accEv.filter((e) => duckDb(e.t, e.bus) < accDuckDb(e.bus) - 1e-6);
  if (badAcc.length) problems.push(`${badAcc.length} acento(s) com mais ducking do que o seu bus (${-ACC_DUCK_DB} dB; acc5 ${-ACC_STRONG_DUCK_DB} dB)`);
  if (duckDb(tRes, 'main') < -3) problems.push(`o acorde final (${tRes.toFixed(2)} s) cai numa janela de ducking dos pads (${duckDb(tRes, 'main').toFixed(1)} dB)`);
  if (endFrom >= TOTAL - 0.3) problems.push(`a descida final da musica comeca tarde demais (${endFrom.toFixed(2)} s; o filme acaba em ${TOTAL.toFixed(2)} s)`);
  out.push('');
  out.push(`Silencio com intencao antes da frase 28: a musica do fecho acaba em ${silence.from.toFixed(2)} s, o corte para o S28 e em ${tS28.toFixed(2)} s, a musica volta em ${silence.to.toFixed(2)} s (frase 28: ${t28.toFixed(2)} s).`);
  out.push(`Resolucao final: ${resEv.t.toFixed(2)} s (fim da frase 29: ${L1(29).toFixed(2)} s; o cartao final entra em ${cardIn.toFixed(2)} s; escurece em ${fadeAt.toFixed(2)} s). A musica desce de ${endFrom.toFixed(2)} s ate ao fim (${TOTAL.toFixed(2)} s): uma reta em dB (exponencial) ate ${END_LAST_DBFS} dBFS no ultimo fotograma.`);
  out.push(`Ducking (com voz): bus principal ${DUCK_DB} dB, bus de acentos ${ACC_DUCK_DB} dB (v7: o "Village saved!" ${ACC_STRONG_DUCK_DB} dB); ${DUCK_SPANS.main.length} janelas (frases com pausa < ${DUCKW.MERGE_GAP} s, e as respiracoes antes da ${[...BREATHS].join(', ')}, juntas): ${DUCK_SPANS.main.map((s) => s.lines.length > 1 ? `${s.lines[0]}-${s.lines[s.lines.length - 1]}` : `${s.lines[0]}`).join(', ')}.`);
  out.push(`Acentos (bus de acentos; ducking no ataque se houver voz): ${rows.join('; ')}.`);
  out.push(`READ_LIFT (v12, S4; so com voz): +${READ_LIFT.db} dB no bus principal nas pausas >= ${READ_LIFT.min} s (nao antes da 28): ${LIFT_SPANS.map((x) => `antes da ${x.n} (${x.gap.toFixed(2)} s: ${x.a.toFixed(2)}-${x.b.toFixed(2)})`).join('; ')}. Cliques do S09 (S6): ${S09_CLICKS.map((c) => c.toFixed(2)).join(', ')} s.`);
  out.push(`Outros: acorde das estrelas (do jogo) ${tTwo.toFixed(2)} s. (v12, N3: sem whoosh nem sopro.)`);
  out.push(problems.length ? `PROBLEMAS: ${problems.join('; ')}` : 'Nenhuma nota cortada a meio; silencio antes da 28; resolucao no cartao final, com a musica aberta; acentos com <= 3 dB de ducking (o "Village saved!" <= 5 dB): ok.');
  return { text: out.join('\n'), problems };
}
const plan = planReport();
console.log(plan.text);
// v11 (E1g): --duckreport = o GANHO do ducking de cada bus (com voz), nas pausas entre frases: o maior degrau em 0.1 s (meta <= 2 dB:
// "nada bombeia"). Mede o ganho que o script aplica, sem a confusao de dois bus com ducking diferente no mesmo bloco.
if (flag('duckreport')) {
  const rows = [];
  let worst = { d: 0 };
  for (let i = 0; i + 1 < LINES.length; i++) {
    const a = L1(LINES[i].n), b = L0(LINES[i + 1].n);
    if (b - a < 0.25) continue;
    const per = {};
    for (const bus of ['main', 'acc', 'acc5']) {
      let mx = 0, at = a;
      for (let t = a; t + 0.1 <= b; t += 0.01) {
        const g0 = levelDb(t, true, bus) - levelDb(t, false, bus), g1 = levelDb(t + 0.1, true, bus) - levelDb(t + 0.1, false, bus);
        if (Math.abs(g1 - g0) > mx) { mx = Math.abs(g1 - g0); at = t; }
      }
      per[bus] = [mx, at];
      if (mx > worst.d) worst = { d: mx, bus, n: LINES[i + 1].n, at };
    }
    rows.push(`  pausa antes da ${String(LINES[i + 1].n).padStart(2)} (${(b - a).toFixed(2)} s): ` + Object.entries(per).map(([k, [m, t]]) => `${k} ${m.toFixed(2)} dB${m > 0.05 ? ` (${t.toFixed(2)} s)` : ''}`).join(', '));
  }
  console.log('\nE1g: o ganho de ducking de cada bus nas pausas (o maior degrau em 0.1 s; meta <= 2 dB):');
  console.log(rows.join('\n'));
  console.log(`  pior: ${worst.d.toFixed(2)} dB / 0.1 s (bus ${worst.bus}, pausa antes da ${worst.n}, ${worst.at?.toFixed(2)} s)`);
}
if (opt("dump")) writeFileSync(opt("dump"), JSON.stringify(EV));
if (PLAN_ONLY) process.exit(plan.problems.length ? 1 : 0);

// ======================================================================================
// O SOM (sintese). v6: cada bus tem os seus buffers (seco e envio para a reverberacao); o nivel de cada bus
// (plano, ducking) aplica-se no fim, depois da reverberacao de cada um.
const newBus = () => ({ dryL: new Float32Array(NS), dryR: new Float32Array(NS), sendL: new Float32Array(NS), sendR: new Float32Array(NS) });
const BUSES = { main: newBus(), acc: newBus(), acc5: newBus() };
const panGains = (p) => { const a = ((Math.max(-1, Math.min(1, p)) + 1) * Math.PI) / 4; return [Math.cos(a), Math.sin(a)]; };

// Piano, plucks e sino: cada parcial e um ressoador amortecido (um seno que decai exponencialmente).
const TONES = {
  piano: { strings: [-0.0006, 0.0006], parts: 12, roll: 1.0, bright: 0.16, tau: 2.8, partDecay: 0.45, inharm: 0.00035, hammer: 0.05 },
  pluck: { strings: [0], parts: 8, roll: 1.0, bright: 0.1, tau: 0.85, partDecay: 0.7, inharm: 0.0002, hammer: 0.035 },
  bell: { strings: [-0.0004, 0.0004], parts: 5, roll: 1.0, bright: 0.2, tau: 3.2, partDecay: 0.25, inharm: 0.003, hammer: 0.01 },
};
function renderStrike(e) {
  const R = e.layer === 'mid' ? rngMid : e.layer === 'n1' ? rngN1 : rng; // v15; v19 (N1): 'n1'
  const { dryL, dryR, sendL, sendR } = BUSES[e.bus];
  const P = TONES[e.tone];
  const f0 = hz(e.m);
  const n0 = Math.round(e.t * SR);
  const tau1 = Math.min(7, Math.max(0.5, P.tau * Math.pow(262 / f0, 0.5)));
  const C = [], R2 = [], Y1 = [], Y2 = [];
  for (let n = 1; n <= P.parts; n++) {
    const fn = n * f0 * Math.sqrt(1 + P.inharm * n * n);
    if (fn > 10000) break;
    let amp = Math.pow(n, -P.roll) * Math.exp(-(n - 1) * (P.bright + 0.35 * (1 - e.vel)));
    if (e.lp) amp /= Math.sqrt(1 + Math.pow(fn / e.lp, 4)); // v6 (N1): passa-baixo suave nos parciais
    const tau = tau1 / (1 + P.partDecay * (n - 1));
    for (const det of P.strings) {
      const w = (2 * Math.PI * fn * (1 + det)) / SR;
      const r = Math.exp(-1 / (tau * SR));
      const A = amp / P.strings.length;
      C.push(2 * r * Math.cos(w)); R2.push(r * r);
      Y1.push((-A * Math.sin(w)) / r); Y2.push((-A * Math.sin(2 * w)) / (r * r));
    }
  }
  const c = Float64Array.from(C), r2 = Float64Array.from(R2), y1 = Float64Array.from(Y1), y2 = Float64Array.from(Y2);
  const K = c.length;
  const off = Math.round(e.dur * SR);
  const relK = Math.exp(-1 / (e.rel * 0.45 * SR));
  const len = Math.min(NS - n0, Math.round((e.dur + e.rel * 3) * SR), Math.round(tau1 * 7 * SR));
  const [gl, gr] = panGains(e.pan);
  const vel = e.vel;
  const atkN = Math.round(0.002 * SR);
  let rel = 1, lp = 0;
  const hammerN = Math.round(0.006 * SR);
  for (let i = 0; i < len; i++) {
    let s = 0;
    for (let k = 0; k < K; k++) { const y = c[k] * y1[k] - r2[k] * y2[k]; y2[k] = y1[k]; y1[k] = y; s += y; }
    if (i < hammerN) { lp += 0.25 * ((R() * 2 - 1) - lp); s += lp * P.hammer * (1 - i / hammerN); }
    if (i < atkN) s *= i / atkN;
    if (i > off) rel *= relK;
    const v = s * vel * rel;
    const j = n0 + i;
    dryL[j] += v * gl; dryR[j] += v * gr;
    sendL[j] += v * gl * e.send; sendR[j] += v * gr * e.send;
    if (rel < 1e-4) break;
  }
}

// Pads, drone, baixo e "brilho": tabelas de onda (um ciclo com poucos harmonicos), 1 a 3 vozes.
// "bright" [inicio, fim]: passa da tabela escura para a clara ao longo da nota (como abrir um filtro).
const TABLE = 2048;
function makeTable(f0, brightness, timbre, R = rng) {
  const t = new Float64Array(TABLE + 1);
  let parts;
  if (timbre === 'sine') parts = [[1, 1]];
  else if (timbre === 'bass') parts = [[1, 1], [2, 0.32], [3, 0.1]];
  // v15 (S3): a camada do baixo uma oitava acima, com os harmonicos 2-4 mais fortes (como uma saturacao suave): cai entre ~200 e ~600 Hz
  // (o fundamental mais fraco do que o 2.o harmonico: da camada de baixo uma oitava acima, o que conta e o que cai entre ~200 e ~700 Hz)
  else if (timbre === 'bassUp') parts = [[1, 0.6], [2, 1], [3, 0.7], [4, 0.45], [5, 0.3], [6, 0.2]];
  else {
    const cutoff = (timbre === 'drone' || timbre === 'droneMid' ? 180 : 320) * Math.pow(2, brightness * 4.2); // ~180 Hz a ~3.3 kHz
    // v6 (A3): no drone, os 2.o e 3.o harmonicos mais fortes (uma "saturacao" suave): mais som que um
    // altifalante pequeno toca, sem mudar a nota
    // (e o filtro escuro do drone nunca tira mais de 3 dB a estes tres harmonicos)
    // v15 (S3): "droneMid" = o drone uma oitava acima, com o fundamental a 0.4 (para a energia cair acima de ~200 Hz)
    const SAT = timbre === 'drone' ? { 2: 1.7, 3: 1.6, 4: 1.3 } : timbre === 'droneMid' ? { 1: 0.4, 2: 1.7, 3: 1.6, 4: 1.3 } : {};
    parts = [];
    for (let n = 1; n <= 40; n++) {
      const f = n * f0;
      if (f > 9000) break;
      const fc = SAT[n] ? Math.max(cutoff, f) : cutoff;
      const a = ((SAT[n] ?? 1) * Math.pow(n, -1.05)) / Math.sqrt(1 + Math.pow(f / fc, 4));
      if (a > 1e-4) parts.push([n, a]);
    }
  }
  const ph = parts.map(() => R() * Math.PI * 2);
  let rms = 0;
  for (let i = 0; i <= TABLE; i++) {
    let v = 0;
    parts.forEach(([n, a], k) => { v += a * Math.sin((2 * Math.PI * n * i) / TABLE + ph[k]); });
    t[i] = v;
    if (i < TABLE) rms += v * v;
  }
  rms = Math.sqrt(rms / TABLE) || 1;
  for (let i = 0; i <= TABLE; i++) t[i] /= rms * 1.4142;
  return t;
}
// v19 (N1): um envelope de ganho por cima de uma nota (pontos [t em segundos do filme, dB], reta em dB entre eles, 0 dB fora); nao gasta
// numeros aleatorios (o resto do filme fica igual)
function envDb(pts, t) {
  if (t <= pts[0][0]) return Math.pow(10, pts[0][1] / 20);
  for (let i = 1; i < pts.length; i++) {
    if (t <= pts[i][0]) {
      const [t0, d0] = pts[i - 1], [t1, d1] = pts[i];
      return Math.pow(10, (d0 + ((d1 - d0) * (t - t0)) / Math.max(1e-9, t1 - t0)) / 20);
    }
  }
  return Math.pow(10, pts[pts.length - 1][1] / 20);
}
function renderPad(e) {
  const { dryL, dryR, sendL, sendR } = BUSES[e.bus];
  const f0 = hz(e.m);
  const n0 = Math.round(e.t * SR);
  const atkN = Math.max(1, Math.round(e.atk * SR));
  const holdN = Math.round(e.dur * SR);
  const relN = Math.max(1, Math.round(e.rel * SR));
  const len = Math.min(NS - n0, holdN + relN);
  const R = e.layer === 'mid' ? rngMid : e.layer === 'n1' ? rngN1 : rng; // v15 (S3); v19 (N1): 'n1'
  const tA = makeTable(f0, e.bright[0], e.timbre, R);
  const tB = e.bright[1] !== e.bright[0] ? makeTable(f0, e.bright[1], e.timbre, R) : tA;
  const V = e.voices;
  const inc = [], ph = [], pv = [];
  for (let v = 0; v < V; v++) {
    const cents = V === 1 ? 0 : (v / (V - 1) - 0.5) * 2 * e.detune;
    inc.push((f0 * Math.pow(2, cents / 1200) * TABLE) / SR);
    ph.push(R() * TABLE);
    pv.push(V === 1 ? 0 : (v / (V - 1) - 0.5) * 0.5);
  }
  const [gl0, gr0] = panGains(e.pan);
  const vg = V === 1 ? 1 : 1 / Math.sqrt(V);
  const trem = e.trem, tPh = R() * Math.PI * 2;
  const pg = pv.map((p) => panGains(p));
  for (let i = 0; i < len; i++) {
    let env;
    // v12 (N1): atkDb = o ataque e uma reta em dB (de atkDb a 0 dB), com 20 ms a sair do zero; senao, sin^2 (o de sempre)
    if (i < atkN) {
      const u = i / atkN;
      // (a curva em dB e (1 - u)^1.25, em 4 s: um pouco mais depressa no principio, quando o drone ainda esta tapado pelo som do jogo, e mais
      // devagar no fim, quando ja e ele que se ouve. Medido na mistura, o maximo menos o minimo do segundo anterior: reta em 3.5 s, +5.8 e
      // +6.1 LU; (1 - u)^2 em 3.5 s, +7.5; reta em 4 s, +6.5; esta, +5.7 e +5.7 LU: <= 6, a meta do N1)
      env = e.atkDb ? Math.pow(10, (e.atkDb * Math.pow(1 - u, 1.25)) / 20) * Math.min(1, i / (0.02 * SR)) : Math.sin((u * Math.PI) / 2) ** 2;
    } else env = 1;
    if (i >= holdN) { const u = (i - holdN) / relN; env *= Math.cos((Math.min(1, u) * Math.PI) / 2) ** 2; }
    if (trem) env *= 1 - trem.depth * (0.5 + 0.5 * Math.sin((2 * Math.PI * trem.rate * i) / SR + tPh));
    const mix = tB === tA ? 0 : Math.min(1, i / Math.max(1, holdN));
    let l = 0, r = 0;
    for (let v = 0; v < V; v++) {
      let p = ph[v] + inc[v];
      if (p >= TABLE) p -= TABLE;
      ph[v] = p;
      const k = p | 0, fr = p - k;
      const a = tA[k] + (tA[k + 1] - tA[k]) * fr;
      const s = mix ? a + ((tB[k] + (tB[k + 1] - tB[k]) * fr) - a) * mix : a;
      l += s * pg[v][0]; r += s * pg[v][1];
    }
    let g = env * e.vel * vg;
    if (e.gainEnv) g *= envDb(e.gainEnv, (n0 + i) / SR); // v19 (N1)
    const j = n0 + i;
    const L = l * g * gl0 * 1.4142, R = r * g * gr0 * 1.4142;
    dryL[j] += L; dryR[j] += R;
    sendL[j] += L * e.send; sendR[j] += R * e.send;
  }
}

// A batida grave da noite: um seno que desce de tom (72 -> 44 Hz) e se apaga depressa.
// v6 (A3): com uma saturacao suave (tanh: harmonicos impares) e o "corpo" de um tambor abafado (~190 -> 140 Hz e o
// seu 2.o harmonico), para o pulso se sentir num altifalante pequeno.
function renderThump(e) {
  const { dryL, dryR, sendL, sendR } = BUSES[e.bus];
  const n0 = Math.round(e.t * SR), len = Math.min(NS - n0, Math.round(0.55 * SR));
  let ph = 0, ph2 = 0, lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 44 + 28 * Math.exp(-t / 0.06);
    ph += (2 * Math.PI * f) / SR;
    const f2 = 140 + 50 * Math.exp(-t / 0.03);
    ph2 += (2 * Math.PI * f2) / SR;
    // v14 (N7): o corpo grave mais curto (exp(-t/0.14) -> exp(-t/0.10)): os "thump" da noite chegavam ao nivel de sub do boom do titulo
    // (ate -23.2 dBFS abaixo de 90 Hz) e repetiam-se ~13 s; com auscultadores sentiam-se como pressao. O tique e a "pele" (140-190 Hz, o que
    // se ouve num telemovel) ficam iguais.
    const env = Math.min(1, t / 0.004) * Math.exp(-t / 0.10);
    const env2 = Math.min(1, t / 0.002) * Math.exp(-t / 0.05);
    lp += 0.08 * ((rng() * 2 - 1) - lp);
    const body = Math.tanh(2.2 * Math.sin(ph)) * 0.62;
    // v14 (N7): a pele leva +5 dB (0.32 -> 0.569) porque o MIX_DB.thump desceu 5 dB: fica ao mesmo nivel (e o que se ouve num telemovel)
    const skin = (Math.sin(ph2) + 0.45 * Math.sin(2 * ph2)) * 0.569 * env2;
    const v = (body * env + skin + lp * 0.25 * Math.exp(-t / 0.01) * env) * e.vel;
    const j = n0 + i;
    dryL[j] += v * 0.71; dryR[j] += v * 0.71;
    sendL[j] += v * 0.06; sendR[j] += v * 0.06;
  }
}
// v6 (A3): o "tique" da noite: um estalido curto de ruido filtrado (banda de 1.2 a 2.8 kHz, conforme o brilho)
// com um seno amortecido na mesma zona, como um relogio abafado. ~40 ms.
// v12 (S5): mais macio e mais escuro. Com o fogo a fundo (E1) os tiques passaram a ser o som mais forte do filme em 2-4 kHz (ate
// -30.7 dBFS, riscas ate 21 kHz por causa do ataque de 1.5 ms): ataque 1.5 -> 4 ms, decaimento 12 -> 20 ms, banda 1.2-2.1 kHz (era
// 1.2-2.8) e um passa-baixo de 1 polo a 3 kHz a saida; MIX_DB.tick 4 -> 0 dB. Continua a subir em nivel e em brilho ate "your plan".
function renderTick(e) {
  const { dryL, dryR, sendL, sendR } = BUSES[e.bus];
  const n0 = Math.round(e.t * SR), len = Math.min(NS - n0, Math.round(0.1 * SR));
  const fc = 1200 + 900 * e.bright;
  const lpA = Math.exp((-2 * Math.PI * 3000) / SR);
  let lpY = 0;
  const g = Math.tan((Math.PI * fc) / SR), k = 1 / 3.0;
  const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
  let ic1 = 0, ic2 = 0, ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const x = rng() * 2 - 1;
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    ph += (2 * Math.PI * fc * 0.92) / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t / 0.02);
    lpY = (1 - lpA) * ((v1 * 1.4 + Math.sin(ph) * 0.5) * env) + lpA * lpY;
    const v = lpY * e.vel;
    const j = n0 + i;
    dryL[j] += v * 0.62; dryR[j] += v * 0.78;
    sendL[j] += v * 0.12; sendR[j] += v * 0.12;
  }
}
// O acento grave do titulo: um seno muito grave que desce (62 -> 34 Hz) e uma pancada abafada.
function renderBoom(e) {
  const { dryL, dryR, sendL, sendR } = BUSES[e.bus];
  const n0 = Math.round(e.t * SR), len = Math.min(NS - n0, Math.round(2.6 * SR));
  let ph = 0, lp = 0, lp2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 34 + 28 * Math.exp(-t / 0.35);
    ph += (2 * Math.PI * f) / SR;
    const env = Math.min(1, t / 0.008) * Math.exp(-t / 0.75);
    lp += 0.05 * ((rng() * 2 - 1) - lp); lp2 += 0.05 * (lp - lp2);
    const v = (Math.sin(ph) + lp2 * 2.5 * Math.exp(-t / 0.08)) * env * e.vel;
    const j = n0 + i;
    dryL[j] += v * 0.71; dryR[j] += v * 0.71;
    sendL[j] += v * 0.25; sendR[j] += v * 0.25;
  }
}
// Ruido filtrado (filtro de estado variavel), com a frequencia a varrer: "whoosh", "riser" e (v6) "breath".
// v6 (N3): o whoosh sobe so ate ~2 kHz e passa por um passa-baixo de 2.a ordem a 3 kHz: o movimento sente-se sem
// competir com os "s" da voz. O "breath" (A6) e um sopro curto e claro (1.2 -> 5 kHz) que cresce ate ao titulo.
function renderNoiseSweep(e, shape) {
  const { dryL, dryR, sendL, sendR } = BUSES[e.bus];
  const n0 = Math.round(e.t * SR), len = Math.min(NS - n0, Math.round(e.dur * SR));
  let ic1 = [0, 0], ic2 = [0, 0];
  const Q = shape === 'whoosh' ? 1.6 : shape === 'breath' ? 0.9 : 2.2;
  const k = 1 / Q;
  // passa-baixo final (so no whoosh): Butterworth de 2.a ordem a 3 kHz, um por canal
  const lpw = (2 * Math.PI * 3000) / SR, lal = Math.sin(lpw) / Math.SQRT2, lcw = Math.cos(lpw), la0 = 1 + lal;
  const LB = [(1 - lcw) / 2 / la0, (1 - lcw) / la0, (1 - lcw) / 2 / la0], LA = [(-2 * lcw) / la0, (1 - lal) / la0];
  const lz = [[0, 0, 0, 0], [0, 0, 0, 0]];
  for (let i = 0; i < len; i++) {
    const u = i / len;
    let fc, env, pan;
    if (shape === 'whoosh') {
      fc = 250 * Math.pow(10, 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.1))); // 250 -> ~2 kHz -> 300 Hz
      env = Math.sin(Math.PI * u) ** 2.2;
      pan = -0.7 + 1.4 * u;
    } else if (shape === 'breath') {
      fc = 1200 * Math.pow(10, 0.62 * u); // 1.2 -> ~5 kHz
      env = Math.pow(u, 2.2) * Math.min(1, (len - i) / (0.03 * SR)); // cresce e acaba em 30 ms no titulo
      pan = 0.1;
    } else {
      fc = 300 * Math.pow(10, 1.1 * u * u); // 300 Hz -> ~3.8 kHz
      env = Math.pow(u, 2.6) * Math.min(1, (len - i) / (0.012 * SR)); // cresce e para seco no corte (12 ms)
      pan = 0;
    }
    const g = Math.tan((Math.PI * Math.min(fc, 18000)) / SR);
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const [gl, gr] = panGains(pan);
    for (let ch = 0; ch < 2; ch++) {
      const x = rng() * 2 - 1;
      const v3 = x - ic2[ch];
      const v1 = a1 * ic1[ch] + a2 * v3;
      const v2 = ic2[ch] + a2 * ic1[ch] + a3 * v3;
      ic1[ch] = 2 * v1 - ic1[ch]; ic2[ch] = 2 * v2 - ic2[ch];
      let y = v1;
      if (shape === 'whoosh') {
        const z = lz[ch];
        const o = LB[0] * y + LB[1] * z[0] + LB[2] * z[1] - LA[0] * z[2] - LA[1] * z[3];
        z[1] = z[0]; z[0] = y; z[3] = z[2]; z[2] = o; y = o;
      }
      const v = y * env * e.vel * 1.6 * (ch ? gr : gl);
      const j = n0 + i;
      if (ch) { dryR[j] += v; sendR[j] += v * 0.5; } else { dryL[j] += v; sendL[j] += v * 0.5; }
    }
  }
}

// Reverberacao (Freeverb, Jezar 2000: 8 filtros "comb" e 4 "allpass" por canal).
function freeverb(inL, inR, room = 0.86, damp = 0.32) {
  const sc = SR / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const aps = [556, 441, 341, 225];
  const outs = [];
  for (const [inp, spread] of [[inL, 0], [inR, 23]]) {
    const out = new Float32Array(NS);
    const C = combs.map((d) => ({ buf: new Float64Array(Math.round((d + spread) * sc)), i: 0, store: 0 }));
    const A = aps.map((d) => ({ buf: new Float64Array(Math.round((d + spread) * sc)), i: 0 }));
    for (let n = 0; n < NS; n++) {
      const x = inp[n] * 0.015;
      let s = 0;
      for (const c of C) {
        const y = c.buf[c.i];
        c.store = y * (1 - damp) + c.store * damp;
        c.buf[c.i] = x + c.store * room;
        if (++c.i >= c.buf.length) c.i = 0;
        s += y;
      }
      for (const a of A) {
        const b = a.buf[a.i];
        a.buf[a.i] = s + b * 0.5;
        if (++a.i >= a.buf.length) a.i = 0;
        s = b - s;
      }
      out[n] = s;
    }
    outs.push(out);
  }
  return outs;
}

const t0 = Date.now();
// --only piano,pad,...: so estes instrumentos (para medir cada "pista" e acertar a mistura); --only bus:acc = so um bus
const ONLY = opt('only', null)?.split(',');
const voiceOf = (e) => (e.kind === 'strike' ? e.tone : e.kind === 'pad' ? e.timbre : e.kind);
const wanted = (e) => !ONLY || ONLY.includes(voiceOf(e)) || ONLY.includes(`bus:${e.bus}`);
// A MESA DE MISTURA (dB por instrumento), medida pista a pista (--only): a melodia do piano fica por
// cima dos pads; o baixo e o drone nao enchem os graves; os "whoosh" ficam muito discretos.
// v6: droneHi (a camada de cima do drone), tick (o tique da noite) e breath (o sopro do titulo).
// v11 (E1f): whoosh -10 -> -18 dB. Com o som do jogo mais baixo e sem chiado, os dois whoosh passavam a ser a coisa mais aguda do
// plano (2-8 kHz: +5.0 e +7.8 dB acima do fundo, jogo + cama; a meta e <= fundo + 3 dB). O riser saiu (N3).
// v12 (S5): tick 4 -> -2.5 dB (o v12-FIXES pedia 0 dB; medido com 0 dB e o tique novo, o pico em 2-4 kHz ficava a -36.4 dBFS e +11.5 dB acima
// da mediana da banda: as metas sao -38 e +10). N3: os whoosh e o sopro sairam da partitura (ficam aqui so os niveis antigos).
// v14 (N7): thump 7 -> 2 dB. So o corpo mais curto (renderThump) baixava o pico abaixo de 90 Hz do S11-S13 de -23.4 para -24.6 dBFS (meta
// <= -27, abaixo do boom do titulo, -24.3); com 4 dB ficava -26.5 na musica (o pico e uma batida a 64.6 s, logo depois do corte S11 -> S12)
// e com 3 dB -27.0 na musica e -26.6 na mistura (o fogo do jogo tambem tem grave). Com 2 dB fica abaixo de -27 na mistura. A pele sobe o
// mesmo dentro do renderThump (fica ao mesmo nivel). O tique e a pele continuam a subir ate "your plan".
const MIX_DB = { piano: 1, pluck: 1.5, bell: 3, pad: -7.5, drone: -6, droneHi: -3, sine: 3, bass: -8, bassUp: -8, droneMid: -6, thump: 2, tick: -2.5, boom: 0, whoosh: -18, riser: -9, breath: -12 };
for (const e0 of EV) {
  if (!wanted(e0)) continue;
  const e = { ...e0, vel: e0.vel * Math.pow(10, (MIX_DB[voiceOf(e0)] ?? 0) / 20) };
  if (e.kind === 'strike') renderStrike(e);
  else if (e.kind === 'pad') renderPad(e);
  else if (e.kind === 'thump') renderThump(e);
  else if (e.kind === 'tick') renderTick(e);
  else if (e.kind === 'boom') renderBoom(e);
  else if (e.kind === 'whoosh' || e.kind === 'riser' || e.kind === 'breath') renderNoiseSweep(e, e.kind);
}
const WET = Object.fromEntries(Object.entries(BUSES).map(([name, b]) => [name, freeverb(b.sendL, b.sendR)]));
// mistura + nivel por plano + ducking (por bus) + fim
const mixL = new Float32Array(NS), mixR = new Float32Array(NS);
// v14 (S4): ms = o passo M/S dos graves (so na mistura final: as medicoes do nivel, da descida final e do nivelador fazem-se sem ele, para o
// passo so mexer na imagem estereo e nao nas decisoes de nivel; assim a soma mono fica igual a da mistura sem o passo, amostra a amostra)
function mix(duck, ms = false) {
  const CTRL = 32;
  mixL.fill(0); mixR.fill(0);
  for (const [name, b] of Object.entries(BUSES)) {
    const [wetL, wetR] = WET[name];
    let gPrev = null;
    for (let n = 0; n < NS; n += CTRL) {
      const t = n / SR;
      const g = t >= TOTAL ? 0 : Math.pow(10, levelDb(t, duck, name) / 20) * endGain(t) * levGain(t);
      const g0 = gPrev ?? g;
      for (let i = 0; i < CTRL && n + i < NS; i++) {
        const gg = g0 + ((g - g0) * i) / CTRL;
        mixL[n + i] += (b.dryL[n + i] + wetL[n + i] * 0.9) * gg;
        mixR[n + i] += (b.dryR[n + i] + wetR[n + i] * 0.9) * gg;
      }
      gPrev = g;
    }
  }
  // corta o "sub" (abaixo de ~40 Hz: ronco que nenhum altifalante de telemovel toca e que so gasta nivel)
  for (const ch of [mixL, mixR]) highpass(ch, 40);
  // v15 (S3): o low-shelf das secoes com meios-graves novos (abertura, noite, fecho): o que esta abaixo de MID.shelfHz desce MID.shelfDb, com
  // passagens de 0.5 s nas pontas de cada secao. y = x + (g - 1) x passa-baixo(x) (passa-baixo de 2.a ordem): um shelf suave.
  {
    const spans = SECTIONS.filter((s) => MID.sections[s.name]?.shelfDb).map((s) => [s.from, s.to, Math.pow(10, MID.sections[s.name].shelfDb / 20)]);
    const gAt = (t) => {
      let g = 1;
      for (const [a, b, gs] of spans) { const u = Math.min(1, Math.max(0, Math.min((t - a + 0.25) / 0.5, (b + 0.25 - t) / 0.5))); if (u > 0) g = Math.min(g, 1 + (gs - 1) * u); }
      return g;
    };
    const w = Math.tan((Math.PI * MID.shelfHz) / SR), k2 = Math.SQRT2;
    const a0 = 1 + k2 * w + w * w, b0 = (w * w) / a0, b1 = (2 * w * w) / a0, b2 = b0, a1 = (2 * (w * w - 1)) / a0, a2 = (1 - k2 * w + w * w) / a0;
    for (const ch of [mixL, mixR]) {
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let n = 0; n < NS; n++) {
        const x = ch[n];
        const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        const g = gAt(n / SR);
        if (g !== 1) ch[n] = x + (g - 1) * y;
      }
    }
  }
  // v14 (S4): OS GRAVES AO CENTRO. Em pad() a nota de baixo de cada acorde (e de cada drone) ia sempre para pan -0.35 (L/R +5 dB): com
  // auscultadores, o filme abria ~6 dB a esquerda abaixo de 150 Hz (+9.2 dB no 1.o segundo) e os acentos carregavam o grave numa orelha.
  // Em M/S: o "lado" (side = (L - R) / 2, o que e diferente nos dois canais) perde tudo abaixo de 150 Hz (passa-alto de 4.a ordem: o
  // highpass de 2.a ordem duas vezes); o "meio" (mid = (L + R) / 2) fica igual. L = mid + side, R = mid - side: a soma mono (L + R) fica
  // EXATAMENTE igual e a largura acima de 150 Hz nao muda. Nao mexe no som do jogo (E1).
  // (--no-ms: so para medir, com --out; escreve a mistura sem este passo, para provar que a soma mono fica igual)
  if (ms) {
    const side = new Float32Array(NS);
    for (let n = 0; n < NS; n++) side[n] = (mixL[n] - mixR[n]) / 2;
    highpass(side, 150);
    highpass(side, 150);
    for (let n = 0; n < NS; n++) {
      const mid = (mixL[n] + mixR[n]) / 2;
      mixL[n] = mid + side[n];
      mixR[n] = mid - side[n];
    }
  }
  // depois do ultimo fotograma: nada (a cauda da musica ja desceu ate la, v6 A5)
  for (let n = Math.floor(TOTAL * SR); n < NS; n++) { mixL[n] = 0; mixR[n] = 0; }
}
// v11 (E1d, decisao do estudante: "nada sobe mais de ~4 LU em menos de 1 s, a nao ser um acento que a historia peca"): o
// NIVELADOR da musica. Com o vento e o fogo do jogo a fundo, a musica passou a mandar na mistura e os ataques das suas frases (o
// piano, os plucks, o pulso da noite) davam subidas de 4-6 LU no momentaneo (0.4 s) da mistura. O nivelador mede o momentaneo da
// musica (ponderacao K, 0.4 s, de 10 em 10 ms) e baixa o ganho so o preciso para nenhuma subida passar de LEVELER.rise LU em 1 s
// (a contar do mais baixo do segundo de antes), e recupera devagar (LEVELER.release dB/s). Fora disso o ganho e 0 dB.
// NAO atua nos acentos que a historia pede (EXEMPT, abaixo): a abertura, o titulo, "safe", a revelacao do triptico e as tres notas,
// "Village saved!", a volta da musica antes da frase 28 e a resolucao final; nem na entrada da noite (S11), que vem de um silencio.
// floor = o fundo que a musica tem sempre por baixo na mistura (a cama e o som do jogo calmo, ~-44 LUFS): a subida mede-se sobre a
// soma das duas (uma frase que entra depois de um silencio da musica nao conta como se a mistura estivesse em silencio);
// maxCut = o maximo que o nivelador baixa (dB): e um ajuste fino, nao um compressor.
const LEVELER = { rise: 3.6, hop: 0.01, win: 0.4, look: 1.0, release: 3, passes: 5, floor: -44, maxCut: 3 };
let LEV = null; // [dB] por passo de LEVELER.hop (null = sem nivelador)
const levGain = (t) => {
  if (!LEV) return 1;
  const x = t / LEVELER.hop, i = Math.floor(x);
  if (i < 0) return Math.pow(10, LEV[0] / 20);
  if (i >= LEV.length - 1) return Math.pow(10, LEV[LEV.length - 1] / 20);
  return Math.pow(10, (LEV[i] + (LEV[i + 1] - LEV[i]) * (x - i)) / 20);
};
const EXEMPT = () => [
  [0, 1.6], // a abertura (o filme abre a subir)
  [tTitle - 0.6, tTitle + 1.1], // o titulo
  // a entrada da noite (depois do silencio da musica antes do S11): o fundo real e o som do jogo (o carro), que o nivelador nao ve;
  // a subida da musica faz-se na propria partitura (o drone com ataque de 1.6 s e as primeiras batidas mais baixas)
  [tS11 - 0.3, tS11 + 1.6],
  // v13 (N3): a janela de "safe" comeca 0.8 s antes (era 0.3): no v12 o nivelador baixava a musica ~3 LU entre 74.9 e 75.3 s, logo antes da
  // janela, e o acorde subia +9.2 LU em 1 s na mistura (no v11, +5.9). Assim o nivelador nao cava um buraco antes do acorde; o acorde nao
  // muda de nivel.
  [W(14, 'safe') - 0.8, W(14, 'safe') + 1.1], // "safe"
  // v14 (N5): o C5 de "houses" (S15): o nivelador nao cava o vale antes da nota (a nota baixou de nivel na propria partitura)
  [CUE.houses15 - 0.8, CUE.houses15 + 1.1],
  [tS18 - 0.6, tS18 + 0.9], // a revelacao do triptico
  [CUE.scores18 - 0.2, CUE.scores18 + 1.4], // as tres notas das caixas
  // v18 (N5): o motivo baixo do fim do triptico (ancorado ao fim da pausa, mais acima): o nivelador amacia a entrada da 1.a nota (o vale
  // de pad antes dela) e deixa as outras tres em paz (a janela comeca 0.4 s depois da 1.a nota). Sem a janela baixava o motivo ate 3 dB e
  // os ultimos 3 s do S18 ficavam a -32.1 LUFS (meta >= -31); com a janela toda (como o C5 de "houses" no v14) a mistura subia 4.7 LU em
  // 1 s. Varrido de 0.3 a 1.5 s: 0.4 s da -30.9 LUFS e 3.75 LU (review-v18/som/, N5)
  // v19 (N1): a janela comeca depois das tres notas das caixas (CUE.scores18 + N1.exemptFrom), e nao 0.4 s depois da 1.a nota do motivo: o
  // nivelador ja nao cava o pad antes dela (o vale do S18). A entrada da 1.a nota fica suave pelo pad que enche o vale (N1.fill, acima).
  ...(tS19 - CUE.scores18 > 3.2 ? [[N1.exemptFrom === null ? N5_MOTIF + 0.4 : CUE.scores18 + N1.exemptFrom, N5_MOTIF + 3 * 0.6 + 1.1]] : []),
  [tS20 - 0.4, tS20 + 1.3], // "Village saved!"
  [t28 - 0.5, t28 + 1.7], // a volta da musica antes da frase 28
  [tRes - 0.5, TOTAL + 1], // a resolucao final (depois do fim da frase 29: v11, N2)
  // v12 (S6): as janelas dos cliques reais do S09 (sem plucks de -0.15 a +0.20 s): a musica sozinha desce e volta a subir, mas na mistura
  // o proprio clique do jogo enche o buraco. Sem isto o nivelador via subidas falsas e baixava o S09 inteiro ate -3 dB.
  ...S09_CLICKS.map((c) => [c - 0.2, c + 0.9]),
];
// K-weighting (BS.1770, 48 kHz) e o momentaneo (0.4 s) da mistura atual (mixL/mixR) com o ganho g (dB por passo)
function kPowerPrefix(gainDbPerHop) {
  const B1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], A1 = [-1.69065929318241, 0.73248077421585];
  const B2 = [1, -2, 1], A2 = [-1.99004745483398, 0.99007225036621];
  const P = new Float64Array(NS + 1);
  const st = [[0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0]];
  const hopN = Math.round(LEVELER.hop * SR);
  for (let n = 0; n < NS; n++) {
    const g = gainDbPerHop ? Math.pow(10, gainDbPerHop[Math.min(gainDbPerHop.length - 1, Math.floor(n / hopN))] / 20) : 1;
    let p = 0;
    for (let ch = 0; ch < 2; ch++) {
      const x = (ch ? mixR[n] : mixL[n]) * g, z = st[ch];
      const y1 = B1[0] * x + B1[1] * z[0] + B1[2] * z[1] - A1[0] * z[2] - A1[1] * z[3];
      z[1] = z[0]; z[0] = x; z[3] = z[2]; z[2] = y1;
      const y2 = B2[0] * y1 + B2[1] * z[4] + B2[2] * z[5] - A2[0] * z[6] - A2[1] * z[7];
      z[5] = z[4]; z[4] = y1; z[7] = z[6]; z[6] = y2;
      p += y2 * y2;
    }
    P[n + 1] = P[n] + p;
  }
  return P;
}
function momentaryOf(P, extraDb) {
  const hopN = Math.round(LEVELER.hop * SR), w = Math.round(LEVELER.win * SR);
  const H = Math.floor(NS / hopN);
  const M = new Float64Array(H);
  for (let i = 0; i < H; i++) {
    const c = i * hopN, a = Math.max(0, c - w / 2), b = Math.min(NS, c + w / 2);
    const m = -0.691 + 10 * Math.log10(Math.max(1e-12, (P[b] - P[a]) / Math.max(1, b - a))) + extraDb;
    M[i] = 10 * Math.log10(Math.pow(10, m / 10) + Math.pow(10, LEVELER.floor / 10)); // a musica + o fundo
  }
  return M;
}
function computeLeveler(extraDb) {
  const H = Math.floor(NS / Math.round(LEVELER.hop * SR));
  const ex = EXEMPT();
  const exempt = new Uint8Array(H);
  for (let i = 0; i < H; i++) { const t = i * LEVELER.hop; exempt[i] = ex.some(([a, b]) => t >= a && t <= b) ? 1 : 0; }
  const g = new Float64Array(H);
  const look = Math.round(LEVELER.look / LEVELER.hop), rel = LEVELER.release * LEVELER.hop;
  let worst = 0, worstAt = 0;
  for (let pass = 0; pass < LEVELER.passes; pass++) {
    const M = momentaryOf(kPowerPrefix(pass === 0 ? null : g), extraDb);
    worst = 0;
    // o que passa da regra (contra o mais baixo do segundo de antes), fora dos acentos
    const fix = new Float64Array(H);
    for (let i = 1; i < H; i++) {
      if (exempt[i]) continue;
      let lo = Infinity;
      for (let j = Math.max(0, i - look); j < i; j++) lo = Math.min(lo, M[j]);
      const over = M[i] - (lo + LEVELER.rise);
      if (over > 0) { fix[i] = over; if (over > worst) { worst = over; worstAt = i * LEVELER.hop; } }
    }
    if (worst < 0.05) break;
    // baixa o ganho nos 0.4 s a volta de cada excesso (o momentaneo e uma janela centrada de 0.4 s)
    const half = Math.round(LEVELER.win / 2 / LEVELER.hop);
    const want = new Float64Array(H);
    for (let i = 0; i < H; i++) if (fix[i] > 0) for (let j = Math.max(0, i - half); j <= Math.min(H - 1, i + half); j++) want[j] = Math.max(want[j], fix[i] * 0.8);
    for (let i = 0; i < H; i++) g[i] -= exempt[i] ? 0 : want[i];
    // recupera devagar (no maximo release dB/s a subir) e nunca acima de 0 dB
    for (let i = 0; i < H; i++) g[i] = Math.max(-LEVELER.maxCut, g[i]);
    for (let i = 1; i < H; i++) g[i] = Math.min(0, g[i], g[i - 1] + rel);
    for (let i = H - 2; i >= 0; i--) g[i] = Math.min(g[i], g[i + 1] + rel * 4); // a descida tambem nao e um degrau
  }
  LEV = Array.from(g);
  const min = Math.min(...LEV);
  const sec = LEV.filter((v) => v < -0.1).length * LEVELER.hop;
  return `nivelador (E1d): no pior sitio -${(-min).toFixed(1)} dB; ${sec.toFixed(1)} s do filme com mais de 0.1 dB de reducao; excesso que fica ${worst.toFixed(2)} LU (a ${worstAt.toFixed(2)} s; com o fundo fixo de ${LEVELER.floor} LUFS)`;
}

// filtro passa-alto de 2.a ordem (Butterworth, RBJ)
function highpass(x, fc) {
  const w = (2 * Math.PI * fc) / SR, q = Math.SQRT1_2, al = Math.sin(w) / (2 * q), cw = Math.cos(w);
  const a0 = 1 + al, b0 = (1 + cw) / 2 / a0, b1 = -(1 + cw) / a0, b2 = b0, a1 = (-2 * cw) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let n = 0; n < x.length; n++) {
    const y = b0 * x[n] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[n]; y2 = y1; y1 = y; x[n] = y;
  }
}
if (process.env.SCORE_CARRY_LOG) console.log('carry S09: ' + JSON.stringify(CARRY_LOG));
console.log(`sintese: ${EV.length} notas e efeitos em ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// ---------- nivel: medir (ebur128 do ffmpeg) e acertar para TARGET_LUFS ----------
function writeWav(file, L, R, gain, bits) {
  const n = L.length;
  const bytes = bits / 8;
  const buf = Buffer.alloc(44 + n * 2 * bytes);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2 * bytes, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(bits === 32 ? 3 : 1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2 * bytes, 28); buf.writeUInt16LE(2 * bytes, 32); buf.writeUInt16LE(bits, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2 * bytes, 40);
  const dither = mulberry32(7);
  let o = 44, peak = 0;
  for (let i = 0; i < n; i++) {
    for (const ch of [L, R]) {
      const v = ch[i] * gain;
      peak = Math.max(peak, Math.abs(v));
      if (bits === 32) buf.writeFloatLE(v, o);
      else {
        const d = v === 0 ? 0 : (dither() - dither()) / 32768; // TPDF de 1 LSB (o silencio fica silencio)
        buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round((v + d) * 32767))), o);
      }
      o += bytes;
    }
  }
  writeFileSync(file, buf);
  return peak;
}
function measure(file) {
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr;
  const sum = log.slice(log.lastIndexOf('Summary:'));
  const num = (re) => { const m = re.exec(sum); return m ? Number(m[1]) : NaN; };
  return { I: num(/I:\s+(-?[\d.]+) LUFS/), LRA: num(/LRA:\s+(-?[\d.]+) LU/), TP: num(/Peak:\s+(-?[\d.]+) dBFS/) };
}
mkdirSync(dirname(OUT), { recursive: true });
// O ganho mede-se SEM ducking (a musica sozinha fica a TARGET_LUFS); com ducking usa-se o mesmo ganho:
// fora das frases o nivel e igual, e por baixo da voz fica DUCK_DB mais baixo.
endTable = null; // 1.a mistura sem a descida final (para medir o som que a descida vai moldar)
mix(false);
const tmp = `${OUT}.measure.wav`;
writeWav(tmp, mixL, mixR, 1, 32);
const m0 = measure(tmp);
rmSync(tmp);
console.log(`nivel antes de acertar: ${m0.I} LUFS`);
// --only: escreve a pista sem acertar o nivel (as pistas ficam comparaveis entre si), em float, e sai
if (ONLY) { if (opt('out')) writeWav(OUT, mixL, mixR, 1, 32); process.exit(0); }
const gainDb = TARGET_LUFS - m0.I;
// v6 (A5): a curva da descida final (endTable): o ganho que poe o som a descer numa reta em dB, do nivel dos primeiros
// 0.1 s ate END_LAST_DBFS no ultimo fotograma. (Retoma do v6: o nivel mede-se a cada 10 ms, em janelas de 50 ms, e
// nao em blocos de 0.1 s: com blocos, a queda real variava +-0.5 dB de bloco para bloco e, com o cartao final curto
// de uma voz lenta (1.9 palavras/s, ~3.6 dB por 0.1 s), um bloco podia cair 4.1-4.3 dB, conforme o alinhamento.)
let endInfo = '';
{
  const H = 0.01, WIN = 0.05;
  const lastN = Math.floor(TOTAL * SR);
  const lvl = (t0, t1) => {
    const a = Math.max(0, Math.floor(t0 * SR)), b = Math.min(lastN, Math.floor(t1 * SR));
    let e = 0;
    for (let n = a; n < b; n++) e += (mixL[n] ** 2 + mixR[n] ** 2) / 2;
    return 10 * Math.log10(e / Math.max(1, b - a) + 1e-20) + gainDb;
  };
  const start = lvl(endFrom, endFrom + 0.1);
  const K = Math.ceil((TOTAL - endFrom) / H);
  const raw = [];
  for (let k = 0; k <= K; k++) {
    const t = Math.min(TOTAL, endFrom + k * H);
    // v14 (N4): + a rampa dos ultimos END_SILENT.sec segundos (de 0 dB a END_SILENT.db - END_LAST_DBFS no ultimo fotograma)
    const tail = Math.max(0, (t - (TOTAL - END_SILENT.sec)) / END_SILENT.sec) * (END_SILENT.db - END_LAST_DBFS);
    const target = start + (END_LAST_DBFS - start) * ((t - endFrom) / (TOTAL - endFrom)) + tail;
    raw.push([t, Math.min(0, target - lvl(t - WIN / 2, t + WIN / 2))]);
  }
  // alisado (media de 5 pontos, 50 ms): o ganho nao "treme"
  endTable = raw.map(([t], i) => {
    let s = 0, c = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(raw.length - 1, i + 2); j++) { s += raw[j][1]; c++; }
    return [t, Math.min(0, s / c)];
  });
  endInfo = `fim: a musica desce de ${start.toFixed(1)} dBFS (${endFrom.toFixed(2)} s) ate ${END_LAST_DBFS} dBFS no ultimo fotograma (${TOTAL.toFixed(2)} s): ${((start - END_LAST_DBFS) / ((TOTAL - endFrom) / 0.1)).toFixed(2)} dB por 0.1 s (ganho acertado a cada 10 ms); v14 (N4): nos ultimos ${END_SILENT.sec} s (no preto) mais uma rampa ate ${END_SILENT.db} dBFS no fim`;
  console.log(endInfo);
}
// v11 (E1d): o nivelador, calculado na musica SEM ducking (o mesmo ganho vale com voz: por baixo da voz a musica ja desce)
mix(false);
const levInfo = computeLeveler(gainDb);
console.log(levInfo);
if (opt('levdump')) writeFileSync(opt('levdump'), JSON.stringify(LEV));
mix(DUCK, !flag('no-ms'));
const gain = Math.pow(10, gainDb / 20);
const peak = writeWav(OUT, mixL, mixR, gain, 16);
const m1 = measure(OUT);
const info = {
  file: OUT.replace(/\\/g, '/'), seconds: +TOTAL.toFixed(3), voice: HAS_VOICE, duck: DUCK, gainDb: +gainDb.toFixed(2),
  lufs: m1.I, lra: m1.LRA, truePeakDbtp: m1.TP, samplePeakDbfs: +(20 * Math.log10(peak)).toFixed(2), events: EV.length,
  sections: SECTIONS.map((s) => ({ name: s.name, from: +s.from.toFixed(3), to: +s.to.toFixed(3), why: s.why })),
  endHold: +endHold().toFixed(3), resolution: +tRes.toFixed(3), endFrom: +endFrom.toFixed(3), end: endInfo, leveler: levInfo,
  duckDb: DUCK_DB, accentDuckDb: ACC_DUCK_DB, accentStrongDuckDb: ACC_STRONG_DUCK_DB,
};
if (!opt('out')) writeFileSync(join(VIDEO, 'public/sound/score.json'), JSON.stringify(info, null, 1));
console.log(`escrito ${OUT}: ${m1.I} LUFS integrado (alvo ${TARGET_LUFS}${DUCK ? ', com ducking: o nivel sem ducking e o alvo' : ''}), LRA ${m1.LRA} LU, true peak ${m1.TP} dBTP, pico ${info.samplePeakDbfs} dBFS`);
