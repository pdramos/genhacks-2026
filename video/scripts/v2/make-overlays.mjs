// Gera src/data/overlays.json: as posicoes NO ECRA (1920x1080) dos desenhos que o Remotion poe
// por cima dos planos de cinema (aneis, contornos, cliques, cantos do mapa).
// Tudo vem do "sidecar" de cada plano (public/cinema/<id>.json), que o motor de captura escreveu:
//   - a pose da camara em cada fotograma (posicao, alvo, "up", fov, deriva);
//   - os marcadores do proprio jogo ("?") no ecra;
//   - os cliques reais (pixel e instante);
//   - os cantos do mapa 32x32 no ultimo fotograma.
// Para pontos do mundo que o jogo nao marca (o anel do cigarro, a faixa limpa), projetamos com a
// mesma conta do Three.js (lookAt + rotateY(yaw) + rotateX(pitch) + perspectiva).
// Uso (na pasta video/): node scripts/v2/make-overlays.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { heightAt } from './terrain.mjs';
import { makePlans } from '../cinema/lib/plans.mjs';

const CINEMA = new URL('../../public/cinema/', import.meta.url);
const OUT = new URL('../../src/data/overlays.json', import.meta.url);
const W = 1920, H = 1080;
const read = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, CINEMA), 'utf8'));

// ---------- vetores ----------
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const r1 = (v) => Math.round(v * 10) / 10;

// A base da camara (eixos x, y, z no mundo), como o Three.js: lookAt, depois yaw e pitch locais.
function cameraBasis(pose) {
  const z = norm(sub(pose.position, pose.target)); // a camara olha para -z
  let x = norm(cross(pose.up, z));
  let y = cross(z, x);
  let zz = z;
  // rotateY(yaw): roda x e z a volta do y local
  const cy = Math.cos(pose.yaw ?? 0), sy = Math.sin(pose.yaw ?? 0);
  const x1 = x.map((v, i) => v * cy - zz[i] * sy);
  const z1 = x.map((v, i) => v * sy + zz[i] * cy);
  x = x1; zz = z1;
  // rotateX(pitch): roda y e z a volta do x local
  const cp = Math.cos(pose.pitch ?? 0), sp = Math.sin(pose.pitch ?? 0);
  const y2 = y.map((v, i) => v * cp + zz[i] * sp);
  const z2 = y.map((v, i) => -v * sp + zz[i] * cp);
  return { x, y: y2, z: z2 };
}

// Ponto do mundo -> pixel no ecra 1920x1080 (ou null se estiver atras da camara).
export function project(pose, p) {
  const b = cameraBasis(pose);
  const d = sub(p, pose.position);
  const cx = dot(d, b.x), cy = dot(d, b.y), cz = dot(d, b.z);
  if (cz >= -1e-6) return null;
  const f = 1 / Math.tan(((pose.fov * Math.PI) / 180) / 2);
  const nx = (cx / -cz) * f / (W / H);
  const ny = (cy / -cz) * f;
  return [((nx + 1) / 2) * W, ((1 - ny) / 2) * H];
}

// Posicao no mundo do canto de quadrados (gx, gy) = coordenadas de quadrado (o centro do (0,0) e (0,0)).
const worldAt = (gx, gy, lift = 0.02) => [gx - 15.5, heightAt(gx, gy) + lift, gy - 15.5];

// ---------- 1. Verificacao: a nossa projecao contra os cantos que o proprio jogo projetou ----------
function checkCorners(id) {
  const j = read(id);
  // v4: os cantos sao medidos no ULTIMO fotograma gravado (o fim do handle), que nem sempre e o ultimo do plano
  const last = j.frames[j.frames.length - 1];
  let worst = 0;
  for (const c of j.mapCornersLastFrame) {
    const p = project(last.pose, c.world);
    worst = Math.max(worst, Math.hypot(p[0] - c.x, p[1] - c.y));
  }
  return worst;
}
const errS04 = checkCorners('S04');
const errS23a = checkCorners('S23a');
console.log(`projecao contra os cantos do jogo: S04 ${errS04.toFixed(3)} px, S23a ${errS23a.toFixed(3)} px`);
if (errS04 > 1 || errS23a > 1) throw new Error('A projecao nao bate com a do jogo.');

// ---------- 2. Dados por plano ----------
const out = { _about: 'Gerado por scripts/v2/make-overlays.mjs a partir dos sidecars de public/cinema/. Pixeis de 1920x1080. k = fotograma do plano (0 = primeiro fotograma usado no filme).' };

// Cantos do mapa (para a dissolucao alinhada do 3D para o mapa oficial): [NO, NE, SE, SO].
for (const id of ['S04', 'S23a']) {
  out[`${id}MapCorners`] = read(id).mapCornersLastFrame.map((c) => [r1(c.x), r1(c.y)]);
}

// Cliques reais (S09: seis "Clear brush"; S10: "Start disaster").
for (const id of ['S09', 'S10']) {
  out[`${id}Clicks`] = read(id).actions.filter((a) => a.ok !== false && a.pixel).map((a) => ({ t: a.t, x: r1(a.pixel[0]), y: r1(a.pixel[1]), tile: a.tile ?? null }));
}
if (out.S10Clicks.length === 0) {
  // O clique do S10 e um clique de rato no botao (mouseClick): o sidecar guarda-o nos "steps".
  const j = read('S10');
  console.log('S10 steps:', JSON.stringify(j.steps).slice(0, 400));
}

// Poses por fotograma (k = 0 e o primeiro fotograma do plano; os handles ficam com k < 0 ou k >= main).
const poses = (id) => { const j = read(id); return j.frames.map((f) => ({ k: f.k, pose: f.pose, markers: f.markers ?? [] })); };

// Um anel no CHAO (raio em quadrados) a volta de (gx, gy), projetado fotograma a fotograma.
function groundRing(id, gx, gy, radius, kFrom, kTo, n = 48) {
  const frames = poses(id).filter((f) => f.k >= kFrom && f.k <= kTo);
  return frames.map((f) => ({
    k: f.k,
    pts: Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const p = project(f.pose, worldAt(gx + radius * Math.cos(a), gy + radius * Math.sin(a), 0.05));
      return p ? [r1(p[0]), r1(p[1])] : null;
    }).filter(Boolean),
  }));
}
// O anel do cigarro: entre o "?" (17,3) e o quadrado (18,3), para onde a beata rola com o plano do perito.
// v4: todas as pistas cobrem os handles (k < 0 e k >= duracao): o plano pode esticar com a voz.
const ALL = [-1e9, 1e9];
out.S17aRing = groundRing('S17a-a', 17.5, 3, 1.0, ...ALL);
out.S17bRing = groundRing('S17b', 17.5, 3, 1.0, ...ALL);

// Os "?" (marcadores do proprio jogo), identificados pelo quadrado. Ordem = ignitionSpots do nivel.
const MYSTERY = [[5, 9], [17, 3], [20, 5], [20, 7], [20, 10], [22, 1]];
function mysteryTrack(id, kFrom, kTo) {
  const frames = poses(id).filter((f) => f.k >= kFrom && f.k <= kTo);
  const tracks = Object.fromEntries(MYSTERY.map(([x, y]) => [`${x},${y}`, []]));
  for (const f of frames) {
    const ms = f.markers.filter((m) => m.kind === 'mystery');
    for (const [x, y] of MYSTERY) {
      const guess = project(f.pose, worldAt(x, y));
      if (!guess) continue;
      // o marcador do jogo fica por cima do quadrado (acima das arvores): o mais perto na horizontal e por cima
      let best = null, bd = Infinity;
      for (const m of ms) { const d = Math.abs(m.x - guess[0]) + 0.25 * Math.abs(m.y - guess[1]); if (d < bd) { bd = d; best = m; } }
      if (best) tracks[`${x},${y}`].push({ k: f.k, x: r1(best.x), y: r1(best.y - 13) }); // centro do "?" (caixa de 26 px)
    }
  }
  return tracks;
}
out.S17aMystery = mysteryTrack('S17a-a', ...ALL);
out.S21Mystery = mysteryTrack('S21', ...ALL);
out.S08Mystery = mysteryTrack('S08', ...ALL);
// v5: os "?" do S09 (aneis de "question" ate "houses", para se verem no telemovel)
out.S09Mystery = mysteryTrack('S09', ...ALL);

// A faixa limpa do plano sensato (linhas 9-11): o contorno da uniao dos quadrados do plano.
const { sensible } = await makePlans();
const strip = new Set(sensible.filter((a) => a.y >= 9 && a.y <= 11).map((a) => `${a.x},${a.y}`));
const has = (x, y) => strip.has(`${x},${y}`);
const edges = [];
for (const key of strip) {
  const [x, y] = key.split(',').map(Number);
  // cantos do quadrado (x, y): de x-0.5 a x+0.5
  if (!has(x, y - 1)) edges.push([[x - 0.5, y - 0.5], [x + 0.5, y - 0.5]]);
  if (!has(x, y + 1)) edges.push([[x - 0.5, y + 0.5], [x + 0.5, y + 0.5]]);
  if (!has(x - 1, y)) edges.push([[x - 0.5, y - 0.5], [x - 0.5, y + 0.5]]);
  if (!has(x + 1, y)) edges.push([[x + 0.5, y - 0.5], [x + 0.5, y + 0.5]]);
}
console.log(`faixa limpa: ${strip.size} quadrados nas linhas 9-11, ${edges.length} arestas de contorno`);
const s13 = poses('S13');
out.S13Strip = s13.map((f) => ({
  k: f.k,
  segs: edges.map(([a, b]) => {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const gx = a[0] + ((b[0] - a[0]) * i) / 4, gy = a[1] + ((b[1] - a[1]) * i) / 4;
      const p = project(f.pose, worldAt(gx, gy, 0.08));
      if (p) pts.push([r1(p[0]), r1(p[1])]);
    }
    return pts;
  }),
}));

// v3 ---------------------------------------------------------------------------------------------
// S09: cada clique real fica marcado NO QUADRADO (o anel segue o quadrado enquanto a camara anda), 1.5 s.
const s09 = read('S09');
const s09Poses = poses('S09');
out.S09ClickTracks = s09.actions.filter((a) => a.ok !== false && a.tile).map((a) => {
  const k0 = Math.round(a.t * 30);
  return {
    t: a.t,
    tile: a.tile,
    track: s09Poses.filter((f) => f.k >= k0 - 1 && f.k <= k0 + 50).map((f) => {
      const p = project(f.pose, worldAt(a.tile[0], a.tile[1], 0.05));
      return p ? { k: f.k, x: r1(p[0]), y: r1(p[1]) } : null;
    }).filter(Boolean),
  };
});
// S09: no fim, o contorno tracejado dos 6 quadrados limpos (a mesma linguagem do contorno do S13).
const cleared09 = new Set(s09.actions.filter((a) => a.ok !== false && a.tile).map((a) => `${a.tile[0]},${a.tile[1]}`));
const outlineEdges = (set) => {
  const hasT = (x, y) => set.has(`${x},${y}`);
  const e = [];
  for (const key of set) {
    const [x, y] = key.split(',').map(Number);
    if (!hasT(x, y - 1)) e.push([[x - 0.5, y - 0.5], [x + 0.5, y - 0.5]]);
    if (!hasT(x, y + 1)) e.push([[x - 0.5, y + 0.5], [x + 0.5, y + 0.5]]);
    if (!hasT(x - 1, y)) e.push([[x - 0.5, y - 0.5], [x - 0.5, y + 0.5]]);
    if (!hasT(x + 1, y)) e.push([[x + 0.5, y - 0.5], [x + 0.5, y + 0.5]]);
  }
  return e;
};
const e09 = outlineEdges(cleared09);
out.S09Outline = s09Poses.filter((f) => f.k >= 150).map((f) => ({
  k: f.k,
  segs: e09.map(([a, b]) => {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const gx = a[0] + ((b[0] - a[0]) * i) / 4, gy = a[1] + ((b[1] - a[1]) * i) / 4;
      const p = project(f.pose, worldAt(gx, gy, 0.08));
      if (p) pts.push([r1(p[0]), r1(p[1])]);
    }
    return pts;
  }),
}));
// S10: o clique de rato real em "Start disaster" (o instante da acao e o pixel do passo do run).
{
  const j = read('S10');
  const step = j.steps.find((s) => s.do === 'mouseClick');
  const m = /rato em (\d+),(\d+)/.exec(step?.detail ?? '');
  out.S10Click = { t: j.actions[0].t, x: m ? +m[1] : 1174, y: m ? +m[2] : 1012 };
}
// S27: o anel tracejado laranja a volta do quartel (os 4 quadrados "school", no topo da plataforma).
out.S27StationRing = poses('S27').map((f) => ({
  k: f.k,
  pts: Array.from({ length: 56 }, (_, i) => {
    const a = (i / 56) * Math.PI * 2;
    const p = project(f.pose, [4.0 + 1.45 * Math.cos(a), 3.3, 0.0 + 1.3 * Math.sin(a)]);
    return p ? [r1(p[0]), r1(p[1])] : null;
  }).filter(Boolean),
}));

// O quartel no fecho (S27): onde fica no ecra no fim (para o inset nao o tapar).
const s27 = poses('S27');
const lastS27 = s27.find((f) => f.k === read('S27').clock.framesMain - 1);
out.S27StationEnd = project(lastS27.pose, [4.0, 3.6, 0.0]).map(r1);

// v4: os cantos do mapa em CADA fotograma (o corte pode cair noutro fotograma quando a voz estica o plano).
for (const id of ['S04', 'S23a']) {
  const world = read(id).mapCornersLastFrame.map((c) => c.world);
  out[`${id}MapCornersTrack`] = poses(id)
    .map((f) => ({ k: f.k, q: world.map((w) => project(f.pose, w)) }))
    .filter((it) => it.q.every(Boolean)) // na fase baixa do S04 os cantos ficam atras da camara
    .map((it) => ({ k: it.k, q: it.q.map((p) => p.map(r1)) }));
}
// v4: o quartel (o bloco de 2x2 quadrados, da plataforma ao telhado) no ecra, para o check-captions.mjs
// garantir que nenhuma legenda o tapa (S13, S14, S28; v5: tambem o S04, o plano inteiro).
const STATION_PTS = [];
for (const x of [3.0, 4.0, 5.0]) for (const y of [3.35, 3.9, 4.5]) for (const z of [-1.0, 0.0, 1.0]) STATION_PTS.push([x, y, z]);
for (const id of ['S04', 'S13', 'S14', 'S28']) {
  out[`${id}Station`] = poses(id).map((f) => ({ k: f.k, pts: STATION_PTS.map((p) => project(f.pose, p)).filter(Boolean).map((p) => p.map(r1)) }));
}
// v7 (R3): a FAIXA DA LEI no S07 (o plano regravado): o centro de cada quadrado que brilha com "Clear brush" (mato
// onde a lei deixa limpar: isWorkable do jogo) e que fica a <= 2 quadrados do Parque (vegetacao onde nao se pode
// mexer), na parte de cima do mapa (y <= 14). E a banda entre o Parque e as casas da Malveira. O check-captions.mjs
// verifica que a legenda 7 e a etiqueta nunca tapam nenhum destes centros. So se LE a regra do jogo (src/sim).
{
  const { isWorkable } = await import(new URL('../../../src/sim/actions.js', import.meta.url).href);
  const level = JSON.parse(readFileSync(new URL('../../../data/levels/sintra.json', import.meta.url), 'utf8'));
  const CODE = { G: 'grass', B: 'brush', E: 'eucalyptus', O: 'broadleaf', H: 'house', S: 'school', R: 'road', W: 'water', C: 'cleared', F: 'firebreak' };
  const tiles = level.map.map((row) => [...row].map((c) => CODE[c]));
  const village = { width: tiles[0].length, height: tiles.length, tiles };
  const VEG = new Set(['grass', 'brush', 'eucalyptus', 'broadleaf', 'cleared', 'firebreak']);
  const park = (x, y) => x >= 0 && y >= 0 && x < village.width && y < village.height && VEG.has(tiles[y][x]) && !isWorkable(village, x, y);
  const nearPark = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (park(x + dx, y + dy)) return true; return false; };
  const band = [];
  for (let y = 0; y <= 14; y++) for (let x = 0; x < village.width; x++) if (tiles[y][x] === 'brush' && isWorkable(village, x, y) && nearPark(x, y)) band.push([x, y]);
  out.S07Band = poses('S07').map((f) => ({
    k: f.k,
    pts: band.map(([x, y]) => project(f.pose, worldAt(x, y, 0.06))).filter((p) => p && p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H).map((p) => p.map(Math.round)),
  }));
}
// v4: quantos fotogramas tem cada clip antes do plano (pre), no plano (main) e depois (post).
out.clips = {};
for (const name of readdirSync(CINEMA).filter((n) => n.endsWith('.json')).sort()) {
  const j = read(name.replace(/\.json$/, ''));
  out.clips[name.replace(/\.json$/, '')] = { pre: j.clock.preFrames, main: j.clock.framesMain, post: j.clock.postFrames };
}
writeFileSync(OUT, JSON.stringify(out));
console.log('escrito', OUT.pathname, (JSON.stringify(out).length / 1024).toFixed(0), 'KB');
