// Altura do chao do jogo em Node (copia das contas de src/render/terrain.js, sem Three.js), nivel de Sintra.
// heightAt(gx, gy): gx, gy em quadrados (0..31, pode ser fracionario). Erro <= 0.05 u contra o jogo.
import { readFileSync } from 'node:fs';
// A raiz do repositorio (tres pastas acima deste ficheiro). So se LE o jogo: nada aqui o muda.
const ROOT = new URL('../../../', import.meta.url);
const { createVillage } = await import(new URL('src/sim/village.js', ROOT).href);
const level = JSON.parse(readFileSync(new URL('data/levels/sintra.json', ROOT), 'utf8'));
const BASE_Y = 0.25, RIVER_DEPTH = 0.42;
const levelHeight = level.terrainScale, uplift = { above: 4.5, factor: 2.2 };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), smooth = (t) => t * t * (3 - 2 * t);
function hash(ix, iy, seed) { let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function noise(x, y, seed) { const ix = Math.floor(x), iy = Math.floor(y); const fx = smooth(x - ix), fy = smooth(y - iy); return lerp(lerp(hash(ix, iy, seed), hash(ix + 1, iy, seed), fx), lerp(hash(ix, iy + 1, seed), hash(ix + 1, iy + 1, seed), fx), fy); }
const v0 = createVillage(level); const W = v0.width, H = v0.height;
function blurGrid(g) { const h = g.length, w = g[0].length; const at = (x, y) => g[clamp(y, 0, h - 1)][clamp(x, 0, w - 1)]; return g.map((row, y) => row.map((v, x) => v * 0.5 + ((at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 4) * 0.5)); }
const levels = blurGrid(v0.heights); const wet = v0.tiles.map((r) => r.map((t) => (t === 'water' ? 1 : 0)));
function sampleGrid(g, gx, gy) { const cx = clamp(gx, 0, W - 1), cy = clamp(gy, 0, H - 1); const ix = Math.min(Math.floor(cx), W - 2), iy = Math.min(Math.floor(cy), H - 2); const fx = cx - ix, fy = cy - iy; return lerp(lerp(g[iy][ix], g[iy][ix + 1], fx), lerp(g[iy + 1][ix], g[iy + 1][ix + 1], fx), fy); }
function levelToY(l) { const sp = (v) => (v > 6 ? v : Math.log1p(Math.exp(v))); const extra = sp(l - uplift.above) - sp(l - 9); return BASE_Y + (l + extra * (uplift.factor - 1)) * levelHeight; }
const dEdge = (gx, gy) => Math.min(gx + 0.5, W - 0.5 - gx, gy + 0.5, H - 0.5 - gy);
const bumps = (gx, gy) => (noise(gx * 0.35, gy * 0.35, 1) - 0.5) * 0.14 + (noise(gx * 1.3, gy * 1.3, 2) - 0.5) * 0.05;
function riverDip(gx, gy) { const e = smooth(clamp((dEdge(gx, gy) - 0.2) / 0.35, 0, 1)); const wx = gx + (noise(gx * 0.7, gy * 0.7, 13) - 0.5) * 0.7, wy = gy + (noise(gx * 0.7, gy * 0.7, 14) - 0.5) * 0.7; return sampleGrid(wet, wx, wy) * e * RIVER_DEPTH; }
export const heightAt = (gx, gy) => levelToY(sampleGrid(levels, gx, gy)) + bumps(gx, gy) - riverDip(gx, gy);
export const groundAtWorld = (wx, wz) => heightAt(wx + 15.5, wz + 15.5);
