// GUIA PARA GRAVAR A VOZ (04/12, pedido do estudante: "videos separados por cena, com o guiao e os tempos para eu ler").
// Um video por parte do guiao (as partes de SCRIPT.md) e um com tudo seguido (00-tudo: a gravacao a serio, uma so).
// Para cada frase:
//   1. PREPARA (2.6 s, imagem parada e escurecida): "Diz: «Nine.»" durante 1 s e depois 1.6 s calado (o SCRIPT.md pede
//      numero, 1 s calado, frase: o numero e o que deixa o fit-voice.mjs cortar cada frase; o fit-voice separa pedacos com
//      silencios >= 0.6 s e um pedaco < 1.0 s e um numero);
//   2. LE (o filme a andar, com o som do filme BAIXO): a frase acende palavra a palavra (karaoke) ao ritmo de referencia do v20
//      (2.1 palavras/s, proporcional as silabas, como em src/narration.ts). Nas frases com muitas silabas o LE estica (a imagem
//      fica parada no fim) para nunca pedir mais de 3.5 silabas/s; as pausas da pontuacao no karaoke ficam curtas (< 0.6 s);
//   3. PAUSA (2.5 s, imagem parada).
// No fim (depois da 29) os EXTRAS: a 2.a toma da 18 e a reserva da 9 (no fim, para o corte automatico nao trocar as frases).
// Verificado por 4 revisores independentes (texto, tempos, uso, corte): scratchpad do coordenador, 04/12.
// So LE: o filme (out/same-night-v20-preview-alto.mp4), src/narration.ts, o SCRIPT.md e os tempos das frases
// (scripts/timeline-report.mjs ao ritmo de referencia = o v20). Nao mexe no filme nem no jogo.
// Escreve out/guia-voz/00-tudo.mp4 e out/guia-voz/01-....mp4 a 09-....mp4.
// Uso (na pasta video/): node scripts/voice-guide.mjs [--film out/same-night-v20-preview-alto.mp4] [--work <pasta temporaria>]
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const VIDEO = join(dirname(fileURLToPath(import.meta.url)), '..');
const FPS = 30;
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const FILM = join(VIDEO, opt('film', 'out/same-night-v20-preview-alto.mp4'));
const OUT = join(VIDEO, 'out/guia-voz');
const WORK = opt('work', join(tmpdir(), 'same-night-guia-voz'));
mkdirSync(OUT, { recursive: true });
mkdirSync(WORK, { recursive: true });
if (!existsSync(FILM)) throw new Error(`Falta o filme: ${FILM}`);

// Tempos (em fotogramas) do guia
const SAY_NUMBER = 30; // 1 s para dizer o numero
const PREP = 78; // 2.6 s: 1 s para o numero + 1.6 s calado
const PAUSE = 75; // 2.5 s calado depois da frase
const INTRO_PART = 180; // 6 s no inicio de cada video de uma parte
const INTRO_FIRST = 300; // 10 s no inicio do video com tudo (o "silencio da sala")
const INTRO_NEXT = 90; // 3 s entre partes no video com tudo
const OUTRO = 90; // 3 s no fim de cada video
const MAX_SYLLABLES_PER_SEC = 3.5; // o karaoke nunca pede mais do que isto (a frase 26 tem 15 silabas)
const FILM_VOLUME = '-20dB'; // o som do filme no LE: so de fundo, para nao entrar na gravacao

// ---------------------------------------------------------------------------------------------
// 1. As frases: o texto e o que se diz (src/narration.ts), os tempos no filme (timeline-report ao ritmo de referencia),
//    as partes e as dicas de pronuncia (SCRIPT.md).
const REF = { source: 'reference', pace: null, note: 'guia de voz', lines: {}, cues: {} };
const report = JSON.parse(execFileSync(process.execPath, [join(VIDEO, 'scripts/timeline-report.mjs')], {
  cwd: VIDEO, env: { ...process.env, SAME_NIGHT_VOICE: JSON.stringify(REF), NODE_NO_WARNINGS: '1' }, encoding: 'utf8',
}));
const timeOf = Object.fromEntries(report.lines.map((l) => [l.n, l]));
const { LINES } = await import('../src/narration.ts');
const lineOf = Object.fromEntries(LINES.map((l) => [l.n, l]));

const script = readFileSync(join(VIDEO, 'SCRIPT.md'), 'utf8');
const body = script.slice(script.indexOf('## As 27 frases'), script.indexOf('## Treino'));
const parts = [];
for (const row of body.split(/\r?\n/)) {
  const head = row.match(/^\*\*(.+)\*\*\s*$/);
  if (head) { parts.push({ title: head[1], lines: [] }); continue; }
  const item = row.match(/^(\d+)\.\s+(.*)$/);
  if (!item || !parts.length) continue;
  const n = Number(item[1]);
  const rest = item[2];
  if (rest.startsWith('*(')) continue; // a 6 e a 25: "tirada"
  const k = rest.indexOf(' *(');
  const text = (k >= 0 ? rest.slice(0, k) : rest).trim();
  const tip = k >= 0 ? rest.slice(k + 3).replace(/\)\*\s*$/, '').trim() : '';
  if (!lineOf[n] || lineOf[n].text !== text) throw new Error(`A frase ${n} do SCRIPT.md nao e igual a src/narration.ts:\n  ${text}\n  ${lineOf[n]?.text}`);
  parts.at(-1).lines.push({ n, text, spoken: lineOf[n].spoken, tip });
}
const count = parts.reduce((s, p) => s + p.lines.length, 0);
if (count !== report.lines.length) throw new Error(`O SCRIPT.md tem ${count} frases e o filme ${report.lines.length}`);
parts.forEach((p, i) => {
  p.index = i + 1;
  p.slug = `${String(i + 1).padStart(2, '0')}-${p.title.split(/[(:]/)[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
});

const WORD = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen',
  'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty', 'Twenty-one', 'Twenty-two', 'Twenty-three', 'Twenty-four',
  'Twenty-five', 'Twenty-six', 'Twenty-seven', 'Twenty-eight', 'Twenty-nine'];
const frame = (s) => Math.round(s * FPS);

// Silabas aproximadas (a mesma conta de src/narration.ts)
const syllables = (word) => {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 1;
  let g = (w.match(/[aeiouy]+/g) ?? []).length;
  if (g > 1 && /[^aeiouy]e$/.test(w) && !/le$/.test(w)) g--;
  if (g > 1 && /[^aeiouy]es$/.test(w) && !/(ses|zes|ces|ges)$/.test(w)) g--;
  return Math.max(1, g);
};
const syllablesOf = (spoken) => spoken.split(/\s+/).filter(Boolean).reduce((s, t) => s + syllables(t), 0);

// Os "itens" de cada parte: as frases; no fim da ultima parte, os extras (a 2.a toma da 18 e a reserva da 9).
// "from"/"to" = o pedaco do filme; "read" = os fotogramas do LE (>= to - from: se a frase for densa, a imagem fica parada no fim).
const readFrames = (from, to, spoken) => Math.max(to - from, Math.ceil((syllablesOf(spoken) / MAX_SYLLABLES_PER_SEC) * FPS));
const RESERVE_9 = 'You clear brush here, because the wind comes from the north.';
for (const p of parts) {
  p.items = [];
  for (const l of p.lines) {
    const t = timeOf[l.n];
    const from = frame(t.start), to = frame(t.end);
    const item = { ...l, from, to, read: readFrames(from, to, l.spoken), label: String(l.n), cue: `Diz: «${WORD[l.n]}.»` };
    if (l.n === 28) { item.optional = true; item.tip = `${item.tip} · OPCIONAL: se a saltares, fica calado (nem digas o número)`; }
    p.items.push(item);
  }
}
const last = parts.at(-1);
{
  const l18 = parts.flatMap((p) => p.lines).find((l) => l.n === 18);
  const t18 = timeOf[18];
  const from18 = frame(t18.start), to18 = frame(t18.end);
  last.items.push({ ...l18, from: from18, to: to18, read: readFrames(from18, to18, l18.spoken), label: '18', extra: '2.ª toma',
    cue: `Diz outra vez: «${WORD[18]}.»`, tip: `${l18.tip} · EXTRA: 2.ª toma da 18 (eu escolho a melhor)` });
  const t9 = timeOf[9];
  const from9 = frame(t9.start), to9 = from9 + Math.round((RESERVE_9.split(/\s+/).length / 2.1) * FPS);
  last.items.push({ n: 9, text: RESERVE_9, spoken: RESERVE_9, from: from9, to: to9, read: readFrames(from9, to9, RESERVE_9), label: '9',
    extra: 'reserva', hideFilmCaption: true, cue: `Reserva, diz: «${WORD[9]}.»`,
    tip: 'EXTRA: reserva da 9 · lê só a frase amarela de baixo · ignora a legenda do filme' });
}

// ---------------------------------------------------------------------------------------------
// 2. O karaoke: o tempo de cada palavra escrita, com o peso de src/narration.ts (silabas + a pausa da pontuacao), mas com as
//    pausas da pontuacao mais CURTAS: o fit-voice parte uma frase em duas se uma pausa interna chegar a 0.6 s.
const PUNCT_PAUSE = { ',': 0.5, ';': 0.8, ':': 0.8, '.': 0.9, '?': 0.9, '!': 0.9 };
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9']/g, '');
function karaoke(text, spoken, durSec) {
  const W = text.split(/\s+/).filter(Boolean);
  const S = spoken.split(/\s+/).filter(Boolean);
  const groups = []; // para cada palavra escrita: { word, w, pause }
  let j = 0;
  for (let i = 0; i < W.length; i++) {
    const take = [];
    if (S[j] && norm(S[j]) === norm(W[i])) take.push(S[j++]);
    else { // um numero escrito ("120") = varias palavras ditas ("a hundred and twenty")
      while (S[j] && !(W[i + 1] && norm(S[j]) === norm(W[i + 1]))) take.push(S[j++]);
    }
    if (!take.length) throw new Error(`karaoke: nao consigo alinhar "${W[i]}" em "${spoken}"`);
    const isLast = i === W.length - 1;
    groups.push({ word: W[i], w: take.reduce((s, t) => s + syllables(t), 0), pause: isLast ? 0 : PUNCT_PAUSE[take.at(-1).slice(-1)] ?? 0 });
  }
  if (j !== S.length) throw new Error(`karaoke: sobram palavras ditas em "${spoken}"`);
  const total = groups.reduce((s, g) => s + g.w + g.pause, 0);
  const cs = Math.round(durSec * 100);
  let acc = 0, done = 0, longest = 0;
  const out = [];
  for (const g of groups) {
    acc += g.w; const a = Math.round((acc / total) * cs) - done; done += a;
    let tag = `{\\kf${a}}${g.word}`;
    if (g.pause) { acc += g.pause; const b = Math.round((acc / total) * cs) - done; done += b; tag += `{\\k${b}}`; longest = Math.max(longest, b); }
    out.push(tag);
  }
  if (longest >= 55) throw new Error(`karaoke: uma pausa de ${longest / 100} s em "${text}" (o fit-voice corta a partir de 0.6 s)`);
  return out.join(' ');
}

// ---------------------------------------------------------------------------------------------
// 3. Os pedacos de video (cada um um ficheiro; depois junta-se tudo com o concat do ffmpeg).
const CANVAS = 'scale=1280:720:flags=lanczos,pad=1920:1080:320:20:color=0x121212,setsar=1,fps=30,format=yuv420p';
const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2'];
const made = new Map();
function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg falhou: ${r.stderr}`);
}
// o filme a andar, de "a" a "b" (fotogramas), com o som do filme baixo (e a entrar e a sair em 50 ms, sem estalidos)
function clip(a, b) {
  const key = `c-${a}-${b}-v2`;
  if (!made.has(key)) {
    const file = join(WORK, `${key}.mkv`);
    const d = (b - a) / FPS;
    if (!existsSync(file)) ffmpeg(['-ss', ((a - 0.25) / FPS).toFixed(4), '-i', FILM, '-t', d.toFixed(4),
      '-vf', CANVAS, '-af', `volume=${FILM_VOLUME},afade=t=in:d=0.05,apad=whole_dur=${d.toFixed(4)},afade=t=out:st=${(d - 0.05).toFixed(4)}:d=0.05`, ...ENC, file]);
    made.set(key, { file, frames: b - a });
  }
  return made.get(key);
}
// a imagem "f" parada durante "n" fotogramas, sem som
function still(f, n) {
  const key = `s-${f}-${n}`;
  if (!made.has(key)) {
    const file = join(WORK, `${key}.mkv`);
    const d = n / FPS;
    if (!existsSync(file)) ffmpeg(['-ss', ((f - 0.25) / FPS).toFixed(4), '-i', FILM, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
      '-map', '0:v', '-map', '1:a', '-vf', `trim=end_frame=1,tpad=stop=${n - 1}:stop_mode=clone,${CANVAS}`, '-t', d.toFixed(4), ...ENC, file]);
    made.set(key, { file, frames: n });
  }
  return made.get(key);
}

// ---------------------------------------------------------------------------------------------
// 4. As legendas do guia (ASS: o karaoke e as caixas), no tempo do guia.
// As fronteiras ficam meio fotograma antes do fotograma (o ASS arredonda ao centesimo: assim nunca chega 1 fotograma atrasado).
const ts = (fr) => { const s = Math.max(0, fr - 0.5) / FPS; const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const x = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${x}`; };
const HEADER = `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Line,Segoe UI,58,&H0033D6FF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,8,60,60,0,1
Style: Pre,Segoe UI,58,&H00787878,&H00787878,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,8,60,60,0,1
Style: Tip,Segoe UI,36,&H00FFD79A,&H00FFD79A,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,8,60,60,0,1
Style: Next,Segoe UI,30,&H00909090,&H00909090,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,8,60,60,0,1
Style: Side,Segoe UI,34,&H00C8C8C8,&H00C8C8C8,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,10,10,0,1
Style: Num,Segoe UI,140,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,5,10,10,0,1
Style: State,Segoe UI,40,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,5,10,10,0,1
Style: Cue,Segoe UI,96,&H0033D6FF,&H0033D6FF,&HA0000000,&H00000000,-1,0,0,0,100,100,0,0,3,24,0,5,10,10,0,1
Style: Wait,Segoe UI,72,&H00A0A0A0,&H00A0A0A0,&HA0000000,&H00000000,-1,0,0,0,100,100,0,0,3,24,0,5,10,10,0,1
Style: Title,Segoe UI,64,&H00FFFFFF,&H00FFFFFF,&HA0000000,&H00000000,-1,0,0,0,100,100,0,0,3,28,0,5,60,60,0,1
Style: Info,Segoe UI,38,&H00FFFFFF,&H00FFFFFF,&HB0000000,&H00000000,0,0,0,0,100,100,0,0,3,18,0,5,60,60,0,1
Style: Box,Segoe UI,20,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
const ev = (a, b, style, text, layer = 0) => `Dialogue: ${layer},${ts(a)},${ts(b)},${style},,0,0,0,,${text}`;
// uma barra que encolhe de 240 px a 0 em "n" fotogramas (a contagem)
const bar = (a, n, colour) => ev(a, a + n, 'Box', `{\\an7\\pos(40,610)\\1c${colour}\\p1\\t(0,${Math.round((n / FPS) * 1000)},\\fscx0)}m 0 0 l 240 0 240 14 0 14{\\p0}`, 2);
// escurecer a imagem do filme (alpha: 00 = preto, FF = nada)
const dim = (a, b, alpha = '50') => ev(a, b, 'Box', `{\\an7\\pos(320,20)\\1c&H000000&\\1a&H${alpha}&\\p1}m 0 0 l 1280 0 1280 720 0 720{\\p0}`, 1);
// tapar a faixa de baixo do filme (onde o filme tem a legenda queimada)
const coverCaption = (a, b) => ev(a, b, 'Box', `{\\an7\\pos(320,500)\\1c&H121212&\\p1}m 0 0 l 1280 0 1280 240 0 240{\\p0}`, 1);
const GREEN = '&H0066DD66&', YELLOW = '&H0033D6FF&', GREY = '&H00909090&';

function build(name, sequence) {
  // sequence: [{ kind: 'intro', part, frames, lines }, { kind: 'item', part, item, next }, { kind: 'outro', frame, frames, text }]
  const files = [];
  const events = [];
  let t = 0;
  for (const s of sequence) {
    if (s.kind === 'intro') {
      const first = s.part.items[0];
      files.push(still(first.from, s.frames));
      events.push(dim(t, t + s.frames, '30'));
      events.push(ev(t, t + s.frames, 'Title', `{\\an5\\pos(960,170)}Parte ${s.part.index} de ${parts.length}\\N${s.part.title}`, 3));
      events.push(ev(t, t + s.frames, 'Info', `{\\an5\\pos(960,470)}${s.lines.join('\\N')}`, 3));
      for (let k = 3; k >= 1; k--) {
        const a = t + s.frames - k * FPS;
        if (a >= t) events.push(ev(a, a + FPS, 'Num', `{\\an5\\pos(960,880)\\fs110\\1c${YELLOW}}${k}`, 3));
      }
      t += s.frames;
      continue;
    }
    if (s.kind === 'outro') {
      files.push(still(s.frame, s.frames));
      events.push(dim(t, t + s.frames, '30'));
      events.push(ev(t, t + s.frames, 'Title', `{\\an5\\pos(960,380)}${s.text}`, 3));
      t += s.frames;
      continue;
    }
    const { part, item, next } = s;
    const filmFrames = item.to - item.from;
    const a0 = t, a1 = t + PREP, a2 = a1 + item.read, a3 = a2 + PAUSE;
    files.push(still(item.from, PREP), clip(item.from, item.to));
    if (item.read > filmFrames) files.push(still(item.to - 1, item.read - filmFrames)); // frase densa: a imagem espera pela voz
    files.push(still(item.to - 1, PAUSE));
    // a coluna da esquerda: o numero da frase e o estado
    events.push(ev(a0, a3, 'Side', `{\\an5\\pos(160,150)}FRASE`, 2));
    events.push(ev(a0, a3, 'Num', `{\\an5\\pos(160,265)}${item.label}`, 2));
    if (item.extra) events.push(ev(a0, a3, 'Side', `{\\an5\\pos(160,375)\\1c${YELLOW}}EXTRA\\N${item.extra}`, 2));
    if (item.optional) events.push(ev(a0, a3, 'Side', `{\\an5\\pos(160,375)\\1c${YELLOW}}opcional`, 2));
    events.push(ev(a0, a0 + SAY_NUMBER, 'State', `{\\an5\\pos(160,540)\\1c${YELLOW}}DIZ O\\NNÚMERO`, 2));
    events.push(bar(a0, SAY_NUMBER, YELLOW));
    events.push(ev(a0 + SAY_NUMBER, a1, 'State', `{\\an5\\pos(160,540)\\1c${GREY}}ESPERA\\Ncalado`, 2));
    events.push(bar(a0 + SAY_NUMBER, PREP - SAY_NUMBER, GREY));
    events.push(ev(a1, a2, 'State', `{\\an5\\pos(160,540)\\1c${GREEN}}LÊ\\NAGORA`, 2));
    events.push(bar(a1, item.read, GREEN));
    events.push(ev(a2, a3, 'State', `{\\an5\\pos(160,540)\\1c${GREY}}PAUSA\\Ncalado`, 2));
    events.push(bar(a2, PAUSE, GREY));
    // o numero a dizer (1 s) e depois "espera", por cima da imagem parada e escurecida
    events.push(dim(a0, a1));
    events.push(ev(a0, a0 + SAY_NUMBER, 'Cue', `{\\an5\\pos(960,380)}${item.cue}`, 3));
    events.push(ev(a0 + SAY_NUMBER, a1, 'Wait', `{\\an5\\pos(960,380)}espera…`, 3));
    // a imagem um pouco mais escura enquanto le (o karaoke e o texto mais claro do ecra); na reserva, a legenda do filme tapada
    events.push(dim(a1, a3, 'B8'));
    if (item.hideFilmCaption) events.push(coverCaption(a1, a3));
    // a coluna da direita: a parte e as frases dela (a atual a amarelo)
    events.push(ev(a0, a3, 'Side', `{\\an5\\pos(1760,150)}Parte ${part.index} de ${parts.length}\\N{\\fs28}${part.title.replace(/\s*\(.*\)/, '').replace(': ', ':\\N')}`, 2));
    const list = part.lines.map((l) => (l.n === item.n && !item.extra ? `{\\1c${YELLOW}\\b1}${l.n}{\\1c&HC8C8C8&\\b0}` : String(l.n))).join('  ');
    events.push(ev(a0, a3, 'Side', `{\\an5\\pos(1760,330)\\fs44}${list}${item.extra ? `\\N{\\fs30\\1c${YELLOW}}extra: ${item.label} (${item.extra})` : ''}`, 2));
    // a frase: cinzenta escura a preparar (le-se, mas ainda nao e para dizer); a acender palavra a palavra a ler; toda amarela na pausa
    events.push(ev(a0, a1, 'Pre', `{\\an8\\pos(960,762)}${item.text}`, 2));
    events.push(ev(a1, a3, 'Line', `{\\an8\\pos(960,762)}${karaoke(item.text, item.spoken, item.read / FPS)}`, 2));
    if (item.tip) events.push(ev(a0, a3, 'Tip', `{\\an8\\pos(960,935)}${item.tip}`, 2));
    events.push(ev(a0, a3, 'Next', `{\\an8\\pos(960,1010)}${next}`, 2));
    t = a3;
  }
  const ass = join(WORK, `${name}.ass`);
  writeFileSync(ass, `﻿${HEADER}${events.join('\n')}\n`, 'utf8');
  const list = join(WORK, `${name}.txt`);
  writeFileSync(list, files.map((f) => `file '${f.file.replace(/\\/g, '/')}'`).join('\n') + '\n');
  const out = join(OUT, `${name}.mp4`);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `ass=${name}.ass`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out],
  { cwd: WORK, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg (${name}) falhou: ${r.stderr}`);
  const frames = files.reduce((s, f) => s + f.frames, 0);
  console.log(`${name}.mp4: ${(frames / FPS).toFixed(1)} s (${frames} fotogramas)`);
  return { out, frames };
}

const ITEM_NAME = (it) => (it.extra ? `${it.label} (${it.extra})` : it.label);
const nextText = (it) => (it ? `a seguir: ${ITEM_NAME(it)} · ${it.text}` : '');
const MISTAKE = 'Enganaste-te? Espaço (pausa o vídeo) · 2 s calado · repete o número e a frase · Espaço';
// os videos de cada parte (para treinar e para refazer uma parte)
for (const p of parts) {
  const seq = [{ kind: 'intro', part: p, frames: INTRO_PART, lines: [
    'G435 na cabeça, som baixo (nunca pelas colunas)',
    'o telemóvel já está a gravar, pousado · fica calado',
    MISTAKE,
  ] }];
  p.items.forEach((item, i) => seq.push({ kind: 'item', part: p, item, next: nextText(p.items[i + 1]) || 'a seguir: fim desta parte' }));
  const lastItem = p.items.at(-1);
  seq.push({ kind: 'outro', frame: lastItem.to - 1, frames: OUTRO, text: 'Fim desta parte\\N{\\fs40}fica 2 s calado' });
  build(p.slug, seq);
}
// o video com tudo seguido (a gravacao a serio: uma so)
const all = [];
parts.forEach((p, k) => {
  all.push({ kind: 'intro', part: p, frames: k === 0 ? INTRO_FIRST : INTRO_NEXT, lines: k === 0 ? [
    'G435 na cabeça, som baixo (nunca pelas colunas)',
    'carrega em gravar, pousa o telemóvel e não lhe toques até ao fim',
    'agora fica calado: o silêncio da sala ajuda a limpar o som',
    'diz o número curto, logo que aparece · o amarelo é o ritmo ideal, não um prazo',
    MISTAKE,
  ] : ['continua calado'] });
  p.items.forEach((item, i) => {
    const nx = p.items[i + 1] ?? parts[k + 1]?.items[0];
    all.push({ kind: 'item', part: p, item, next: nx ? nextText(nx) : 'a seguir: fim' });
  });
});
all.push({ kind: 'outro', frame: last.items.at(-1).to - 1, frames: OUTRO, text: 'FIM\\N{\\fs40}fica 2 s calado e depois pára a gravação' });
build('00-tudo', all);
console.log(`Guias em ${OUT}`);
