// Confere as legendas do video (v4) contra o guiao (SCRIPT.md) e contra a imagem:
//   1. texto: as frases do SCRIPT.md (v15, E6: 28, numeradas 1-5 e 7-29; a linha 6 diz "*(tirada ...)*" e fica fora da comparacao), por
//      ordem, cada uma uma vez, palavra a palavra
//      (uma frase partida em 2 cartoes conta como a mesma frase); e o "spoken" de src/narration.ts
//      tem as mesmas palavras (so os numeros por extenso);
//   2. ritmo: cada cartao dura pelo menos palavras/2.5 + 0.5 s; nenhum se sobrepoe; tudo dentro do filme;
//   3. tamanho: no maximo 2 linhas (estimativa com a largura media da letra Fredoka a 60 px); as quebras
//      escritas a mao ("\n") cabem cada uma numa linha e nunca partem "Same Night";
//   4. texto completo: cada cartao mostra a frase inteira desde o 1.o fotograma (sem buracos nos numeros);
//      so os GRAFICOS esperam pela voz, e o numero do grafico cai dentro do cartao que o diz;
//   5. nao tapar: a caixa da legenda contra os "?", os aneis vermelhos e o quartel do jogo (posicoes
//      gravadas pelo motor em public/cinema/<plano>.json), os aneis desenhados (overlays.json), os cliques
//      reais e as etiquetas de honestidade;
//   6. cortes: nenhuma legenda fica mais de 0.5 s num plano novo depois de a voz acabar;
//   7. (v11, E4) leitura dos ecras: a regra de leitura do estudante em cada ecra que nao e o jogo (o leitor simulado de
//      src/narration.ts, READ_SCREENS), com a saida medida no FOTOGRAMA do corte; e nenhum numero que saiu do video (0.65, 0.47,
//      0.68, 0.78, 1,000) nas legendas. v12 (M1): o mapa real sozinho >= 1.5 s antes de "It burns" e o mapa completo >= 1.5 s SEM
//      legenda antes do corte seguinte (v17, E9: o S27; a frase 25 e o S25 sairam). v16 (E7): as 120 noites do S22 (dados reais: 82 e 12
//      de 120 = 68 e 10; o contador chega a 120 com "twenty"; as barras acabam antes dos numeros; a legenda nao tapa os blocos, as barras
//      nem o titulo). v17 (E7, S1): os mapas grandes e medios, os seis "?", os pulsos, o rotulo "Each time, the fire starts at a random ?"
//      (entra com o pulso da 2.a noite, sai antes de o contador se mexer; nao tapa nada) e o contador que fica por cima das barras.

// v4: os tempos saem das frases (src/timeline.ts CARDS): corre com o ritmo de referencia ou com a voz
// que estiver em src/data/voiceTiming.ts (ou SAME_NIGHT_VOICE, para testar outros ritmos).
// Uso (na pasta video/): node scripts/check-captions.mjs     (sai com erro se alguma regra falhar)
import { readFileSync, existsSync } from 'node:fs';
import { CUE, LINES, REMOVED_LINES, lineEnd, lineStart, readReport, readReportE5, ELASTIC, BREATH_GAME, BREATH_FILL } from '../src/narration.ts';
import { VOICE } from '../src/data/voiceTiming.ts';
import { CARDS, SHOTS, FPS, cutAt, framesOf, totalFrames, fadeFrames, DISSOLVE_AFTER, DISSOLVE_LEAD, START_K, NUM68_AT, NIGHTS } from '../src/timeline.ts';
import { NIGHTS_LAYOUT, BLOCK_X, BLOCK_W, NIGHTS_BOTTOM, NIGHTS_V17, bigRectOf, mediumRectOf, LABEL_BOX, MORPH_BEZIER } from '../src/scenes/nightsLayout.ts';
import { CINEMA_FILES, END_K, placeClipWith, soundTailOf } from '../src/cinemaShots.ts';

const ROOT = new URL('../', import.meta.url);
const WORDS_PER_SEC = 2.5;
const MARGIN = 0.5;
let bad = 0;
let warn = 0;
const fail = (msg) => { bad++; console.log(`XX ${msg}`); };
const note = (msg) => { warn++; console.log(`!! ${msg}`); };
const ok = (msg) => console.log(`ok ${msg}`);

// ---------- 1. texto contra o SCRIPT.md ----------
const scriptAll = readFileSync(new URL('SCRIPT.md', ROOT), 'utf8').replace(/\r/g, '');
const start = scriptAll.search(/^## As \d+ frases/m);
const end = scriptAll.indexOf('\n## ', start + 5);
const script = scriptAll.slice(start, end === -1 ? undefined : end);
const SCRIPT_LINES = {};
// v15 (E6): uma linha "N. *(tirada ...)*" e uma frase que saiu do guiao: nao entra na comparacao (e nao pode ter legenda nem estar em LINES)
const SCRIPT_REMOVED = [];
for (const m of script.matchAll(/^(\d+)\. (.+?)(?: \*\(.*\)\*)?\s*$/gm)) {
  if (/^\*\(tirada\b/.test(m[2].trim())) SCRIPT_REMOVED.push(+m[1]);
  else SCRIPT_LINES[+m[1]] = m[2].trim();
}
const NUMS = Object.keys(SCRIPT_LINES).map(Number).sort((a, b) => a - b);
const n = NUMS.length;
console.log(`\n== Texto (SCRIPT.md tem ${n} frases: ${NUMS[0]}-${NUMS.at(-1)}${SCRIPT_REMOVED.length ? `, sem a ${SCRIPT_REMOVED.join(', ')} (tirada)` : ''}) ==`);
const flat = (s) => s.replace(/\n/g, ' ');
const byLine = {};
for (const c of CARDS) (byLine[c.line] ??= []).push(flat(c.text));
if (SCRIPT_REMOVED.join() !== REMOVED_LINES.join()) fail(`frases tiradas: SCRIPT.md diz [${SCRIPT_REMOVED}] e src/narration.ts REMOVED_LINES [${REMOVED_LINES}]`);
for (const r of SCRIPT_REMOVED) if (byLine[r] || LINES.some((l) => l.n === r)) fail(`a frase ${r} foi tirada do guiao mas ainda tem legenda ou esta em LINES`);
if (LINES.map((l) => l.n).join() !== NUMS.join()) fail(`as frases de src/narration.ts (${LINES.map((l) => l.n).join(',')}) nao sao as do SCRIPT.md (${NUMS.join(',')})`);
for (const i of NUMS) {
  const joined = (byLine[i] ?? []).join(' ');
  const def = LINES.find((l) => l.n === i);
  if (joined !== SCRIPT_LINES[i]) fail(`frase ${i}: legenda "${joined}" != guiao "${SCRIPT_LINES[i]}"`);
  else if (!def || def.text !== SCRIPT_LINES[i]) fail(`frase ${i}: src/narration.ts LINES tem "${def?.text}"`);
  else ok(`frase ${i}`);
}
const order = CARDS.map((c) => c.line);
if (order.some((v, i) => i > 0 && v < order[i - 1])) fail('as frases nao estao por ordem');
if (Object.keys(byLine).some((k) => !SCRIPT_LINES[k])) fail('ha legendas de frases que nao existem no guiao');
// o "spoken" so pode diferir nos numeros
const NUM_WORDS = /^(zero|point|one|two|three|four|five|six|seven|eight|nine|ten|thirteen|sixteen|twenty|eighteen|hundred|thousand|forty-seven|sixty-eight|percent|and|a)$/i;
for (const l of LINES) {
  const words = (s) => s.toLowerCase().replace(/[^a-z' -]/g, ' ').split(/\s+/).filter(Boolean);
  const a = words(l.text), b = words(l.spoken).filter((w) => !NUM_WORDS.test(w)), aa = a.filter((w) => !NUM_WORDS.test(w));
  if (aa.join(' ') !== b.join(' ')) fail(`frase ${l.n}: "spoken" tem outras palavras: ${b.join(' ')} != ${aa.join(' ')}`);
}

// ---------- 2. ritmo e 3. tamanho ----------
console.log('\n== Ritmo e tamanho (2.5 palavras/s + 0.5 s; <= 2 linhas) ==');
const TOTAL = totalFrames(FPS) / FPS;
const CHAR_W = 27.4; // px por letra, medido no render v3 (Fredoka 600, 60 px: 51 letras = 1396 px)
const LINE_MAX = 1440 - 68; // largura do texto dentro da caixa
const greedy = (text) => {
  let lines = 1, cur = 0;
  for (const w of text.split(' ')) {
    const wl = (w.length + 1) * CHAR_W;
    if (cur + wl > LINE_MAX && cur > 0) { lines++; cur = wl; } else cur += wl;
  }
  return lines;
};
const linesOf = (text) => (text.includes('\n') ? text.split('\n').length : greedy(text));
const widthOf = (text) => Math.min(1440, Math.max(...text.split('\n').map((l) => l.length)) * CHAR_W + 68);
let maxRate = 0;
CARDS.forEach((c, i) => {
  const words = c.text.split(/\s+/).filter(Boolean).length;
  const need = words / WORDS_PER_SEC + MARGIN;
  const have = c.to - c.from;
  const lines = linesOf(c.text);
  maxRate = Math.max(maxRate, words / have);
  const probs = [];
  if (have + 1e-6 < need) probs.push(`curta: ${have.toFixed(2)} s < ${need.toFixed(2)} s`);
  if (lines > 2) probs.push(`${lines} linhas`);
  if (c.text.split('\n').some((l) => l.length * CHAR_W > 1420)) probs.push('uma linha escrita a mao nao cabe');
  if (/Same\nNight/.test(c.text)) probs.push('parte "Same Night"');
  if (c.from < 0 || c.to > TOTAL + 1e-6) probs.push('fora do filme');
  const next = CARDS[i + 1];
  if (next && next.from < c.to - 1e-6) probs.push('sobrepoe-se a seguinte');
  const msg = `${String(c.line).padStart(2)} ${c.from.toFixed(2)}-${c.to.toFixed(2)} ${have.toFixed(2)} s, ${words} palavras (${(words / have).toFixed(2)}/s), ${lines} linha(s) "${c.text.replace(/\n/g, ' / ')}"`;
  if (probs.length) fail(`${msg}  <- ${probs.join('; ')}`);
  else ok(msg);
});
console.log(`   (ritmo maximo de leitura: ${maxRate.toFixed(2)} palavras/s)`);

// ---------- 4. texto completo (sem buracos) e numeros dos graficos ----------
console.log('\n== Texto completo desde o 1.o fotograma; numeros dos graficos so quando ditos ==');
for (const c of CARDS) {
  const extra = Object.keys(c).filter((k) => !['line', 'from', 'to', 'text', 'pos'].includes(k));
  if (extra.length) fail(`frase ${c.line}: o cartao tem campos que escondem texto (${extra.join(', ')})`);
}
ok('nenhum cartao esconde palavras: o texto e sempre o do SCRIPT.md, inteiro');
// v11 (E4): so ficam o 68 e o 10 do grafico do S22. O 68 entra no mesmo fotograma do 2.o cartao da frase 21 (NUM68_AT); o 10 com
// "ten" (a legenda "Doing nothing: only 10." ja esta no ecra: a excecao aceite do N6, medida abaixo)
const GRAPH = [[NUM68_AT, 'sixty-eight (NUM68_AT)', '68', 21], [CUE.ten, 'ten', '10', 21]];
for (const [at, cue, num, line] of GRAPH) {
  // v10 (R2): em fotogramas (o cartao "scores 0.68." entra no MESMO instante do 0.68 do grafico; em segundos, o arredondamento do
  // cartao ao fotograma podia po-lo 0.002 s depois do momento do grafico, que e o mesmo fotograma)
  const fa = Math.round(at * FPS);
  const card = CARDS.find((c) => c.line === line && c.text.includes(num) && fa >= Math.round(c.from * FPS) && fa <= Math.round(c.to * FPS));
  if (card) ok(`grafico ${num} (frase ${line}) entra em ${at.toFixed(2)} s, com a legenda "${flat(card.text).slice(0, 30)}..." no ecra`);
  else fail(`grafico ${num} (frase ${line}): ${cue}=${at.toFixed(2)} fora do cartao que diz ${num}`);
}
{
  // v11 (N6): a excecao aceite: a legenda "Doing nothing: only 10." entra com "Doing nothing", X s antes de "ten"
  const c = CARDS.find((x) => x.line === 21 && x.text.includes('only 10'));
  const sixty = CARDS.find((x) => x.line === 21 && x.text.includes('68'));
  ok(`excecao N6: a legenda "Doing nothing: only 10." entra ${(CUE.ten - c.from).toFixed(2)} s antes de "ten" (frase curta, aceite); o 10 do grafico so entra com "ten"`);
  ok(`a legenda "68 times out of 100." entra ${(sixty.from - CUE.sixty).toFixed(2)} s depois de a voz comecar "sixty-eight" (no mesmo fotograma do 68 do grafico)`);
}

// ---------- 5. nao tapar ----------
console.log('\n== Nao tapar (caixa da legenda contra o jogo, os desenhos e as etiquetas) ==');
const BOX = { bottom: Number(process.env.CAPTION_BOTTOM ?? 52), top: 40, underHud: 150, endcard: 214, line: 60 * 1.16, padV: 24 }; // v11 (E3): endcard 214 (era 318) // = CAPTION em src/components/Captions.tsx (CAPTION_BOTTOM=76: teste do nit das legendas mais altas)
const boxOf = (c) => {
  const lines = linesOf(c.text);
  const h = lines * BOX.line + BOX.padV;
  const w = c.text.includes('\n') ? widthOf(c.text) : Math.min(1440, (lines === 1 ? c.text.length : Math.ceil(c.text.length / lines) + 4) * CHAR_W + 68);
  const x0 = 960 - w / 2;
  const pos = c.pos ?? 'bottom';
  const y0 = pos === 'bottom' ? 1080 - BOX.bottom - h : pos === 'top' ? BOX.top : pos === 'endcard' ? BOX.endcard : BOX.underHud;
  return { x0, x1: x0 + w, y0, y1: y0 + h };
};
const shotAt = (f) => { let cur = null; for (const s of SHOTS) if (f >= cutAt(s.id, FPS)) cur = s.id; return cur; };
const sidecars = {};
const sidecar = (file) => {
  if (sidecars[file] === undefined) {
    const p = new URL(`public/cinema/${file}.json`, ROOT);
    sidecars[file] = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
  }
  return sidecars[file];
};
const overlays = JSON.parse(readFileSync(new URL('src/data/overlays.json', ROOT), 'utf8'));
// o fotograma do clip no corte de cada plano (igual ao Remotion: placeClip)
const S10_CLICK_K = Math.round((sidecar('S10')?.actions[0].t ?? 2.6) * 30);
const kCut = {};
for (const [i, s] of SHOTS.entries()) {
  const file = CINEMA_FILES[s.id];
  const j = file && sidecar(file);
  if (!j) continue;
  const prev = SHOTS[i - 1];
  const lead = prev ? (DISSOLVE_AFTER[prev.id] ?? 0) / 2 : 0;
  const tail = (DISSOLVE_AFTER[s.id] ?? 0) / 2;
  const info = { pre: j.clock.preFrames, main: j.clock.framesMain, post: j.clock.postFrames };
  kCut[s.id] = s.id === 'S19' ? framesOf('S18') : s.id === 'S18' ? 0 : placeClipWith(info, { frames: framesOf(s.id), lead, tail, lastK: s.id === 'S10' ? S10_CLICK_K : undefined, endK: END_K[s.id], startK: START_K[s.id] }).kCut;
}
const FILES = { S17a: ['S17a-a', 'S17a-b'], S18: ['S18-doing-nothing', 'S18-your-plan', 'S18-expert-plan'], S19: ['S18-expert-plan'] };
// v19 (S1): = S08_RING em src/scenes/Play.tsx (raio 64, traco 11, contorno 3.25 px de cada lado): a borda de fora do anel, e no pulso
const S08_RING = { radius: 64, stroke: 11, casing: 3.25 };
const S08_RING_OUT = S08_RING.radius + S08_RING.stroke / 2 + S08_RING.casing;
const S08_RING_PULSE_OUT = 1.35 * S08_RING.radius + (1.3 * S08_RING.stroke) / 2 + S08_RING.casing;
// v20 (N2): = S09_RING em src/scenes/Play.tsx (raio 54, traco 11, contorno 3.25 px de cada lado): a borda de fora (a guarda inside() do
// Play.tsx usa a mesma)
const S09_RING = { radius: 54, stroke: 11, casing: 3.25 };
const S09_RING_OUT = S09_RING.radius + S09_RING.stroke / 2 + S09_RING.casing;
const inside = (b, x, y, pad = 6) => x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad;
const LABEL_BOTTOM = new Set(['S10', 'S13', 'S14', 'S17a', 'S17b', 'S27', 'S28']);
// v6: a etiqueta do S27 tem 2 linhas e ~770 px (B5). v8 (N1): a do S07 voltou a 2 linhas ("Game footage" / "law: 100 m
// around villages · game: up to ~130 m", 929 px; eram 3 linhas e 1098 px no v7)
// v7: larguras medidas na Fredoka 600 a 44 px + 48 px de margem: S01/S02 "Game footage · a what-if (no plan)" (R1),
// S07 (v8: N1), S17a "... Expert plan (computer-tuned)" (N3), S22 "Game simulation / game fire rules" (R2; v9, N2: a 2.a
// linha passou a "not fire physics", 301 px, mais estreita do que a 1.a: a largura da caixa fica 382)
// v12 (S3): S07 "the law, simplified for the game" (621 px: caixa 669, era 978); S27 "not the 2018 fire · invented station" (678 px; a
// 1.a linha, 683 px, e a mais larga: caixa 731); S09 "a few of the plan's clicks" (478 px; fica a omissao de 900, mais larga)
// v13 (S2): S07 "Game footage · the law, simplified for the game" / "FireSmart Canada: similar advice" (932 px: caixa 980)
// v19 (N2): S22 "Game simulation" / "not fire physics · sped up" (a 2.a linha passa a ser a mais larga): caixa medida no render, x 40-571
// (era 40-420), y 36-156 (as mesmas 2 linhas)
const LABEL_W = { S01: 732, S02: 732, S07: 980, S17a: 960, S22: 532, S27: 731 };
const LABEL_LINES = {};
const labelBox = (id, two) => {
  const lines = LABEL_LINES[id] ?? (two ? 2 : 1);
  const h = lines * 49.3 + 21;
  const x1 = 40 + (LABEL_W[id] ?? 900);
  return LABEL_BOTTOM.has(id) ? { x0: 40, x1, y0: 1044 - h, y1: 1044 } : { x0: 40, x1, y0: 36, y1: 36 + h };
};
const TWO_LINE = new Set(['S01', 'S02', 'S07', 'S09', 'S11', 'S17b', 'S22', 'S27']);
const NO_LABEL = new Set(['S05', 'S23b']); // v7 (R2): o S22 passou a ter etiqueta; v17 (E9): o S25 saiu
const s09 = sidecar('S09');
const atK = (track, k) => { let best = null; for (const it of track ?? []) if (!best || Math.abs(it.k - k) < Math.abs(best.k - k)) best = it; return best; };
// desenhos (overlays.json) que nunca podem ficar por baixo de uma legenda, e desde quando aparecem
const DRAWN = [
  { shot: 'S17a', name: 'anel tracejado do "?"', track: overlays.S17aRing, from: CUE.sameCig - 0.05 },
  { shot: 'S17b', name: 'anel tracejado da beata', track: overlays.S17bRing, from: -1 },
  { shot: 'S27', name: 'anel tracejado do quartel', track: overlays.S27StationRing, from: CUE.even - 0.05 },
  { shot: 'S28', name: 'quartel (base)', track: overlays.S28Station, from: -1 },
  // v5: o quartel no S04, o plano inteiro (o letreiro BOMBEIROS, nit do auditor)
  { shot: 'S04', name: 'quartel', track: overlays.S04Station, from: -1 },
  { shot: 'S14', name: 'quartel (base)', track: overlays.S14Station, from: -1 },
  { shot: 'S13', name: 'quartel (base)', track: overlays.S13Station, from: -1 },
  // v7 (R3): a faixa da lei no S07 regravado (o centro de cada quadrado que brilha, encostado ao Parque)
  { shot: 'S07', name: 'faixa da lei (S07)', track: overlays.S07Band, from: -1 },
];
for (const c of CARDS) {
  const b = boxOf(c);
  const hits = new Map();
  const add = (k) => hits.set(k, (hits.get(k) ?? 0) + 1);
  for (let f = Math.round(c.from * FPS); f < Math.round(c.to * FPS); f++) {
    const id = shotAt(f);
    const k = f - cutAt(id, FPS) + (kCut[id] ?? 0);
    if (!NO_LABEL.has(id)) {
      const lb = labelBox(id, TWO_LINE.has(id));
      if (b.x0 < lb.x1 && b.x1 > lb.x0 && b.y0 < lb.y1 && b.y1 > lb.y0) add(`etiqueta ${id}`);
    }
    for (const file of FILES[id] ?? [CINEMA_FILES[id] ?? id]) {
      const sc = sidecar(file);
      if (!sc) continue;
      const fr = sc.frames.find((x) => x.k === k);
      for (const m of fr?.markers ?? []) {
        if (m.x < 0 || m.x > 1920 || m.y < 0 || m.y > 1080) continue;
        const cy = m.box ? m.box[1] + m.box[3] / 2 : m.y - 13;
        if (inside(b, m.x, cy)) add(`${m.kind} em ${id}`);
      }
    }
    for (const d of DRAWN) {
      if (d.shot !== id || !d.track || f / FPS < d.from) continue;
      const it = atK(d.track, k);
      const pts = it?.pts ?? [];
      if (pts.some(([x, y]) => x > b.x0 - 4 && x < b.x1 + 4 && y > b.y0 - 4 && y < b.y1 + 4)) add(`${d.name} (${id})`);
    }
    if (id === 'S09' && s09) for (const a of s09.actions) {
      if (a.pixel && Math.abs(k / FPS - a.t) < 0.5 && inside(b, a.pixel[0], a.pixel[1], 30)) hits.set('clique S09', 1);
    }
    // v5: os aneis laranja dos "?" (S08 depois de "question mark"; S09 de "question" ate "houses"), raio 54 px
    // v19 (S1): o S08 tem o seu anel (S08_RING em src/scenes/Play.tsx: raio 64, traco 11, contorno 3.25 px): a borda de fora fica a
    // S08_RING_OUT px do centro; o "?" perto do quartel ("20,10") da um pulso (+35% no raio, +30% no traco) de 0.35 a 0.85 s depois de
    // aparecer. O S09 fica com Q_RING (54 + 3.5 + 1.75 = 59: a margem de sempre, 58).
    // v20 (N2): o S09 tem S09_RING (raio 54, traco 11, contorno 3.25 px, como o S08): a margem passa a ser a borda de fora, S09_RING_OUT
    // (54 + 5.5 + 3.25 = 62.75 px; era 58).
    const ringOn = (id === 'S08' && f / FPS >= CUE.question8) || (id === 'S09' && f / FPS >= CUE.question9 - 0.05 && f / FPS <= CUE.houses9 + 0.3);
    if (ringOn) for (const [key, track] of Object.entries(overlays[`${id}Mystery`] ?? {})) {
      const m = atK(track, k);
      if (!m || Math.abs(m.k - k) > 1 || m.x < 0 || m.x > 1920 || m.y < 0 || m.y > 1080) continue;
      let R = id === 'S08' ? S08_RING_OUT : S09_RING_OUT;
      if (id === 'S08' && key === '20,10') {
        const first = track.find((p) => p.k >= Math.round(CUE.question8 * FPS) - cutAt('S08', FPS) + (kCut.S08 ?? 0) && p.x > 50 && p.x < 1870 && p.y > 60 && p.y < 1030);
        const tp = first ? (k - first.k) / FPS - 0.35 : -1;
        if (tp >= 0 && tp <= 0.5) R = S08_RING_PULSE_OUT;
      }
      if (m.x + R > b.x0 && m.x - R < b.x1 && m.y + R > b.y0 && m.y - R < b.y1) add(`anel do "?" (${id})`);
    }
  }
  const label = `frase ${c.line} (${c.pos ?? 'bottom'}) "${flat(c.text).slice(0, 36)}..."`;
  if (hits.size === 0) ok(`${label}: nada tapado`);
  else {
    const list = [...hits.entries()].map(([k, v]) => `${k} (${v} fotog.)`).join(', ');
    const onlyLost = [...hits.keys()].every((k) => k.startsWith('lost'));
    // v5: o quartel do S04 (projetado agora no plano inteiro) fica por baixo das legendas 4 e 5 em baixo. As duas
    // saidas do v5-FIXES (ponto 9) foram medidas e nenhuma da "nada tapado": em cima, a legenda 4 tapa o topo da
    // manga do vento (ate 23 px no 1.o segundo de "That night's real wind") e obriga a etiqueta e as fontes a ir
    // para baixo a esquerda, por cima do quartel; acabar com a voz deixa um buraco de 0.2 s antes da legenda 5
    // (piscar). Fica em baixo, como no v4: excecao registada (review-v5/CORRECOES.md), mostrada aqui como aviso.
    const onlyS04 = [...hits.keys()].every((k) => k === 'quartel (S04)');
    if (onlyLost) note(`${label}: tapa aneis vermelhos ${list} (escolha do plano: em baixo tapava mais)`);
    else if (onlyS04) note(`${label}: tapa ${list} (excecao registada no v5: em cima tapava a manga; ver CORRECOES.md)`);
    else fail(`${label}: tapa ${list}`);
  }
}

// v7 (R3): a etiqueta do S07 tambem nao pode tapar a faixa da lei, em nenhum fotograma do plano no filme
{
  const lb = labelBox('S07', true);
  let n = 0, frames = 0;
  for (let f = cutAt('S07', FPS); f < cutAt('S07', FPS) + framesOf('S07', FPS); f++) {
    frames++;
    const it = atK(overlays.S07Band, f - cutAt('S07', FPS) + (kCut.S07 ?? 0));
    if ((it?.pts ?? []).some(([x, y]) => x > lb.x0 - 4 && x < lb.x1 + 4 && y > lb.y0 - 4 && y < lb.y1 + 4)) n++;
  }
  if (n) fail(`etiqueta do S07: tapa a faixa da lei em ${n} de ${frames} fotogramas`);
  else ok(`etiqueta do S07: nao tapa a faixa da lei (${frames} fotogramas)`);
}
// v19 (S1): os aneis do S08 (S08_RING, maiores) nunca por cima da etiqueta "Game footage" (caixa larga de 900 px, a conta de sempre), em
// nenhum fotograma desde que cada anel aparece (a mesma regra de src/scenes/Play.tsx: com "question mark" ou quando o "?" entra no quadro)
{
  const lb = labelBox('S08', TWO_LINE.has('S08'));
  const c0 = cutAt('S08', FPS), k0 = Math.round(CUE.question8 * FPS) - c0 + (kCut.S08 ?? 0);
  let n = 0, frames = 0, minGap = 1e9;
  for (const [key, track] of Object.entries(overlays.S08Mystery ?? {})) {
    const first = track.find((p) => p.k >= k0 && p.x > 50 && p.x < 1870 && p.y > 60 && p.y < 1030);
    if (!first) continue;
    for (let f = c0 + first.k - (kCut.S08 ?? 0); f < c0 + framesOf('S08', FPS); f++) {
      const k = f - c0 + (kCut.S08 ?? 0), m = atK(track, k);
      if (!m || Math.abs(m.k - k) > 1) continue;
      const tp = (k - first.k) / FPS - 0.35;
      const R = key === '20,10' && tp >= 0 && tp <= 0.5 ? S08_RING_PULSE_OUT : S08_RING_OUT;
      frames++;
      const dx = Math.max(lb.x0 - (m.x + R), (m.x - R) - lb.x1, 0), dy = Math.max(lb.y0 - (m.y + R), (m.y - R) - lb.y1, 0);
      minGap = Math.min(minGap, Math.max(dx, dy));
      if (dx === 0 && dy === 0) n++;
    }
  }
  const msg = `aneis do S08 (raio ${S08_RING.radius}, borda de fora ${S08_RING_OUT.toFixed(1)} px; no pulso ${S08_RING_PULSE_OUT.toFixed(1)}) contra a etiqueta "Game footage" (${lb.x0}-${lb.x1} x ${lb.y0}-${lb.y1.toFixed(0)}): ${frames} anel-fotogramas, folga minima ${minGap.toFixed(0)} px`;
  if (n) fail(`${msg}; TOCA em ${n}`); else ok(msg);
}

// ---------- 6. cortes ----------
console.log('\n== Cortes (nenhuma legenda fica num plano novo mais de 0.5 s depois de a voz acabar) ==');
const cuts = SHOTS.slice(1).map((s) => cutAt(s.id, FPS) / FPS);
for (const c of CARDS) {
  const last = CARDS.filter((x) => x.line === c.line).at(-1) === c;
  if (!last) continue;
  const vEnd = lineEnd(c.line);
  const cross = cuts.filter((t) => t > Math.max(c.from, vEnd) + 0.01 && t < c.to - 0.01);
  if (cross.length && c.to - cross[0] > 0.5) fail(`frase ${c.line}: a legenda atravessa o corte de ${cross[0].toFixed(2)} s e fica ${(c.to - cross[0]).toFixed(2)} s no plano seguinte depois da voz`);
}
ok('verificado');

// ---------- 7. (v11, E4) leitura dos ecras ----------
console.log('\n== Leitura dos ecras (v11, E4): 1.5 s + 1 s por cada 3 palavras/numeros, >= 3 s; numero grande >= 2.5 s depois de dito ==');
console.log('   (W nao conta as legendas, as etiquetas de honestidade do canto nem os creditos; saida = o fotograma do corte, ou o inicio do escurecimento)');
{
  const fadeStart = (totalFrames(FPS) - fadeFrames(FPS).black - fadeFrames(FPS).fade) / FPS;
  for (const x of readReport()) {
    // v12 (M1): exitShot null = a saida e um momento da voz (o "S23b-real": o inicio da frase 23, quando entra a linha laranja)
    const exit = x.exitShot === 'fade' ? fadeStart : x.exitShot === null ? Math.round(x.exit * FPS) / FPS : cutAt(x.exitShot, FPS) / FPS;
    const have = exit - x.t1, need = x.need - x.t1;
    const msg = `${x.id.padEnd(5)} W=${String(x.words).padStart(2)}  precisa ${need.toFixed(2)} s, tem ${have.toFixed(2)} s (de ${x.t1.toFixed(2)} a ${exit.toFixed(2)} s; folga ${(exit - x.need).toFixed(2)} s): ${x.what}`;
    if (exit + 1e-6 >= x.need) ok(`PASSA ${msg}`);
    else fail(`FALHA ${msg}`);
  }
  // v19 (N2): a etiqueta do S22 ("Game simulation / not fire physics · sped up", W 7; era W 5) nao conta no W dos ecras (e uma etiqueta
  // de honestidade do canto), mas tem de se poder ler: fica no ecra o S22 inteiro (do corte ao corte do S23a, contado por baixo: entra
  // dentro da dissolucao, antes do corte)
  const lab = { words: 7, from: cutAt('S22', FPS) / FPS, to: cutAt('S23a', FPS) / FPS };
  const e4 = Math.max(3, 1.5 + lab.words / 3), e5 = Math.max(4, 2 + lab.words / 2.5);
  const mLab = `etiqueta S22 W=${lab.words}  precisa ${e4.toFixed(2)} s (E4; ideal E5 ${e5.toFixed(2)} s), tem ${(lab.to - lab.from).toFixed(2)} s (de ${lab.from.toFixed(2)} a ${lab.to.toFixed(2)} s): "Game simulation / not fire physics · sped up"`;
  if (lab.to - lab.from + 1e-6 >= e5) ok(`PASSA ${mLab}`); else fail(`FALHA ${mLab}`);
}
{
  // v12 (M1): o mapa completo do S23b fica >= 1.5 s SEM legenda antes do corte seguinte (a legenda 24 sai antes). v17 (E9): o corte
  // seguinte e o S27 (a frase 25 e o S25 sairam); o respiro do mapa e um momento-chave (piso 2.0 s de
  // imagem depois de "shape"; ideal = a regra de leitura E5 do mapa: pausa 2.57 s, imagem 2.54 s a 2.1 palavras/s, a mesma imagem do ideal do
  // v16, que era a pausa de 2.94 s com o corte 0.4 s antes da frase 25; agora o corte e 0.03 s antes da 26: ver o "teste-respiros")
  const c24 = CARDS.filter((c) => c.line === 24).at(-1);
  const alone = cutAt('S27', FPS) / FPS - c24.to;
  const msg = `S23b: o mapa completo fica ${alone.toFixed(2)} s sem legenda antes do corte para o S27 (de ${c24.to.toFixed(2)} a ${(cutAt('S27', FPS) / FPS).toFixed(2)} s; meta >= 1.5 s)`;
  if (alone + 1e-6 >= 1.5) ok(msg); else fail(msg);
  // e o real sozinho antes de "It burns" (o fim do morph = o corte do S23b + 0.75 s)
  const real = Math.round(lineStart(23) * FPS) / FPS - (cutAt('S23b', FPS) / FPS + 0.75);
  const msg2 = `S23b: o mapa real fica ${real.toFixed(2)} s sozinho (do fim do morph ate "It burns"; meta >= 1.5 s)`;
  if (real + 1e-6 >= 1.5) ok(msg2); else fail(msg2);
}
{
  // v16 (E7): AS 120 NOITES (src/scenes/Nights.tsx). (a) os dados: as noites do perito e de "nao fazer nada" com a aldeia toda salva dao os
  // numeros do ecra (68 e 10, de 100) e os do Devpost; (b) o contador chega a 120 com "twenty"; (c) cada barra acaba antes do seu numero;
  // (d) nenhuma legenda do S22 toca nos blocos, nas barras, nos nomes, nos numeros nem no titulo. v17 (E7, S1): os mapas grandes e medios,
  // os "?", os pulsos, o rotulo e o contador por cima das barras; cada caixa so conta enquanto esta no ecra.
  const data = JSON.parse(readFileSync(new URL('src/data/nights120.json', ROOT), 'utf8'));
  const saved = (k) => data.nights.filter((x) => x[k].whole).length;
  const pe = Math.round((100 * saved('expert')) / data.nights.length), pn = Math.round((100 * saved('nothing')) / data.nights.length);
  const mData = `S22 (E7): ${data.nights.length} noites (sementes ${data.seeds.join('-')}); aldeia toda salva: perito ${saved('expert')} (${pe} em 100), nao fazer nada ${saved('nothing')} (${pn} em 100); o ecra mostra 68 e 10`;
  if (data.nights.length === 120 && pe === 68 && pn === 10) ok(mData); else fail(mData);
  const L = NIGHTS_LAYOUT, V = NIGHTS_V17, P = NIGHTS.P, c = NIGHTS.c;
  // v17 (E7): os mapas da 1.a noite em grande (>= 520 px, centrados; 105 px a 390); os seis "?" >= 40 px; os pulsos. v18 (E5): os dois em
  // grande >= 1.5 s (1.5*s numa voz mais rapida: NIGHTS_PLAN encolhe tudo na mesma proporcao), com >= 0.3 s de mapa parado antes de encolher
  const bigE = bigRectOf('expert'), bigN = bigRectOf('nothing'), med = mediumRectOf('expert');
  const ringD = 2 * 1.25 * (V.big.size / 32); // o diametro do anel dourado (o centro do traco), RING_R = 1.25 quadrados
  const bothBig = P.big1End - P.nothingIn[1], expertBig = P.big1End - P.morph[1];
  const mBig = `S22 (E7): 1.a noite em grande: ${bigE.w} px (perito a esquerda, x ${bigE.x}-${bigE.x + bigE.w}) e ${bigN.w} px ("Doing nothing" a direita, x ${bigN.x}-${bigN.x + bigN.w}), a 390 px de largura ${(bigE.w * 390 / 1920).toFixed(1)} px; os dois em grande ${bothBig.toFixed(2)} s (o do perito ${expertBig.toFixed(2)} s); os "?" com ${ringD.toFixed(1)} px de diametro (${(ringD * 390 / 1920).toFixed(1)} px a 390)`;
  const centred = Math.abs((bigE.x + bigN.x + bigN.w) / 2 - 960) < 1;
  if (bigE.w >= 520 && bigE.w * 390 / 1920 >= 105 && centred && bothBig >= 1.5 * P.s - 1e-3 && ringD >= 40 && ringD * 390 / 1920 >= 8) ok(mBig); else fail(mBig);
  // v18 (E5): A PONTE, UMA COISA DE CADA VEZ (em fotogramas, como o render os ve). 1) a dissolucao do S21 (DISSOLVE_LEAD: acaba antes do
  // corte) e a troca da etiqueta (a mesma conta que labelSegments em src/SameNight.tsx: "Game footage" sai no 1.o terco, "Game simulation"
  // entra em metade da dissolucao) e da legenda (a antiga sai depois de a dissolucao acabar, a nova no corte) acontecem com a malha parada; 2) a malha fica parada >= 0.3 s desde que esta
  // >= 80% opaca; 3) desdobra >= 0.45 s (MORPH_BEZIER), a comecar >= 0.2 s depois da troca da legenda, e nenhum fotograma muda a escala
  // (a raiz da area da malha, src/data/bridge21.json) mais de 25%; 4) depois "Doing nothing" (o mapa, os nomes e o contador) e so depois o pulso
  {
    const fc = cutAt('S22', FPS), d = DISSOLVE_AFTER.S21 ?? 0, early = DISSOLVE_LEAD.S21 ?? d / 2;
    const dis0 = fc - early, dis1 = dis0 + d, op80 = dis0 + 0.8 * d;
    const labOut = [dis0, dis0 + Math.round(d / 3)], labIn = [dis0 + Math.round(d / 3), dis0 + Math.round(d / 3) + Math.round(d / 2)];
    const capIn = CARDS.filter((cd) => Math.abs(cd.from * FPS - fc) < 1.5).map((cd) => Math.round(cd.from * FPS));
    const capOut = CARDS.filter((cd) => cd.to * FPS <= fc + 1e-6 && cd.to * FPS > fc - 30).map((cd) => Math.round(cd.to * FPS));
    const capSwap = Math.max(...capIn, ...capOut);
    const m0 = (c + P.morph[0]) * FPS, m1 = (c + P.morph[1]) * FPS; // em fotogramas (fracionarios)
    const firstMove = Math.floor(m0) + 1, lastMove = Math.ceil(m1); // o 1.o fotograma com a malha fora do sitio; o 1.o com ela assente
    const bez = (x1, y1, x2, y2) => (x) => {
      const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
      const sx = (u) => ((ax * u + bx) * u + cx) * u, sy = (u) => ((ay * u + by) * u + cy) * u;
      let lo = 0, hi = 1; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (sx(m) < x) lo = m; else hi = m; }
      return sy((lo + hi) / 2);
    };
    const E = bez(...MORPH_BEZIER);
    const B = JSON.parse(readFileSync(new URL('src/data/bridge21.json', ROOT), 'utf8')), NB = 32, V0 = B.V;
    const to = bigRectOf('expert');
    const ring = (p) => {
      const at = (i, j) => { const k = 2 * (j * (NB + 1) + i); return [V0[k] + (to.x + (i * to.w) / NB - V0[k]) * p, V0[k + 1] + (to.y + (j * to.h) / NB - V0[k + 1]) * p]; };
      const r = []; for (let i = 0; i <= NB; i++) r.push(at(i, 0)); for (let j = 1; j <= NB; j++) r.push(at(NB, j)); for (let i = NB - 1; i >= 0; i--) r.push(at(i, NB)); for (let j = NB - 1; j > 0; j--) r.push(at(0, j));
      return r;
    };
    const scaleOf = (p) => { const r = ring(p); let A = 0; for (let k = 0; k < r.length; k++) { const [x1, y1] = r[k], [x2, y2] = r[(k + 1) % r.length]; A += x1 * y2 - x2 * y1; } return Math.sqrt(Math.abs(A) / 2); };
    const pAt = (f) => E(Math.min(1, Math.max(0, (f - m0) / (m1 - m0))));
    let worst = 0, worstAt = 0;
    for (let f = firstMove - 1; f < lastMove; f++) { const r = Math.max(scaleOf(pAt(f)) / scaleOf(pAt(f + 1)), scaleOf(pAt(f + 1)) / scaleOf(pAt(f))) - 1; if (r > worst) { worst = r; worstAt = f + 1; } }
    const still = firstMove - 1 - op80; // fotogramas de malha parada desde os 80% (o ultimo parado e firstMove - 1)
    const nIn0 = (c + P.nothingIn[0]) * FPS, nIn1 = (c + P.nothingIn[1]) * FPS, pul = (c + P.p1) * FPS;
    const sec = (f) => (f / FPS).toFixed(3);
    const mBridge = `S22 (v18, E5) a ponte: dissolucao ${sec(dis0)}-${sec(dis1)} s (80% opaca em ${sec(op80)} s); etiqueta "Game footage" sai ${sec(labOut[0])}-${sec(labOut[1])} s, "Game simulation" entra ${sec(labIn[0])}-${sec(labIn[1])} s; legenda antiga sai em ${sec(Math.max(...capOut))} s, a nova entra em ${sec(Math.max(...capIn))} s; malha parada ate ${sec(firstMove - 1)} s (${(still / FPS).toFixed(3)} s desde os 80%, ${((firstMove - 1 - dis1) / FPS).toFixed(3)} s toda opaca); desdobra ${sec(m0)}-${sec(m1)} s (${((m1 - m0) / FPS).toFixed(3)} s; o 1.o fotograma mexido e ${sec(firstMove)} s, ${((firstMove - capSwap) / FPS).toFixed(3)} s depois da legenda; a curva comeca ${((m0 - capSwap) / FPS).toFixed(3)} s depois); pior fotograma: a escala muda ${(100 * worst).toFixed(1)}% (em ${sec(worstAt)} s; meta <= 25%); "Doing nothing" ${sec(nIn0)}-${sec(nIn1)} s; pulso ${sec(pul)} s`;
    const okBridge = labIn[1] <= m0 && capSwap <= m0 && Math.max(...capOut) >= dis1 && still + 1e-6 >= 0.3 * FPS * P.s - 0.03 && (m1 - m0) / FPS + 1e-6 >= 0.45 * P.s && (m0 - capSwap) / FPS + 1e-6 >= 0.2 * P.s && worst <= 0.25 && nIn0 + 1e-6 >= m1 && pul + 1e-6 >= nIn1;
    if (okBridge) ok(mBridge); else fail(mBridge);
    // a 1.a noite: a ultima mudanca (o flip do plano com mais passos) e o 1.o fotograma a encolher
    const sh0 = NIGHTS.shown[0];
    const firstDone = Math.ceil(sh0.flip * FPS - 1e-6), firstShrink = Math.floor((c + P.toMedium[0]) * FPS + 1e-6) + 1;
    const tail = (firstShrink - firstDone) / FPS;
    const mTail = `S22 (v18, E5) a 1.a noite: o fogo acaba (a ultima mudanca) em ${sec(firstDone)} s, os mapas comecam a encolher em ${sec(firstShrink)} s: ${firstShrink - firstDone} fotogramas iguais (${tail.toFixed(3)} s parada; meta >= 0.3 s); os dois em grande ${bothBig.toFixed(3)} s (meta >= ${(1.5 * P.s).toFixed(3)} s)`;
    if (tail + 1e-6 >= 0.3 * P.s && firstShrink > firstDone) ok(mTail); else fail(mTail);
  }
  const pulses = NIGHTS.pulses ?? [];
  const mPulse = `S22 (E7): os pulsos (anel laranja 1x -> 2x em 0.4 s nos dois mapas) em ${pulses.map((x) => x.toFixed(2)).join(', ')} s = o inicio de cada noite mostrada (${NIGHTS.shown.map((x) => x.from.toFixed(2)).join(', ')} s); 2.a noite em medio ${med.w} px durante ${(P.n2End - P.p2).toFixed(2)} s; 3.a noite em medio: ${P.third ? 'sim' : `nao cabe (A = ${P.A.toFixed(2)} s, precisa de ${(3.8 + 0.75).toFixed(2)} s: fica a 2.a)`}`;
  if (pulses.length === NIGHTS.shown.length && pulses.every((x, i) => Math.abs(x - NIGHTS.shown[i].from) < 1 / FPS) && med.w >= 280 && med.w <= 320 && P.n2End - P.p2 >= 0.45) ok(mPulse); else fail(mPulse);
  // (b) o contador chega a 120 com "twenty"
  const twenty = NIGHTS.fillTo;
  const mCount = `S22 (E7): a 1.a noite joga sozinha ${(NIGHTS.starts[1] - NIGHTS.starts[0]).toFixed(2)} s, a 2.a ${(NIGHTS.starts[2] - NIGHTS.starts[1]).toFixed(2)} s; as outras 118 de ${NIGHTS.gridFrom.toFixed(2)} a ${NIGHTS.starts[119].toFixed(2)} s ("twenty" = ${twenty.toFixed(2)} s); o contador mostra 120 ate ${NIGHTS.morph.toFixed(2)} s`;
  if (Math.abs(NIGHTS.starts[119] - twenty) < 1 / FPS && NIGHTS.starts[1] - NIGHTS.starts[0] >= 0.5) ok(mCount); else fail(mCount);
  // (S1) o rotulo entra com o pulso da 2.a noite e sai antes de o contador se mexer; o contador muda de sitio (~0.3 s) e so depois entra o
  // titulo (~0.2 s): nunca texto por cima de texto. O contador fica por cima das barras (>= 52 px, creme apagado)
  const lab = { in0: NIGHTS.label, in1: NIGHTS.label + 0.25, out0: NIGHTS.labelOut, out1: NIGHTS.labelOut + 0.25 };
  const mSeq = `S22 (S1): rotulo entra ${lab.in0.toFixed(2)}-${lab.in1.toFixed(2)} s (pulso da 2.a noite ${(pulses[1] ?? NaN).toFixed(2)} s), sai ${lab.out0.toFixed(2)}-${lab.out1.toFixed(2)} s; o contador muda ${NIGHTS.counterMove.toFixed(2)}-${(NIGHTS.counterMove + 0.3).toFixed(2)} s (${V.counter.fontSize} -> ${V.counter.fontSizeSmall} px); o titulo entra ${NIGHTS.titleIn.toFixed(2)}-${(NIGHTS.titleIn + 0.2).toFixed(2)} s; as noites voam ${NIGHTS.morph.toFixed(2)} s`;
  if (Math.abs(lab.in0 - (pulses[1] ?? -9)) < 1 / FPS && lab.out1 <= NIGHTS.counterMove + 1e-6 && NIGHTS.counterMove + 0.3 <= NIGHTS.titleIn + 1e-6 && V.counter.fontSizeSmall >= 52) ok(mSeq); else fail(mSeq);
  const mBars = `S22 (E7): a barra do perito acaba em ${NIGHTS.morphTo.toFixed(2)} s, o 68 entra em ${NUM68_AT.toFixed(2)} s; a de "nao fazer nada" acaba em ${NIGHTS.doingMorphTo.toFixed(2)} s, o 10 entra em ${CUE.ten.toFixed(2)} s; as molduras ficam ${(NIGHTS.morph - NIGHTS.frames).toFixed(2)} s e ${(NIGHTS.doingMorph - NIGHTS.doing).toFixed(2)} s antes de voar`;
  if (NIGHTS.morphTo <= NUM68_AT + 1e-6 && NIGHTS.doingMorphTo <= CUE.ten + 1e-6 && NIGHTS.morph - NIGHTS.frames >= 0.5 && NIGHTS.doingMorph - NIGHTS.doing >= 0.3) ok(mBars); else fail(mBars);
  // (d) as caixas, cada uma com o tempo em que esta no ecra
  const cBig = (V.counter.fontSize * 16 * 0.457) / 2, cSmall = (V.counter.fontSizeSmall * 16 * 0.457) / 2; // "Played 120 times"
  const boxes = [
    { name: 'o contador (em cima)', x0: 960 - cBig, x1: 960 + cBig, y0: V.counter.top, y1: V.counter.top + V.counter.fontSize * 1.12, from: c, to: NIGHTS.counterMove + 0.3 },
    { name: 'o contador (por cima das barras)', x0: 960 - cSmall, x1: 960 + cSmall, y0: V.counter.topSmall, y1: V.counter.topSmall + V.counter.fontSizeSmall * 1.12, from: NIGHTS.counterMove, to: 1e9 },
    { name: 'o titulo', x0: 120, x1: 1800, y0: L.title.top, y1: L.title.top + L.title.fontSize * 1.12, from: NIGHTS.titleIn, to: 1e9 },
    { name: 'os mapas grandes e os nomes', x0: bigE.x - 12, x1: bigN.x + bigN.w + 12, y0: V.big.top + V.names.dy, y1: V.big.top + V.big.size + 12, from: c, to: c + P.toCell[0] + 0.1 },
    { name: 'os blocos de noites e os nomes', x0: BLOCK_X, x1: BLOCK_X + BLOCK_W, y0: L.blockTop.expert + L.blockLabel.dy, y1: NIGHTS_BOTTOM, from: c + P.toCell[0], to: 1e9 },
    { name: 'as barras, os nomes e os numeros', x0: L.barLabel.right - L.barLabel.width, x1: L.barNumber.x + 200, y0: L.railTop.expert - 10, y1: L.railTop.nothing + L.rail.h + 10, from: NIGHTS.morph, to: 1e9 },
  ];
  const label = { name: 'o rotulo "Each time, the fire starts at a random ?"', ...LABEL_BOX, from: lab.in0, to: lab.out1 };
  const f0 = cutAt('S22', FPS), f1 = cutAt('S23a', FPS);
  const meet = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0 && a.from < b.to && a.to > b.from;
  const hits = [];
  for (const cd of CARDS) {
    const a = Math.max(f0, Math.round(cd.from * FPS)), z = Math.min(f1, Math.round(cd.to * FPS));
    if (z <= a) continue;
    const bx = { ...boxOf(cd), from: a / FPS, to: z / FPS };
    for (const b of [...boxes, label]) if (meet(bx, b)) hits.push(`"${flat(cd.text).slice(0, 24)}..." x ${b.name}`);
  }
  const lb = { ...labelBox('S22', true), from: c, to: 1e9 };
  const labelHit = [...boxes, label].filter((b) => meet(lb, b)).map((b) => b.name);
  const rotHit = boxes.filter((b) => meet(label, b)).map((b) => b.name);
  const capTop = Math.min(...CARDS.filter((cd) => Math.round(cd.to * FPS) > f0 && Math.round(cd.from * FPS) < f1).map((cd) => boxOf(cd).y0));
  const mBox = `S22 (E7): as legendas do S22 comecam em y ${capTop.toFixed(0)} e o ecra acaba em y ${NIGHTS_BOTTOM} (folga ${(capTop - NIGHTS_BOTTOM).toFixed(0)} px); a etiqueta "Game simulation" acaba em x ${lb.x1.toFixed(0)}, y ${lb.y1.toFixed(0)}; o rotulo vai de x ${LABEL_BOX.x0.toFixed(0)} a ${LABEL_BOX.x1.toFixed(0)}, y ${LABEL_BOX.y0} a ${LABEL_BOX.y1.toFixed(0)} (o disco "?" com ${V.label.disc} px)${hits.length ? `; TOCA: ${hits.join('; ')}` : ''}${labelHit.length ? `; a etiqueta toca em ${labelHit.join(', ')}` : ''}${rotHit.length ? `; o rotulo toca em ${rotHit.join(', ')}` : ''}`;
  if (hits.length || labelHit.length || rotHit.length || V.label.disc < 48) fail(mBox); else ok(mBox);
}
{
  // v11 (E4): os numeros que sairam do video nao podem estar em nenhuma legenda
  const OUT = ['0.65', '0.47', '0.68', '0.78', '1,000', '1000', '%'];
  const hits = CARDS.filter((c) => OUT.some((o) => c.text.includes(o)));
  if (hits.length) fail(`numeros que sairam do video nas legendas: ${hits.map((c) => c.text).join(' | ')}`);
  else ok('nenhuma legenda tem 0.65, 0.47, 0.68, 0.78, 1,000 nem %');
}

// ---------- 8. (v13, E5) os respiros elasticos e a regra de leitura E5 (o ideal) ----------
{
  const mm = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  console.log(`\n== Respiros (v13, E5): minimo E4, ideal E5, o que ficou (os respiros enchem ate ${mm(ELASTIC.fill.limit)}) ==`);
  const T = ELASTIC.fill.tiers;
  const pct = (t) => (T[t].extra > 1e-9 ? `${Math.round((100 * T[t].given) / T[t].extra)}%` : '-');
  console.log(`   minimo E4 ${ELASTIC.fill.minTotal.toFixed(1)} s, ideal E5 ${ELASTIC.fill.idealTotal.toFixed(1)} s, filme ${(totalFrames(FPS) / FPS).toFixed(1)} s; encheu ${ELASTIC.fill.used.toFixed(2)} s: momentos-chave ${T.key.given.toFixed(2)}/${T.key.extra.toFixed(2)} s (${pct('key')}), jogo ${T.game.given.toFixed(2)}/${T.game.extra.toFixed(2)} s (${pct('game')}), outros ecras ${T.read.given.toFixed(2)}/${T.read.extra.toFixed(2)} s (${pct('read')})`);
  // v14: as etapas (os pisos antes dos ideais)
  ELASTIC.fill.stages.forEach((st, i) => console.log(`   etapa ${i + 1}: ${st.why}: ${st.given.toFixed(2)} de ${st.want.toFixed(2)} s`));
  for (const b of ELASTIC.breaths) {
    const g = BREATH_GAME.find((x) => x.pauseLine === b.line);
    // v14: a imagem depois da frase em todos os respiros com corte (b.image); o ideal so nos do jogo e do S14/S27 (BREATH_GAME)
    const img = b.image !== null ? `; imagem depois da frase ${b.image.toFixed(2)} s${g ? ` (E4 ${(b.min + g.cutOff).toFixed(2)}, ideal ${g.ideal.toFixed(2)})` : ''}${b.cap !== null ? `; a toma da no maximo ${b.cap.toFixed(2)} s de pausa` : ''}` : '';
    const where = b.line === 'end' ? 'o cartao final sozinho' : `antes da frase ${b.line}`;
    const line = `${b.shot.padEnd(4)} ${b.tier.padEnd(4)} ${where}: minimo ${b.min.toFixed(2)} s, ideal ${b.ideal.toFixed(2)} s, ficou ${b.final.toFixed(2)} s${img}`;
    if (b.final + 1e-6 < b.min && ELASTIC.level < 0) fail(`abaixo do minimo E4: ${line}`); else ok(line);
  }
  if (VOICE.source !== 'voice' && ELASTIC.fill.used > 1e-6 && totalFrames(FPS) / FPS > BREATH_FILL.simulated + 1e-6) fail(`com a voz simulada o filme passa de ${mm(BREATH_FILL.simulated)}`);
  console.log('\n== Leitura dos ecras com a regra E5 (o ideal: 2 s + 1 s por cada 2.5 palavras/numeros, >= 4 s; numero grande >= 3 s depois de dito) ==');
  console.log('   (so informacao: os respiros enchem ate ela enquanto o filme couber; o minimo e a E4, acima)');
  for (const x of readReportE5()) {
    const have = x.exit - x.t1, need = x.need - x.t1;
    console.log(`   ${x.slack >= -1e-3 ? 'E5 cumprida ' : 'E5 por encher'} ${x.id.padEnd(9)} W=${String(x.words).padStart(2)}  ideal ${need.toFixed(2)} s, tem ${have.toFixed(2)} s${x.slack < -1e-3 ? ` (faltam ${(-x.slack).toFixed(2)} s)` : ''}`);
  }
}

// ---------- 9. (v14, S1) o som do jogo nos cortes ----------
{
  console.log('\n== Som do jogo nos cortes (v14, S1): o handle usado + a cauda do som (8 fotogramas; 22 antes de um grafico sem som) contra o gravado ==');
  console.log('   (se o som acaba antes do fim da cauda, a descida faz-se mais cedo, dentro do plano, com >= 8 fotogramas: src/cinemaShots.ts soundFadeOf)');
  for (const [i, s] of SHOTS.entries()) {
    const file = CINEMA_FILES[s.id];
    const j = file && sidecar(file);
    if (!j) continue;
    const tail = soundTailOf(SHOTS[i + 1]?.id);
    const avail = j.clock.framesMain + j.clock.postFrames - ((kCut[s.id] ?? 0) + framesOf(s.id));
    const msg = `${s.id.padEnd(5)} o som tem ${avail} fotograma(s) depois do corte; a cauda pede ${tail}`;
    if (avail < tail) note(`${msg}: a descida comeca ${tail - avail} fotograma(s) mais cedo, dentro do plano (o som nunca para a seco)`);
    else ok(msg);
  }
}

console.log(`\n${CARDS.length} cartoes, ${n} frases. ${bad ? bad + ' problema(s).' : 'Tudo certo.'}${warn ? ` ${warn} aviso(s).` : ''}`);
process.exit(bad ? 1 : 0);
