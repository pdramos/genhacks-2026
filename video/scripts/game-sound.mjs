// O SOM DO PROPRIO JOGO por baixo do video (v4).
// O jogo nao tem ficheiros de som: tudo e sintetizado em codigo (src/render/audio.js: vento, passaros,
// rugido e estalidos do fogo, sirene, cliques). O motor de cinema grava com o som desligado, mas guarda
// em cada fotograma o estado do som do jogo (sidecar: frames[].audio = fase do vento, nivel do fogo,
// ultimo som pedido). Aqui corremos o MESMO audio.js num OfflineAudioContext (o browser calcula o som
// sem tocar, mais depressa do que o tempo real) e conduzimo-lo com esse estado, fotograma a fotograma.
// Nada e descarregado nem gerado por IA: e o codigo do jogo, com o estado do jogo.
//
// Saida: public/sound/<clip>.wav (48 kHz, estereo), com o fotograma 0 = o 1.o fotograma do clip de cinema
// (k = -pre, o inicio do handle de antes), para o Remotion o cortar igual ao video; e public/sound/result.wav
// (16 s do vento leve da fase de resultado: por baixo dos cartoes do jogo S06, S15, S16, S20).
// v5: public/sound/bed.wav = a "cama" de vento: o mesmo vento calmo da fase de resultado, do inicio ao fim do
// filme, a -45 LUFS sozinho (o fundo nunca cai a zero digital, nem por baixo dos graficos nem nos silencios
// da musica); public/sound/sfx-win.wav = o acorde das estrelas do proprio jogo ("win"), sozinho, para o
// "Two stars" do S14 (o Remotion poe-no no momento da voz), com o mesmo ganho que o S14 recebeu.
// public/sound/levels.json guarda o ganho de cada ficheiro.
// v11 (E1c, E1e; decisao do estudante: o vento e o fogo estavam "muito altos e desconfortaveis"): um 2.o passo do ffmpeg FILTRA o
// chiado do som do jogo (o vento e o fogo do jogo sao quase ruido branco: 24-40% da energia entre 2 e 8 kHz). O 1.o passo (o ganho
// e o limitador de sempre) fica em public/sound/raw/<nome>.wav; o 2.o passo escreve public/sound/<nome>.wav. Assim
// "node scripts/game-sound.mjs --refilter" refaz so o 2.o passo a partir de raw/ (sem o browser), e da EXATAMENTE o mesmo que
// correr tudo outra vez. Mudar o nivel e o timbre (EQ) do som do jogo e mistura, como o ganho por clip: "Game footage" nao muda.
// Uso (na pasta video/, com o servidor do jogo em http://localhost:8000): node scripts/game-sound.mjs [S01 S02 ...]
//   node scripts/game-sound.mjs --refilter [S01 ...]   so o filtro (2.o passo), a partir de public/sound/raw/
// Nao abre o jogo em 3D: so carrega o modulo audio.js numa pagina vazia.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const VIDEO = join(HERE, '..');
const CINEMA = join(VIDEO, 'public/cinema');
const OUT = join(VIDEO, 'public/sound');
const BASE = process.env.GAME_BASE || 'http://localhost:8000/';
// Noutro PC: PLAYWRIGHT_PATH = a pasta do pacote playwright; CHROME_PATH = o chrome.exe (sem ele, o Chromium do Playwright).
const PLAYWRIGHT = process.env.PLAYWRIGHT_PATH || 'playwright';
const CHROME = process.env.CHROME_PATH || undefined;
mkdirSync(OUT, { recursive: true });
const RAW = join(OUT, 'raw');
mkdirSync(RAW, { recursive: true });

// v11 (E1c): o filtro do 2.o passo, por tipo de som (highshelf = menos 6 dB acima de 2.5 kHz; lowpass = passa-baixo suave de
// 2.a ordem, "p=2"):
//   fogo (S01, S02, S11, S12, S13, S17b, S18-*): passa-baixo a 3.2 kHz (com 4 kHz, a oitava 4-8 kHz do jogo ficava so 12-14 dB
//   abaixo da de 1 kHz; a meta e >= 15 dB; medido no pacote review-v11/som/);
//   calmos (os outros planos) e result.wav: passa-baixo a 6 kHz (os passaros de ~4 kHz ficam, mais baixos);
//   bed.wav (a cama de vento, por baixo dos graficos): passa-baixo a 2.5 kHz (mais escura);
//   sfx-win.wav: SEM filtro (o acorde das estrelas e tonal e mantem o brilho).
//   v13 (N4): o sfx-win e o unico som do filme com harmonicos fortes ate ~16-20 kHz: num ouvido sensivel, com auscultadores, e um brilho
//   duro (o transiente acima de 6 kHz ficava +18.4 dB sobre a mediana de 1 s). Passa-baixo de 2.a ordem SO nele: a 7 kHz o pico acima de
//   6 kHz so descia 3.0 dB (a meta, <= +12 dB, nao chegava); fica a 6 kHz, o limite pedido (nunca abaixo): -4.1 dB. A banda de 1-5 kHz (o
//   acorde que se ouve) nao muda (-0.01 dB). O nivel e o momento ficam iguais.
const FIRE = /^(S01|S02|S11|S12|S13|S17b|S18-.*)$/;
export const filterOf = (name) => {
  if (name === 'sfx-win') return 'lowpass=f=6000:p=2';
  // v12 (S6): as pistas so de efeitos do S09/S10 (os cliques, o carro) ficam SEM filtro, como o sfx-win
  if (/-sfx$/.test(name)) return null;
  if (name === 'bed') return 'highshelf=f=2500:g=-6,lowpass=f=2500:p=2';
  if (FIRE.test(name)) return 'highshelf=f=2500:g=-6,lowpass=f=3200:p=2';
  return 'highshelf=f=2500:g=-6,lowpass=f=6000:p=2';
};
// v14 (S1, rede de seguranca): cada ficheiro acaba com uma descida de 10 ms (afade), para um som que acabe no meio de um plano nunca parar
// num so sample (o Remotion ja desce o som antes do fim do ficheiro: src/cinemaShots.ts, soundFadeOf). So mexe nos ultimos 10 ms.
const END_FADE = 0.01;
const durationOf = (file) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout.trim());
// o 2.o passo: raw/<nome>.wav -> <nome>.wav
function filterStep(name) {
  const src = join(RAW, `${name}.wav`), out = join(OUT, `${name}.wav`);
  const af = filterOf(name);
  const dur = durationOf(src);
  const fade = `afade=t=out:st=${(dur - END_FADE).toFixed(6)}:d=${END_FADE}`;
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-af', af ? `${af},${fade}` : fade, '-c:a', 'pcm_s16le', '-ar', '48000', out]);
  if (r.status !== 0) throw new Error(`o filtro de ${name} falhou: ${r.stderr}`);
  return af ? `${af} + ${fade}` : fade;
}
if (process.argv.includes('--refilter')) {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  for (const f of readdirSync(RAW).filter((n) => n.endsWith('.wav')).sort()) {
    const name = f.replace(/\.wav$/, '');
    if (only.length && !only.some((w) => name === w || name.startsWith(`${w}-`))) continue;
    const af = filterStep(name);
    console.log(`${name}: ${af ?? 'sem filtro'} -> public/sound/${name}.wav`);
  }
  process.exit(0);
}
const { chromium } = createRequire(import.meta.url)(PLAYWRIGHT);

// Loudness integrada (LUFS) de um ficheiro, com o ebur128 do ffmpeg.
function loudness(file) {
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const m = /Summary:[\s\S]*?I:\s+(-?[\d.]+) LUFS/.exec(log);
  return m ? Number(m[1]) : NaN;
}

// Os acontecimentos de som de um clip, a partir do sidecar.
function eventsOf(name, j) {
  const frames = j.frames.filter((f) => f.audio);
  if (frames.length === 0) return null;
  const k0 = frames[0].k;
  const ev = [];
  let last = frames[0].audio.last; // o que ja tinha tocado antes do clip nao conta...
  // ...a nao ser um som comprido que ainda esta a tocar quando o clip comeca (o carro dura 6 s, a sirene 7 s):
  // entra no 1.o fotograma (um pouco mais tarde do que no jogo).
  if (['car', 'siren'].includes(last) && j.clock.preFrames > 0 && name === 'S11') ev.push({ t: 0, do: 'play', v: last });
  let phase = null;
  for (const f of frames) {
    const t = (f.k - k0) / 30;
    const a = f.audio;
    if (a.phase !== phase) { ev.push({ t, do: 'ambience', v: a.phase }); phase = a.phase; }
    ev.push({ t, do: 'fire', v: a.fire });
    // um som novo pedido pelo jogo (ignite, siren, win, lose, click...). Os cliques repetidos do S09 vem das acoes.
    // (no triptico, os acordes de fim "win"/"lose" do cartao de resultado ficam de fora: o cartao nao aparece)
    if (a.last !== last && a.last && name !== 'S09' && !(name.startsWith('S18') && ['win', 'lose'].includes(a.last))) ev.push({ t, do: 'play', v: a.last });
    last = a.last;
  }
  // S09: cada clique real em "Clear brush" fez "build" no jogo (audioHooks: o quadrado mudou)
  if (name === 'S09') for (const a of j.actions) if (a.ok !== false && a.tile) ev.push({ t: (Math.round(a.t * 30) - k0) / 30, do: 'play', v: 'build' });
  // S10 (v5): o clique real em "Start disaster" fez "click" no jogo (audioHooks: qualquer botao faz "tic"), no
  // mesmo fotograma em que o jogo pediu o carro; o sidecar so guarda o ULTIMO som pedido em cada fotograma
  // ("car"), por isso o clique vem da acao gravada (o instante do clique de rato).
  if (name === 'S10') for (const a of j.actions) ev.push({ t: (Math.round(a.t * 30) - k0) / 30 - 1e-3, do: 'play', v: 'click' });
  ev.sort((a, b) => a.t - b.t);
  return { seconds: frames.length / 30, events: ev, k0 };
}

const wanted = process.argv.slice(2);
const jobs = [];
for (const file of readdirSync(CINEMA).filter((n) => n.endsWith('.json')).sort()) {
  const name = file.replace(/\.json$/, '');
  if (wanted.length && !wanted.some((w) => name === w || name.startsWith(`${w}-`))) continue;
  const j = JSON.parse(readFileSync(join(CINEMA, file), 'utf8'));
  const e = eventsOf(name, j);
  if (!e) { console.log(`${name}: o sidecar nao tem o estado do som (gravado antes do v4): sem som`); continue; }
  jobs.push({ name, ...e });
}
// v12 (S6): o S09 e o S10 tambem em duas pistas, com a MESMA semente, os mesmos acontecimentos e o MESMO ganho do ficheiro inteiro
// (gainOf): "<plano>-amb" com o sfxBus a 0 e "<plano>-sfx" com o ambienceBus a 0. No Remotion o -amb leva o ducking de sempre (0.2) e o
// -sfx o da musica (0.5, -6 dB): com voz, os cliques de "Clear brush" continuam a ouvir-se. A soma das duas (antes do filtro) e o
// ficheiro inteiro (raw/<plano>.wav), a menos do compressor do jogo (medido no pacote de som).
const SPLIT = ['S09', 'S10'];
for (const base of SPLIT) {
  for (const [part, mute] of [['amb', 'sfx'], ['sfx', 'amb']]) {
    const name = `${base}-${part}`;
    if (wanted.length && !wanted.includes(name) && !wanted.includes(base)) continue;
    const j = JSON.parse(readFileSync(join(CINEMA, `${base}.json`), 'utf8'));
    jobs.push({ name, ...eventsOf(base, j), mute, seedName: base, gainOf: base });
  }
}
if (!wanted.length || wanted.includes('result')) jobs.push({ name: 'result', seconds: 16, events: [{ t: 0, do: 'ambience', v: 'result' }, { t: 0, do: 'fire', v: 0 }] });
// v5: a cama de vento (o filme inteiro + 1 s) e o acorde das estrelas sozinho (sem vento: o relogio nao anda)
if (!wanted.length || wanted.includes('bed')) {
  const { filmEnd } = await import('../src/narration.ts');
  // pelo menos 3:10 (cobre qualquer voz que caiba nos 3:00); o fit-voice.mjs avisa se o filme ficar mais comprido
  // v11 (E1e): -49 LUFS (era -45) e mais escura (o filtro do 2.o passo): com o E4 os graficos ficam mais tempo so com a cama
  jobs.push({ name: 'bed', seconds: Math.max(190, Math.ceil(filmEnd() + 1)), target: -49, events: [{ t: 0, do: 'ambience', v: 'result' }, { t: 0, do: 'fire', v: 0 }] });
}
if (!wanted.length || wanted.includes('sfx-win')) jobs.push({ name: 'sfx-win', seconds: 2.0, noTick: true, gainOf: 'S14', events: [{ t: 0.02, do: 'play', v: 'win' }] });
const LEVELS_FILE = join(OUT, 'levels.json');
const levels = existsSync(LEVELS_FILE) ? JSON.parse(readFileSync(LEVELS_FILE, 'utf8')) : {};

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  for (const job of jobs) {
    const page = await browser.newPage();
    await page.goto(new URL('favicon.ico', BASE).href).catch(() => {});
    const seed = [...(job.seedName ?? job.name)].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);
    const b64 = await page.evaluate(async ({ job, seed, url }) => {
      // Math.random com semente (o vento, os passaros e os estalidos repetem-se iguais a cada render)
      let s = seed >>> 0;
      Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const RATE = 48000;
      const length = Math.ceil((job.seconds + 0.5) * RATE);
      const nativeResume = OfflineAudioContext.prototype.resume;
      const nativeSuspend = OfflineAudioContext.prototype.suspend;
      // O audio.js faz "new AudioContext()": damos-lhe um OfflineAudioContext que diz estar "running".
      class OfflineMixer extends OfflineAudioContext {
        constructor() { super(2, length, RATE); window.__mixer = this; window.__gains = []; }
        // v12 (S6): guarda cada createGain() por ordem (no buildMixer do audio.js: 0 = master, 1 = ambienceBus, 2 = sfxBus)
        createGain() { const g = super.createGain(); window.__gains.push(g); return g; }
        get state() { return 'running'; }
        resume() { return Promise.resolve(); }
        suspend() { return Promise.resolve(); }
      }
      window.AudioContext = OfflineMixer;
      // o relogio do audio.js (setInterval de 100 ms) passa a ser chamado por nos, no tempo do som
      let tick = null;
      window.setInterval = (fn) => { tick = fn; return 1; };
      const audio = await import(url);
      audio.setMuted(false);
      audio.initAudio();
      const ctx = window.__mixer;
      if (job.mute) {
        // confirmar a ordem pelos ganhos que o buildMixer poe (ambienceBus 0.9, sfxBus 0.8) antes de calar um deles
        const g = window.__gains;
        const ok = g.length >= 3 && Math.abs(g[1].gain.value - 0.9) < 1e-6 && Math.abs(g[2].gain.value - 0.8) < 1e-6;
        if (!ok) throw new Error(`a ordem dos ganhos do audio.js mudou: ${g.slice(0, 4).map((x) => x.gain.value).join(', ')}`);
        g[job.mute === 'sfx' ? 2 : 1].gain.value = 0;
      }
      const byFrame = new Map();
      for (const e of job.events) { const i = Math.round(e.t * 30); if (!byFrame.has(i)) byFrame.set(i, []); byFrame.get(i).push(e); }
      const n = Math.floor(job.seconds * 30);
      for (let i = 0; i < n; i++) {
        nativeSuspend.call(ctx, i / 30 + 1e-4).then(() => {
          for (const e of byFrame.get(i) ?? []) {
            if (e.do === 'ambience') audio.setAmbience(e.v);
            else if (e.do === 'fire') audio.setFireLevel(e.v);
            else if (e.do === 'play') audio.play(e.v);
          }
          if (i % 3 === 0 && tick && !job.noTick) tick();
          nativeResume.call(ctx);
        });
      }
      const buf = await ctx.startRendering();
      // WAV 16 bits estereo
      const ch = [buf.getChannelData(0), buf.getChannelData(1)];
      const frames = Math.floor(job.seconds * RATE);
      const data = new DataView(new ArrayBuffer(44 + frames * 4));
      const w = (o, str) => { for (let k = 0; k < str.length; k++) data.setUint8(o + k, str.charCodeAt(k)); };
      w(0, 'RIFF'); data.setUint32(4, 36 + frames * 4, true); w(8, 'WAVE'); w(12, 'fmt ');
      data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 2, true); data.setUint32(24, RATE, true);
      data.setUint32(28, RATE * 4, true); data.setUint16(32, 4, true); data.setUint16(34, 16, true); w(36, 'data'); data.setUint32(40, frames * 4, true);
      for (let k = 0; k < frames; k++) for (let c = 0; c < 2; c++) data.setInt16(44 + k * 4 + c * 2, Math.max(-1, Math.min(1, ch[c][k])) * 32767, true);
      const bytes = new Uint8Array(data.buffer);
      let bin = '';
      for (let k = 0; k < bytes.length; k += 0x8000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x8000));
      return btoa(bin);
    }, { job, seed, url: new URL(`src/render/audio.js?offline=${job.name}`, BASE).href });
    const raw = join(OUT, `${job.name}.raw.wav`);
    writeFileSync(raw, Buffer.from(b64, 'base64'));
    // Nivel: o jogo vai do vento quase mudo da manha (~-37 LUFS) ao fogo cheio (~-18 LUFS). Para o video
    // aproximamos cada clip METADE do caminho ate -27 LUFS (a diferenca noite/manha continua a ouvir-se),
    // com um limitador para nenhum pico passar de -3 dBFS. O resto (voz, ducking) faz-se no Remotion.
    const I = loudness(raw);
    // a cama vai ao nivel pedido (-45 LUFS); o acorde das estrelas leva o ganho do S14 (o jogo toca-o por cima
    // do mesmo vento); os outros, metade do caminho ate -27 LUFS (como no v4)
    let gain = Number.isFinite(I) ? 0.5 * (-27 - I) : 0;
    if (job.target !== undefined && Number.isFinite(I)) gain = job.target - I;
    if (job.gainOf) {
      if (levels[job.gainOf]?.gainDb === undefined) throw new Error(`falta o ganho de ${job.gainOf}: correr primeiro "node scripts/game-sound.mjs ${job.gainOf}"`);
      gain = levels[job.gainOf].gainDb;
    }
    levels[job.name] = { rawLufs: I, gainDb: +gain.toFixed(2) };
    writeFileSync(LEVELS_FILE, JSON.stringify(levels, null, 1));
    // 1.o passo (o de sempre): o ganho e o limitador -> public/sound/raw/<nome>.wav
    spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', raw, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.7:level=false`, '-ar', '48000', join(RAW, `${job.name}.wav`)]);
    rmSync(raw);
    // 2.o passo (v11, E1c): o filtro do chiado -> public/sound/<nome>.wav
    filterStep(job.name);
    const plays = job.events.filter((e) => e.do === 'play').map((e) => `${e.v}@${e.t.toFixed(2)}`);
    console.log(`${job.name}: ${job.seconds.toFixed(2)} s, ${I.toFixed(1)} LUFS -> ${(I + gain).toFixed(1)} LUFS -> public/sound/${job.name}.wav${plays.length ? ` | sons: ${plays.join(', ')}` : ''}`);
    await page.close();
  }
} finally {
  await browser.close();
}
if (!existsSync(join(OUT, 'result.wav'))) console.log('aviso: falta public/sound/result.wav');
