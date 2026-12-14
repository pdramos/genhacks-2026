// Desenhos finos por cima dos planos de cinema: aneis, contornos e cliques.
// As posicoes vem de src/data/overlays.json (scripts/v2/make-overlays.mjs), calculadas a partir da
// camara gravada em cada fotograma: por isso os desenhos "colam" ao mundo do jogo enquanto a camara anda.
// Nao mudam o mundo: so apontam para ele. A gramatica (v5): LARANJA TRACEJADO = um "?" / um sitio a vigiar;
// CREME = o que o jogador limpou (o anel do clique e o contorno da faixa limpa).
// "k" = fotograma do clip (0 = o primeiro fotograma do plano; os handles tem k < 0 ou k >= duracao).
// v4: o k do ecra vem do ShotContext (useClipK), por isso os desenhos seguem o clip mesmo quando o plano
// estica com a voz. Os tempos (fromSec, atSec) sao segundos do PLANO (desde o corte).
import React from "react";
import { interpolate } from "remotion";
import { useClipK, useShotTime } from "../scenes/shotClock";
import { COLORS } from "../theme";

type Pt = [number, number];
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// O valor de uma pista no fotograma k (o mais perto que existir).
function atK<T extends { k: number }>(track: T[], k: number): T | null {
  if (track.length === 0) return null;
  let best = track[0];
  for (const item of track) if (Math.abs(item.k - k) < Math.abs(best.k - k)) best = item;
  return best;
}

const pathOf = (pts: Pt[], closed: boolean) =>
  pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("") + (closed ? "Z" : "");

// Um anel desenhado NO CHAO (tracejado laranja), que acompanha a camara.
export const GroundRing: React.FC<{
  track: { k: number; pts: Pt[] }[];
  fromSec: number; // quando aparece (segundos do plano)
  toSec?: number; // quando desaparece
  stroke?: number; // espessura do traco laranja (o contorno escuro e 4 px mais largo)
}> = ({ track, fromSec, toSec, stroke = 5 }) => {
  const t = useShotTime();
  const item = atK(track, useClipK());
  if (!item || t < fromSec - 0.01) return null;
  const opacity = Math.min(
    interpolate(t, [fromSec, fromSec + 0.25], [0, 1], clamp),
    toSec === undefined ? 1 : interpolate(t, [toSec - 0.25, toSec], [1, 0], clamp),
  );
  const d = pathOf(item.pts, true);
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity }}>
      <path d={d} fill="none" stroke="rgba(20,12,6,0.55)" strokeWidth={stroke + 4} strokeLinejoin="round" />
      <path d={d} fill="none" stroke={COLORS.orange} strokeWidth={stroke} strokeDasharray={`${stroke * 4.4} ${stroke * 2.8}`} strokeLinejoin="round" />
    </svg>
  );
};

// Um anel fino a volta de um ponto do ecra que se mexe (um "?" do jogo).
export const MarkerRing: React.FC<{
  track: { k: number; x: number; y: number }[];
  fromSec: number;
  durSec: number;
  radius?: number;
  stroke?: number; // espessura do traco laranja (o contorno escuro fica sempre 3.5 px mais largo)
  settle?: boolean; // true = depois de pulsar, fica mais pequeno e mais fraco (nao desaparece)
  settleScale?: number; // v5: o tamanho depois de assentar (1 = nao encolhe)
  pulseAt?: number; // v5: um so pulso, "pulseAt" segundos depois de aparecer (cresce 35% e volta em 0.5 s)
  casing?: number; // v12 (M2): a largura (px) do contorno escuro de cada lado do laranja (omissao 1.75 px: o de sempre)
  casingColor?: string;
  settleOpacity?: number; // v19 (S1): a opacidade depois de assentar (omissao 0.6: a de sempre)
}> = ({ track, fromSec, durSec, radius = 34, stroke = 4.5, settle = false, settleScale = 0.75, pulseAt, casing = 1.75, casingColor = "rgba(20,12,6,0.6)", settleOpacity = 0.6 }) => {
  const t = useShotTime() - fromSec;
  const k = useClipK();
  if (t < 0 || (!settle && t > durSec)) return null;
  const item = atK(track, k);
  if (!item) return null;
  const opacity = settle
    ? interpolate(t, [0, 0.12, durSec, durSec + 0.3], [0, 1, 1, settleOpacity], clamp)
    : interpolate(t, [0, 0.12, durSec - 0.2, durSec], [0, 1, 1, 0], clamp);
  const pulse = pulseAt === undefined ? 0 : Math.sin(Math.PI * interpolate(t, [pulseAt, pulseAt + 0.5], [0, 1], clamp));
  const r =
    radius *
    (1 + 0.35 * pulse) *
    (settle
      ? interpolate(t, [0, 0.3, durSec, durSec + 0.3], [0.7, 1, 1, settleScale], clamp)
      : interpolate(t, [0, 0.3], [0.7, 1], clamp));
  const w = stroke * (1 + 0.3 * pulse);
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: Math.max(opacity, pulse) }}>
      <circle cx={item.x} cy={item.y} r={r} fill="none" stroke={casingColor} strokeWidth={w + 2 * casing} />
      <circle cx={item.x} cy={item.y} r={r} fill="none" stroke={COLORS.orange} strokeWidth={w} strokeDasharray={`${stroke * 2.7} ${stroke * 1.8}`} />
    </svg>
  );
};

// O sitio de um clique REAL, PRESO AO QUADRADO clicado (segue-o enquanto a camara anda): o anel cresce
// 0.35 s, fica ~1 s (ve-se o quadrado mudar de mato para limpo) e desaparece. 76 px de diametro a 1080p.
// v5: CREME solido (era laranja e confundia-se com os aneis dos "?"): rima com o contorno creme da faixa limpa.
// atK = o fotograma do clip em que o clique aconteceu.
export const TrackedClickRing: React.FC<{ track: { k: number; x: number; y: number }[]; atK: number; radius?: number; lifeSec?: number }> = ({
  track,
  atK: clickK,
  radius = 38,
  lifeSec = 1.5,
}) => {
  const k = useClipK();
  const t = (k - clickK) / 30;
  if (t < -0.02 || t > lifeSec) return null;
  const item = atK(track, k);
  if (!item) return null;
  const r = interpolate(t, [0, 0.35], [12, radius], { ...clamp, easing: (u) => 1 - Math.pow(1 - u, 3) });
  const opacity = interpolate(t, [0, 0.05, lifeSec - 0.35, lifeSec], [0, 1, 1, 0], clamp);
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity }}>
      <circle cx={item.x} cy={item.y} r={r} fill="none" stroke="rgba(20,12,6,0.6)" strokeWidth={10} />
      <circle cx={item.x} cy={item.y} r={r} fill="none" stroke={COLORS.cream} strokeWidth={6} />
    </svg>
  );
};

// Um clique num BOTAO (o S10, v5: creme, como os outros cliques): o anel fecha-se sobre o botao e chega no instante do clique (o plano
// corta logo a seguir, por isso o anel tem de se ver ANTES). clickK = o fotograma do clip do clique.
export const PressRing: React.FC<{ x: number; y: number; clickK: number }> = ({ x, y, clickK }) => {
  const t = (useClipK() - clickK) / 30; // negativo antes do clique
  if (t < -0.6 || t > 0.1) return null;
  const r = interpolate(t, [-0.6, 0], [124, 74], { ...clamp, easing: (u) => 1 - Math.pow(1 - u, 2) }); // o botao tem ~60 px de raio
  const opacity = interpolate(t, [-0.6, -0.45, 0.1], [0, 1, 1], clamp);
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity }}>
      <circle cx={x} cy={y} r={r} fill="none" stroke="rgba(20,12,6,0.6)" strokeWidth={10} />
      <circle cx={x} cy={y} r={r} fill="none" stroke={COLORS.cream} strokeWidth={6} />
    </svg>
  );
};

// O contorno tracejado creme de um grupo de quadrados (a faixa que o teu plano limpou).
// fromSec/durSec = segundos do plano; ou fromK (fotograma do clip) quando o desenho segue o clip.
export const TileOutline: React.FC<{
  track: { k: number; segs: Pt[][] }[];
  fromSec?: number;
  fromK?: number;
  durSec: number;
}> = ({ track, fromSec, fromK, durSec }) => {
  const k = useClipK();
  const shotT = useShotTime();
  const t = fromK !== undefined ? (k - fromK) / 30 : shotT - (fromSec ?? 0);
  if (t < 0 || t > durSec) return null;
  const item = atK(track, k);
  if (!item) return null;
  const opacity = interpolate(t, [0, 0.15, durSec - 0.25, durSec], [0, 1, 1, 0], clamp);
  const d = item.segs.filter((s) => s.length > 1).map((s) => pathOf(s, false)).join("");
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity }}>
      <path d={d} fill="none" stroke="rgba(20,12,6,0.6)" strokeWidth={8} strokeLinecap="round" />
      <path d={d} fill="none" stroke={COLORS.cream} strokeWidth={4} strokeDasharray="14 10" strokeLinecap="round" />
    </svg>
  );
};
