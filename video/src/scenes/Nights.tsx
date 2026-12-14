// v16 (E7, o estudante depois do v15: "nao e possivel entender 'we played the same night 120 times' ... eu nao vejo isso acontecendo"):
// AS 120 NOITES A ACONTECER, e as barras 68 / 10 nascem delas.
//
// Os dados sao REAIS: scripts/nights120.mjs joga as 120 sementes do tests/balance.test.js (1-120) com o codigo do jogo (src/sim) e
// escreve src/data/nights120.json: para cada noite e cada plano (o do perito e "nao fazer nada"), o mapa, onde o cigarro caiu, em que
// passo cada quadrado comecou a arder e se a aldeia ficou toda salva (3 estrelas). Aqui so se DESENHA isso (nada e inventado).
// v17 (E7, Ronda 13: a 1.a noite grande e ao centro; "cada vez o fogo comeca num ? ao acaso"):
//   0. A PONTE: o fim do S21 (a orbita parada sobre a aldeia do perito, de dia) funde-se no mapa da 1.a noite do perito: cada quadrado do
//      mapa nasce EXATAMENTE em cima do chao do 3D (os cantos de cada quadrado projetados pela camara do S21: src/data/bridge21.json,
//      scripts/bridge21.mjs), com os seis "?" em aneis dourados em cima dos "?" do jogo, e assenta em grande a esquerda (como o S04 -> S05);
//   1. A 1.a NOITE EM GRANDE (520 px cada mapa): o perito a esquerda, "Doing nothing" a direita (entra a seguir), os nomes por cima, os seis
//      "?" com aneis dourados. O fogo nasce: o "?" escolhido pulsa nos dois mapas (um anel laranja que cresce 2x em 0.4 s) e o fogo espalha-se
//      devagar (~1.5 s; amarelo/laranja a arder, castanho escuro ardido, vermelho = casa ou quartel perdido). O contador "Played 1 time" entra;
//   2. A 2.a NOITE EM MEDIO (300 px): os mapas encolhem e passam a noite seguinte (o mapa limpo outra vez); o "?" dela pulsa (outro sitio) e
//      entra o rotulo "Each time, the fire starts at a random ?". Depois os mapas voam para a casa da 2.a noite e aparecem os dois blocos de 120
//      casas (a 1.a noite ja esta na 1.a casa). A noite j esta na mesma casa nos dois blocos (a mesma sorte, os dois planos);
//   3. as outras noites comecam cada vez mais depressa, ate a 120.a com "twenty"; o contador chega a 120;
//   4. "saved the whole village": as noites do perito com a aldeia TODA salva ficam com moldura creme, as outras escurecem;
//   5. antes de "sixty-eight": o rotulo sai, o contador sobe e encolhe (S1: fica por cima das barras, creme apagado), as 120 noites do perito
//      voam para a calha (82 de 120 = 68.3%) e entra o titulo; o 68 entra com o 2.o cartao;
//   6. "Doing nothing": o mesmo no bloco de baixo (12 de 120 = 10%); o 10 entra com "ten".
// Os tempos estao em src/timeline.ts (NIGHTS; o plano das primeiras noites em src/narration.ts, NIGHTS_PLAN) e a geometria em
// src/scenes/nightsLayout.ts.
import React from "react";
import { AbsoluteFill, interpolate, Easing, useVideoConfig } from "remotion";
import bridge from "../data/bridge21.json";
import data from "../data/nights120.json";
import { CUE, NIGHTS_LABEL } from "../narration";
import { COLORS, FONT } from "../theme";
import { NIGHTS, NUM68_AT, cutAt, FPS } from "../timeline";
import { BLOCK_X, MORPH_BEZIER, NIGHTS_LAYOUT as L, NIGHTS_V17 as V, bigRectOf, cellRect, mediumRectOf, sliceRect } from "./nightsLayout";
import { clamp, useShotTime } from "./shotClock";

type Night = { stars: number; whole: boolean; ignition: { x: number; y: number }; steps: number; burn: string };
type PlanKey = "expert" | "nothing";
type Rect = { x: number; y: number; w: number; h: number };
const PLANS: PlanKey[] = ["expert", "nothing"];
const NIGHT_LIST = (data as unknown as { nights: Record<PlanKey, Night>[] }).nights;
const N = 32; // o mapa e 32 x 32
const ALPHA = data.burnAlphabet;
const CANDIDATES = data.candidates as { x: number; y: number }[];
const BRIDGE = bridge as unknown as { V: number[]; depth: number[]; engineMarks: [number, number][]; marks: { x: number; y: number; sx: number; sy: number; tile: number }[] };
// o raio de um anel = RING_R x o lado de um quadrado; o marcador "?" do jogo tem 26 px (src/render/ui/hud.css), raio 13
const RING_R = 1.25;
const GAME_MARKER_R = 13;

// as cores dos quadrados (vista de cima; as mesmas familias do jogo)
const TILE: Record<string, string> = {
  G: "#8fae4f", // erva
  B: "#6b8737", // mato
  E: "#2f5d34", // eucalipto
  O: "#4a7d3a", // folhosas
  H: "#f3e6c8", // casa
  S: "#f3e6c8", // o quartel (no codigo "school")
  R: "#7b746c", // estrada
  W: "#3d6f9e", // agua
  C: "#c8a76a", // limpo
  F: "#d9c08a", // corta-fogo
};
const FIRE_NEW = "#ffd54a"; // os primeiros passos a arder
const FIRE = "#ff8a1f"; // a arder
const ASH = "#2b1d16"; // ardido
const LOST = "#e0412a"; // casa ou quartel perdido (o vermelho dos aneis do S27)
const IGNITE = "#fff2a8"; // onde o cigarro caiu (o 1.o instante)
const SLOT = "#241b15"; // uma casa ainda vazia
const RAIL_BG = "#3a2f27";
const NUM_NOTHING = "#ff7a5c"; // v13 (N2): o "10" (contraste em protanopia)
const INK = "#3b2a1e"; // o --ink do jogo (o contorno e o "?" dos marcadores)
const BURN_STEPS = 6; // quantos passos um quadrado fica "a arder" antes de ficar ardido
const STEPS_PER_SEC = 80; // a velocidade a que cada noite da grelha joga (passos do simulador por segundo)
const rgb = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const RGB = Object.fromEntries([...Object.entries(TILE), ["fireNew", FIRE_NEW], ["fire", FIRE], ["ash", ASH], ["lost", LOST], ["ignite", IGNITE]].map(([k, v]) => [k, rgb(v)]));

// o passo em que cada quadrado comecou a arder (-1 = nunca), por noite e por plano (calculado uma vez)
const FIRST: Record<PlanKey, Int16Array[]> = { expert: [], nothing: [] };
for (const plan of PLANS) {
  for (const n of NIGHT_LIST) {
    const a = new Int16Array(N * N);
    for (let k = 0; k < N * N; k++) a[k] = n[plan].burn[k] === "." ? -1 : ALPHA.indexOf(n[plan].burn[k]) * 2;
    FIRST[plan].push(a);
  }
}
const MAP: Record<PlanKey, string[]> = { expert: data.expertMap, nothing: data.map };
const isBuilding = (ch: string) => ch === "H" || ch === "S";
// v17 (E7): as noites em grande/medio jogam mais devagar do que as da grelha (a mesma velocidade nos dois planos: e a mesma noite). As da
// grelha a 80 passos/s, como no v16.
// v18: cada noite mostrada tem o seu RELOGIO (src/timeline.ts, NIGHTS.shown): o passo do simulador em cada instante, o mesmo nos dois
// planos. birth (N1): durante os primeiros birth s so se veem os passos 0 e 2 (o fogo pequeno no "?", <= 13 quadrados; o burn tem resolucao
// de 2 passos); depois a velocidade e constante ate ao ULTIMO passo, 1 fotograma antes do flip; no flip os quadrados ainda a arder ficam
// ardidos (a ultima mudanca visivel) e o mapa fica parado ate ao fim da fase (1.a noite: 0.3 s, E5).
const SHOWN = new Map(NIGHTS.shown.map((s) => [s.j, s]));
const FLIP_GAP = 1 / 30;
const BIRTH_STEP = 4;
const maxStepsOf = (j: number) => Math.max(NIGHT_LIST[j].expert.steps, NIGHT_LIST[j].nothing.steps, 1);
// o passo do relogio da noite mostrada j, el s depois do pulso
export const clockOf = (j: number, el: number) => {
  const sh = SHOWN.get(j)!;
  const S = maxStepsOf(j);
  if (el <= 0) return 0;
  const b = Math.min(sh.birth, S >= BIRTH_STEP ? sh.birth : 0);
  if (b > 0 && el < b) return (BIRTH_STEP - 0.01) * (el / b);
  const s0 = b > 0 ? BIRTH_STEP : 0;
  const end = sh.flip - sh.from - FLIP_GAP;
  return s0 + (S - s0) * Math.min(1, (el - b) / Math.max(1e-3, end - b));
};
// quando (s depois do pulso) o relogio da noite mostrada j chega ao passo n (o inverso de clockOf)
const reachOf = (j: number, n: number) => {
  const sh = SHOWN.get(j)!;
  const S = maxStepsOf(j);
  const b = Math.min(sh.birth, S >= BIRTH_STEP ? sh.birth : 0);
  const end = sh.flip - sh.from - FLIP_GAP;
  if (b > 0 && n < BIRTH_STEP) return (b * n) / (BIRTH_STEP - 0.01);
  const s0 = b > 0 ? BIRTH_STEP : 0;
  return b + ((n - s0) / Math.max(1e-6, S - s0)) * (end - b);
};
// a velocidade do fogo de uma noite mostrada fora do nascimento (passos do simulador por segundo), para os relatorios
export const spreadRateOf = (j: number) => {
  const sh = SHOWN.get(j)!;
  const S = maxStepsOf(j);
  const b = Math.min(sh.birth, S >= BIRTH_STEP ? sh.birth : 0);
  return (S - (b > 0 ? BIRTH_STEP : 0)) / (sh.flip - sh.from - FLIP_GAP - b);
};
// quanto tempo a noite j de um plano demora a jogar (s), ate ao flip (done)
export const playSec = (j: number, n: Night) => (SHOWN.has(j) ? reachOf(j, n.steps) + FLIP_GAP : 0.25 + n.steps / STEPS_PER_SEC);
// o passo de uma noite de um plano, el s depois de comecar
const stepOf = (j: number, n: Night, el: number, ps: number) => (SHOWN.has(j) ? Math.min(n.steps, clockOf(j, el)) : Math.max(0, (el / ps) * n.steps));
// o "?" escolhido em cada noite: o candidato onde o cigarro caiu no mapa de "nao fazer nada" (no do perito o cigarro pode cair um quadrado ao
// lado: o perito limpou a volta do "?")
export const chosenOf = (j: number) => {
  const ig = NIGHT_LIST[j].nothing.ignition;
  let best = CANDIDATES[0];
  for (const c of CANDIDATES) if (Math.hypot(c.x - ig.x, c.y - ig.y) < Math.hypot(best.x - ig.x, best.y - ig.y)) best = c;
  return best;
};

// a ordem na calha: as noites com a aldeia toda salva primeiro (pela ordem das sementes), depois as outras
const RANK: Record<PlanKey, number[]> = { expert: [], nothing: [] };
for (const plan of PLANS) {
  const order = NIGHT_LIST.map((n, j) => ({ j, w: n[plan].whole })).sort((a, b) => Number(b.w) - Number(a.w) || a.j - b.j);
  const r = new Array<number>(NIGHT_LIST.length);
  order.forEach((o, i) => { r[o.j] = i; });
  RANK[plan] = r;
}

const ease = Easing.inOut(Easing.cubic);
// v18 (E5): o DESDOBRAR da ponte (o mapa da aldeia vista pela camara do S21 -> o mapa grande): uma Bezier cubica ease-in-out que arranca e
// para devagar, com a parte rapida mais cedo, enquanto o mapa ainda e grande. A escala do mapa (a raiz da area da malha) muda no maximo ~21%
// de um fotograma para o seguinte em 0.45 s (com Easing.inOut(Easing.cubic) eram 35%; corretor-v18/tools/unfold-scale.cjs).
export const MORPH_EASE = Easing.bezier(...MORPH_BEZIER);
const lerp = (a: number, b: number, q: number) => a + (b - a) * q;
const lerpRect = (a: Rect, b: Rect, q: number): Rect => ({ x: lerp(a.x, b.x, q), y: lerp(a.y, b.y, q), w: lerp(a.w, b.w, q), h: lerp(a.h, b.h, q) });
const smooth = (x: number, a: number, b: number) => interpolate(x, [a, b], [0, 1], clamp);

export const SAVED = { expert: NIGHT_LIST.filter((n) => n.expert.whole).length, nothing: NIGHT_LIST.filter((n) => n.nothing.whole).length };

// os tempos (segundos do filme)
const C = NIGHTS.c;
const P = NIGHTS.P;
const T = {
  morph: [C + P.morph[0], C + P.morph[1]] as const,
  nothingIn: [C + P.nothingIn[0], C + P.nothingIn[1]] as const,
  toMedium: [C + P.toMedium[0], C + P.toMedium[1]] as const,
  toCell: [C + P.toCell[0], C + P.toCell[1]] as const,
};
const PHASE: Record<PlanKey, { frames: number; m0: number; m1: number; railTop: number; blockTop: number; color: string }> = {
  expert: { frames: NIGHTS.frames, m0: NIGHTS.morph, m1: NIGHTS.morphTo, railTop: L.railTop.expert, blockTop: L.blockTop.expert, color: COLORS.expert },
  nothing: { frames: NIGHTS.doing, m0: NIGHTS.doingMorph, m1: NIGHTS.doingMorphTo, railTop: L.railTop.nothing, blockTop: L.blockTop.nothing, color: COLORS.nothing },
};
// O VOO (v16): no inicio da janela as noites que contam ficam da cor do plano NO SITIO (0.15 s) e as outras apagam-se no sitio (0.3 s: sao a parte
// vazia da calha); depois as que contam voam para a calha, uma a uma pela ordem da calha (a da esquerda primeiro), e aterram contiguas.
const flyOf = (plan: PlanKey, j: number, t: number) => {
  const p = PHASE[plan];
  const span = p.m1 - p.m0;
  const dur = span * 0.5;
  const n = SAVED[plan];
  const start = p.m0 + 0.12 + (n > 1 ? RANK[plan][j] / (n - 1) : 0) * Math.max(0, span - 0.12 - dur);
  return ease(smooth(t, start, start + dur));
};
// a grelha (as casas vazias e os nomes dos blocos) aparece quando os mapas medios voam para a sua casa
const gridInOf = (t: number) => smooth(t, T.toCell[0], T.toCell[1]);

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  const rr = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
};

// desenha os 120 mapas de um plano, no instante t (s do filme), numa tira 32*120 x 32 (1 pixel = 1 quadrado)
const paintStrip = (img: ImageData, plan: PlanKey, t: number) => {
  const d = img.data;
  const map = MAP[plan];
  for (let j = 0; j < NIGHT_LIST.length; j++) {
    const night = NIGHT_LIST[j][plan];
    const s0 = NIGHTS.starts[j];
    const el = t - s0;
    const ps = playSec(j, night);
    const done = el >= ps;
    const step = stepOf(j, night, el, ps);
    const first = FIRST[plan][j];
    const ig = night.ignition;
    for (let y = 0; y < N; y++) {
      const row = map[y];
      for (let x = 0; x < N; x++) {
        const k = y * N + x;
        const ch = row[x];
        let c = RGB[ch] ?? RGB.G;
        const f = first[k];
        if (el >= 0 && f >= 0 && step >= f) {
          if (!done && step - f < 2) c = RGB.fireNew;
          else if (!done && step - f < BURN_STEPS) c = RGB.fire;
          else c = isBuilding(ch) ? RGB.lost : RGB.ash;
        }
        // onde o cigarro caiu: um ponto claro de 3x3 nos primeiros 0.3 s
        if (el >= 0 && el < 0.3 && Math.abs(x - ig.x) <= 1 && Math.abs(y - ig.y) <= 1) c = RGB.ignite;
        const o = (y * N * NIGHT_LIST.length + j * N + x) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
  }
};

// v17 (E7): os seis "?" (aneis dourados com contorno castanho, como os "?" do jogo) num mapa; tile = o lado de um quadrado no ecra
const drawRings = (ctx: CanvasRenderingContext2D, centers: { cx: number; cy: number; tile: number }[], alpha: number) => {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  for (const { cx, cy, tile } of centers) {
    ctx.beginPath();
    ctx.arc(cx, cy, tile * RING_R, 0, Math.PI * 2);
    ctx.strokeStyle = COLORS.brown;
    ctx.lineWidth = Math.max(3, tile * 0.55);
    ctx.stroke();
    ctx.strokeStyle = COLORS.yourPlan;
    ctx.lineWidth = Math.max(2, tile * 0.3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
};
// v17 (E7): o PULSO do "?" escolhido quando o fogo nasce: um anel laranja (com contorno escuro) que cresce de 1x a 2x o anel dourado em 0.4 s
// e depois se apaga em 0.25 s
export const PULSE = { grow: 0.4, fade: 0.25 };
const drawPulse = (ctx: CanvasRenderingContext2D, cx: number, cy: number, tile: number, el: number, alpha: number) => {
  if (el < 0 || el > PULSE.grow + PULSE.fade || alpha <= 0) return;
  const g = Easing.out(Easing.cubic)(Math.min(1, el / PULSE.grow));
  const r = tile * RING_R * (1 + g);
  ctx.globalAlpha = alpha * (1 - smooth(el, PULSE.grow, PULSE.grow + PULSE.fade));
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(21,17,14,0.9)";
  ctx.lineWidth = Math.max(4, tile * 0.75);
  ctx.stroke();
  ctx.strokeStyle = FIRE;
  ctx.lineWidth = Math.max(3, tile * 0.45);
  ctx.stroke();
  ctx.globalAlpha = 1;
};

// um mapa (a noite j de um plano) num retangulo do ecra, com os "?" e o pulso; alpha = a opacidade; rings = a opacidade dos aneis
const drawMap = (ctx: CanvasRenderingContext2D, strip: HTMLCanvasElement, j: number, r: Rect, t: number, alpha: number, rings: number) => {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(strip, j * N, 0, N, N, r.x, r.y, r.w, r.h);
  // a moldura fina creme (como a 1.a noite do v16 em grande)
  ctx.strokeStyle = COLORS.cream;
  ctx.lineWidth = 3;
  ctx.globalAlpha = alpha * 0.6 * rings;
  ctx.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
  const tile = r.w / N;
  drawRings(ctx, CANDIDATES.map((c) => ({ cx: r.x + (c.x + 0.5) * tile, cy: r.y + (c.y + 0.5) * tile, tile })), alpha * rings);
  const ch = chosenOf(j);
  drawPulse(ctx, r.x + (ch.x + 0.5) * tile, r.y + (ch.y + 0.5) * tile, tile, t - NIGHTS.starts[j], alpha * rings);
  ctx.globalAlpha = 1;
};

// v17 (E7): A PONTE: o mapa do perito (a 1.a noite, ainda sem fogo) desenhado quadrado a quadrado sobre a malha do S21 (p = 0) e interpolado
// ate ao retangulo grande (p = 1). Do mais longe para o mais perto (o chao do 3D tapa-se a si proprio da mesma maneira).
const DEPTH_ORDER = [...BRIDGE.depth.keys()].sort((a, b) => BRIDGE.depth[b] - BRIDGE.depth[a]);
const drawBridge = (ctx: CanvasRenderingContext2D, p: number, to: Rect) => {
  const vx = (i: number, j: number) => lerp(BRIDGE.V[2 * (j * (N + 1) + i)], to.x + (i * to.w) / N, p);
  const vy = (i: number, j: number) => lerp(BRIDGE.V[2 * (j * (N + 1) + i) + 1], to.y + (j * to.h) / N, p);
  const map = MAP.expert;
  ctx.globalAlpha = 1;
  ctx.lineJoin = "round";
  for (const k of DEPTH_ORDER) {
    const gx = k % N, gy = Math.floor(k / N);
    const col = TILE[map[gy][gx]] ?? TILE.G;
    ctx.beginPath();
    ctx.moveTo(vx(gx, gy), vy(gx, gy));
    ctx.lineTo(vx(gx + 1, gy), vy(gx + 1, gy));
    ctx.lineTo(vx(gx + 1, gy + 1), vy(gx + 1, gy + 1));
    ctx.lineTo(vx(gx, gy + 1), vy(gx, gy + 1));
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    // sem frestas entre os poligonos (o anti-aliasing deixava linhas escuras)
    ctx.strokeStyle = col;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // os seis "?": partem do sitio e do tamanho do marcador do jogo no S21 (o "?" dourado de 26 px, um pouco acima do quadrado)
  // e chegam ao centro do quadrado no mapa grande; assim o anel continua o marcador em vez de aparecer outro maior
  const tileTo = to.w / N;
  const tileFrom = GAME_MARKER_R / RING_R;
  drawRings(ctx, BRIDGE.marks.map((m, i) => ({ cx: lerp(BRIDGE.engineMarks[i][0], to.x + (m.x + 0.5) * tileTo, p), cy: lerp(BRIDGE.engineMarks[i][1], to.y + (m.y + 0.5) * tileTo, p), tile: lerp(tileFrom, tileTo, p) })), 1);
};

const drawGrid = (ctx: CanvasRenderingContext2D, strip: HTMLCanvasElement, plan: PlanKey, t: number, blockAlpha: number) => {
  const p = PHASE[plan];
  const hi = smooth(t, p.frames, p.frames + 0.3); // as molduras e o escurecer
  const railIn = smooth(t, p.m0 - 0.1, p.m0 + 0.25);
  const gridIn = gridInOf(t);
  // a calha (por baixo de tudo)
  if (railIn > 0) {
    ctx.globalAlpha = railIn;
    roundRect(ctx, L.rail.x, p.railTop, L.rail.w, L.rail.h, L.rail.radius);
    ctx.fillStyle = COLORS.brown;
    ctx.fill();
    roundRect(ctx, L.rail.x + L.rail.border, p.railTop + L.rail.border, L.rail.w - 2 * L.rail.border, L.rail.h - 2 * L.rail.border, L.rail.radius - L.rail.border);
    ctx.fillStyle = RAIL_BG;
    ctx.fill();
  }
  // as noites que ja aterraram na calha: as salvas sao contiguas a partir da esquerda (aterram pela ordem da calha), por isso e UMA barra
  let landed = 0;
  for (let j = 0; j < NIGHT_LIST.length; j++) if (NIGHT_LIST[j][plan].whole && flyOf(plan, j, t) >= 1) landed++;
  if (landed > 0) {
    const s0 = sliceRect(0, p.railTop);
    ctx.save();
    roundRect(ctx, s0.x, s0.y, s0.w * 120, s0.h, L.rail.radius - L.rail.border);
    ctx.clip();
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.color;
    roundRect(ctx, s0.x, s0.y, s0.w * landed, s0.h, L.rail.radius - L.rail.border);
    ctx.fill();
    ctx.restore();
  }
  if (gridIn <= 0) return;
  // as casas (paradas, a apagar-se ou a voar)
  const solidIn = smooth(t, p.m0, p.m0 + 0.15);
  const fadeOut = smooth(t, p.m0, p.m0 + 0.3);
  for (let j = 0; j < NIGHT_LIST.length; j++) {
    const night = NIGHT_LIST[j][plan];
    const counted = night.whole;
    const q = counted ? flyOf(plan, j, t) : 0;
    if (q >= 1 || (!counted && fadeOut >= 1)) continue;
    const a = cellRect(j, p.blockTop);
    const b = sliceRect(RANK[plan][j], p.railTop);
    const x = lerp(a.x, b.x, q), y = lerp(a.y, b.y, q), w = lerp(a.w, b.w, q), h = lerp(a.h, b.h, q);
    // a ultima noite mostrada em medio ainda esta a voar para a sua casa ate ao fim de toCell (desenha-se por cima, em drawShown)
    const flying = j === NIGHTS.first - 1 && t < T.toCell[1];
    const started = t >= NIGHTS.starts[j] && !flying;
    const alpha = blockAlpha * gridIn * (counted ? 1 : 1 - fadeOut);
    ctx.globalAlpha = alpha;
    if (!started) {
      ctx.fillStyle = SLOT;
      ctx.fillRect(x, y, w, h);
      continue;
    }
    ctx.drawImage(strip, j * N, 0, N, N, x, y, w, h);
    // as que contam: a moldura creme ("saved the whole village") e, no voo, a cor do plano
    if (counted) {
      if (solidIn > 0) {
        ctx.globalAlpha = alpha * solidIn;
        ctx.fillStyle = p.color;
        ctx.fillRect(x, y, w, h);
      }
      if (hi > 0 && q < 0.2) {
        ctx.globalAlpha = alpha * hi * (1 - q / 0.2);
        ctx.strokeStyle = COLORS.cream;
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
      }
    } else if (hi > 0) {
      // as que nao contam escurecem
      ctx.globalAlpha = alpha * 0.66 * hi;
      ctx.fillStyle = COLORS.night;
      ctx.fillRect(x, y, w, h);
    }
  }
  ctx.globalAlpha = 1;
};

// v17 (E7): as noites em grande e em medio (antes de a grelha aparecer) e o voo da ultima para a sua casa
const drawShown = (ctx: CanvasRenderingContext2D, strip: HTMLCanvasElement, plan: PlanKey, t: number) => {
  if (t >= T.toCell[1]) return;
  const big = bigRectOf(plan), med = mediumRectOf(plan);
  const planIn = plan === "expert" ? 1 : smooth(t, T.nothingIn[0], T.nothingIn[1]);
  const shown = NIGHTS.shown;
  const k = smooth(t, T.toMedium[0], T.toMedium[1]); // grande -> medio
  if (t < T.toMedium[1]) {
    // a 1.a noite (em grande; a encolher) e a 2.a a entrar por cima dela durante a troca
    const rect = lerpRect(big, med, ease(k));
    drawMap(ctx, strip, 0, rect, t, planIn * (1 - k), 1);
    if (k > 0) drawMap(ctx, strip, shown[1].j, rect, t, planIn * k, 1);
    return;
  }
  // em medio: as noites seguintes (a 3.a so se couber: uma troca de 0.15 s antes do pulso dela)
  let i = 1;
  for (let s = 2; s < shown.length; s++) if (t >= shown[s].from - 0.15) i = s;
  const cur = shown[i];
  const sw = i >= 2 ? smooth(t, cur.from - 0.15, cur.from) : 1;
  // o voo para a casa da noite na grelha (toCell)
  const fly = ease(smooth(t, T.toCell[0], T.toCell[1]));
  const r = lerpRect(med, cellRect(cur.j, PHASE[plan].blockTop), fly);
  if (sw < 1) drawMap(ctx, strip, shown[i - 1].j, r, t, planIn * (1 - sw), 1 - fly);
  drawMap(ctx, strip, cur.j, r, t, planIn * sw, 1 - fly);
};

const NightsCanvas: React.FC<{ t: number }> = ({ t }) => {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const strips = React.useRef<{ c: HTMLCanvasElement; img: ImageData }[] | null>(null);
  const dpr = typeof window === "undefined" ? 1 : Math.max(1, window.devicePixelRatio || 1);
  React.useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    if (!strips.current) {
      strips.current = PLANS.map(() => {
        const c = document.createElement("canvas");
        c.width = N * NIGHT_LIST.length;
        c.height = N;
        return { c, img: new ImageData(c.width, c.height) };
      });
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    // a ponte (o mapa do perito a sair do 3D) ate o morph acabar
    if (t < T.morph[1]) {
      drawBridge(ctx, MORPH_EASE(smooth(t, T.morph[0], T.morph[1])), bigRectOf("expert"));
      return;
    }
    // "nao fazer nada" fica mais apagado enquanto se conta o perito (uma coisa de cada vez) e volta com "Doing nothing"
    const dimNothing = 1 - 0.5 * smooth(t, NIGHTS.frames, NIGHTS.frames + 0.3) + 0.5 * smooth(t, NIGHTS.doing - 0.1, NIGHTS.doing + 0.2);
    PLANS.forEach((plan, i) => {
      const s = strips.current![i];
      paintStrip(s.img, plan, t);
      s.c.getContext("2d")!.putImageData(s.img, 0, 0);
      drawGrid(ctx, s.c, plan, t, plan === "nothing" ? dimNothing : 1);
    });
    PLANS.forEach((plan, i) => drawShown(ctx, strips.current![i].c, plan, t));
  });
  return <canvas ref={ref} width={L.W * dpr} height={L.H * dpr} style={{ position: "absolute", left: 0, top: 0, width: L.W, height: L.H }} />;
};

// o nome de um bloco (por cima, a esquerda), com a bola da cor do plano
const BlockLabel: React.FC<{ text: string; color: string; top: number; opacity: number }> = ({ text, color, top, opacity }) => (
  <div style={{ position: "absolute", left: BLOCK_X, top: top + L.blockLabel.dy, fontSize: L.blockLabel.fontSize, fontWeight: 600, color: COLORS.cream, lineHeight: 1.15, opacity, whiteSpace: "nowrap" }}>
    <span style={{ display: "inline-block", width: 30, height: 30, borderRadius: 15, background: color, marginRight: 16, verticalAlign: "0.02em" }} />
    {text}
  </div>
);
// v17 (E7): o nome de um mapa grande/medio (por cima, centrado no mapa)
const MapName: React.FC<{ text: string; color: string; cx: number; opacity: number }> = ({ text, color, cx, opacity }) => (
  <div style={{ position: "absolute", left: cx - 300, width: 600, textAlign: "center", top: V.big.top + V.names.dy, fontSize: V.names.fontSize, fontWeight: 600, color: COLORS.cream, lineHeight: 1.15, opacity, whiteSpace: "nowrap" }}>
    <span style={{ display: "inline-block", width: 28, height: 28, borderRadius: 14, background: color, marginRight: 14, verticalAlign: "0.02em" }} />
    {text}
  </div>
);
// o nome e o numero de uma barra (como o Bar do v11-v15: o nome a direita ate x 546, o numero a partir de x 1614)
const BarText: React.FC<{ railTop: number; label: string; value: number; numColor: string; labelIn: number; numIn: number }> = ({ railTop, label, value, numColor, labelIn, numIn }) => {
  const cy = railTop + L.rail.h / 2;
  return (
    <>
      <div style={{ position: "absolute", left: L.barLabel.right - L.barLabel.width, width: L.barLabel.width, top: cy - L.barLabel.fontSize * 0.6, textAlign: "right", fontSize: L.barLabel.fontSize, fontWeight: 600, color: COLORS.cream, lineHeight: 1.2, opacity: labelIn }}>{label}</div>
      <div style={{ position: "absolute", left: L.barNumber.x, top: cy - L.barNumber.fontSize * 0.5, fontSize: L.barNumber.fontSize, fontWeight: 700, color: numColor, lineHeight: 1, opacity: numIn }}>{value}</div>
    </>
  );
};
// v17 (E7): o "?" como no jogo (src/render/ui/hud.css, .map-marker.mystery: disco dourado, contorno --ink, "?" a negrito --ink)
const MysteryDisc: React.FC<{ size: number }> = ({ size }) => (
  <span style={{ display: "inline-block", boxSizing: "border-box", width: size, height: size, borderRadius: size / 2, border: `${V.label.discBorder}px solid ${INK}`, background: COLORS.yourPlan, color: INK, fontWeight: 700, fontSize: size * 0.62, lineHeight: `${size - 2 * V.label.discBorder}px`, textAlign: "center", verticalAlign: "top", marginLeft: V.label.gap }}>
    {NIGHTS_LABEL.glyph}
  </span>
);

export const Nights: React.FC = () => {
  const tShot = useShotTime();
  const { fps } = useVideoConfig();
  const t = tShot + cutAt("S22") / FPS; // segundos do filme (os tempos de NIGHTS estao em segundos do filme)
  const count = NIGHTS.starts.filter((s) => s <= t + 0.5 / fps).length;
  // v18 (E5, uma coisa de cada vez): o contador e os nomes entram JUNTOS com o mapa de "Doing nothing" (nothingIn), depois de a malha
  // assentar e antes do pulso da 1.a noite (no v17 entravam por cima do desdobrar e do pulso)
  const counterIn = smooth(t, T.nothingIn[0], T.nothingIn[1]);
  // S1: o contador sobe e encolhe (0.3 s) depois de o rotulo sair; o titulo entra depois (0.2 s)
  const move = Easing.inOut(Easing.sin)(smooth(t, NIGHTS.counterMove, NIGHTS.counterMove + 0.3));
  const labelIn = smooth(t, NIGHTS.label, NIGHTS.label + 0.25) * (1 - smooth(t, NIGHTS.labelOut, NIGHTS.labelOut + 0.25));
  const titleIn = smooth(t, NIGHTS.titleIn, NIGHTS.titleIn + 0.2);
  // os nomes dos mapas saem antes de os nomes dos blocos entrarem (nunca os dois "Expert plan" ao mesmo tempo)
  const namesIn = () => smooth(t, T.nothingIn[0], T.nothingIn[1]) * (1 - smooth(t, T.toCell[0], T.toCell[0] + 0.1));
  const blockIn = smooth(t, T.toCell[0] + 0.12, T.toCell[1] + 0.12);
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.night, fontFamily: FONT }}>
      <NightsCanvas t={t} />
      {/* o contador: "Played N times" (a voz: "So we played the same night a hundred and twenty times"); S1: fica por cima das barras */}
      <div style={{ position: "absolute", top: lerp(V.counter.top, V.counter.topSmall, move), left: 0, right: 0, textAlign: "center", fontSize: lerp(V.counter.fontSize, V.counter.fontSizeSmall, move), fontWeight: 700, color: move > 0.5 ? COLORS.creamMuted : COLORS.cream, lineHeight: 1.12, opacity: counterIn, whiteSpace: "nowrap" }}>
        {`Played ${Math.max(1, count)} ${count <= 1 ? "time" : "times"}`}
      </div>
      {/* v17 (E7): o rotulo do "?" (com o "?" desenhado como no jogo) */}
      <div style={{ position: "absolute", top: V.label.top, left: 0, right: 0, textAlign: "center", fontSize: V.label.fontSize, fontWeight: 600, color: COLORS.cream, lineHeight: `${V.label.disc}px`, height: V.label.disc, opacity: labelIn, whiteSpace: "nowrap" }}>
        {NIGHTS_LABEL.text}
        <MysteryDisc size={V.label.disc} />
      </div>
      {/* o titulo das barras (v16, N2: "out of every 100"): entra depois de o contador subir */}
      <div style={{ position: "absolute", top: L.title.top, left: 0, right: 0, textAlign: "center", fontSize: L.title.fontSize, fontWeight: 700, color: COLORS.cream, lineHeight: 1.12, opacity: titleIn, whiteSpace: "nowrap" }}>
        Whole village saved, out of every 100 nights played
      </div>
      <MapName text="Expert plan" color={COLORS.expert} cx={V.big.cx.expert} opacity={namesIn()} />
      <MapName text="Doing nothing" color={COLORS.nothing} cx={V.big.cx.nothing} opacity={namesIn()} />
      <BlockLabel text="Expert plan" color={COLORS.expert} top={L.blockTop.expert} opacity={blockIn * (1 - smooth(t, NIGHTS.morph, NIGHTS.morph + 0.3))} />
      <BlockLabel text="Doing nothing" color={COLORS.nothing} top={L.blockTop.nothing} opacity={blockIn * (1 - smooth(t, NIGHTS.doingMorph, NIGHTS.doingMorph + 0.3)) * (1 - 0.5 * smooth(t, NIGHTS.frames, NIGHTS.frames + 0.3) + 0.5 * smooth(t, NIGHTS.doing - 0.1, NIGHTS.doing + 0.2))} />
      <BarText railTop={L.railTop.expert} label="Expert plan" value={68} numColor={COLORS.expert} labelIn={smooth(t, NIGHTS.morphTo - 0.1, NIGHTS.morphTo + 0.2)} numIn={smooth(t, NUM68_AT, NUM68_AT + 0.2)} />
      <BarText railTop={L.railTop.nothing} label="Doing nothing" value={10} numColor={NUM_NOTHING} labelIn={smooth(t, NIGHTS.doingMorphTo - 0.1, NIGHTS.doingMorphTo + 0.2)} numIn={smooth(t, CUE.ten, CUE.ten + 0.2)} />
    </AbsoluteFill>
  );
};
