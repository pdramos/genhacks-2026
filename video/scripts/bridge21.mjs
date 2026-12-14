// v17 (E7): A PONTE S21 -> S22. O fim do S21 (a orbita parada sobre a aldeia do perito, de dia, com os seis "?") funde-se no mapa da 1.a noite
// do perito (src/scenes/Nights.tsx), alinhado como o S04 -> S05: o mapa (um quadrado plano de 32 x 32 quadrados, o norte em cima) e esticado
// para os 4 pontos do ecra onde a camara do S21 o ve (uma homografia, src/components/homography.ts) e depois assenta em grande.
// O chao do jogo nao e plano (o monte a noroeste sobe ate ~9 unidades; a aldeia fica a ~0.3-2), por isso os 4 cantos exatos do mapa nao
// servem (o mapa ficava desalinhado por dentro). A homografia ajusta-se por minimos quadrados aos CENTROS DOS QUADRADOS que se veem no
// plano (com a altura verdadeira do chao: scripts/v2/terrain.mjs), com mais peso nas casas, no quartel e nos seis "?" (o que se ve na
// dissolucao), e os 4 cantos saem dela. Um quad por fotograma do clip (a camara esta quase parada no fim do plano).
// So le: public/cinema/S21.json (as poses gravadas pelo motor), src/data/nights120.json (o mapa do perito) e o chao do jogo. Escreve
// src/data/bridge21.json. Uso (na pasta video/): node scripts/bridge21.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { heightAt } from './v2/terrain.mjs';

const ROOT = new URL('../', import.meta.url);
const sc = JSON.parse(readFileSync(new URL('public/cinema/S21.json', ROOT), 'utf8'));
const nights = JSON.parse(readFileSync(new URL('src/data/nights120.json', ROOT), 'utf8'));
const MAP = nights.expertMap;
const N = 32;

// a projecao do motor (a mesma de scripts/v2/make-overlays.mjs; copiada porque aquele script reescreve overlays.json quando e importado)
const W = 1920, H = 1080;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
function cameraBasis(pose) {
  const z = norm(sub(pose.position, pose.target));
  let x = norm(cross(pose.up, z));
  const y = cross(z, x);
  let zz = z;
  const cy = Math.cos(pose.yaw ?? 0), sy = Math.sin(pose.yaw ?? 0);
  const x1 = x.map((v, i) => v * cy - zz[i] * sy);
  const z1 = x.map((v, i) => v * sy + zz[i] * cy);
  x = x1; zz = z1;
  const cp = Math.cos(pose.pitch ?? 0), sp = Math.sin(pose.pitch ?? 0);
  const y2 = y.map((v, i) => v * cp + zz[i] * sp);
  const z2 = y.map((v, i) => -v * sp + zz[i] * cp);
  return { x, y: y2, z: z2 };
}
function project(pose, p) {
  const b = cameraBasis(pose);
  const d = sub(p, pose.position);
  const cx = dot(d, b.x), cy = dot(d, b.y), cz = dot(d, b.z);
  if (cz >= -1e-6) return null;
  const f = 1 / Math.tan(((pose.fov * Math.PI) / 180) / 2);
  return [(((cx / -cz) * f) / (W / H) + 1) / 2 * W, ((1 - (cy / -cz) * f) / 2) * H];
}

// minimos quadrados (DLT normalizado, h33 = 1): (u, v) no mapa (quadrados, 0..32) -> (X, Y) no ecra
function solve(A, b) {
  const n = A[0].length;
  const M = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (j < n ? A.reduce((s, r) => s + r[i] * r[j], 0) : A.reduce((s, r, k) => s + r[i] * b[k], 0))));
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function fitH(pts) {
  const A = [], b = [];
  for (const { u, v, X, Y, w } of pts) {
    const s = Math.sqrt(w);
    A.push([u * s, v * s, s, 0, 0, 0, -u * X * s, -v * X * s]); b.push(X * s);
    A.push([0, 0, 0, u * s, v * s, s, -u * Y * s, -v * Y * s]); b.push(Y * s);
  }
  const h = solve(A, b);
  return (u, v) => { const d = h[6] * u + h[7] * v + 1; return [(h[0] * u + h[1] * v + h[2]) / d, (h[3] * u + h[4] * v + h[5]) / d]; };
}

const IMPORTANT = new Set(['H', 'S']);
const cand = new Set(nights.candidates.map((c) => `${c.x},${c.y}`));
const quadOf = (pose) => {
  const pts = [];
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    const p = project(pose, [gx - 15.5, heightAt(gx, gy), gy - 15.5]);
    if (!p || p[0] < -40 || p[0] > W + 40 || p[1] < -40 || p[1] > H + 40) continue;
    const ch = MAP[gy][gx];
    const w = cand.has(`${gx},${gy}`) ? 12 : IMPORTANT.has(ch) ? 4 : ch === 'R' ? 2 : 0.5;
    pts.push({ u: gx + 0.5, v: gy + 0.5, X: p[0], Y: p[1], w, ch, gx, gy });
  }
  const Hm = fitH(pts);
  const err = (sel) => { const e = pts.filter(sel).map((q) => { const [x, y] = Hm(q.u, q.v); return Math.hypot(x - q.X, y - q.Y); }); return { n: e.length, rms: Math.sqrt(e.reduce((a, b) => a + b * b, 0) / Math.max(1, e.length)), max: Math.max(0, ...e) }; };
  const q = [Hm(0, 0), Hm(N, 0), Hm(N, N), Hm(0, N)].map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]);
  return { q, fit: { all: err(() => true), houses: err((p) => IMPORTANT.has(p.ch)), marks: err((p) => cand.has(`${p.gx},${p.gy}`)) }, n: pts.length };
};

// v17: O RESULTADO DA HOMOGRAFIA (so para o relatorio): a 2.1 palavras/s o corte S21 -> S22 e no k 109 (a dissolucao vai do k 103 ao 114).
const at108 = quadOf(sc.frames.find((x) => x.k === 108).pose);
// A homografia unica ficava ~35 px fora nas casas (RMS; ate 85 px) e ~51 px nos "?" (ate 71 px): o chao nao e plano. Por isso a ponte usa
// a MALHA EXATA: os cantos de CADA quadrado (33 x 33 vertices) projetados com a altura verdadeira do chao no S21, e cada quadrado e
// desenhado como um poligono da sua cor, que se interpola ate ao quadrado plano em grande (src/scenes/Nights.tsx). Os "?": o centro do
// quadrado e o tamanho local de um quadrado no ecra (para o raio do anel dourado em perspetiva).
const meshAt = (k) => {
  const pose = sc.frames.find((x) => x.k === k).pose;
  const V = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const gx = Math.min(N - 1, Math.max(0, i - 0.5)), gy = Math.min(N - 1, Math.max(0, j - 0.5));
    const p = project(pose, [i - 16, heightAt(gx, gy), j - 16]);
    V.push(+p[0].toFixed(1), +p[1].toFixed(1));
  }
  // a profundidade de cada quadrado (para desenhar do mais longe para o mais perto)
  const b = cameraBasis(pose);
  const depth = [];
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) depth.push(+(-dot(sub([gx - 15.5, heightAt(gx, gy), gy - 15.5], pose.position), b.z)).toFixed(3));
  const marks = nights.candidates.map((c) => {
    const ctr = project(pose, [c.x - 15.5, heightAt(c.x, c.y), c.y - 15.5]);
    const at = (i, j) => [V[2 * (j * (N + 1) + i)], V[2 * (j * (N + 1) + i) + 1]];
    const a = at(c.x, c.y), b2 = at(c.x + 1, c.y), d = at(c.x, c.y + 1);
    const scale = (Math.hypot(b2[0] - a[0], b2[1] - a[1]) + Math.hypot(d[0] - a[0], d[1] - a[1])) / 2;
    return { x: c.x, y: c.y, sx: +ctr[0].toFixed(1), sy: +ctr[1].toFixed(1), tile: +scale.toFixed(2) };
  });
  return { V, depth, marks };
};
const K = 108;
const mesh = meshAt(K);
// quanto a malha mexe (vertices dentro do quadro) entre os fotogramas em que a dissolucao pode cair (k 100-120: a camara quase parada; a 2.1 palavras/s a dissolucao vai do k 103 ao 114)
let drift = 0;
for (const k of [100, 103, 114, 120]) {
  const m = meshAt(k);
  for (let i = 0; i < m.V.length; i += 2) {
    const inF = mesh.V[i] >= 0 && mesh.V[i] <= W && mesh.V[i + 1] >= 0 && mesh.V[i + 1] <= H;
    if (inF) drift = Math.max(drift, Math.hypot(m.V[i] - mesh.V[i], m.V[i + 1] - mesh.V[i + 1]));
  }
}
// os "?" do motor no mesmo fotograma (o marcador HTML do jogo, por cima do chao): para o relatorio
const f108 = sc.frames.find((x) => x.k === K);
const engineMarks = (f108.markers ?? []).filter((m) => m.kind === 'mystery').map((m) => [m.x, m.y]);
const out = {
  _about: 'v17 (E7): a malha da ponte S21 -> S22: os cantos dos 32x32 quadrados do mapa (33x33 vertices, x,y em pixeis do quadro 1920x1080, linha a linha de norte para sul) vistos pela camara do S21 no k ' + K + ', com a altura verdadeira do chao; depth = a distancia de cada quadrado a camara (desenha-se do mais longe para o mais perto); marks = os seis "?" (centro no ecra e o tamanho local de um quadrado). Gerado por scripts/bridge21.mjs.',
  k: K,
  maxDriftPx: +drift.toFixed(2),
  homographyFit: { note: 'uma homografia unica (minimos quadrados; peso "?" 12, casas 4, estradas 2, resto 0.5): erro em pixeis', quad: at108.q, ...at108.fit },
  engineMarks,
  ...mesh,
};
writeFileSync(new URL('src/data/bridge21.json', ROOT), JSON.stringify(out));
console.log(JSON.stringify({ k: K, drift: out.maxDriftPx, homography: at108.fit, marks: mesh.marks, engineMarks }, null, 0));
