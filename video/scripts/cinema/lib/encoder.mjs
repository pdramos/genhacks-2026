// O codificador: recebe os PNG um a um (por um "pipe", sem os guardar no disco) e faz o .mp4.
// Cor BT.709 em "tv range" (16-235), como o Remotion e o YouTube esperam (nada de yuvj420p).
import { spawn } from 'node:child_process';
import { renameSync, rmSync } from 'node:fs';

// chroma '420' = o pedido da tarefa (h264 yuv420p, toca em qualquer lado);
// chroma '444' = intermédio sem perda de cor (o captureSpec), para o Remotion reduzir depois.
export function openEncoder(outPath, { fps = 30, crf = 10, chroma = '420', preset = 'slow', inputCodec = 'png', log = () => {} } = {}) {
  const partial = outPath.replace(/\.mp4$/, '.partial.mp4');
  const pix = chroma === '444' ? 'yuv444p' : 'yuv420p';
  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-c:v', inputCodec, '-framerate', String(fps), '-i', '-',
    '-vf', `scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=${pix}`,
    '-c:v', 'libx264', '-preset', preset, '-crf', String(crf),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-movflags', '+faststart',
    partial,
  ];
  const child = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg saiu com ${code}: ${stderr.slice(-2000)}`))));
  });
  done.catch(() => {}); // o erro aparece no close()
  let frames = 0;
  return {
    args,
    async write(buffer) {
      frames++;
      if (!child.stdin.write(buffer)) await new Promise((resolve) => child.stdin.once('drain', resolve));
    },
    async close() {
      child.stdin.end();
      await done;
      renameSync(partial, outPath);
      log(`ffmpeg: ${frames} fotogramas -> ${outPath}`);
      return { frames, path: outPath };
    },
    abort() {
      try { child.stdin.destroy(); child.kill('SIGKILL'); } catch { /* já tinha saído */ }
      try { rmSync(partial, { force: true }); } catch { /* nada a apagar */ }
    },
  };
}
