// Pontua cada deslocamento "d" (segundos a somar ao clock.from) de um plano, a partir de streaks-<id>.json.
// Uso: node scripts/cinema/streak-score.mjs S28 '<camera JSON ou "shotlist">' [tStationTo=1.6] [near=3.5]
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { poseAt } from './lib/pose.mjs';

const VIDEO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const id = process.argv[2];
const list = JSON.parse(readFileSync(join(VIDEO, 'src/data/shotlist.json'), 'utf8'));
const shot = list.shots.find((s) => s.id === id);
const cam = process.argv[3] && process.argv[3] !== 'shotlist' ? JSON.parse(process.argv[3]) : shot.capture.camera;
const dur = Number(process.argv[6] ?? shot.durationSec);
const tStation = Number(process.argv[4] ?? 1.6);
const NEAR = Number(process.argv[5] ?? 3.5);
const data = JSON.parse(readFileSync(join(VIDEO, 'out/streaks', `streaks-${id}.json`), "utf8"));
const W = 1920, H = 1080;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
function basis(pose) {
  const z = norm(sub(pose.position, pose.target));
  let x = norm(cross(pose.up, z)); let y = cross(z, x); let zz = z;
  const cy = Math.cos(pose.yaw ?? 0), sy = Math.sin(pose.yaw ?? 0);
  const x1 = x.map((v, i) => v * cy - zz[i] * sy); const z1 = x.map((v, i) => v * sy + zz[i] * cy); x = x1; zz = z1;
  const cp = Math.cos(pose.pitch ?? 0), sp = Math.sin(pose.pitch ?? 0);
  const y2 = y.map((v, i) => v * cp + zz[i] * sp); const z2 = y.map((v, i) => -v * sp + zz[i] * cp);
  return { x, y: y2, z: z2 };
}
function project(pose, p) {
  const b = basis(pose); const d = sub(p, pose.position);
  const cx = dot(d, b.x), cy = dot(d, b.y), cz = dot(d, b.z);
  if (cz >= -1e-6) return null;
  const f = 1 / Math.tan(((pose.fov * Math.PI) / 180) / 2);
  return [(((cx / -cz) * f) / (W / H) + 1) / 2 * W, (1 - (cy / -cz) * f) / 2 * H, -cz];
}
const segDist = (c, a, b) => {
  const ab = sub(b, a); const l2 = dot(ab, ab) || 1e-9; let u = dot(sub(c, a), ab) / l2; u = Math.max(0, Math.min(1, u));
  return Math.hypot(...sub(c, a.map((v, i) => v + ab[i] * u)));
};
const STATION = []; for (const x of [3.0, 5.0]) for (const y of [3.2, 4.9]) for (const z of [-1.0, 1.0]) STATION.push([x, y, z]);
const at = (g) => { let best = null, bd = Infinity; for (const r of data.rec) { const d = Math.abs(r.g - g); if (d < bd) { bd = d; best = r; } } return bd < 0.05 ? best : null; };
const rows = [];
const gMin = Math.min(...data.rec.map((r) => r.g)), gMax = Math.max(...data.rec.map((r) => r.g));
for (let d = Math.ceil(gMin * 10) / 10; d + dur <= gMax + 1e-6; d = +(d + 0.1).toFixed(2)) {
  let near = Infinity, big = 0, station = 0, bigSize = 0;
  for (let k = 0; k < Math.round(dur * 30); k++) {
    const t = k / 30;
    const r = at(d + t);
    if (!r) continue;
    const pose = poseAt(cam, t);
    let box = null;
    if (t <= tStation && id === 'S28') {
      const pts = STATION.map((p) => project(pose, p)).filter(Boolean);
      box = { x0: Math.min(...pts.map((p) => p[0])) - 10, x1: Math.max(...pts.map((p) => p[0])) + 10, y0: Math.min(...pts.map((p) => p[1])) - 10, y1: Math.max(...pts.map((p) => p[1])) + 10 };
    }
    let frameBig = false, frameStation = false;
    for (const s of r.s) {
      const a = s.slice(0, 3), b = s.slice(3, 6);
      const dist = segDist(pose.position, a, b);
      near = Math.min(near, dist);
      // largura no ecra (px a 1080p) da risca no ponto mais perto
      const px = (2 * s[7] * H) / (2 * dist * Math.tan((pose.fov * Math.PI) / 360));
      if (dist < NEAR) { frameBig = true; bigSize = Math.max(bigSize, px); }
      if (box) {
        for (let i = 0; i <= 8; i++) {
          const p = project(pose, a.map((v, j) => v + (b[j] - v) * (i / 8)));
          if (p && p[0] > box.x0 && p[0] < box.x1 && p[1] > box.y0 && p[1] < box.y1 && s[6] > 0.15) { frameStation = true; break; }
        }
      }
    }
    if (frameBig) big++;
    if (frameStation) station++;
  }
  rows.push({ d, near: +near.toFixed(2), big, station, bigSize: Math.round(bigSize) });
}
rows.sort((a, b) => a.station - b.station || a.big - b.big || b.near - a.near || Math.abs(a.d) - Math.abs(b.d));
console.log(`${id}: melhores deslocamentos (d = segundos a somar ao from ${shot.capture.clock.from})`);
for (const r of rows.slice(0, 12)) console.log(JSON.stringify(r));
const zero = rows.find((r) => Math.abs(r.d - Number(process.env.D ?? 0)) < 0.05);
console.log(`d=${process.env.D ?? 0} (env D):`, JSON.stringify(zero));
