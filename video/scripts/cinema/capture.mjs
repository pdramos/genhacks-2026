// MOTOR DE CAPTURA CINEMATOGRÁFICA do vídeo "Same Night".
// Filma o PRÓPRIO jogo com uma câmara de cinema, imagem a imagem, com um relógio virtual:
// o tempo da página só anda quando o motor manda, por isso cada fotograma sai perfeito
// (sem saltos nem repetidos), seja qual for a velocidade do computador.
//
// Lê os planos de video/src/data/shotlist.json (o formato "captureSpec"):
//   runs.<id>          = um carregamento da página (plano carregado, passos: cliques, teclas);
//   shots[i].capture   = o plano de cinema (âncora de tempo, keyframes da câmara, interface);
//   capture.kind 'element' = um still da interface do jogo (cartões), em alta densidade.
// Saída: video/public/cinema/<id>[-<toma>].mp4 (3840x2160, 30 fps, x264 BT.709) + <id>.json
// (o "sidecar": âncoras medidas, pose de cada fotograma, partículas, cliques e verificações)
// e video/public/stills/<id>.png.
//
// Como usar (na raiz do repositório, com o servidor do jogo ou sem ele: o motor arranca-o):
//   node video/scripts/cinema/capture.mjs                       # todos os planos
//   node video/scripts/cinema/capture.mjs --shots S03,S01       # só estes
//   node video/scripts/cinema/capture.mjs --shots S03 --rehearsal   # ensaio: 960x540, 6 fps
//   opções: --shotlist <ficheiro> --out <pasta> --stills-out <pasta> --work <pasta temporária>
//           --dsf 2 (densidade) --crf 8 --pix yuv444p|yuv420p --preset slow --base http://localhost:8000/
//           --no-samples (não guardar os 3 PNG de amostra de cada plano em <work>/samples/)
// Variáveis: PLAYWRIGHT_PATH, CHROME_PATH, FFMPEG, CINEMA_LOCK.
// Regras: um browser 3D de cada vez (cadeado); nada muda no jogo (só ?capture=hq, que deixa o
// pixel ratio chegar a 2); os PNG vão por pipe para o ffmpeg (não ficam pastas de fotogramas).
import { readFileSync, writeFileSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { poseAt, viewDirection, lastKeyTime } from './lib/pose.mjs';
import { makePlans } from './lib/plans.mjs';
import { acquireLock, ensureServer, startEncoder } from './lib/infra.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '../../..');
const MOTOR_VERSION = 1;
const TICK = 1 / 30;        // um tick normal = um fotograma a 1x
const MAX_SUBTICK = 1 / 24; // nunca um tick maior do que isto enquanto se captura
const EPS = 1e-7;
const OPEN_BROWSERS = new Set(); // para fechar tudo se algo falhar

// ---------- Argumentos ----------
const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : fallback; };
const flag = (name) => argv.includes(`--${name}`);
const SHOTLIST = resolve(opt('shotlist', join(REPO, 'video/src/data/shotlist.json')));
const REHEARSAL = flag('rehearsal');
const OUT = resolve(opt('out', REHEARSAL ? join(tmpdir(), 'same-night-cinema', 'rehearsal') : join(REPO, 'video/public/cinema')));
const STILLS_OUT = resolve(opt('stills-out', REHEARSAL ? OUT : join(REPO, 'video/public/stills')));
const WORK = resolve(opt('work', join(tmpdir(), 'same-night-cinema')));
const BASE = opt('base', 'http://localhost:8000/');
const NO_SAMPLES = flag('no-samples'); // sem os 3 PNG de amostra por plano (servem para conferir a cor)
const ISOLATE = !flag('no-isolate'); // v4: cada plano de cinema no seu proprio carregamento da pagina
const ONLY = opt('shots', null)?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
// Noutro PC: PLAYWRIGHT_PATH = a pasta do pacote playwright; CHROME_PATH = o chrome.exe (sem ele, o Chromium do Playwright).
const PLAYWRIGHT = process.env.PLAYWRIGHT_PATH || 'playwright';
const CHROME = process.env.CHROME_PATH || undefined;
const CHROME_ARGS = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'];

const list = JSON.parse(readFileSync(SHOTLIST, 'utf8'));
const spec = typeof list.captureSpec === 'object' ? list.captureSpec : {};
const intermediate = String(spec.output?.intermediate ?? '');
const ENC = {
  crf: Number(opt('crf', intermediate.match(/-crf (\d+)/)?.[1] ?? 8)),
  preset: opt('preset', intermediate.match(/-preset (\w+)/)?.[1] ?? 'slow'),
  pix: opt('pix', intermediate.match(/format=(yuv4\d\dp)/)?.[1] ?? 'yuv444p'),
};
const VIEWPORT = spec.output?.viewport ?? [1920, 1080];
// No ensaio: DSF 1 e a imagem reduzida a metade (960x540) no próprio screenshot.
const DSF = REHEARSAL ? 1 : Number(opt('dsf', spec.output?.deviceScaleFactor ?? 2));
// Atenção: sem "clip", o Page.captureScreenshot deste Chromium devolve só 1920x1080 (reduzido).
// Com clip.scale = DSF devolve os píxeis verdadeiros do ecrã (verificado com um xadrez de 1 píxel).
const SHOT_CLIP = { x: 0, y: 0, width: VIEWPORT[0], height: VIEWPORT[1], scale: REHEARSAL ? 0.5 : DSF };
const FINAL_SIZE = spec.output?.frame ?? [3840, 2160];
const FPS = list.fps ?? 30;
if (FPS !== 30) throw new Error('O motor só sabe 30 fps (TICK = 1/30).');

const { chromium } = createRequire(import.meta.url)(PLAYWRIGHT);
const clockSource = readFileSync(join(HERE, 'lib/page-clock.js'), 'utf8');
const agentSource = readFileSync(join(HERE, 'lib/page-agent.js'), 'utf8');

// ---------- Que trabalhos há ----------
const byId = new Map(list.shots.map((s) => [s.id, s]));
const wanted = (id) => !ONLY || ONLY.includes(id) || ONLY.some((o) => id.startsWith(`${o}-`));
const jobs = []; // { type: 'cinema'|'still', id, run, ... }
for (const shot of list.shots) {
  const c = shot.capture;
  if (!c) continue;
  if (c.kind === 'element' && wanted(shot.id)) jobs.push({ type: 'still', id: shot.id, run: c.run, spec: c, shot });
  if (c.sameTakeAs && wanted(shot.id)) {
    console.log(`${shot.id}: é um troço de ${c.sameTakeAs} (toma "${c.take}", a partir de ${c.takeOffsetSec} s): não se captura à parte.`);
    continue;
  }
  if (c.takes && wanted(shot.id)) {
    for (const take of c.takes) jobs.push({ type: 'cinema', id: shot.id, run: take.run, take, shot, capture: c });
  }
  for (const still of c.stills ?? []) if (wanted(shot.id) || wanted(still.id)) jobs.push({ type: 'still', id: still.id, run: still.run, spec: still, shot });
}
if (jobs.length === 0) { console.log('Nada para capturar.'); process.exit(0); }

const slug = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const outName = (job) => (job.shot.capture.takes.length > 1 || job.take.name !== 'main' ? `${job.id}-${slug(job.take.name)}` : job.id);

// A "assinatura" do jogo: se o código ou os dados mudarem, as âncoras guardadas deixam de valer.
function gameSignature() {
  const h = createHash('sha1');
  for (const dir of ['src/render', 'src/render/ui', 'src/render/styles', 'src/sim']) {
    let names = [];
    try { names = readdirSafe(join(REPO, dir)); } catch { continue; }
    for (const name of names.sort()) if (/\.(js|css)$/.test(name)) h.update(name).update(readFileSync(join(REPO, dir, name)));
  }
  h.update(readFileSync(join(REPO, 'data/levels/sintra.json'))).update(readFileSync(join(REPO, 'index.html')));
  h.update(clockSource).update(agentSource).update(String(MOTOR_VERSION));
  return h.digest('hex').slice(0, 12);
}
function readdirSafe(dir) { return readdirSync(dir).filter((n) => statSync(join(dir, n)).isFile()); }

// ---------- Main ----------
const t0 = Date.now();
const release = await acquireLock();
const server = await ensureServer(BASE, REPO);
if (server.started) console.log(`Servidor do jogo arrancado em ${BASE} (será parado no fim).`);
mkdirSync(OUT, { recursive: true });
mkdirSync(STILLS_OUT, { recursive: true });
mkdirSync(join(WORK, 'anchors'), { recursive: true });
const plans = await makePlans();
const SIGNATURE = gameSignature();
const report = [];
try {
  const runIds = [...new Set(jobs.map((j) => j.run))];
  for (const runId of runIds) {
    const run = list.runs[runId];
    if (!run) throw new Error(`O run "${runId}" não existe em runs.`);
    const runJobs = jobs.filter((j) => j.run === runId);
    if (runJobs.some((j) => j.type === 'still')) report.push(...(await stillRun(runId, run, runJobs.filter((j) => j.type === 'still'))));
    const cine = runJobs.filter((j) => j.type === 'cinema');
    // v4: cada plano no seu proprio carregamento (o jogo e deterministico: a mesma semente e os mesmos
    // passos dao a mesma noite). Assim os handles de um plano nunca sao cortados pelo plano seguinte
    // do mesmo run (S07/S08/S09, S12/S13, S01/S02...). --no-isolate = o comportamento antigo.
    if (ISOLATE) for (const job of cine) report.push(...(await cinemaRun(runId, run, [job])));
    else if (cine.length) report.push(...(await cinemaRun(runId, run, cine)));
  }
} finally {
  for (const browser of OPEN_BROWSERS) await browser.close().catch(() => {});
  server.stop();
  release();
}
console.log(`\nFeito em ${((Date.now() - t0) / 1000).toFixed(1)} s.`);
for (const line of report) console.log(line);

// =====================================================================================
// Carregar a página com o relógio virtual
// =====================================================================================
async function openPage(run, { dsf, hq = true }) {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: CHROME_ARGS });
  OPEN_BROWSERS.add(browser);
  browser.on('disconnected', () => OPEN_BROWSERS.delete(browser));
  const vp = run.viewport ?? VIEWPORT; // v4: um run pode pedir outra janela (ex.: o cartao do jogo num ecra estreito)
  const context = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: dsf });
  const planName = run.load?.plan ?? null;
  const retry = planName ? JSON.stringify({ level: 'sintra', seed: 1960, plan: plans[planName] }) : null;
  if (planName && !plans[planName]) throw new Error(`Plano desconhecido: ${planName}`);
  await context.addInitScript((retryText) => {
    try {
      localStorage.setItem('brace-muted', '1');
      if (retryText && !sessionStorage.getItem('cinema-loaded')) sessionStorage.setItem('brace-retry', retryText);
      sessionStorage.setItem('cinema-loaded', '1');
    } catch { /* sem storage */ }
  }, retry);
  const clockOptions = { epochMs: Date.UTC(2018, 9, 6, 21, 50), randomSeed: run.randomSeed ?? 1960 };
  await context.addInitScript({ content: `${clockSource}\ninstallVirtualClock(${JSON.stringify(clockOptions)});` });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const url = new URL(BASE);
  url.searchParams.set('seed', '1960');
  if (hq) url.searchParams.set('capture', 'hq');
  await page.goto(url.href, { waitUntil: 'load' });
  // Todos os módulos do jogo (main.js tem "await" no topo: os outros esperam por ele).
  await page.evaluate(async () => {
    const sources = [...document.querySelectorAll('script[type=module][src]')].map((s) => s.src);
    await Promise.all(sources.map((src) => import(src)));
  });
  const info = await page.evaluate(`(${agentSource.replace(/^[\s\S]*?(async function installCinemaAgent)/, '$1')})(${JSON.stringify({})})`);
  const cdp = await context.newCDPSession(page);
  return { browser, context, page, cdp, info, errors, clockOptions, url: url.href };
}

// Os passos de um run: "at" = "<âncora>+segundos".
function parseSteps(run) {
  return (run.steps ?? []).map((s, i) => {
    const m = /^\s*(P0|L|T0|Tf|R)\s*([+-]\s*[\d.]+)?\s*$/.exec(s.at);
    if (!m) throw new Error(`Passo com "at" inválido: ${s.at}`);
    return { ...s, index: i, anchor: m[1], offset: m[2] ? Number(m[2].replace(/\s/g, '')) : 0, done: false };
  });
}

// =====================================================================================
// Um run de cinema: sondas (para conhecer Tf e R antes de os capturar) e depois a captura
// =====================================================================================
async function cinemaRun(runId, run, runJobs) {
  const order = run.segments ?? [];
  runJobs.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const windows = runJobs.map((job) => makeWindow(job));
  const needsProbe = windows.some((w) => w.anchor === 'Tf' || w.anchor === 'R');
  const key = createHash('sha1').update(JSON.stringify({ runId, run, windows: windows.map((w) => w.signature), SIGNATURE })).digest('hex').slice(0, 12);
  const cacheFile = join(WORK, 'anchors', `${runId}-${key}.json`);
  let predicted = {};
  let probePasses = 0;
  if (needsProbe) {
    try { predicted = JSON.parse(readFileSync(cacheFile, 'utf8')).anchors; console.log(`\n[${runId}] âncoras da cache: ${fmtAnchors(predicted)}`); }
    catch {
      // Sondas: o mesmo calendário de ticks, sem desenhar nem capturar. Repete-se até as âncoras
      // previstas serem iguais às medidas (o calendário depende delas).
      let previous = null;
      for (let pass = 1; pass <= 4; pass++) {
        probePasses = pass;
        const started = Date.now();
        const result = await executeRun(runId, run, windows, { mode: 'probe', predicted: previous ?? {} });
        console.log(`\n[${runId}] sonda ${pass}: ${fmtAnchors(result.anchors)} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
        if (previous && sameAnchors(previous, result.anchors)) break;
        previous = result.anchors;
      }
      predicted = previous;
      writeFileSync(cacheFile, JSON.stringify({ runId, signature: SIGNATURE, anchors: predicted, probePasses }, null, 1));
    }
  }
  const started = Date.now();
  const result = await executeRun(runId, run, windows, { mode: 'capture', predicted });
  const lines = [];
  for (const w of windows) {
    const s = w.sidecar;
    s.anchors.probePasses = probePasses;
    s.timing.runSeconds = (Date.now() - started) / 1000;
    writeFileSync(w.sidecarFile, JSON.stringify(s, null, 1));
    lines.push(`${w.name}: ${s.clock.framesTotal} fotogramas (${s.clock.framesMain} do plano) -> ${w.outFile} | ${s.timing.secPerFrame.toFixed(2)} s/fotograma | âncoras ${fmtAnchors(s.anchors.measured)}${s.anchors.mismatch ? ' | AVISO: âncoras diferentes das previstas ' + JSON.stringify(s.anchors.mismatch) : ''}`);
  }
  if (result.errors.length) lines.push(`[${runId}] erros da página: ${result.errors.slice(0, 5).join(' | ')}`);
  return lines;
}

function fmtAnchors(a) { return Object.entries(a).map(([k, v]) => `${k}=${v.toFixed(4)}`).join(' '); }
function sameAnchors(a, b) { return Object.keys({ ...a, ...b }).every((k) => a[k] != null && b[k] != null && Math.abs(a[k] - b[k]) < 1e-6); }

// Um plano (uma toma) visto pelo motor: quantos fotogramas, onde começa, para onde vai.
function makeWindow(job) {
  const c = job.capture;
  const clock = c.clock;
  const durationSec = job.shot.durationSec + (job.take.extendSec ?? 0);
  const handles = { pre: c.handles?.pre ?? 0.5, post: c.handles?.post ?? 1.0 };
  const speed = clock.speed ?? 1;
  const name = outName(job);
  const cam = c.camera ?? { mode: 'game' };
  const camMode = cam.mode === 'game' || !cam.keyframes ? 'game' : 'override';
  const w = {
    job, name, anchor: clock.anchor, from: clock.from ?? 0, speed,
    preN: Math.round(handles.pre * FPS), mainN: Math.round(durationSec * FPS), postN: Math.round(handles.post * FPS),
    subticks: Math.max(1, Math.ceil((speed / FPS) / MAX_SUBTICK - 1e-9)),
    cam, camMode, overlay: c.overlay ?? { hud: 'game' },
    actions: (c.actions ?? []).map((a, i) => ({ ...a, index: i, done: false })),
    outFile: join(OUT, `${name}.mp4`), sidecarFile: join(OUT, `${name}.json`),
    frameStep: REHEARSAL ? 5 : 1,
  };
  w.signature = { anchor: w.anchor, from: w.from, speed, preN: w.preN, mainN: w.mainN, postN: w.postN, camMode,
    actions: w.actions.map((a) => [a.t, a.do, a.tile, a.selector, a.key]), cam: camMode === 'override' ? cam : null };
  return w;
}

// O coração: percorre o tempo do run, faz os passos, e captura (ou sonda) cada plano.
async function executeRun(runId, run, windows, { mode, predicted }) {
  const capture = mode === 'capture';
  for (const w of windows) { w.sidecar = null; for (const a of w.actions) a.done = false; }
  const env = await openPage(run, { dsf: capture ? DSF : 1 });
  const { page, cdp, info } = env;
  if (capture) console.log(`\n[${runId}] captura: GPU ${info.gpu} | pixel ratio ${info.pixelRatio} | buffer ${info.drawingBuffer.join('x')} | limite dos pontos ${info.pointLimit.join('-')}`);
  if (capture && !/d3d11/i.test(info.gpu)) console.log(`  AVISO: a GPU não é d3d11 (${info.gpu})`);
  const steps = parseSteps(run);
  const anchors = {};
  const stepDefined = new Set(steps.filter((s) => s.defines).map((s) => s.defines));
  let vt = 0;
  let pendingDefine = null; // um "click" que define a âncora no tick a seguir
  let lastEvents = { fire: null, result: null };
  const mouseHome = { x: VIEWPORT[0] * 0.05, y: VIEWPORT[1] * 0.05 }; // o rato fica no céu
  await page.mouse.move(mouseHome.x, mouseHome.y);

  // Primeiro tick: P0.
  let r = await page.evaluate((dt) => window.__cine.frame([{ dt, draw: true }]), TICK);
  vt = r.vt;
  anchors.P0 = vt;

  // O valor de uma âncora para o CALENDÁRIO: as dos passos são exatas; Tf e R vêm da sonda.
  const anchorFor = (name) => {
    if (name === 'P0' || stepDefined.has(name)) return anchors[name] ?? null;
    if (predicted[name] != null) return predicted[name];
    return anchors[name] ?? null;
  };
  const absorb = (res) => {
    vt = res.vt;
    if (res.events.fire !== null && lastEvents.fire === null) anchors.Tf = res.events.fire;
    if (res.events.result !== null && lastEvents.result === null) anchors.R = res.events.result;
    lastEvents = res.events;
  };

  async function doStep(step) {
    const kind = step.do;
    let detail = '';
    if (kind === 'click' || kind === 'mouseClick') {
      const at = await page.evaluate((sel) => window.__cine.elementCenter(sel), step.selector);
      if (at && at.hits) {
        await page.mouse.move(at.x, at.y); await page.mouse.down(); await page.mouse.up();
        await page.mouse.move(mouseHome.x, mouseHome.y);
        detail = `rato em ${at.x.toFixed(0)},${at.y.toFixed(0)}`;
      } else {
        const ok = await page.evaluate((sel) => window.__cine.jsClick(sel), step.selector);
        detail = at ? `o rato não chegava (tapado): element.click() ${ok}` : `elemento não encontrado: ${step.selector}`;
        if (!ok) throw new Error(`[${runId}] passo "${step.at}" falhou: ${detail}`);
      }
    } else if (kind === 'jsClick') {
      const ok = await page.evaluate((sel) => window.__cine.jsClick(sel), step.selector);
      if (!ok) throw new Error(`[${runId}] passo "${step.at}": não encontrei ${step.selector}`);
      detail = 'element.click()';
    } else if (kind === 'key') {
      await page.keyboard.press(step.key === 'Space' ? 'Space' : step.key);
      detail = `tecla ${step.key}`;
    } else if (kind !== 'none') throw new Error(`Passo desconhecido: ${kind}`);
    step.done = true;
    step.doneAt = vt;
    step.detail = detail;
    if (step.defines) {
      if (kind === 'click') pendingDefine = step.defines; // L = o tick a seguir ao clique
      else anchors[step.defines] = vt;
    }
  }
  const stepTime = (s) => { const a = anchorFor(s.anchor); return a == null ? null : a + s.offset; };
  async function doDueSteps() {
    for (const s of steps) if (!s.done) { const t = stepTime(s); if (t != null && t <= vt + EPS) await doStep(s); }
  }
  const nextStepTime = () => {
    let best = null;
    for (const s of steps) if (!s.done) { const t = stepTime(s); if (t != null && t > vt + EPS && (best == null || t < best)) best = t; }
    return best;
  };

  // Avança (sem capturar) até `target`, em ticks de 1/30 (o último pode ser mais curto),
  // parando exatamente nos passos. Só desenha a partir de drawFrom (aquecer a placa gráfica).
  async function advance(target, drawFrom = Infinity) {
    while (vt < target - EPS) {
      await doDueSteps();
      let stop = target;
      const ns = nextStepTime();
      if (ns != null && ns < stop) stop = ns;
      const dts = [];
      let t = vt;
      while (t < stop - EPS && dts.length < 30) { const d = Math.min(TICK, stop - t); dts.push(d); t += d; if (pendingDefine) break; }
      const draw = capture && t >= drawFrom;
      const firstEnd = vt + dts[0];
      const res = await page.evaluate(([list, d]) => window.__cine.run(list, d), [dts, draw]);
      if (pendingDefine) { anchors[pendingDefine] = firstEnd; pendingDefine = null; }
      const fired = (res.events.fire !== null) !== (lastEvents.fire !== null) || (res.events.result !== null) !== (lastEvents.result !== null);
      absorb(res);
      if (fired) return 'event';
    }
    await doDueSteps();
    return 'reached';
  }

  let prevEnd = -Infinity;
  for (let wi = 0; wi < windows.length; wi++) {
    const w = windows[wi];
    // 1) Esperar até sabermos a âncora do plano.
    let A = anchorFor(w.anchor);
    while (A == null) {
      const before = vt;
      await advance(vt + 1, Infinity);
      A = anchorFor(w.anchor);
      if (vt - before < EPS && A == null) throw new Error(`[${runId}] o tempo não anda e a âncora ${w.anchor} nunca chega`);
      if (vt > 600) throw new Error(`[${runId}] a âncora ${w.anchor} nunca aconteceu (10 min de jogo)`);
    }
    const g0 = A + w.from;
    const gameAt = (k) => g0 + (k * w.speed) / FPS;
    let kStart = -w.preN;
    while (gameAt(kStart) <= prevEnd + EPS) kStart++; // não pisar o plano anterior
    while (gameAt(kStart) < vt - EPS) kStart++; // a âncora só se soube agora: o handle fica mais curto
    const kEnd = w.mainN + w.postN; // exclusivo
    const start = gameAt(kStart);
    // 2) Chegar a um tick do início (os últimos 2 s já a desenhar).
    if (start - vt > TICK + EPS) await advance(start - TICK, start - 2);
    while (vt < start - TICK - EPS) await advance(start - TICK, start - 2); // se um acontecimento interrompeu
    // 3) Capturar.
    const kLast = await captureWindow(w, { A, g0, kStart, kEnd, gameAt, next: windows[wi + 1] });
    prevEnd = gameAt(kLast);
  }

  // Quando dois planos do mesmo run se encostam (ex.: S10 -> S11), a prioridade é:
  // os fotogramas dos planos > o handle de depois do anterior > o handle de antes do seguinte.
  // next = o plano seguinte: o handle de depois deste pára quando o plano seguinte começa.
  async function captureWindow(w, { A, g0, kStart, kEnd, gameAt, next }) {
    const sidecar = w.sidecar = {
      motor: MOTOR_VERSION, id: w.job.id, take: w.job.take.name, run: runId, shotlist: SHOTLIST, gameSignature: SIGNATURE,
      output: { file: w.outFile, fps: FPS, dsf: DSF, viewport: VIEWPORT, capturedSize: REHEARSAL ? [960, 540] : [Math.round(VIEWPORT[0] * DSF), Math.round(VIEWPORT[1] * DSF)],
        finalSize: REHEARSAL ? null : FINAL_SIZE, encoder: { ...ENC }, rehearsal: REHEARSAL, frameStep: w.frameStep },
      browser: { ...info, url: env.url, args: CHROME_ARGS, randomSeed: env.clockOptions.randomSeed },
      clock: { anchor: w.anchor, from: w.from, speed: w.speed, anchorValue: A, frame0GameTime: g0, subticksPerFrame: w.subticks,
        subtickSec: w.speed / FPS / w.subticks, framesMain: w.mainN, preFrames: -kStart, postFrames: w.postN,
        framesTotal: kEnd - kStart, handlesSec: { pre: -kStart / FPS, post: w.postN / FPS }, requestedPreFrames: w.preN },
      camera: { mode: w.camMode, spec: w.camMode === 'override' ? w.cam : null },
      overlay: w.overlay, anchors: { predicted: { ...predicted }, measured: null, mismatch: null },
      actions: [], steps: [], frames: [], particles: null, checks: {}, timing: {},
    };
    if (!capture) sidecar.frames = null;
    await page.evaluate(([m, ov]) => { window.__cine.setMode(m); window.__cine.setOverlay(ov); }, [w.camMode, capture ? w.overlay : null]);
    const scaleTo = !REHEARSAL && (sidecar.output.capturedSize[0] !== FINAL_SIZE[0]) ? FINAL_SIZE : null;
    const encoder = capture ? startEncoder(w.outFile, { fps: REHEARSAL ? FPS / w.frameStep : FPS, ...ENC, scaleTo }) : null;
    if (encoder) sidecar.output.ffmpeg = encoder.args.join(' ');
    const samples = new Set([0, Math.floor(w.mainN / 2), w.mainN - 1]);
    if (REHEARSAL && w.camMode === 'override') for (const key of w.cam.keyframes) samples.add(Math.min(w.mainN - 1, Math.round(key.t * FPS)));
    if (NO_SAMPLES) samples.clear();
    const sampleDir = join(WORK, 'samples', w.name);
    if (capture && samples.size) mkdirSync(sampleDir, { recursive: true });
    sidecar.checks.start = await page.evaluate(() => window.__cine.state());
    const poseFor = (t) => (w.camMode === 'override' ? poseAt(w.cam, t) : null);
    const wallStart = Date.now();
    let shotTime = 0, maxPosErr = 0, maxDirErr = 0;
    const particleMax = {};
    for (let k = kStart; k < kEnd; k++) {
      const t = k / FPS; // tempo do plano (negativo nos handles de antes)
      const g = gameAt(k);
      if (k >= w.mainN && next) { // no handle de depois: pára se o plano seguinte já começou
        const nextAnchor = anchorFor(next.anchor);
        if (nextAnchor != null && g >= nextAnchor + next.from - EPS) { kEnd = k; break; }
      }
      // Passos do run e ações do plano que já venceram: ANTES dos ticks deste fotograma.
      await doDueSteps();
      for (const a of w.actions) if (!a.done && a.t <= t + EPS) await doAction(w, a, poseFor(t), sidecar);
      // Que fotogramas se guardam: todos (no ensaio, 1 em cada 5, mais os dos keyframes).
      const regular = (k - kStart) % w.frameStep === 0;
      const keep = capture && (regular || samples.has(k));
      // Os sub-ticks deste fotograma (só o último desenha: os outros só fazem a lógica andar).
      const subs = [];
      if (k === kStart) subs.push({ dt: Math.max(0, g - vt), pose: poseFor(t), draw: keep });
      else for (let j = 1; j <= w.subticks; j++) {
        subs.push({ dt: (w.speed / FPS) / w.subticks, pose: poseFor((k - 1) / FPS + j / (FPS * w.subticks)), draw: keep && j === w.subticks });
      }
      if (k !== kStart) subs[subs.length - 1].dt = Math.max(0, g - (vt + subs.slice(0, -1).reduce((s, x) => s + x.dt, 0)));
      const res = await page.evaluate(([list, o]) => window.__cine.frame(list, o), [subs, { probe: keep, waitNative: keep ? 2 : 0, readCamera: keep, markers: keep && (w.job.capture.exportMarkers || w.overlay.markers?.mystery || w.overlay.markers?.lost) }]);
      if (pendingDefine) { anchors[pendingDefine] = vt + subs[0].dt; pendingDefine = null; }
      absorb(res);
      if (!keep) continue;
      const shotStart = Date.now();
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false, optimizeForSpeed: true, clip: SHOT_CLIP });
      const png = Buffer.from(data, 'base64');
      shotTime += Date.now() - shotStart;
      if (regular) await encoder.write(png);
      if (samples.has(k)) writeFileSync(join(sampleDir, `f${String(k).padStart(4, '0')}.png`), png);
      const pose = subs[subs.length - 1].pose;
      const frame = { k, t: +t.toFixed(6), game: +(g - A).toFixed(6), vt: +res.vt.toFixed(6), dts: subs.map((s) => +s.dt.toFixed(9)) };
      if (pose) {
        frame.pose = { position: pose.position.map(r6), target: pose.target.map(r6), up: pose.up.map(r6), fov: r6(pose.fov), yaw: r6(pose.yaw), pitch: r6(pose.pitch) };
        const dir = viewDirection(pose);
        maxPosErr = Math.max(maxPosErr, Math.hypot(...pose.position.map((v, i) => v - res.camera.position[i])));
        maxDirErr = Math.max(maxDirErr, Math.hypot(...dir.map((v, i) => v - res.camera.direction[i])));
        frame.direction = dir.map((v) => Math.round(v * 1e9) / 1e9);
      } else frame.camera = { position: res.camera.position.map(r6), direction: res.camera.direction.map(r6), fov: r6(res.camera.fov) };
      if (res.probe) {
        frame.particles = res.probe;
        for (const [layer, m] of Object.entries(res.probe)) {
          const p = (particleMax[layer] ??= { over1: 0, over125: 0, over15: 0, maxPx: 0, framesWithPoints: 0 });
          if (m.n > 0) p.framesWithPoints++;
          p.over1 = Math.max(p.over1, m.over1); p.over125 = Math.max(p.over125, m.over125); p.over15 = Math.max(p.over15, m.over15); p.maxPx = Math.max(p.maxPx, m.maxPx);
        }
      }
      if (res.markers) frame.markers = res.markers;
      if (res.audio) frame.audio = res.audio;
      if (res.lens) frame.lens = res.lens;
      sidecar.frames.push(frame);
      if ((k - kStart) % 30 === 0) process.stdout.write(`  ${w.name} ${k - kStart + 1}/${kEnd - kStart} (${((Date.now() - wallStart) / (k - kStart + 1) / 1000).toFixed(2)} s/fotograma)\r`);
    }
    if (capture && w.job.capture.exportMapCorners) sidecar.mapCornersLastFrame = await page.evaluate(() => window.__cine.mapCorners());
    sidecar.checks.end = await page.evaluate(() => window.__cine.state());
    await page.evaluate(() => { window.__cine.setOverlay(null); });
    if (encoder) sidecar.output.framesEncoded = await encoder.close();
    sidecar.clock.postFrames = kEnd - w.mainN;
    sidecar.clock.framesTotal = kEnd - kStart;
    sidecar.clock.handlesSec.post = (kEnd - w.mainN) / FPS;
    sidecar.clock.requestedPostFrames = w.postN;
    const frames = (kEnd - kStart) / w.frameStep;
    sidecar.timing = { wallSeconds: (Date.now() - wallStart) / 1000, secPerFrame: (Date.now() - wallStart) / 1000 / frames, screenshotSecPerFrame: shotTime / 1000 / frames };
    sidecar.poseCheck = { maxPositionError: maxPosErr, maxDirectionError: maxDirErr };
    sidecar.particles = { limit: info.pointLimit[1], max: particleMax,
      pass: { flame: (particleMax.flame?.over1 ?? 0) === 0, glow: (particleMax.glow?.over15 ?? 0) <= 0.10, smoke: (particleMax.smoke?.over125 ?? 0) <= 0.10 } };
    sidecar.steps = steps.map((s) => ({ at: s.at, do: s.do, selector: s.selector, key: s.key, defines: s.defines, done: s.done, doneAt: s.doneAt, detail: s.detail }));
    sidecar.anchors.measured = { ...anchors };
    if (capture) process.stdout.write(`  ${w.name}: ${frames} fotogramas em ${sidecar.timing.wallSeconds.toFixed(1)} s${' '.repeat(30)}\n`);
    return kEnd - 1;
  }

  // Uma ação do plano (cliques reais no canvas, teclas...).
  async function doAction(w, a, pose, sidecar) {
    const entry = { t: a.t, do: a.do, tile: a.tile, selector: a.selector, vt };
    if (a.do === 'clickTile') {
      const [x, y] = a.tile;
      if (pose) await page.evaluate((p) => window.__cine.applyPoseNow(p), pose);
      const before = await page.evaluate(([tx, ty]) => ({ tile: window.__cine.tile(tx, ty), state: window.__cine.state() }), [x, y]);
      entry.before = { tile: before.tile, budget: before.state.budget, budgetText: before.state.budgetText };
      const at = await page.evaluate(([tx, ty]) => window.__cine.projectTile(tx, ty), [x, y]);
      entry.pixel = [r6(at.x), r6(at.y)];
      entry.onCanvas = at.onCanvas;
      const offsets = [[0, 0], [6, 0], [0, 6], [-6, 0]];
      for (let i = 0; i < offsets.length; i++) {
        const px = at.x + offsets[i][0], py = at.y + offsets[i][1];
        await page.mouse.move(px, py); await page.mouse.down(); await page.mouse.up();
        await page.evaluate(() => window.__vclock.drain());
        const after = await page.evaluate(([tx, ty]) => ({ tile: window.__cine.tile(tx, ty), change: window.__cine.change(tx, ty), state: window.__cine.state() }), [x, y]);
        entry.tries = i + 1;
        entry.after = { tile: after.tile, budget: after.state.budget, budgetText: after.state.budgetText, change: after.change };
        if (after.tile !== before.tile) break;
      }
      await page.mouse.move(mouseHome.x, mouseHome.y);
      const want = a.expect?.tile;
      const cost = entry.after.change?.cost ?? null;
      entry.ok = (!want || entry.after.tile === want) && (cost == null || Math.abs(entry.before.budget - entry.after.budget - cost) < 1e-6);
      if (!entry.ok) console.log(`  AVISO ${w.name}: clique em (${x},${y}) não deu o esperado: ${JSON.stringify(entry.after)}`);
    } else if (a.do === 'mouseClick' || a.do === 'jsClick' || a.do === 'key') {
      // Se um passo do run já faz isto (mesmo "defines"), o passo manda e a ação não se repete.
      const dup = a.defines && steps.find((s) => s.defines === a.defines);
      if (dup) { entry.skipped = `feito pelo passo do run "${dup.at}"`; }
      else await doStep({ ...a, at: `ação t=${a.t}` });
    } else throw new Error(`Ação desconhecida: ${a.do}`);
    a.done = true;
    sidecar.actions.push(entry);
  }

  const outcome = await page.evaluate(() => window.__cine.state());
  for (const w of windows) if (w.sidecar) {
    w.sidecar.checks.runEnd = outcome;
    const mismatch = {};
    for (const [k, v] of Object.entries(predicted)) if (anchors[k] != null && Math.abs(anchors[k] - v) > 1e-6) mismatch[k] = { predicted: v, measured: anchors[k] };
    w.sidecar.anchors.mismatch = Object.keys(mismatch).length ? mismatch : null;
    w.sidecar.anchors.measured = { ...anchors };
  }
  const errors = env.errors;
  await env.browser.close();
  return { anchors, errors };
}
function r6(v) { return Math.round(v * 1e6) / 1e6; }

// =====================================================================================
// Stills da interface (cartões do jogo) a DSF 4
// =====================================================================================
async function stillRun(runId, run, stillJobs) {
  const dsf = REHEARSAL ? 1 : Math.max(...stillJobs.map((j) => j.spec.dsf ?? 4));
  const env = await openPage(run, { dsf, hq: !run.ui });
  const { page, cdp } = env;
  const steps = parseSteps(run);
  const anchors = {};
  let vt = 0, lastEvents = { fire: null, result: null }, pendingDefine = null;
  let r = await page.evaluate((dt) => window.__cine.frame([{ dt, draw: true }]), TICK);
  vt = r.vt; anchors.P0 = vt;
  const lines = [];
  const pending = stillJobs.map((j) => ({ ...j, done: false }));
  const timeOf = (anchor, offset) => (anchors[anchor] == null ? null : anchors[anchor] + offset);
  // Sem câmara de cinema e sem desenhar o 3D (o still esconde o #game): só a lógica do jogo anda.
  for (let guard = 0; guard < 30 * 600 && pending.some((j) => !j.done); guard++) {
    for (const s of steps) {
      if (s.done) continue;
      const t = timeOf(s.anchor, s.offset);
      if (t == null || t > vt + EPS) continue;
      if (s.do === 'click' || s.do === 'jsClick') await page.evaluate((sel) => window.__cine.jsClick(sel), s.selector);
      else if (s.do === 'mouseClick') { const at = await page.evaluate((sel) => window.__cine.elementCenter(sel), s.selector); await page.mouse.click(at.x, at.y); }
      else if (s.do === 'key') await page.keyboard.press(s.key);
      s.done = true;
      if (s.defines) { if (s.do === 'click') pendingDefine = s.defines; else anchors[s.defines] = vt; }
    }
    for (const j of pending) {
      if (j.done) continue;
      const t = timeOf(j.spec.at.anchor, j.spec.at.from);
      if (t == null || t > vt + EPS) continue;
      lines.push(await takeStill(page, cdp, j, dsf, runId, vt, anchors));
      j.done = true;
    }
    const res = await page.evaluate((dt) => window.__cine.run([dt], false), TICK);
    if (pendingDefine) { anchors[pendingDefine] = res.vt; pendingDefine = null; }
    vt = res.vt;
    if (res.events.fire !== null && lastEvents.fire === null) anchors.Tf = res.events.fire;
    if (res.events.result !== null && lastEvents.result === null) anchors.R = res.events.result;
    lastEvents = res.events;
  }
  for (const j of pending) if (!j.done) lines.push(`${j.id}: NÃO capturado (a âncora ${j.spec.at.anchor} não chegou)`);
  await env.browser.close();
  return lines;
}

async function takeStill(page, cdp, job, dsf, runId, vt, anchors) {
  const s = job.spec;
  await page.evaluate(() => { window.__cine.setOverlay(null); window.__cine.stillMode(true); });
  await page.evaluate(() => window.__vclock.waitNativeFrames(2));
  const found = await page.evaluate((o) => window.__cine.elementBox(o), { selectors: s.selectors, union: !!s.union, textContains: s.textContains, pad: 12 });
  if (!found) { await page.evaluate(() => window.__cine.stillMode(false)); return `${job.id}: NÃO encontrei ${s.selectors.join(', ')}`; }
  const bad = (s.mustNotContain ?? []).filter((text) => found.text.includes(text) || found.visibleText.includes(text));
  const { box } = found;
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false,
    clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: dsf } });
  await page.evaluate(() => window.__cine.stillMode(false));
  const file = join(STILLS_OUT, `${job.id}.png`);
  writeFileSync(file, Buffer.from(data, 'base64'));
  const meta = { id: job.id, run: runId, at: s.at, vt, anchors, dsf, cssBox: box, pixelSize: [Math.round(box.width * dsf), Math.round(box.height * dsf)],
    selectors: s.selectors, text: found.text, visibleText: found.visibleText, mustNotContain: s.mustNotContain ?? [], violations: bad };
  writeFileSync(join(STILLS_OUT, `${job.id}.json`), JSON.stringify(meta, null, 1));
  return `${job.id}: ${file} (${meta.pixelSize.join('x')} px, DSF ${dsf})${bad.length ? ' | ERRO: contém ' + bad.join(', ') : ''}`;
}
