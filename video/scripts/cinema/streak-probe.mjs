// SONDA DAS RISCAS DE VENTO (windFx) para escolher o MOMENTO de cada plano de cinema (v4, fix 9).
// Carrega o jogo com o relogio virtual (igual ao motor), corre o run sem desenhar e guarda, a cada
// tick de 1/30 s, a ponta e a cauda de cada risca visivel. Depois, para cada deslocamento "d" do
// inicio do plano (clock.from + d), projeta as riscas com a pose da camara do plano e mede:
//   - near: a distancia minima de uma risca a lente (u);
//   - big:  fotogramas com uma risca a menos de 3.5 u da lente (mancha branca);
//   - station (S28): fotogramas em que uma risca passa por cima do quartel no ecra (1.os 1.5 s).
// Uso: node scripts/cinema/streak-probe.mjs S28 [-3..3]   (escreve out/streaks/streaks-S28.json; abre um browser 3D: nada mais aberto)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { poseAt } from './lib/pose.mjs';
import { makePlans } from './lib/plans.mjs';
import { acquireLock } from './lib/infra.mjs';

const VIDEO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const list = JSON.parse(readFileSync(join(VIDEO, 'src/data/shotlist.json'), 'utf8'));
const shotId = process.argv[2];
const spread = Number(process.argv[3] ?? 3);
const shot = list.shots.find((s) => s.id === shotId);
const cap = shot.capture;
const runId = cap.takes[Number(process.env.TAKE ?? 0)].run; // TAKE=1: a 2.a toma (ex.: S17a B, o plano do perito)
const run = list.runs[runId];
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const clockSource = readFileSync(join(VIDEO, 'scripts/cinema/lib/page-clock.js'), 'utf8');
const agentSource = readFileSync(join(VIDEO, 'scripts/cinema/lib/page-agent.js'), 'utf8');
const plans = await makePlans();

const release = await acquireLock();
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const planName = run.load?.plan ?? null;
  const retry = planName ? JSON.stringify({ level: 'sintra', seed: 1960, plan: plans[planName] }) : null;
  await context.addInitScript((retryText) => {
    try { localStorage.setItem('brace-muted', '1'); if (retryText && !sessionStorage.getItem('cinema-loaded')) sessionStorage.setItem('brace-retry', retryText); sessionStorage.setItem('cinema-loaded', '1'); } catch { /* */ }
  }, retry);
  await context.addInitScript({ content: `${clockSource}\ninstallVirtualClock(${JSON.stringify({ epochMs: Date.UTC(2018, 9, 6, 21, 50), randomSeed: run.randomSeed ?? 1960 })});` });
  const page = await context.newPage();
  await page.goto('http://localhost:8000/?seed=1960&capture=hq', { waitUntil: 'load' });
  await page.evaluate(async () => { const s = [...document.querySelectorAll('script[type=module][src]')].map((x) => x.src); await Promise.all(s.map((src) => import(src))); });
  await page.evaluate(`(${agentSource.replace(/^[\s\S]*?(async function installCinemaAgent)/, '$1')})({})`);
  await page.evaluate(async () => {
    const { game } = await import('/src/render/main.js');
    let mesh = null;
    game.scene.traverse((o) => { if (!mesh && o.isMesh && o.material?.uniforms?.uWavePhase) mesh = o; });
    window.__streaks = () => {
      const g = mesh.geometry; const t = g.attributes.aTail.array, h = g.attributes.aHead.array, l = g.attributes.aLook.array;
      const op = mesh.material.uniforms.uOpacity.value * (mesh.visible ? 1 : 0);
      const out = [];
      for (let i = 0; i < g.instanceCount; i++) {
        const a = l[3 * i] * op;
        if (a < 0.03) continue;
        out.push([+t[3 * i].toFixed(3), +t[3 * i + 1].toFixed(3), +t[3 * i + 2].toFixed(3), +h[3 * i].toFixed(3), +h[3 * i + 1].toFixed(3), +h[3 * i + 2].toFixed(3), +a.toFixed(2), +l[3 * i + 1].toFixed(3)]);
      }
      return out;
    };
  });
  // passos do run
  const anchors = {};
  let vt = (await page.evaluate(() => window.__cine.frame([{ dt: 1 / 30, draw: false }]))).vt;
  anchors.P0 = vt;
  const steps = (run.steps ?? []).map((s) => { const m = /^(P0|L|T0|Tf|R)\s*([+-]\s*[\d.]+)?$/.exec(s.at.trim()); return { ...s, anchor: m[1], off: m[2] ? Number(m[2].replace(/\s/g, '')) : 0, done: false }; });
  const A = cap.clock.anchor;
  const from = cap.clock.from;
  const dur = shot.durationSec;
  const rec = [];
  for (let guard = 0; guard < 30 * 200; guard++) {
    for (const s of steps) {
      if (s.done || anchors[s.anchor] == null || anchors[s.anchor] + s.off > vt + 1e-6) continue;
      if (s.do === 'click' || s.do === 'jsClick' || s.do === 'mouseClick') await page.evaluate((sel) => window.__cine.jsClick(sel), s.selector);
      else if (s.do === 'key') await page.keyboard.press(s.key);
      s.done = true;
      if (s.defines) anchors[s.defines] = vt;
    }
    const res = await page.evaluate(() => window.__cine.run([1 / 30], false));
    vt = res.vt;
    if (res.events.fire !== null && anchors.Tf == null) anchors.Tf = res.events.fire;
    if (res.events.result !== null && anchors.R == null) anchors.R = res.events.result;
    if (anchors[A] != null) {
      const g = vt - anchors[A] - from; // tempo do plano (sem deslocamento)
      if (g >= -spread - 0.1 && g <= dur + spread + 0.1) rec.push({ g, s: await page.evaluate(() => window.__streaks()) });
      if (g > dur + spread + 0.1) break;
    }
  }
  mkdirSync(join(VIDEO, "out/streaks"), { recursive: true });
  writeFileSync(join(VIDEO, "out/streaks", `streaks-${shotId}${process.env.TAKE ? `-take${process.env.TAKE}` : ""}.json`), JSON.stringify({ shotId, anchors, rec }));
  console.log(`${shotId}: ${rec.length} ticks gravados; ancoras ${JSON.stringify(anchors)}`);
} finally {
  await browser.close();
  release();
}
