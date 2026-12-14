// Lê video/src/data/shotlist.json e transforma-o no que o motor precisa:
//   - runs: os carregamentos da página (com os passos: clicar, tecla, ...);
//   - windows: uma "janela de captura" por toma de cada plano de cinema;
//   - stills: os recortes de interface (cartões) a DSF 4.
// O tempo do motor conta-se em ticks de 1/60 s (inteiros: nada de erros de arredondamento).
import { readFileSync } from 'node:fs';

export const TICK_HZ = 60;
export const FPS = 30;

// Segundos -> ticks. Todos os tempos do shotlist caem certos na grelha de 1/60 s.
export function secToTicks(seconds) {
  const value = seconds * TICK_HZ;
  const rounded = Math.round(value);
  if (Math.abs(value - rounded) > 1e-6) throw new Error(`${seconds} s não cai num tick de 1/${TICK_HZ} s`);
  return rounded;
}

// "L+3.0" -> { anchor: 'L', offsetTicks: 180 }
export function parseAt(text) {
  const match = /^(P0|L|T0|Tf|R)\s*([+-])\s*([\d.]+)$/.exec(String(text).trim());
  if (!match) throw new Error(`tempo inválido: ${text}`);
  const seconds = Number(match[3]) * (match[2] === '-' ? -1 : 1);
  return { anchor: match[1], offsetTicks: secToTicks(seconds) };
}

// "Doing nothing" -> "doing-nothing"
export function slug(text) {
  return String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function loadShotlist(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const runs = {};
  for (const [id, run] of Object.entries(data.runs ?? {})) {
    runs[id] = { id, ...run, steps: (run.steps ?? []).map((s) => ({ ...s, ...parseAt(s.at) })) };
  }

  const windows = [];
  const aliases = [];
  const stills = [];
  for (const shot of data.shots) {
    const capture = shot.capture;
    if (!capture) continue;
    if (capture.kind === 'element') {
      stills.push(stillDef(shot.id, capture));
      continue;
    }
    for (const extra of capture.stills ?? []) stills.push(stillDef(extra.id, extra));
    if (capture.sameTakeAs) {
      aliases.push({ shotId: shot.id, sameTakeAs: capture.sameTakeAs, take: capture.take, takeOffsetSec: capture.takeOffsetSec, run: capture.run, durationSec: shot.durationSec });
      continue;
    }
    const takes = capture.takes ?? [];
    const speed = capture.clock.speed ?? 1;
    const ticksPerFrame = (speed * TICK_HZ) / FPS;
    if (!Number.isInteger(ticksPerFrame)) throw new Error(`${shot.id}: speed ${speed} não dá um número inteiro de ticks por fotograma`);
    for (const take of takes) {
      const file = takes.length > 1 ? `${shot.id}-${slug(take.name)}` : shot.id;
      const nFrames = Math.round((shot.durationSec + (take.extendSec ?? 0)) * FPS);
      const camera = capture.camera ?? { mode: 'game' };
      const overlay = capture.overlay ?? { hud: 'game' };
      const actions = (capture.actions ?? []).map((a, index) => ({ ...a, index }));
      windows.push({
        key: file,
        file,
        shotId: shot.id,
        kind: shot.kind,
        takeName: take.name,
        run: take.run,
        durationSec: shot.durationSec,
        anchor: capture.clock.anchor,
        fromTicks: secToTicks(capture.clock.from),
        speed,
        ticksPerFrame,
        nFrames,
        preFrames: Math.round((capture.handles?.pre ?? 0.5) * FPS),
        postFrames: Math.round((capture.handles?.post ?? 1.0) * FPS),
        poseDuration: nFrames / FPS,
        camera,
        overlay,
        actions,
        label: shot.label,
        collect: {
          particles: true,
          markers: !!capture.exportMarkers,
          corners: !!capture.exportMapCorners,
          watch: capture.watch ?? [],
          hud: (overlay.show ?? []).length > 0 || actions.some((a) => a.do === 'clickTile') || overlay.hud === 'game',
        },
      });
    }
  }
  return { data, runs, windows, aliases, stills };
}

function stillDef(id, capture) {
  const at = capture.at ?? { anchor: 'R', from: 1.5 };
  return {
    id,
    run: capture.run,
    anchor: at.anchor,
    offsetTicks: secToTicks(at.from),
    dsf: capture.dsf ?? 4,
    selectors: capture.selectors,
    union: !!capture.union,
    textContains: capture.textContains ?? null,
    mustNotContain: capture.mustNotContain ?? [],
    pad: capture.pad ?? 12,
  };
}
