// Um mapa 32x32 da area ardida, desenhado em codigo a partir de src/data/proof.json (dados reais).
// Linha 0 = norte (em cima), coluna 0 = oeste. Um quadrado = 65 m (o mesmo mapa do jogo).
// Opcoes: o contorno creme da area OFICIAL (ICNF) por cima; a seta do vento (de norte); o ponto de inicio; e (v9) so os
// quadrados ate uma distancia do inicio (o circulo do S23b a crescer).
import React from "react";
import proof from "../data/proof.json";
import { COLORS, FONT } from "../theme";

export const N = 32;
export type Grid = number[][];

export const GRIDS = {
  official: proof.official.burned as Grid,
  realWind: proof.modelRealWind.burned as Grid,
  noWind: proof.modelNoWind.burned as Grid,
  circle: proof.circle.burned as Grid,
};
export const OVERLAP = proof.overlap;
// v4: em quantas das 1,000 corridas cada quadrado ardeu (0..1), a mesma tabela do npm run validate.
export const PROB = { realWind: proof.modelRealWind.probability as Grid, noWind: proof.modelNoWind.probability as Grid };
export const START_TILE = proof.startTile; // (2, 0): o quadrado do mapa mais perto do inicio real

// Contorno de uma area: um segmento em cada lado de um quadrado ardido que toca um nao ardido.
export const outlinePath = (g: Grid, tile: number): string => {
  const burned = (r: number, c: number) => r >= 0 && r < N && c >= 0 && c < N && g[r][c] === 1;
  const parts: string[] = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!burned(r, c)) continue;
      const x = c * tile;
      const y = r * tile;
      if (!burned(r - 1, c)) parts.push(`M${x} ${y}h${tile}`);
      if (!burned(r + 1, c)) parts.push(`M${x} ${y + tile}h${tile}`);
      if (!burned(r, c - 1)) parts.push(`M${x} ${y}v${tile}`);
      if (!burned(r, c + 1)) parts.push(`M${x + tile} ${y}v${tile}`);
    }
  }
  return parts.join("");
};

// v12 (M1): o mesmo contorno, mas um segmento de cada vez, com o quadrado ardido a que pertence (r, c) e o meio do segmento (mx, my,
// em quadrados): o S23b desenha a LINHA do nosso fogo a crescer a partir do inicio e faz pulsar so os trocos fora do mapa oficial.
export type OutlineSeg = { d: string; r: number; c: number; mx: number; my: number };
export const outlineSegments = (g: Grid, tile: number): OutlineSeg[] => {
  const burned = (r: number, c: number) => r >= 0 && r < N && c >= 0 && c < N && g[r][c] === 1;
  const out: OutlineSeg[] = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!burned(r, c)) continue;
      const x = c * tile;
      const y = r * tile;
      if (!burned(r - 1, c)) out.push({ d: `M${x} ${y}h${tile}`, r, c, mx: c + 0.5, my: r });
      if (!burned(r + 1, c)) out.push({ d: `M${x} ${y + tile}h${tile}`, r, c, mx: c + 0.5, my: r + 1 });
      if (!burned(r, c - 1)) out.push({ d: `M${x} ${y}v${tile}`, r, c, mx: c, my: r + 0.5 });
      if (!burned(r, c + 1)) out.push({ d: `M${x + tile} ${y}v${tile}`, r, c, mx: c + 1, my: r + 0.5 });
    }
  }
  return out;
};

export const FireMap: React.FC<{
  grid: Grid;
  color: string;
  tile: number;
  outline?: number; // opacidade do contorno creme da area oficial (0 = sem contorno)
  // v9 (R3): so os quadrados a esta distancia (em quadrados, centro a centro) do inicio (START_TILE): o circulo do S23b cresce
  // a partir do ponto branco ate aos seus 242 quadrados verdadeiros. (v9, R2: o "glow" da forma saiu: realcava a forma, o
  // contrario de "not its exact shape".)
  revealDist?: number;
  windArrow?: number; // opacidade da seta do vento (0 = sem seta)
  windPulse?: number; // 0..1: a seta cresce um pouco ("The wind matters")
  start?: number; // opacidade do ponto do inicio
  startLabel?: boolean;
  prob?: Grid; // v4: em vez de "ardeu / nao ardeu", a fracao de corridas em que ardeu (mais forte = mais vezes)
  probFrom?: number; // so os quadrados com fracao >= probFrom (para o mapa se construir, dos mais certos para os menos)
}> = ({ grid, color, tile, outline = 1, revealDist = Infinity, windArrow = 0, windPulse = 0, start = 0, startLabel = false, prob, probFrom = 0 }) => {
  const size = N * tile;
  const sx = (START_TILE.x + 0.5) * tile;
  const sy = (START_TILE.y + 0.5) * tile;
  const near = (r: number, c: number) => Math.hypot(c - START_TILE.x, r - START_TILE.y) <= revealDist;
  return (
    <svg width={size} height={size} style={{ display: "block", overflow: "visible" }}>
      <rect width={size} height={size} fill={COLORS.forest} />
      {prob
        ? prob.map((row, r) =>
            row.map((p, c) =>
              p >= Math.max(0.02, probFrom) ? (
                <rect key={`${r}-${c}`} x={c * tile} y={r * tile} width={tile + 0.4} height={tile + 0.4} fill={color} opacity={0.15 + 0.85 * p} />
              ) : null,
            ),
          )
        : grid.map((row, r) =>
            row.map((v, c) =>
              v === 1 && near(r, c) ? <rect key={`${r}-${c}`} x={c * tile} y={r * tile} width={tile + 0.4} height={tile + 0.4} fill={color} /> : null,
            ),
          )}
      {outline > 0 ? (
        <path d={outlinePath(GRIDS.official, tile)} stroke={COLORS.cream} strokeWidth={Math.max(2.5, tile * 0.2)} strokeLinecap="square" fill="none" opacity={outline} />
      ) : null}
      {windArrow > 0 ? (
        // A seta do vento (de norte para sul), no canto de cima a direita, por cima do mapa.
        <g opacity={windArrow} transform={`translate(${size - tile * 5.2} ${tile * 0.7}) scale(${(tile / 13) * (1 + 0.18 * windPulse)})`}>
          <rect x={-8} y={-6} width={78} height={112} rx={12} fill="rgba(21,17,14,0.88)" />
          <path d="M31 6 v58 m-17 -19 l17 21 l17 -21" stroke={COLORS.cream} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <text x={31} y={94} textAnchor="middle" fontFamily={FONT} fontWeight={600} fontSize={22} fill={COLORS.cream}>
            wind
          </text>
        </g>
      ) : null}
      {start > 0 ? (
        <g opacity={start}>
          <circle cx={sx} cy={sy} r={tile * 0.9} fill="white" stroke="#15110e" strokeWidth={tile * 0.3} />
          {startLabel ? (
            <g>
              <rect x={sx + tile * 1.4} y={sy - tile * 0.2} width={tile * 15.5} height={tile * 2.6} rx={tile * 0.6} fill="rgba(21,17,14,0.88)" />
              <text x={sx + tile * 2.1} y={sy + tile * 1.75} fontFamily={FONT} fontWeight={600} fontSize={tile * 1.75} fill={COLORS.cream}>
                start (nearest tile)
              </text>
            </g>
          ) : null}
        </g>
      ) : null}
    </svg>
  );
};
