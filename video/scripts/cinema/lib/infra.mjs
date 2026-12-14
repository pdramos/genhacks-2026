// Coisas à volta da captura: o cadeado (nunca dois browsers 3D ao mesmo tempo), o servidor
// local do jogo e o codificador (ffmpeg).
import { openSync, closeSync, writeFileSync, readFileSync, unlinkSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// ---------- Cadeado ----------
// Um ficheiro criado de forma atómica ('wx'). Se já existir e o processo dono estiver vivo,
// esperamos; se o dono morreu, o cadeado está "velho" e é apagado.
export const LOCK_FILE = process.env.CINEMA_LOCK || join(tmpdir(), 'same-night-browser3d.lock');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export async function acquireLock({ waitMs = 30 * 60 * 1000 } = {}) {
  const started = Date.now();
  for (;;) {
    try {
      const fd = openSync(LOCK_FILE, 'wx');
      writeFileSync(fd, JSON.stringify({ pid: process.pid, since: new Date().toISOString(), what: 'video/scripts/cinema' }));
      closeSync(fd);
      const release = () => { try { if (JSON.parse(readFileSync(LOCK_FILE, 'utf8')).pid === process.pid) unlinkSync(LOCK_FILE); } catch { /* já não existe */ } };
      process.on('exit', release);
      return release;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let owner = null;
      try { owner = JSON.parse(readFileSync(LOCK_FILE, 'utf8')); } catch { /* a ser escrito */ }
      if (owner && !alive(owner.pid)) { try { unlinkSync(LOCK_FILE); } catch { /* outro apagou */ } continue; }
      if (Date.now() - started > waitMs) throw new Error(`Outro browser 3D está a correr (cadeado ${LOCK_FILE}, pid ${owner?.pid}).`);
      if ((Date.now() - started) % 30000 < 1000) console.log(`  à espera do cadeado ${LOCK_FILE} (pid ${owner?.pid})...`);
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

// ---------- Servidor do jogo ----------
// Se http://localhost:8000 não responder, arranca "python dev/serve.py" e devolve uma função
// que o pára no fim (só paramos o que nós arrancámos).
export async function ensureServer(baseUrl, repoDir) {
  const up = async () => { try { const r = await fetch(baseUrl, { cache: 'no-store' }); return r.ok; } catch { return false; } };
  if (await up()) return { started: false, stop: () => {} };
  const port = new URL(baseUrl).port || '8000';
  const child = spawn(process.env.PYTHON || 'python', ['dev/serve.py', port], { cwd: repoDir, stdio: 'ignore', windowsHide: true });
  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 200));
    if (await up()) return { started: true, stop: () => { try { child.kill(); } catch { /* já parou */ } } };
  }
  child.kill();
  throw new Error(`O servidor do jogo não arrancou em ${baseUrl}`);
}

// ---------- Codificador ----------
// PNG por pipe -> x264 BT.709 (gama "tv"). scaleTo: ampliar (lanczos) quando a captura é mais pequena.
export function startEncoder(outFile, { fps = 30, crf = 8, preset = 'slow', pix = 'yuv444p', scaleTo = null } = {}) {
  const filters = [];
  if (scaleTo) filters.push(`scale=${scaleTo[0]}:${scaleTo[1]}:flags=lanczos`);
  filters.push(`scale=out_color_matrix=bt709:out_range=tv,format=${pix}`);
  // O ffmpeg recente leva as cores do FOTOGRAMA para o ficheiro: sem isto, primaries/trc ficavam "unknown".
  filters.push('setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709');
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(fps), '-i', '-',
    '-vf', filters.join(','), '-c:v', 'libx264', '-preset', preset, '-crf', String(crf),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-movflags', '+faststart', outFile];
  const child = spawn(process.env.FFMPEG || 'ffmpeg', args, { stdio: ['pipe', 'inherit', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });
  const finished = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg saiu com ${code}: ${stderr}`))));
  });
  let frames = 0;
  return {
    args,
    async write(png) {
      frames++;
      if (!child.stdin.write(png)) await new Promise((r) => child.stdin.once('drain', r));
    },
    async close() { child.stdin.end(); await finished; return frames; },
  };
}

export function fileExists(path) { return existsSync(path); }
