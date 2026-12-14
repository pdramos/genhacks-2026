// ENCAIXAR A VOZ no video (v4).
// A linha do tempo do filme e guiada pelas frases (src/narration.ts): cada frase tem um inicio e uma duracao,
// e os cortes, as legendas e os numeros dos graficos estao marcados RELATIVOS as frases. Este script mede as
// duracoes, escreve src/data/voiceTiming.ts (que a composicao le) e diz claramente o que cabe e o que nao cabe.
//
// Modos (na pasta video/):
//   node scripts/fit-voice.mjs --synthetic 2.0 [--dry]
//       teste sem audio: todas as frases a 2.0 palavras ditas por segundo (--dry = so o relatorio, nao escreve).
//   node scripts/fit-voice.mjs --files
//       uma gravacao por frase em public/voice/line-NN.wav (ja cortadas e limpas): mede cada uma. v15 (E6): as frases sao as de
//       src/narration.ts (LINE_NUMBERS: v17, E9: 1-5, 7-24 e 26-29, 27 frases); a 6 e a 25 sairam, por isso NAO ha line-06.wav nem line-25.wav (e nao se pedem).
//   node scripts/fit-voice.mjs --rehearsal public/voice/ensaio.m4a
//       UMA gravacao de ensaio, em que o estudante diz o NUMERO antes de cada frase ("Five." pausa "Our fire...").
//       Corta com o silencedetect do ffmpeg e propoe que pedaco e que frase em voice-rehearsal-cuts.json
//       (verificar! um engano ou uma repeticao mudam a conta). v15 (E6): os pedacos vao, POR ORDEM, para as frases 1-5 e 7-29 (depois do
//       "Five" vem o "Seven"): o 6.o pedaco e a frase 7, e nao a 6. v17 (E9): 1-5, 7-24 e 26-29 (27 pedacos; depois do "Twenty-four" vem o
//       "Twenty-six": o 23.o pedaco e a frase 26). Depois:
//   node scripts/fit-voice.mjs --rehearsal public/voice/ensaio.m4a --map public/voice/voice-rehearsal-cuts.json --export
//       v5: limpa a GRAVACAO INTEIRA de uma vez (so filtros do ffmpeg: highpass, afftdn e loudnorm em 2 passagens
//       para -16 LUFS) e SO DEPOIS corta cada frase para public/voice/line-NN.wav, com um fade de 25 ms a entrada e
//       de 30 ms a saida (sem estalidos). Assim todas as frases ficam com o mesmo nivel e o mesmo fundo (antes cada
//       frase era normalizada e limpa sozinha: niveis desiguais e um fundo que mudava de frase para frase).
//       --voice-dir <pasta> = escrever os line-NN.wav noutra pasta (para testar sem mexer em public/voice/).
//       v21: a gravacao limpa fica ALINHADA com a original (o afftdn e o limitador atrasavam a voz 30 ms, e o fim de
//       cada frase caia no fade de saida); o relatorio mostra o alinhamento medido (deve dar 0 ms).
//       v23: um EQ dinamico para os "s" (por cima do deesser, que fica), +2 dB a volta de 1.1 kHz e, so nos trechos
//       marcados com "pops" no mapa, um corte dos graves para o estalo de um sopro no microfone. "pops" sao
//       [inicio, fim] em segundos da GRAVACAO (como o from/to), por exemplo:
//       {"lines": {"11": {"from": 4.56, "to": 9.02, "pops": [[4.785, 4.955]]}}}
//       v24: "remove": [[inicio, fim], ...] = trechos de silencio a tirar de DENTRO da frase (pausas longas encurtadas,
//       estalidos de boca no meio de uma pausa), tambem em segundos da gravacao; junta as partes com 12 ms de crossfade:
//       {"lines": {"2": {"from": 1.26, "to": 5.89, "remove": [[3.95, 4.65]]}}}
//       v24: "noise": [inicio, fim] = o trecho de som da sala (verificado, sem estalidos) onde o afftdn aprende o ruido.
//   node scripts/fit-voice.mjs --reference      volta ao ritmo de referencia (2.1 palavras/s, sem voz).
//   v10 (R3): + --squeeze (com --synthetic, --files ou --rehearsal) = deixa as pausas PROTEGIDAS descer ate aos minimos do
//       v9 (as respiracoes das viragens e a pausa do grafico do S22 ate 0.22 s, o cartao final ate 0.6 s), sem cortar
//       palavras. So quando o filme nao cabe sem isso; o relatorio diz quanto poupa e o que se perde.
//
// v10 (R3): se o filme nao couber nas 3:00 com as pausas no minimo PROTEGIDO, o script PARA ("NAO CABE com as respiracoes
// protegidas"), NAO escreve src/data/voiceTiming.ts e da as opcoes com o tempo que cada uma poupa nesta gravacao: ler um
// pouco mais depressa (e a partir de que ritmo cabe), regravar as frases lentas, --squeeze, ou (so com o estudante) tirar
// a frase 28 (opcional, regra fixa). v15 (E6): ja nao propoe tirar a frase 5 (o estudante decidiu: depois da 6, nao sai mais nenhuma).
//
// O relatorio: duracao total (limite 3:00), as frases, e para cada plano de cinema se o clip gravado chega
// (os planos tem handles: ~1 s antes e ~2 s depois). Se nao chegar, diz quanto falta e o que fazer.
// v5: sem --dry, depois de escrever src/data/voiceTiming.ts corre scripts/score.mjs: a MUSICA volta a encaixar
// nas frases (as secoes esticam ou encolhem) e passa a baixar por baixo da voz (ducking).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const VIDEO = join(HERE, '..');
const VOICE_DIR_ARG = process.argv.includes('--voice-dir') ? process.argv[process.argv.indexOf('--voice-dir') + 1] : null;
const VOICE_DIR = VOICE_DIR_ARG ?? join(VIDEO, 'public/voice');
const TIMING_FILE = join(VIDEO, 'src/data/voiceTiming.ts');
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : null; };
const flag = (name) => argv.includes(`--${name}`);
const LIMIT = 180; // o limite do video (s)
const XF_REMOVE = 0.012; // v24: crossfade (s) onde um trecho de silencio ("remove") sai de dentro de uma frase
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const pad = (n) => String(n).padStart(2, '0');
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

// O relatorio da linha do tempo, com as duracoes pedidas (corre a mesma conta que o Remotion).
function report(voice) {
  const out = execFileSync(process.execPath, [join(HERE, 'timeline-report.mjs')], {
    cwd: VIDEO, env: { ...process.env, SAME_NIGHT_VOICE: JSON.stringify(voice), NODE_NO_WARNINGS: '1' }, encoding: 'utf8',
  });
  return JSON.parse(out);
}

// Duracao de um ficheiro de audio (s) e o trecho com som (sem os silencios das pontas).
function probe(file) {
  const total = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());
  return { total, log: detect(file, '-38dB', 0.25) };
}
// O silencedetect do ffmpeg escreve no stderr.
function detect(file, noise, d) {
  return spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-af', `silencedetect=noise=${noise}:d=${d}`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
}
// v21: quantos ms a gravacao B (a limpa) esta atrasada em relacao a A (a original), medido com uma correlacao cruzada
// num trecho com fala (de `from` a `to`, em s). Le as duas a 16 kHz e procura o melhor desvio entre -60 e +60 ms.
function lagMs(fileA, fileB, from, to) {
  const SR = 16000, MAX = Math.round(0.06 * SR);
  const pcm = (f) => {
    const buf = execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'quiet', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
    return new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
  };
  const a = pcm(fileA), b = pcm(fileB);
  const s0 = Math.max(MAX, Math.round(from * SR)), s1 = Math.min(Math.round(to * SR), a.length - MAX, b.length - MAX);
  let best = -Infinity, bestLag = 0;
  for (let lag = -MAX; lag <= MAX; lag++) {
    let s = 0;
    for (let i = s0; i < s1; i++) s += a[i] * b[i + lag];
    if (s > best) { best = s; bestLag = lag; }
  }
  return (bestLag / SR) * 1000;
}
function silences(log) {
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]);
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  return starts.map((s, i) => [s, ends[i] ?? Infinity]);
}
// v22: o trecho onde o afftdn aprende o ruido da sala: o maior silencio (abaixo de -40 dB, >= 0.5 s) que nao toca em
// nenhuma frase, sem 0.15 s em cada ponta (respiracoes) e com 2 s no maximo. null = nao ha nenhum com >= 0.4 s.
// v24: uma frase do mapa pode trazer "noise": [inicio, fim] = um trecho de som da sala ja verificado (sem estalidos nem
// respiracoes; >= 0.15 s). Com uma gravacao por frase, o silencio antes da fala e curto e tem estalidos, e a procura
// automatica falhava em 12 das 27 tomas da serie 2 (ficavam com o limiar fixo, sem perfil do ruido).
function noiseWindow(file, cuts, total) {
  const given = Object.values(cuts).find((c) => c.noise)?.noise;
  if (given) {
    if (!(given[0] >= 0 && given[1] <= total && given[1] - given[0] >= 0.15)) throw new Error(`"noise" ${given} invalido (tem de ter >= 0.15 s, dentro da gravacao)`);
    // v24 (12/12, medido pelos revisores da serie 3): o afftdn aprende o perfil na janela e SO o aplica DEPOIS dela (uma passagem,
    // por ordem do tempo). Uma janela depois do inicio da fala deixa essa fala so com o limiar fixo (a frase 23 da serie 2 ficou assim).
    const first = Math.min(...Object.values(cuts).map((c) => c.from));
    if (given[0] > first) console.log(`  AVISO: a janela do ruido (${given[0]}-${given[1]} s) comeca depois do inicio da fala (${first} s): o perfil so vale a partir de ${given[1]} s; escolher uma janela ANTES da fala`);
    return given;
  }
  const busy = Object.values(cuts).map((c) => [c.from - 0.3, c.to + 0.3]);
  let best = null;
  // com o highpass, como na limpeza: sem ele, o ronco grave da sala passa os -40 dB e quase nada conta como silencio
  const log = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-af', 'highpass=f=80,silencedetect=noise=-40dB:d=0.5', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  for (const [a0, b0] of silences(log)) {
    let a = a0 + 0.15, b = Math.min(b0 - 0.15, total - 0.15);
    for (const [x, y] of busy) if (a < y && b > x) { if (x > a) b = Math.min(b, x); else a = Math.max(a, y); } // encurta, nao deita fora
    b = Math.min(b, a + 2);
    if (b - a < 0.4) continue;
    if (!best || b - a > best[1] - best[0]) best = [a, b];
  }
  return best;
}
// Trechos com som = o complemento dos silencios.
function voiced(total, sil) {
  const segs = [];
  let t = 0;
  for (const [a, b] of sil) { if (a > t + 0.02) segs.push([t, a]); t = b; }
  if (t < total - 0.02) segs.push([t, total]);
  return segs;
}

function writeTiming(timing) {
  const body = `// GERADO por scripts/fit-voice.mjs (nao editar a mao: corre o script outra vez).
// A duracao de cada frase (segundos de VOZ, sem os silencios de antes e depois) e, se existir,
// o ficheiro de audio em public/voice/. Sem entrada para uma frase = palavras / ritmo de referencia.
//   source: "reference" (ainda nao ha voz: ritmo calmo de 2.1 palavras/s), "synthetic" (teste) ou "voice".
//   cues: momentos medidos a mao na gravacao (segundos depois do inicio da frase), por nome de CUE.
//   squeeze: (v10) true = o fit-voice correu com --squeeze (as pausas protegidas podem descer ate aos minimos do v9).
//   words: (v24) onde comeca cada expressao-momento em cada line-NN.wav (segundos desde o inicio do ficheiro; public/voice/words.json).
export type VoiceTiming = {
  source: "reference" | "synthetic" | "voice";
  pace: number | null;
  note: string;
  lines: Record<string, { dur: number; file?: string }>;
  cues: Record<string, number>;
  squeeze?: boolean;
  words?: Record<string, Record<string, number>>;
};

export const VOICE: VoiceTiming = ${JSON.stringify(timing, null, 2)};
`;
  writeFileSync(TIMING_FILE, body);
  console.log(`\nEscrito ${TIMING_FILE}`);
}

function printReport(r, label) {
  console.log(`\n=== ${label}${r.elastic?.squeeze ? ' (--squeeze)' : ''} ===`);
  console.log(`Total: ${mmss(r.totalSec)} (${r.totalSec.toFixed(1)} s, ${r.words} palavras ditas). Limite 3:00: ${r.totalSec <= LIMIT ? `cabe (folga ${(LIMIT - r.totalSec).toFixed(1)} s)` : `NAO CABE: passa ${(r.totalSec - LIMIT).toFixed(1)} s`}`);
  // v11 (E3/E4): o cartao final sozinho e o tempo da regra de leitura (o titulo e a linha de chamada), nunca menos de holdMin
  console.log(`Cartao final sozinho depois da frase 29: ${r.endHold.toFixed(2)} s (v11: o tempo da regra de leitura do cartao, minimo ${r.end.holdMin} s; protegido, nem o --squeeze o encurta)`);
  // v11 (E4): as pausas que a regra de leitura fez crescer (o tempo de ler os graficos, os cartoes, o triptico e o terminal)
  if (r.elastic?.reading?.length) console.log(`Regra de leitura (v11, E4): ${r.elastic.reading.map((c) => `antes da ${c.n} ${c.from.toFixed(2)} -> ${c.to.toFixed(2)} s`).join('; ')}`);
  if (r.reading?.length) {
    console.log('Leitura dos ecras (1.5 s + 1 s por cada 3 palavras/numeros, >= 3 s, numero grande >= 2.5 s depois de dito):');
    for (const x of r.reading) console.log(`  ${x.id.padEnd(5)} W=${String(x.words).padStart(2)}  precisa ${(x.need - x.t1).toFixed(2)} s, tem ${(x.exit - x.t1).toFixed(2)} s: ${x.slack >= -1e-3 ? 'PASSA' : 'FALHA'} (${x.what})`);
  }
  // v13 (E5): os respiros elasticos (src/narration.ts, BREATH_*): do minimo E4 ao ideal E5, enchem ate BREATH_FILL (2:55 com a voz simulada,
  // 2:58 com a voz gravada) por etapas; numa voz mais lenta encolhem pela ordem inversa (os momentos-chave por ultimo)
  if (r.elastic?.fill) {
    const F = r.elastic.fill, T = F.tiers;
    const pct = (t) => (T[t].extra > 1e-9 ? `${Math.round((100 * T[t].given) / T[t].extra)}%` : '-');
    console.log(`Respiros (v13, E5): o minimo E4 da ${mmss(F.minTotal)}, o ideal E5 inteiro daria ${mmss(F.idealTotal)}; enchem ate ${mmss(F.limit)}: ${F.used.toFixed(2)} s (momentos-chave ${pct('key')}, planos do jogo ${pct('game')}, outros ecras ${pct('read')} do respiro E5).`);
    const short = r.elastic.breaths.filter((b) => b.ideal - b.final > 0.05).map((b) => `${b.shot} ${(b.ideal - b.final).toFixed(2)} s`);
    if (short.length) console.log(`  Falta para o ideal E5: ${short.join(', ')}.`);
    // v14 (E5, Ronda 10): as etapas (os pisos antes dos ideais) e a imagem que fica depois de cada frase (antes do corte)
    if (F.stages?.length) console.log(`  Etapas (v14; v15: o S09 na 2 e a 3 partida, primeiro o S14 e o S27): ${F.stages.map((s, i) => `${i + 1}. ${s.why} ${s.want > 1e-6 ? `${Math.round((100 * s.given) / s.want)}%` : '-'}`).join('; ')}.`);
    const imgs = r.elastic.breaths.filter((b) => b.image !== null).map((b) => `${b.shot} ${b.image.toFixed(2)} s`);
    if (imgs.length) console.log(`  Imagem depois da frase (antes do corte): ${imgs.join(', ')}.`);
    // v15: numa voz lenta, as pausas minimas que desceram ate ao que a toma gravada da (src/narration.ts, TAKE_FLOOR)
    if (r.elastic.takeCut?.length) console.log(`  A toma gravada nao chega para a pausa minima (voz lenta): ${r.elastic.takeCut.map((c) => `antes da ${c.n} ${c.from.toFixed(2)} -> ${c.to.toFixed(2)} s`).join('; ')}.`);
  }
  // v10 (R3): os niveis das pausas elasticas (src/narration.ts): 0 = as respiracoes das viragens, 1 = o cartao final,
  // 2 = as pausas especiais ate ao minimo protegido, 3 = as pausas de 0.3 s dentro das cenas, 4 = --squeeze
  const el = r.elastic;
  const NAMES = { 0: 'nivel 0 (as respiracoes das viragens)', 1: 'nivel 1 (o cartao final)', 2: 'nivel 2 (as pausas especiais, ate ao minimo protegido)', 3: 'nivel 3 (as pausas de 0.3 s dentro das cenas)', 4: '--squeeze (os minimos do v9)' };
  if (el && el.level >= 0) {
    console.log(`Pausas elasticas: ate ao ${NAMES[el.level]}: ${el.cut.toFixed(2)} s tirados as pausas entre frases${el.left > 0 ? ` (e mesmo assim o filme fica ${el.left.toFixed(1)} s acima de ${mmss(r.end.limit)})` : ''}.`);
    if (el.changed.length) console.log(`  ${el.changed.map((c) => `antes da ${c.n}: ${c.from.toFixed(2)} -> ${c.to.toFixed(2)} s`).join('; ')}`);
  } else console.log('Pausas elasticas: nada encolheu (as pausas entre frases e o cartao final sao as do guiao).');
  if (el && !el.squeeze) {
    const prot = Object.entries(el.protected).map(([n, m]) => `${n} >= ${(+m).toFixed(2)}`).join(', ');
    console.log(`  Minimos protegidos (sem --squeeze; v11: com a regra de leitura): antes da ${prot}; cartao final >= ${r.endHold.toFixed(2)} s.`);
  }
  const slow = r.lines.filter((l) => l.dur > l.ref * 1.25);
  if (slow.length) console.log(`Frases muito mais lentas do que o ritmo de referencia: ${slow.map((l) => `${l.n} (${l.dur.toFixed(1)} s, ref ${l.ref.toFixed(1)} s)`).join(', ')}`);
  let bad = 0;
  console.log('Planos de cinema (o clip gravado chega?):');
  for (const s of r.shots) {
    if (!s.cinema) continue;
    const c = s.cinema;
    if (c.missing) { console.log(`  ${s.id}: falta o clip public/cinema/${c.file}.mp4`); bad++; continue; }
    let state = 'cabe';
    if (c.short > 0) { state = `NAO CABE: faltam ${(c.short / 30).toFixed(2)} s (regravar com handles maiores, ou encurtar a pausa/ cortar palavras nesta parte)`; bad++; }
    else if (c.startK !== null && c.startK !== undefined && c.startK < 0) state = `cabe; comeca ${(-c.startK / 30).toFixed(2)} s antes no clip, de proposito (v10, N1: a respiracao antes da frase 11, dentro do handle de antes de ${(c.pre / 30).toFixed(1)} s)${c.usesPostSec > 0 ? `; usa ${c.usesPostSec.toFixed(2)} s do handle do fim, de ${(c.post / 30).toFixed(1)} s` : ''}`;
    else if (c.usesPreSec > 0.5 && s.id !== 'S10') state = `cabe, mas comeca ${c.usesPreSec.toFixed(2)} s mais cedo no clip (handle de antes): ver se a imagem ainda bate com a frase`;
    else if (c.usesPostSec > 0) state = `cabe (usa ${c.usesPostSec.toFixed(2)} s do handle do fim, de ${(c.post / 30).toFixed(1)} s)`;
    // v14 (S1): o som do jogo desce por cima do plano seguinte (a cauda): soma-se ao handle usado
    const snd = c.soundShort > 0 ? `; AVISO (S1): o som do jogo acaba ${c.soundShort} fotograma(s) antes do fim da cauda de ${c.soundTail} (o handle usado + a cauda passa do gravado): a descida faz-se mais cedo, dentro do plano` : '';
    console.log(`  ${s.id.padEnd(5)} ${s.seconds.toFixed(2).padStart(5)} s (gravado ${c.recordedSec.toFixed(2)} s + ${(c.post / 30).toFixed(1)} s): ${state}${snd}`);
  }
  // v5: a cama de vento e a musica tem de cobrir o filme inteiro
  for (const [f, how] of [['public/sound/bed.wav', 'node scripts/game-sound.mjs bed'], ['public/sound/score.wav', 'node scripts/score.mjs']]) {
    const file = join(VIDEO, f);
    if (!existsSync(file)) { console.log(`AVISO: falta ${f} (${how})`); continue; }
    const d = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());
    if (d < r.totalSec + 0.4 && f.includes('bed')) console.log(`AVISO: ${f} tem ${d.toFixed(1)} s e o filme ${r.totalSec.toFixed(1)} s: correr ${how}`);
  }
  const graphics = r.shots.filter((s) => !s.cinema).map((s) => `${s.id} ${s.seconds.toFixed(1)} s`);
  console.log(`Graficos e cartoes (esticam a vontade): ${graphics.join(', ')}`);
  if (r.totalSec > LIMIT) bad++;
  return bad;
}

// v10 (R3): o filme NAO cabe com as respiracoes protegidas (ou nem com --squeeze). O script para e mostra as opcoes, com o
// tempo que cada uma poupa NESTA gravacao. Nunca corta palavras sozinho: tirar uma frase e uma decisao do estudante.
function printOptions(voice, r) {
  const voiceSec = r.lines.reduce((s, l) => s + l.dur, 0);
  const pace = r.words / voiceSec;
  const over = r.totalSec - LIMIT;
  console.log(`\nNAO CABE com as respiracoes protegidas${voice.squeeze ? ' (nem com --squeeze)' : ''}: faltam ${over.toFixed(1)} s (a voz tem ${pace.toFixed(2)} palavras ditas/s). src/data/voiceTiming.ts NAO foi escrito.`);
  console.log('O que fazer (escolhe tu; o script nunca corta palavras sozinho):');
  // (1) a partir de que ritmo cabe: as mesmas frases, todas um pouco mais curtas (pesquisa binaria no fator k <= 1)
  const scaled = (k) => (Object.keys(voice.lines).length
    ? { ...voice, lines: Object.fromEntries(Object.entries(voice.lines).map(([n, l]) => [n, { ...l, dur: l.dur * k }])) }
    : { ...voice, pace: (voice.pace ?? 2.1) / k, lines: {} });
  let lo = 0.8, hi = 1.0;
  if (report(scaled(lo)).totalSec > LIMIT) lo = null;
  else for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (report(scaled(mid)).totalSec <= LIMIT) lo = mid; else hi = mid; }
  if (lo) {
    const need = pace / lo;
    console.log(`  1. ler um pouco mais depressa: cabe a partir de ~${(Math.ceil(need * 100) / 100).toFixed(2)} palavras ditas/s (as frases ${((1 - lo) * 100).toFixed(1)}% mais curtas: ~${(voiceSec * (1 - lo)).toFixed(1)} s de voz a menos), calmo, como a falar com um amigo, e gravar outra vez;`);
  } else console.log('  1. ler mais depressa (mais de 20% mais depressa: falar com o estudante) e gravar outra vez;');
  console.log('  2. gravar outra vez so as frases mais lentas (ver a lista "Frases muito mais lentas" acima);');
  let n = 3;
  if (!voice.squeeze) {
    const rs = report({ ...voice, squeeze: true });
    const saved = r.totalSec - rs.totalSec;
    const lost = rs.elastic.changed.filter((c) => [3, 11, 20].includes(c.n)).map((c) => `antes da ${c.n} ${c.to.toFixed(2)} s`).join(', ');
    console.log(`  ${n++}. --squeeze (sem cortar palavras; decide o coordenador): poupa ${saved.toFixed(1)} s${rs.totalSec <= LIMIT ? ` e chega (o filme fica com ${mmss(rs.totalSec)})` : ` e NAO chega (ainda faltam ${(rs.totalSec - LIMIT).toFixed(1)} s)`}. Perde-se: as respiracoes das viragens (${lost || 'ja no minimo'}) e as pausas de 0.3 s dentro das cenas (0.22 s); o tempo de leitura dos ecras NAO encolhe. Correr outra vez com --squeeze;`);
    // v11 (E4): antes de tirar uma frase, menos palavras nos ecras (nunca menos tempo de leitura)
    console.log(`  ${n++}. menos palavras nos ecras que nao sao o jogo (v11, E4: primeiro isto, nunca o tempo de leitura): por exemplo a legenda das cores do S23b ou o rotulo do S16; cada 3 palavras a menos num ecra que esteja no minimo poupam ~1 s;`);
  }
  // (4, 5) as frases que podem sair, com o tempo que cada uma poupa nesta gravacao (a frase e a pausa que sai com ela)
  const L = (k) => r.lines.find((l) => l.n === k);
  const cutOption = (saved, parts) => {
    const left = over - saved;
    const after = r.totalSec - saved;
    const back = after > r.end.limit ? 'mesmo no limite: as pausas continuam no minimo' : 'as pausas que encolheram voltam ate onde couber';
    return `poupa ${saved.toFixed(1)} s (${parts})${left <= 0 ? `: sozinha chega (o filme fica com ~${mmss(after)}; ${back})` : `: sozinha NAO chega (ainda faltam ${left.toFixed(1)} s)`}`;
  };
  // v15 (E6): sai a sugestao "tirar a frase 5" (o estudante tirou a 6 e decidiu que nao sai mais nenhuma). Fica so a 28, que e opcional.
  const l28 = L(28), l29 = L(29);
  console.log(`  ${n++}. tirar a frase 28 ("I'm 16, from Portugal. I designed Same Night."), que e opcional: ${cutOption(l28.dur + l29.pause, `a frase ${l28.dur.toFixed(1)} s e o respirar antes do convite ${l29.pause.toFixed(1)} s; o S27 parado e o silencio da aldeia intacta ficam, antes da 29`)}. So com a aprovacao do estudante.`);
}

// ---------------------------------------------------------------------------------------------
// v15 (E6): os numeros das frases que se gravam (v17, E9: 1-5, 7-24 e 26-29), da mesma conta do filme (src/narration.ts, LINES). Nunca "de 1 a 29".
const LINE_NUMS = report({ pace: 2.1 }).lines.map((l) => l.n);
const lineCount = LINE_NUMS.length;
let timing = null;
let label = '';

if (flag('reference')) {
  timing = { source: 'reference', pace: null, note: 'Sem voz: cada frase dura palavras ditas / 2.1 (o ritmo de referencia de src/narration.ts).', lines: {}, cues: {} };
  label = 'ritmo de referencia (2.1 palavras/s)';
} else if (opt('synthetic')) {
  const pace = Number(opt('synthetic'));
  timing = { source: 'synthetic', pace, note: `Teste sem audio: todas as frases a ${pace} palavras ditas por segundo.`, lines: {}, cues: {} };
  label = `sintetico a ${pace} palavras/s`;
} else if (flag('files')) {
  const lines = {};
  const missing = [];
  for (const n of LINE_NUMS) {
    const f = join(VOICE_DIR, `line-${pad(n)}.wav`);
    if (!existsSync(f)) { missing.push(n); continue; }
    const { total, log } = probe(f);
    const seg = voiced(total, silences(log));
    const dur = seg.length ? seg[seg.length - 1][1] - seg[0][0] : total;
    if (seg.length && seg[0][0] > 0.12) console.log(`  aviso: line-${pad(n)}.wav comeca com ${seg[0][0].toFixed(2)} s de silencio (cortar: a voz deve comecar logo)`);
    lines[n] = { dur: +dur.toFixed(3), file: `voice/line-${pad(n)}.wav` };
  }
  if (missing.length) console.log(`Sem ficheiro (fica o ritmo de referencia): frases ${missing.join(', ')}${missing.includes(28) ? ' (a 28 e opcional: sem ela, ver o README)' : ''}`);
  // v24 (11/12): public/voice/words.json = onde COMECA cada expressao usada como momento (cues, cortes, legendas), medido em cada
  // line-NN.wav (segundos desde o inicio do ficheiro): {"5": {"official map": 2.31}, ...}; "frase#2" = a 2.a ocorrencia. Sem ele,
  // src/narration.ts estima pelas silabas. Chaves que comecam por "_" sao notas.
  const wordsFile = join(VOICE_DIR, 'words.json');
  let words;
  if (existsSync(wordsFile)) {
    words = {};
    for (const [n, m] of Object.entries(JSON.parse(readFileSync(wordsFile, 'utf8')))) {
      if (n.startsWith('_')) continue;
      if (!lines[n]) { console.log(`  aviso: words.json tem a frase ${n}, mas nao ha line-${pad(n)}.wav (ignorada)`); continue; }
      words[n] = {};
      for (const [k, t] of Object.entries(m)) {
        if (k.startsWith('_')) continue;
        if (!(t >= 0 && t < lines[n].dur + 0.2)) throw new Error(`words.json: frase ${n}, "${k}" = ${t} s fora da frase (0 a ${lines[n].dur} s)`);
        words[n][k] = t;
      }
    }
    console.log(`Momentos medidos (words.json): ${Object.values(words).reduce((s, m) => s + Object.keys(m).length, 0)} expressoes em ${Object.keys(words).length} frases`);
  }
  timing = { source: 'voice', pace: null, note: `Medido em public/voice/line-NN.wav (${Object.keys(lines).length} frases).`, lines, cues: {}, ...(words ? { words } : {}) };
  label = 'voz gravada (public/voice/line-NN.wav)';
} else if (opt('rehearsal')) {
  const file = opt('rehearsal');
  const { total, log } = probe(file);
  // silencios >= 0.6 s separam os pedacos (dentro de uma frase as pausas sao mais curtas)
  const sil = silences(detect(file, '-35dB', 0.6));
  void log;
  const segs = voiced(total, sil).filter(([a, b]) => b - a > 0.15);
  const mapFile = opt('map');
  let cuts;
  if (mapFile) {
    cuts = JSON.parse(readFileSync(mapFile, 'utf8')).lines;
    if (!cuts) throw new Error(`o mapa ${mapFile} nao tem "lines" (ver o exemplo no cabecalho deste script)`);
  } else {
    // Palpite: um pedaco curto (< 1.0 s) e o numero dito; o pedaco a seguir e a frase. Se a frase for muito
    // mais curta do que o esperado (< 45%), e um engano: a frase seguinte com o mesmo numero substitui-a.
    // v15 (E6): os pedacos vao para LINE_NUMS por ordem (v17, E9: 1-5, 7-24 e 26-29): o idx-esimo pedaco e a frase LINE_NUMS[idx] (antes era "n = 1, 2, 3...",
    // e sem a 6 a frase 7 ia parar a 6 e tudo ficava trocado).
    const words = report({ pace: 2.1 }).lines.map((l) => l.words);
    cuts = {};
    let idx = 0;
    for (let i = 0; i < segs.length && idx < lineCount; i++) {
      const [a, b] = segs[i];
      if (b - a < 1.0 && segs[i + 1]) {
        const [c, d] = segs[i + 1];
        const n = LINE_NUMS[idx];
        const expected = words[idx] / 2.1;
        cuts[n] = { from: +c.toFixed(3), to: +d.toFixed(3), dur: +(d - c).toFixed(3), numberAt: +a.toFixed(2), guess: true };
        if (d - c >= 0.45 * expected) idx++;
        i++;
      }
    }
    const outFile = join(VOICE_DIR, 'voice-rehearsal-cuts.json');
    mkdirSync(VOICE_DIR, { recursive: true });
    writeFileSync(outFile, JSON.stringify({ source: file, note: 'Palpite automatico: confirma cada frase (ouve os tempos from/to) e corrige antes de --export.', segments: segs, lines: cuts }, null, 1));
    console.log(`Proposta de cortes em ${outFile} (${Object.keys(cuts).length} frases encontradas de ${lineCount}: ${LINE_NUMS[0]}-${LINE_NUMS.at(-1)}, sem a 6 nem a 25; ${segs.length} pedacos de som).`);
  }
  if (flag('export')) {
    mkdirSync(VOICE_DIR, { recursive: true });
    // 1. A GRAVACAO INTEIRA, antes de cortar (so filtros do ffmpeg: nada descarregado nem gerado por IA):
    //    highpass (tira o ronco grave), afftdn (reduz o chiado; v22: com o perfil do ruido da sala) e loudnorm em 2 passagens: a 1.a so mede
    //    (print_format=json) e a 2.a aplica um ganho FIXO (linear=true) para -16 LUFS e true peak <= -1.5 dBTP.
    //    Os picos da fala sao altos: se o ganho que falta os levasse acima de -1.5 dBTP, o loudnorm desistia do
    //    ganho fixo e passava a "dynamic" (sobe o fundo entre as frases: foi o que o teste sintetico mostrou).
    //    Por isso, antes do loudnorm: um ganho em dB e um limitador de picos a -3 dBFS (so apara os picos). O ganho
    //    acerta-se em ate 4 medicoes (o limitador baixa um pouco a loudness), ate a fala ficar perto de -16 LUFS;
    //    assim o loudnorm da 2.a passagem so precisa de um ganho fixo pequeno e fica em "linear".
    //    v7 (R6): entre o ganho e o limitador, o compressor suave e o de-esser (COMP, abaixo).
    // v22: o afftdn APRENDE o ruido da sala num trecho sem fala (o maior silencio fora das frases, ate 2 s) e so tira
    // esse ruido. Antes era afftdn=nf=-25: um limiar fixo de -25 dB, muito acima do ruido real (~-53 dB), que tirava
    // tambem a parte fraca e aguda da voz (3-6 dB a 3 kHz em algumas tomas e ~10 dB acima de 8 kHz: a voz ficava
    // abafada). Medido a 07/12 em 6 tomas do estudante: com o perfil, os agudos ficam como na gravacao original e o
    // ruido nas pausas fica parecido (-51 dB, antes -55 dB).
    const total = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());
    const nw = noiseWindow(file, cuts, total);
    const NR = nw ? `asendcmd=c='${nw[0].toFixed(2)} afftdn sn start; ${nw[1].toFixed(2)} afftdn sn stop',afftdn=nf=-50` : 'afftdn=nf=-50';
    console.log(nw ? `  Ruido da sala aprendido entre ${nw[0].toFixed(2)} e ${nw[1].toFixed(2)} s` : '  AVISO: nao ha 0.4 s de silencio fora das frases; o afftdn fica com o limiar fixo de -50 dB (sem perfil do ruido)');
    // v23: os ESTALOS (um sopro na grelha do microfone, como o da frase 11 entre o "s" e o "g" de "cigarette"). Cada
    // frase do mapa pode ter "pops": [[inicio, fim], ...] em segundos da gravacao (encontrados a ouvir ou a medir os graves).
    // So nesses trechos, os graves (abaixo de 300 Hz) descem 20 dB, com rampas de 12 ms. Os graves separam-se com o
    // acrossover (as duas bandas somadas dao o som de volta, sem buracos) e voltam a juntar-se com o aeval; fora dos
    // trechos so muda a fase dos graves, que nao se ouve (o alinhamento medido passa de 0 para ~1.4 ms, dentro do "ok").
    // Medido a 07/12 na frase 11 (measure-voice.py): o estalo desce ~14 dB abaixo de 120 Hz e ~6 dB entre 120 e 400 Hz
    // (relativo a fala, contra a v22); o "g" (400 Hz-2 kHz) fica. A 1.a versao da v23 punha dois highpass de 70 Hz na
    // toma inteira: so tiravam a parte abaixo de 70 Hz, que quase nao se ouve (ponderado A, o estalo descia 0.4 dB).
    const pops = Object.values(cuts).flatMap((c) => c.pops ?? []);
    const ramp = (a, b) => `clip(min((t-${a})/0.012\\,(${b}-t)/0.012)\\,0\\,1)`;
    const POP = pops.length
      ? `acrossover=split=300:order=4th[lo][hi];[lo][hi]amerge=inputs=2,aeval=exprs='val(0)*(1-0.9*min(1\\,${pops.map(([a, b]) => ramp(a, b)).join('+')}))+val(1)':channel_layout=mono,`
      : '';
    if (pops.length) console.log(`  Estalos a corrigir (graves -20 dB): ${pops.map(([a, b]) => `${a}-${b} s`).join(', ')}`);
    const PRE = `${POP}highpass=f=80,${NR}`;
    // v7 (R6): um COMPRESSOR suave e um DE-ESSER (filtros do proprio ffmpeg), DEPOIS do ganho e antes do limitador: o
    // limiar e relativo a fala ja no nivel certo (e nao ao nivel desconhecido da gravacao). Quem le em voz alta costuma
    // descer 8-10 dB ate ao fim da frase; o compressor baixa 3-6 dB as palavras fortes e quase nada as fracas, por isso o
    // fim das frases nao cai para perto da musica. O loudnorm continua "linear" (ganho fixo; nunca o modo dynamic).
    // Medido com uma voz simulada que desce 9 dB por frase: review-v7/som/voz-dinamica.txt.
    // O limiar (-13 dB) foi afinado com essa voz: com a fala ja a ~-16 LUFS, as palavras fortes (o 1.o terco de cada frase)
    // levam ~3.8 dB de reducao e as fracas (o ultimo terco) ~1 dB; com -24 dB (o ponto de partida) a reducao era de 10 dB
    // nas fortes e 6 dB nas fracas, e o ciclo do ganho subia o ganho 16 dB para compensar (o fundo da sala subia com ele).
    // Por isso o ganho acerta-se em DOIS passos: (1) o ganho antes do compressor, como no v5 (sem compressor), para o
    // compressor ver sempre a fala ao mesmo nivel; (2) um ganho DEPOIS do compressor (o "makeup", ~1-2 dB) para voltar a
    // ~-16.3 LUFS antes do loudnorm.
    // v23: o deesser=i=0.4 fica. Sozinho nao chega: com o compressor, que baixa as vogais, os "s" da v22 ficavam ~1.3 dB
    // mais fortes do que na gravacao original (5-6.3 kHz, medido a 07/12). Testado sem ele: os "s" ficavam ~1.5 dB mais
    // fortes do que com ele. O DESS (abaixo) trabalha por cima dele.
    const COMP = 'acompressor=threshold=-13dB:ratio=2.5:attack=8:release=120:knee=4:makeup=1,deesser=i=0.4';
    const LN = 'loudnorm=I=-16:TP=-1.5:LRA=11';
    const measure = (chain) => {
      const log = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-af', `${chain},${LN}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr;
      return JSON.parse(log.slice(log.lastIndexOf('{'), log.lastIndexOf('}') + 1));
    };
    const m0 = measure(PRE);
    // v21: latency=1 = o limitador compensa o seu proprio atraso (os 5 ms do "attack", em que olha em frente).
    const LIMITER = 'alimiter=limit=0.708:attack=5:release=60:level=false:latency=1';
    // v21: o afftdn atrasa o som 25 ms (a janela da FFT; igual a 44.1 e a 48 kHz) e nao tem opcao para o compensar:
    // o atrim no fim da limpeza tira esses 25 ms. Os cortes (from/to) sao medidos na gravacao ORIGINAL, por isso a limpa
    // tem de ficar alinhada com ela. Medido a 04/12 com um tom de teste e com 5 gravacoes do estudante (correlacao
    // cruzada): antes, a voz limpa vinha 30 ms atrasada e o fade de saida comia ~20 ms do fim de cada frase.
    const AFFTDN_DELAY = 0.025;
    const ALIGN = `atrim=start=${AFFTDN_DELAY},asetpts=PTS-STARTPTS`;
    // (1) o ganho antes do compressor (sem compressor, como no v5)
    let gain = -16.3 - Number(m0.input_i);
    const preChain = (g) => `${PRE},volume=${g.toFixed(2)}dB,${LIMITER}`;
    let m = measure(preChain(gain));
    for (let i = 0; i < 3 && Math.abs(Number(m.input_i) + 16.3) > 0.3; i++) {
      gain += -16.3 - Number(m.input_i);
      m = measure(preChain(gain));
    }
    // (2) o compressor e o de-esser, e o ganho depois deles (makeup) para voltar a ~-16.3 LUFS
    let makeup = 0;
    // v22: um EXPANSOR suave (agate) depois do makeup: abaixo de -30 dBFS (o ruido da sala e as respiracoes, com a fala
    // ja a ~-16 LUFS) baixa 4 vezes o que falta ate ao limiar, no maximo 15 dB. A fala e as caudas das palavras nao
    // mudam (medido a 07/12 em 5 tomas: a loudness de cada frase igual; a cauda de "Lisbon" igual ate cair abaixo de
    // -44 dB; o ruido nas pausas de -44/-51 para -48/-59 dB). Faz falta porque o afftdn com perfil ja nao esmaga o
    // ruido como o nf=-25 fazia. (-35 dBFS foi testado primeiro: quase nao mexia nas respiracoes depois das frases.)
    const GATE = 'agate=threshold=0.0316:ratio=4:range=0.178:attack=3:release=200:knee=1:detection=peak';
    // v23: os "s" e o tom, DEPOIS do makeup (a fala ja esta a ~-16 LUFS, por isso o limiar vale sempre o mesmo):
    //  - DESS: um EQ dinamico que corta a volta dos 6 kHz quando ha "s". Ouve a banda dos 5.8 kHz e corta quando ela
    //    passa de 0.02 (~-34 dBFS de pico). ATENCAO, no adynamicequalizer do ffmpeg 9 (medido com tons de teste a 07/12):
    //    o limiar e uma amplitude linear (1 = o maximo), e nao dB; o corte e ~2 x ratio dB por cada dB acima do limiar, ate
    //    2 x range dB (aqui: 1 dB por dB, ate 3 dB); e os tempos estao trocados: o "release" comanda a ENTRADA do corte e o
    //    "attack" a saida. Com 1 e 1 o corte entra e sai depressa, so durante o "s". (A 1.a versao da v23, ratio=1:range=8
    //    com release=60, cortava ate 16 dB e tarde: o maximo caia na VOGAL a seguir a cada "s", -8.5 dB.)
    //    Medido a 07/12 nas 13 frases, contra a cadeia sem DESS: os "s" -2.4 dB no inicio e -2.6 no fim; as vogais logo a
    //    seguir 0.0 dB; os agudos das vogais -0.3 dB (5-7 kHz e 7-9 kHz). Contra a gravacao original (measure-voice.py): a
    //    zona dos "s" fica ~1 dB abaixo dela (a v22 estava 1.0-1.2 dB acima) e os agudos das vogais ficam iguais. range=3
    //    (ate 6 dB) tambem foi medido: deixava os "s" 2.4-2.8 dB abaixo da original, mais do que o preciso.
    //  - EQ: +2 dB largos a volta de 1.1 kHz. A voz gravada (no telemovel, neste quarto) ja tem menos 0.8-1.6 kHz do que
    //    a curva de referencia da fala (ANSI S3.5): nao e um defeito da limpeza, e uma caracteristica da voz e da sala.
    //    A v22 cavava-o mais um pouco; estes +2 dB repoem-no (fica perto da gravacao original) sem soar anasalado.
    // Regua das medicoes: scripts/measure-voice.py (compara pastas de line-NN.wav; precisa de Python com numpy).
    const DESS = 'adynamicequalizer=dfrequency=5800:dqfactor=1.5:tfrequency=6000:tqfactor=2:mode=cutabove:threshold=0.02:ratio=0.5:range=1.5:attack=1:release=1';
    const EQ = 'equalizer=f=1100:t=q:w=1:g=2';
    const limChain = (g2) => `${PRE},volume=${gain.toFixed(2)}dB,${COMP},volume=${g2.toFixed(2)}dB,${DESS},${EQ},${GATE},${LIMITER}`;
    m = measure(limChain(makeup));
    for (let i = 0; i < 4 && Math.abs(Number(m.input_i) + 16.3) > 0.3; i++) {
      makeup += -16.3 - Number(m.input_i);
      m = measure(limChain(makeup)); // a 1.a passagem do loudnorm (so mede), ja com o compressor e o limitador
    }
    const LIM = limChain(makeup);
    // o loudnorm "linear" so e possivel se o ganho que falta nao levar os picos acima de -1.5 dBTP; se nao for
    // (uma gravacao com picos muito altos), fica o ganho fixo + o limitador (nunca o modo "dynamic")
    // v23: o loudnorm tambem so fica "linear" se a variacao de loudness medida (LRA) couber no alvo. Numa toma com uma
    // respiracao ou um ruido forte (a p215 mediu 23 LU, acima dos 11 do alvo) ele passava em silencio a "dynamic". No
    // modo linear o alvo de LRA nao muda o som (so conta para esta escolha), por isso sobe ate a medida caber (max. 50).
    const lra = Number(m.input_lra);
    const canLinear = Number(m.input_tp) + (-16 - Number(m.input_i)) <= -1.5 && lra < 50;
    const LN2 = LN.replace('LRA=11', `LRA=${Math.min(50, Math.max(11, Math.ceil(lra) + 1))}`);
    const clean = join(VOICE_DIR, 'gravacao-limpa.wav');
    const pass2 = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-y', '-i', file, '-af',
      canLinear ? `${LIM},${LN2}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true:print_format=summary,${ALIGN}` : `${LIM},${ALIGN}`,
      '-ar', '48000', '-ac', '1', clean], { encoding: 'utf8', maxBuffer: 1 << 26 });
    if (pass2.status !== 0) throw new Error(`o ffmpeg falhou a limpar a gravacao:\n${pass2.stderr.slice(-800)}`);
    let linear = !canLinear || /Normalization Type:\s*Linear/i.test(pass2.stderr);
    // v24: numa toma curta (frase 10 da serie 2: 3.6 s, LRA medido 0 LU) o loudnorm passou a "dynamic" sozinho, mesmo
    // com todas as condicoes do modo linear cumpridas (TP e LRA dentro do alvo). Nesse caso aplica-se aqui o mesmo ganho
    // fixo que o modo linear aplicaria (alvo - loudness medida), com o volume do ffmpeg: o resultado e o do modo linear.
    if (!linear) {
      const fixed = -16 - Number(m.input_i);
      console.log(`  loudnorm: medido I=${m.input_i} TP=${m.input_tp} LRA=${m.input_lra}; passou a "dynamic" sem razao -> ganho fixo de ${fixed.toFixed(2)} dB com volume`);
      const p3 = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-y', '-i', file, '-af', `${LIM},volume=${fixed.toFixed(2)}dB,${ALIGN}`, '-ar', '48000', '-ac', '1', clean], { encoding: 'utf8', maxBuffer: 1 << 26 });
      if (p3.status !== 0) throw new Error(`o ffmpeg falhou a limpar a gravacao (ganho fixo):\n${p3.stderr.slice(-800)}`);
      linear = true;
    }
    if (!canLinear) console.log('  (picos muito altos para o loudnorm com ganho fixo: fica o ganho fixo e o limitador; ver o nivel abaixo)');
    const check = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', clean, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr;
    const sum = check.slice(check.lastIndexOf('Summary:'));
    console.log(`Gravacao inteira limpa: ${m0.input_i} LUFS -> ${/I:\s+(-?[\d.]+)/.exec(sum)?.[1]} LUFS, true peak ${/Peak:\s+(-?[\d.]+)/.exec(sum)?.[1]} dBTP (${linear ? 'ganho fixo' : 'ATENCAO: o loudnorm nao conseguiu ganho fixo (ver os niveis das frases)'}; ganho ${gain.toFixed(2)} dB antes do compressor e ${makeup.toFixed(2)} dB depois) -> ${clean}`);
    // v21: confirmar que a limpa ficou alinhada com a original (nos primeiros 4 s de fala da 1.a frase cortada)
    const first = Object.values(cuts)[0];
    if (first) {
      const lag = lagMs(file, clean, first.from, Math.min(first.to, first.from + 4));
      console.log(`  Alinhamento da gravacao limpa com a original: ${lag.toFixed(1)} ms ${Math.abs(lag) <= 2 ? '(ok)' : '-- ATENCAO: os cortes vao ficar desviados (mudou algum filtro da limpeza?)'}`);
    }
    // 2. Cortar cada frase (40 ms de margem antes e 60 ms depois) com fades curtos: 25 ms a entrada e 60 ms a saida.
    //    v7: o fade de entrada passou de 15 para 25 ms (continua dentro dos 40 ms de margem, antes da voz): com o
    //    compressor, o ganho depois dele (~2.4 dB) sobe tambem o fundo da sala, e as pontas ficavam a -60.5 dBFS.
    //    v22: a saida passou de 40 ms de margem + 30 ms de fade para 60 + 60 ms: o fade comeca no "to" (a fala fica
    //    inteira) e a respiracao que as vezes vem logo a seguir (agora menos esmagada pelo afftdn) desce sem corte seco.
    // v24 (11/12): cada frase do mapa pode ter "remove": [[inicio, fim], ...] = trechos de SILENCIO dentro da frase a
    //    tirar (uma pausa longa encurtada, um estalido de boca no meio de uma pausa), em segundos da gravacao original.
    //    As pontas de cada trecho tem de ficar no ruido da sala, nunca em cima de uma palavra (medido em cada toma).
    //    As partes juntam-se com um crossfade de 12 ms (XF_REMOVE), que tambem encurta a frase 12 ms por juncao.
    for (const [n, c] of Object.entries(cuts)) {
      const out = join(VOICE_DIR, `line-${pad(n)}.wav`);
      const from = Math.max(0, c.from - 0.04), to = c.to + 0.06;
      const rem = (c.remove ?? []).slice().sort((x, y) => x[0] - y[0]);
      for (const [a, b] of rem) if (!(a > c.from && b < c.to && b > a)) throw new Error(`frase ${n}: o trecho a tirar ${a}-${b} tem de ficar dentro da fala (${c.from}-${c.to})`);
      const parts = [];
      let t = from;
      for (const [a, b] of rem) { parts.push([t, a]); t = b; }
      parts.push([t, to]);
      const d = parts.reduce((s, [a, b]) => s + (b - a), 0) - XF_REMOVE * (parts.length - 1);
      const fades = `afade=t=in:st=0:d=0.025,afade=t=out:st=${(d - 0.06).toFixed(3)}:d=0.06`;
      if (parts.length === 1) {
        execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-ss', from.toFixed(3), '-t', d.toFixed(3), '-i', clean,
          '-af', fades, '-ar', '48000', '-ac', '1', out]);
      } else {
        const trims = parts.map(([a, b], i) => `[0]atrim=start=${a.toFixed(3)}:end=${b.toFixed(3)},asetpts=PTS-STARTPTS[p${i}]`);
        const joins = [];
        let last = '[p0]';
        for (let i = 1; i < parts.length; i++) { joins.push(`${last}[p${i}]acrossfade=d=${XF_REMOVE}:c1=tri:c2=tri[x${i}]`); last = `[x${i}]`; }
        execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-i', clean, '-filter_complex',
          [...trims, ...joins, `${last}${fades}[out]`].join(';'), '-map', '[out]', '-ar', '48000', '-ac', '1', out]);
        console.log(`  Frase ${n}: ${rem.length} trecho(s) de silencio tirado(s) (${rem.map(([a, b]) => `${a}-${b} s`).join(', ')})`);
      }
    }
    console.log(`Exportadas ${Object.keys(cuts).length} frases para ${VOICE_DIR}. A seguir: node scripts/fit-voice.mjs --files`);
  }
  const removed = (c) => (c.remove ?? []).reduce((s, [a, b]) => s + (b - a) + XF_REMOVE, 0);
  const lines = Object.fromEntries(Object.entries(cuts).map(([n, c]) => [n, { dur: c.to - c.from - removed(c) }]));
  timing = { source: 'voice', pace: null, note: `Ensaio ${file}: duracoes medidas (sem ficheiros por frase ainda).`, lines, cues: {} };
  label = `ensaio ${file}`;
} else {
  console.log('Uso: node scripts/fit-voice.mjs --synthetic 2.0 | --files | --rehearsal <gravacao> [--map <json>] [--export] | --reference   (+ --dry = so o relatorio; + --squeeze = os minimos do v9)');
  process.exit(1);
}

// v10 (R3): --squeeze vai no proprio voiceTiming.ts (src/narration.ts le-o: SQUEEZE)
if (flag('squeeze')) timing.squeeze = true;
const voice = { source: timing.source, pace: timing.pace, lines: timing.lines, cues: timing.cues, ...(timing.squeeze ? { squeeze: true } : {}), ...(timing.words ? { words: timing.words } : {}) };
const r = report(voice);
const bad = printReport(r, label);
if (r.totalSec > LIMIT) {
  printOptions(voice, r);
  console.log(`\n${bad} problema(s): ver acima.`);
  process.exit(2);
}
console.log(bad ? `\n${bad} problema(s): ver acima.` : '\nTudo cabe.');
if (!flag('dry') && !bad) {
  writeTiming(timing);
  // v5: a musica volta a encaixar nas frases novas (e baixa por baixo da voz, se houver ficheiros de voz)
  console.log('\nA musica (scripts/score.mjs) com as duracoes novas:');
  execFileSync(process.execPath, [join(HERE, 'score.mjs')], { cwd: VIDEO, stdio: 'inherit', env: { ...process.env, NODE_NO_WARNINGS: '1' } });
} else if (bad) console.log('\n(ha problemas: src/data/voiceTiming.ts e a musica nao mudaram)');
else console.log('\n(--dry: src/data/voiceTiming.ts e a musica nao mudaram)');
process.exit(bad ? 2 : 0);
