// A POSE DA CÂMARA DE CINEMA num instante t (segundos de vídeo do plano).
// É a fórmula do captureSpec (video/src/data/shotlist.json), escrita sem dependências:
//   - o tempo passa por um "easing" (timeEase) antes de entrar nas curvas;
//   - position e target seguem uma curva de Hermite com nós nos tempos dos keyframes
//     (Catmull-Rom não uniforme), com tangente zero nas pontas se startAtRest/endAtRest;
//   - fov e up seguem a mesma curva, com tangente zero nas pontas (o up é normalizado);
//   - a "deriva" junta um balanço pequeno (yaw e pitch locais), como uma câmara na mão.
// O motor calcula a pose aqui, em Node, e manda os números para a página. Assim a pose
// gravada no sidecar é exatamente a da fórmula, e a página só a aplica à câmara do jogo.

const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b) => a.map((v, i) => v + b[i]);
const mul = (a, s) => a.map((v) => v * s);
const len = (a) => Math.hypot(...a);
const norm = (a) => mul(a, 1 / (len(a) || 1));

export const EASE = {
  linear: (u) => u,
  inOutSine: (u) => 0.5 - 0.5 * Math.cos(Math.PI * u),
  inOutCubic: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  outCubic: (u) => 1 - Math.pow(1 - u, 3),
  inCubic: (u) => u * u * u,
  outSine: (u) => Math.sin((u * Math.PI) / 2),
  inSine: (u) => 1 - Math.cos((u * Math.PI) / 2),
};

// Velocidade constante com rampas nas pontas (a área por baixo da velocidade é 1).
// Devolve u(t) entre 0 e 1. É a mesma conta do verify.mjs da lista de planos.
function ramp(inS, outS, T) {
  const v = 1 / (T - inS / 2 - outS / 2);
  return (t) => {
    let d;
    if (t < inS) d = (v * (t * t)) / (2 * inS);
    else if (t > T - outS) { const r = T - t; d = 1 - (v * (r * r)) / (2 * outS); }
    else d = v * (inS / 2 + (t - inS));
    return Math.min(1, Math.max(0, d));
  };
}

// Hermite cúbica com nós nos tempos dos keyframes. rest.start/rest.end = tangente zero.
function hermite(keys, field, t, rest) {
  const n = keys.length;
  if (n === 1) return keys[0][field].slice();
  let i = 0;
  while (i < n - 2 && keys[i + 1].t <= t) i++;
  const a = keys[i], b = keys[i + 1], h = b.t - a.t;
  const s = Math.min(1, Math.max(0, (t - a.t) / h));
  const tan = (k) => {
    if (k === 0) return rest.start ? mul(a[field], 0) : mul(sub(keys[1][field], keys[0][field]), 1 / (keys[1].t - keys[0].t));
    if (k === n - 1) return rest.end ? mul(keys[k][field], 0) : mul(sub(keys[k][field], keys[k - 1][field]), 1 / (keys[k].t - keys[k - 1].t));
    return mul(sub(keys[k + 1][field], keys[k - 1][field]), 1 / (keys[k + 1].t - keys[k - 1].t));
  };
  const m0 = mul(tan(i), h), m1 = mul(tan(i + 1), h);
  const s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  return add(add(mul(a[field], h00), mul(m0, h10)), add(mul(b[field], h01), mul(m1, h11)));
}

// O tempo do último keyframe (depois dele, a câmara fica parada: hold e handles).
export function lastKeyTime(cam) {
  return cam.keyframes[cam.keyframes.length - 1].t;
}

// A pose "limpa" (sem deriva). t fora de [0, tLast] fica preso às pontas (handles e hold).
export function basePose(cam, t) {
  const keys = cam.keyframes.map((k) => ({ ...k, fovv: [k.fov, 0, 0], upv: k.up ?? [0, 1, 0] }));
  const lastT = lastKeyTime(cam);
  const tc = Math.min(lastT, Math.max(0, t));
  let u;
  if (lastT <= 0) u = 0;
  else if (cam.timeEase?.type === 'ramp') u = ramp(cam.timeEase.in, cam.timeEase.out, lastT)(tc);
  else u = (EASE[cam.timeEase ?? 'linear'] ?? EASE.linear)(Math.min(1, tc / lastT));
  const tt = u * lastT;
  const linear = (cam.timeEase ?? 'linear') === 'linear';
  const rest = { start: linear && !!cam.startAtRest, end: linear && !!cam.endAtRest };
  const up = norm(hermite(keys.map((k) => ({ t: k.t, v: k.upv })), 'v', tt, { start: true, end: true }));
  return {
    position: hermite(keys, 'position', tt, rest),
    target: hermite(keys, 'target', tt, rest),
    fov: hermite(keys, 'fovv', tt, { start: true, end: true })[0],
    up,
  };
}

// ---------- Deriva (câmara na mão) ----------
// Amplitudes em graus e frequências em Hz, por perfil (captureSpec.pose).
export const DRIFT_PROFILES = {
  heli: { amp: [0.25, 0.08], freq: [0.12, 0.5] },
  drone: { amp: [0.12, 0.04], freq: [0.15, 0.6] },
  tripod: { amp: [0.06, 0.02], freq: [0.10, 0.4] },
};

// "Hash" de uma palavra (FNV-1a de 32 bits): a mesma semente dá sempre as mesmas fases.
function hash32(text) {
  let h = 0x811c9dc5;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const smoothstep = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

// Devolve { yaw, pitch } em radianos. O tempo fica preso a [0, tLast] (parado nos handles).
// fadeOutLast = N: a amplitude desce suavemente até 0 nos últimos N s do movimento.
export function driftAngles(drift, t, tLast, live = false) {
  if (!drift) return { yaw: 0, pitch: 0 };
  const profile = DRIFT_PROFILES[drift.profile];
  if (!profile) throw new Error(`Perfil de deriva desconhecido: ${drift.profile}`);
  const rand = mulberry32(hash32(drift.seed ?? 'drift'));
  const phase = [0, 1, 2, 3].map(() => rand() * Math.PI * 2);
  const tc = Math.min(tLast, Math.max(0, t));
  // live = o balanço continua a andar fora de [0, tLast] (só a amplitude do fadeOutLast fica presa)
  const tt = (live ? t : tc) + (drift.offset ?? 0);
  const fade = drift.fadeOutLast ? smoothstep((tLast - tc) / drift.fadeOutLast) : 1;
  const [a1, a2] = profile.amp, [f1, f2] = profile.freq;
  const wave = (p1, p2) => a1 * Math.sin(2 * Math.PI * f1 * tt + p1) + a2 * Math.sin(2 * Math.PI * f2 * tt + p2);
  const deg = Math.PI / 180;
  return { yaw: wave(phase[0], phase[1]) * fade * deg, pitch: wave(phase[2], phase[3]) * fade * deg };
}

// v4: DEPOIS do último keyframe (o handle do fim, para o plano poder esticar com a voz), a câmara
// não pára de repente: continua com a velocidade que tinha e trava suavemente (constante de tempo
// COAST_TAU). Se o movimento já acabava em repouso (endAtRest, inOutSine, rampas...), a velocidade é
// ~0 e a câmara fica parada, como antes. Antes do 1.º keyframe (handle do início) fica parada.
export const COAST_TAU = 0.7;
function coastPose(cam, t) {
  const lastT = lastKeyTime(cam);
  const end = basePose(cam, lastT);
  if (t <= lastT || lastT <= 0) return basePose(cam, t);
  const h = 1 / 240;
  const before = basePose(cam, lastT - h);
  const k = COAST_TAU * (1 - Math.exp(-(t - lastT) / COAST_TAU));
  const go = (a, b) => a.map((v, i) => v + ((v - b[i]) / h) * k);
  return {
    position: go(end.position, before.position),
    target: go(end.target, before.target),
    fov: end.fov + ((end.fov - before.fov) / h) * k,
    up: end.up,
  };
}

// v11 (R1): ANTES do 1.º keyframe (o handle de antes), a câmara fica parada (como sempre), A NÃO SER que o plano peça
// camera.preRamp = T (segundos): então arranca do repouso numa rampa de aceleração constante e chega a t = 0 com a
// velocidade que o caminho tem aí (v0): p(t) = p0 + v0 * (t + t² / (2T)) para -T <= t < 0 (parada em p(-T) antes disso).
// O mesmo para o target e o fov. Os fotogramas com t >= 0 não mudam. Só o S11 o usa (o plano abre 0.5 s dentro do handle).
function preRampPose(cam, t) {
  const T = cam.preRamp;
  const tt = Math.max(-T, t);
  const h = 1 / 240;
  const p0 = basePose(cam, 0), p1 = basePose(cam, h);
  const s = tt + (tt * tt) / (2 * T);
  const go = (a, b) => a.map((v, i) => v + ((b[i] - v) / h) * s);
  return { position: go(p0.position, p1.position), target: go(p0.target, p1.target), fov: p0.fov + ((p1.fov - p0.fov) / h) * s, up: p0.up };
}

// A pose completa: o que a página aplica à câmara do jogo.
// v4: a deriva (câmara na mão) continua nos handles (antes congelava no último keyframe).
export function poseAt(cam, t) {
  const p = t < 0 && cam.preRamp > 0 ? preRampPose(cam, t) : coastPose(cam, t);
  const { yaw, pitch } = driftAngles(cam.drift, t, lastKeyTime(cam), true);
  return { ...p, yaw, pitch };
}

// Direção para onde a câmara olha depois da deriva (para medir o pan em graus/s).
// Igual ao que a página faz: lookAt(target) e depois rodar yaw (eixo y local) e pitch (eixo x local).
export function viewDirection(pose) {
  const f = norm(sub(pose.target, pose.position));
  const r = norm(cross(f, pose.up));
  const u = cross(r, f);
  const cy = Math.cos(pose.yaw), sy = Math.sin(pose.yaw), cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch);
  // Rodar o "para a frente" (-z local) por yaw à volta de u e depois por pitch à volta de r.
  // Em coordenadas locais: frente = (0,0,-1); depois de rotY(yaw)·rotX(pitch): (-sy·cp, sp, -cy·cp).
  const lx = -sy * cp, ly = sp, lz = -cy * cp;
  return norm(add(add(mul(r, lx), mul(u, ly)), mul(f, -lz)));
}
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
