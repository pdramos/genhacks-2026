// MEDIR um plano capturado pelo motor (video/public/cinema/<id>.mp4 + <id>.json):
//   - suavidade: o relógio do sidecar (o jogo anda speed/30 por fotograma), a velocidade angular
//     da câmara (graus/s) e quanto ela varia entre fotogramas, e o mpdecimate do ffmpeg
//     (fotogramas "presos" ou repetidos no troço do plano, sem os handles);
//   - nitidez (A5): blurdetect médio e PSNR(1080 vs 540->1080) depois de reduzir a 1080p
//     (scale flags=area), e o PSNR mediano 4K vs 4K->1080->4K (detalhe real acima de 1080p);
//   - tamanho (MB e Mbit/s);
//   - cor (A12): diferença média entre um PNG capturado e o fotograma descodificado.
// Com --v1 <ficheiro> --v1-range a-b mede o v1 da mesma maneira, para comparar.
// Uso: node video/scripts/cinema/measure.mjs video/public/cinema/S03.mp4 [--samples <pasta>] [--v1 out/same-night-v1.mp4 --v1-range 13-21] [--crop x:y:w:h]
import { readFileSync, statSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : null; };
const file = argv[0];
const sidecar = JSON.parse(readFileSync(file.replace(/\.mp4$/, '.json'), 'utf8'));
const FFMPEG = process.env.FFMPEG || 'ffmpeg';

function ff(args) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return (r.stderr || '') + (r.stdout || '');
}
const number = (text, re) => { const m = re.exec(text); return m ? Number(m[1]) : null; };
const median = (values) => { const s = [...values].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };

// Nitidez de um troço (a 1080p), igual para o v2 e o v1.
function sharpness(input, { startSec = null, endSec = null, startFrame = null, endFrame = null, k4 = false }) {
  const pre = [];
  if (startSec != null) pre.push('-ss', String(startSec), '-to', String(endSec));
  const trim = startFrame != null ? `trim=start_frame=${startFrame}:end_frame=${endFrame},setpts=PTS-STARTPTS,` : '';
  // --crop x:y:w:h (em píxeis de 1080p): a mesma faixa no v2 e no v1 (tira títulos e legendas do v1).
  const crop = opt('crop') ? (() => { const [x, y, w, h] = opt('crop').split(':'); return `,crop=${w}:${h}:${x}:${y}`; })() : '';
  const down = `${trim}scale=1920:1080:flags=area${crop}`;
  const blur = ff([...pre, '-i', input, '-vf', `${down},blurdetect`, '-f', 'null', '-']);
  const psnr1080 = ff([...pre, '-i', input, '-filter_complex', `[0]${down},split[a][b];[b]scale=iw/2:ih/2:flags=area,scale=iw*2:ih*2:flags=bicubic[c];[a][c]psnr`, '-f', 'null', '-']);
  const result = {
    blurMean: number(blur, /blur mean:\s*([\d.]+)/),
    psnr1080vs540: number(psnr1080, /PSNR .*?average:([\d.]+)/),
  };
  if (k4) {
    const stats = join(process.env.TEMP || '.', `psnr4k-${process.pid}.log`);
    ff([...pre, '-i', input, '-filter_complex', `[0]${trim}split[a][b];[b]scale=1920:1080:flags=area,scale=3840:2160:flags=bicubic[c];[a][c]psnr=stats_file='${stats.replace(/\\/g, '/').replace(':', '\\:')}'`, '-f', 'null', '-']);
    const values = readFileSync(stats, 'utf8').split('\n').map((l) => number(l, /psnr_avg:([\d.inf]+)/)).filter((v) => Number.isFinite(v));
    result.psnr4kVs1080Median = median(values);
  }
  return result;
}

const c = sidecar.clock;
const pre = c.preFrames, main = c.framesMain;
const probe = ff(['-i', file]);
const report = { file, id: sidecar.id, take: sidecar.take };

// --- velocidade da captura ---
report.speed = { secPerFrame: +sidecar.timing.secPerFrame.toFixed(3), screenshotSecPerFrame: +sidecar.timing.screenshotSecPerFrame.toFixed(3), frames: c.framesTotal };

// --- relógio e câmara (do sidecar) ---
const frames = sidecar.frames;
let maxClockErr = 0, maxSub = 0;
for (let i = 1; i < frames.length; i++) {
  maxClockErr = Math.max(maxClockErr, Math.abs(frames[i].game - frames[i - 1].game - c.speed / 30));
  for (const dt of frames[i].dts) maxSub = Math.max(maxSub, dt);
}
const omega = [];
for (let i = 1; i < frames.length; i++) {
  const a = frames[i - 1].direction ?? frames[i - 1].camera?.direction, b = frames[i].direction ?? frames[i].camera?.direction;
  if (!a || !b) continue;
  // atan2(|a x b|, a.b): bem condicionado para ângulos muito pequenos (o acos não é).
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cx = a[1] * b[2] - a[2] * b[1], cy = a[2] * b[0] - a[0] * b[2], cz = a[0] * b[1] - a[1] * b[0];
  omega.push({ k: frames[i].k, w: (Math.atan2(Math.hypot(cx, cy, cz), dot) * 180) / Math.PI * 30 });
}
const inside = (k) => k >= 1 && k < main; // só o plano (sem as pontas dos handles)
const mainOmega = omega.filter((o) => inside(o.k));
let maxJerk = 0;
for (let i = 1; i < mainOmega.length; i++) maxJerk = Math.max(maxJerk, Math.abs(mainOmega[i].w - mainOmega[i - 1].w));
report.clock = { maxClockErrorSec: maxClockErr, maxSubtickSec: maxSub, poseCheck: sidecar.poseCheck, anchors: sidecar.anchors.measured, mismatch: sidecar.anchors.mismatch };
report.camera = { maxPanDegPerSec: +Math.max(...mainOmega.map((o) => o.w)).toFixed(2), maxPanChangeDegPerSec: +maxJerk.toFixed(3) };

// --- mpdecimate no troço do plano ---
const dec = ff(['-i', file, '-vf', `trim=start_frame=${pre}:end_frame=${pre + main},setpts=PTS-STARTPTS,mpdecimate,showinfo`, '-f', 'null', '-']);
const kept = (dec.match(/showinfo.*?n:\s*\d+/g) || []).length;
report.smoothness = { framesInShot: main, keptByMpdecimate: kept, droppedAsDuplicate: main - kept };

// --- nitidez ---
report.sharpness = sharpness(file, { startFrame: pre, endFrame: pre + main, k4: true });
if (opt('v1')) {
  const [a, b] = opt('v1-range').split('-').map(Number);
  report.v1 = { range: [a, b], ...sharpness(opt('v1'), { startSec: a, endSec: b }) };
}

// --- tamanho e formato ---
const bytes = statSync(file).size;
const duration = number(probe, /Duration: (\d+):(\d+):([\d.]+)/) !== null ? (() => { const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(probe); return +m[1] * 3600 + +m[2] * 60 + +m[3]; })() : null;
report.size = { MB: +(bytes / 1e6).toFixed(1), seconds: duration, MBperSecond: +(bytes / 1e6 / duration).toFixed(1), Mbps: +((bytes * 8) / 1e6 / duration).toFixed(0) };
report.format = (/Stream #0:0.*?: (Video: .*)/.exec(probe) || [])[1]?.trim();

// --- cor: PNG capturado vs fotograma descodificado ---
const samples = opt('samples');
if (samples && existsSync(samples)) {
  report.colorFidelity = [];
  const raw = (args) => spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', ...args, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 27 }).stdout;
  for (const name of readdirSync(samples).filter((n) => n.endsWith('.png'))) {
    const k = Number(name.slice(1, 5));
    const index = k + pre; // posição no ficheiro (os handles de antes vêm primeiro)
    const png = raw(['-i', join(samples, name)]);
    const dec = raw(['-i', file, '-vf', `select=eq(n\\,${index}),scale=in_color_matrix=bt709:in_range=tv:out_range=pc`, '-frames:v', '1']);
    const n = Math.min(png.length, dec.length);
    const signed = [0, 0, 0], abs = [0, 0, 0];
    for (let i = 0; i < n; i++) { const d = dec[i] - png[i]; signed[i % 3] += d; abs[i % 3] += Math.abs(d); }
    const px = n / 3;
    report.colorFidelity.push({ frame: k, bytes: [png.length, dec.length], meanSignedDiff: signed.map((v) => +(v / px).toFixed(3)), meanAbsDiff: abs.map((v) => +(v / px).toFixed(3)) });
  }
}
console.log(JSON.stringify(report, null, 1));
