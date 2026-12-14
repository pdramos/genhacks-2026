// O "AGENTE" DE CAPTURA DENTRO DA PÁGINA DO JOGO.
// Este código é injetado com addInitScript, por isso corre ANTES de qualquer módulo do jogo.
// Não muda nenhum ficheiro do jogo: só troca, nesta página, o relógio do navegador por um relógio
// virtual que o motor avança à mão (1/60 s de cada vez), e depois liga-se ao módulo do jogo
// (import('/src/render/main.js') devolve o MESMO módulo que a página carregou).
//
// Porquê um relógio virtual? Gravar um fotograma 4K demora quase um segundo. Com o relógio
// verdadeiro, o jogo andava 1 s entre fotogramas e o vídeo saía aos saltos. Assim, o tempo
// do jogo só anda quando o motor quer: cada fotograma do vídeo é exatamente 1/30 s de jogo.
//
// cfg = { tickHz, baseMs, epochMs, randomSeed, retry, disableAudio, layerNames }
// poseLibFactory = cinePoseLib (de pose.mjs), passada como texto.
export function cineInit(cfg, poseLibFactory) {
  if (window.__cine) return;
  const W = window;
  const native = {
    perfNow: performance.now.bind(performance),
    raf: W.requestAnimationFrame.bind(W),
    setTimeout: W.setTimeout.bind(W),
  };
  const pose = poseLibFactory();
  const errors = [];
  const report = (error) => { errors.push(String(error?.stack || error)); console.error('[cine]', error); };

  // ---------- Arranque: som desligado e, nos runs com plano, o "Try again" guardado ----------
  try { localStorage.setItem('brace-muted', '1'); } catch { /* sem storage: fica com som, mas o som está desligado abaixo */ }
  try {
    if (cfg.retry && !sessionStorage.getItem('__cine_first')) sessionStorage.setItem('brace-retry', cfg.retry);
    sessionStorage.setItem('__cine_first', '1');
  } catch { /* sem sessionStorage não há plano carregado: o motor deteta isso pelo orçamento */ }
  // O som do jogo decide coisas pelo relógio da placa de som (que é real, não virtual) e
  // gasta Math.random: isso tornava cada gravação diferente. O vídeo não usa este som.
  if (cfg.disableAudio) { W.AudioContext = undefined; W.webkitAudioContext = undefined; }

  // ---------- O relógio virtual ----------
  let tick = 0; // número inteiro de ticks de 1/tickHz s
  const nowMs = () => cfg.baseMs + (tick * 1000) / cfg.tickHz;
  Object.defineProperty(performance, 'now', { value: () => nowMs(), configurable: true, writable: true });
  Date.now = () => cfg.epochMs + nowMs();

  // Temporizadores (setTimeout/setInterval) guardados numa lista e corridos pelo motor.
  const timers = new Map();
  let timerSeq = 1;
  let orderSeq = 1;
  function addTimer(fn, ms, args, repeat) {
    const id = timerSeq++;
    const delay = Math.max(0, Number(ms) || 0);
    timers.set(id, { id, fn, args, due: nowMs() + delay, order: orderSeq++, interval: repeat ? Math.max(delay, 4) : 0 });
    return id;
  }
  W.setTimeout = function setTimeout(fn, ms, ...args) { return addTimer(fn, ms, args, false); };
  W.setInterval = function setInterval(fn, ms, ...args) { return addTimer(fn, ms, args, true); };
  W.clearTimeout = function clearTimeout(id) { timers.delete(id); };
  W.clearInterval = function clearInterval(id) { timers.delete(id); };
  function runTimers() {
    const now = nowMs() + 1e-6;
    for (let guard = 0; guard < 100000; guard++) {
      let next = null;
      for (const t of timers.values()) {
        if (t.due <= now && (!next || t.due < next.due || (t.due === next.due && t.order < next.order))) next = t;
      }
      if (!next) return;
      if (next.interval) { next.due += next.interval; next.order = orderSeq++; } else timers.delete(next.id);
      try {
        if (typeof next.fn === 'function') next.fn.apply(W, next.args);
        else (0, eval)(String(next.fn));
      } catch (error) { report(error); }
    }
    report(new Error('demasiados temporizadores num só tick'));
  }

  // requestAnimationFrame: os pedidos ficam numa fila; o motor chama-os uma vez por tick.
  let rafSeq = 1;
  let rafQueue = new Map();
  let rafRunning = null;
  W.requestAnimationFrame = function requestAnimationFrame(callback) { const id = rafSeq++; rafQueue.set(id, callback); return id; };
  W.cancelAnimationFrame = function cancelAnimationFrame(id) { rafQueue.delete(id); rafRunning?.delete(id); };
  function runRaf() {
    rafRunning = rafQueue;
    rafQueue = new Map();
    const time = nowMs();
    for (const [id, callback] of rafRunning) {
      rafRunning.delete(id);
      try { callback(time); } catch (error) { report(error); }
    }
    rafRunning = null;
  }

  // O acaso do jogo (fumo, faúlhas, o jeito do carro...) com semente: a mesma gravação sai igual.
  Math.random = (function mulberry32(a) {
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  })(cfg.randomSeed);

  // Uma "pausa" curta (uma tarefa nova do navegador) para as Promises do jogo correrem.
  const channel = new MessageChannel();
  let pendingYield = null;
  channel.port1.onmessage = () => { const resolve = pendingYield; pendingYield = null; resolve?.(); };
  const yieldTask = () => new Promise((resolve) => { pendingYield = resolve; channel.port2.postMessage(0); });
  const nativeFrames = (n) => new Promise((resolve) => {
    let count = 0;
    const frame = () => (++count >= n ? resolve() : native.raf(frame));
    native.raf(frame);
  });

  // Animações CSS (cartões, moedas, estrelas): pausadas e postas no tempo virtual.
  const animationStart = new WeakMap();
  function syncAnimations() {
    let list;
    try { list = document.getAnimations(); } catch { return; }
    const now = nowMs();
    for (const animation of list) {
      if (animation.playState === 'finished' || animation.playState === 'idle') continue;
      let start = animationStart.get(animation);
      if (start === undefined) { start = now; animationStart.set(animation, start); }
      const elapsed = now - start;
      const end = animation.effect?.getComputedTiming?.().endTime;
      try {
        if (Number.isFinite(end) && elapsed >= end) { animation.finish(); continue; } // dispara o animationend
        if (animation.playState !== 'paused') animation.pause();
        animation.currentTime = elapsed;
      } catch (error) { report(error); }
    }
  }

  // ---------- Ligação ao jogo ----------
  let THREE = null;
  let game = null;
  let actions = null;
  let installed = null;
  let renderGate = false;           // só desenhamos o 3D nos ticks que vão ser fotografados
  const stats = { renders: 0, skipped: 0 };
  const anchors = {};
  let newAnchor = false;
  let windows = [];
  let activeWindow = null;
  let override = null;              // { saved, gameEnabled } enquanto a câmara de cinema manda
  let lastPose = null;
  let overlayStyle = null;
  let stillStyle = null;
  let pointMax = 0;
  const LAYERS = cfg.layerNames || { 1: 'smoke', 2: 'glow', 3: 'flame', 4: 'ember' };

  async function install() {
    if (installed) return installed;
    // Esperar por TODOS os módulos do index.html (o main.js tem await no topo; os outros vêm a seguir).
    const sources = [...document.querySelectorAll('script[type="module"][src]')].map((s) => s.src);
    await Promise.all(sources.map((src) => import(src)));
    const main = await import('/src/render/main.js');
    game = main.game;
    THREE = await import('three');
    actions = await import('/src/sim/actions.js');
    // As letras da interface (Fredoka) têm de estar carregadas antes das fotografias.
    try {
      await Promise.all(['400', '500', '600', '700'].map((w) => document.fonts.load(`${w} 24px Fredoka`)));
      await document.fonts.ready;
    } catch { /* sem letra: segue (a interface fica com a letra de sistema) */ }

    // O embrulho do desenho: aplica a pose de cinema mesmo antes de desenhar e só desenha
    // quando o motor pede. A cena do cigarro embrulha POR CIMA deste (corre primeiro), por isso
    // a nossa pose ganha sempre.
    const renderer = game.renderer;
    const originalRender = renderer.render;
    renderer.render = function render(scene, camera) {
      if (override && camera === game.camera) applyPose(tick);
      if (!renderGate) { stats.skipped++; return undefined; }
      stats.renders++;
      return originalRender.call(this, scene, camera);
    };
    overlayStyle = document.createElement('style');
    overlayStyle.id = '__cine_overlay';
    stillStyle = document.createElement('style');
    stillStyle.id = '__cine_still';
    document.head.append(overlayStyle, stillStyle);

    const gl = renderer.getContext();
    const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
    pointMax = range ? range[1] : 0;
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    installed = {
      pixelRatio: renderer.getPixelRatio(),
      canvas: [renderer.domElement.width, renderer.domElement.height],
      css: [innerWidth, innerHeight],
      devicePixelRatio: W.devicePixelRatio,
      pointSizeRange: range ? [range[0], range[1]] : null,
      glRenderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      seed: game.seed,
      retryPlanLength: game.retryPlan ? game.retryPlan.length : 0,
      budgetLeft: actions.remainingBudget(game.buildState),
      levelBudget: game.level.budget,
      phase: game.phase,
    };
    return installed;
  }

  // ---------- Janelas de captura: em cada tick, qual plano manda na câmara e no HUD ----------
  function setWindows(list) { windows = list; }
  function pickWindow(k) {
    let best = null;
    for (const w of windows) {
      if (k < w.startTick || k > w.endTick) continue;
      if (!best || w.priority > best.priority || (w.priority === best.priority && w.startTick > best.startTick)) best = w;
    }
    return best;
  }
  function overlayCss(o) {
    if (!o || o.hud !== 'hidden') return '';
    const m = o.markers || {};
    let css = 'body > *:not(#game):not(.map-markers) { visibility: hidden !important; }\n';
    css += '.map-marker.station { visibility: hidden !important; }\n';
    if (!m.mystery) css += '.map-marker.mystery { visibility: hidden !important; }\n';
    if (!m.lost) css += '.map-marker.lost { visibility: hidden !important; }\n';
    for (const selector of o.show || []) css += `${selector} { visibility: visible !important; }\n`;
    return css;
  }
  function enterOverride() {
    const camera = game.camera;
    override = {
      saved: { position: camera.position.clone(), quaternion: camera.quaternion.clone(), up: camera.up.clone(), fov: camera.fov },
      gameEnabled: game.controls.enabled,
    };
    game.controls.update = () => false; // o update dos OrbitControls (com inércia) já não mexe na câmara
  }
  function exitOverride() {
    const camera = game.camera;
    camera.position.copy(override.saved.position);
    camera.quaternion.copy(override.saved.quaternion);
    camera.up.copy(override.saved.up);
    camera.fov = override.saved.fov;
    camera.updateProjectionMatrix();
    delete game.controls.update; // volta o update do protótipo
    game.controls.enabled = override.gameEnabled;
    override = null;
  }
  function updateActiveWindow(k) {
    const w = pickWindow(k);
    if (w === activeWindow) return;
    const css = overlayCss(w?.overlay);
    if (overlayStyle.textContent !== css) overlayStyle.textContent = css;
    const wantsOverride = !!w && w.camera && w.camera.mode !== 'game';
    if (wantsOverride && !override) enterOverride();
    else if (!wantsOverride && override) exitOverride();
    activeWindow = w;
  }
  // A pose do plano w no tick k (k pode ficar entre dois fotogramas: os sub-ticks também andam).
  function poseFor(w, k) {
    const t = (k - w.frame0Tick) / w.ticksPerFrame / 30;
    return pose.poseAt(w.camera, t, w.poseDuration);
  }
  function putCamera(p) {
    const camera = game.camera;
    camera.position.set(p.position[0], p.position[1], p.position[2]);
    camera.up.set(p.up[0], p.up[1], p.up[2]);
    camera.lookAt(p.target[0], p.target[1], p.target[2]);
    if (p.yaw) camera.rotateY(p.yaw);
    if (p.pitch) camera.rotateX(p.pitch);
    camera.fov = p.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }
  function applyPose(k) {
    if (!override || !activeWindow) return;
    if (game.controls.enabled !== false) { override.gameEnabled = game.controls.enabled; game.controls.enabled = false; }
    lastPose = poseFor(activeWindow, k);
    putCamera(lastPose);
  }

  // ---------- Um tick ----------
  function checkAnchors() {
    if (anchors.Tf === undefined) {
      const info = document.getElementById('info');
      if (info && info.textContent.startsWith('Fire!')) { anchors.Tf = tick; newAnchor = true; }
    }
    if (anchors.R === undefined && document.body.dataset.phase === 'result') { anchors.R = tick; newAnchor = true; }
  }
  async function doTick() {
    tick++;
    updateActiveWindow(tick);
    runTimers();          // 1) temporizadores vencidos, por ordem
    await yieldTask();
    applyPose(tick);      // 2) a pose deste instante (antes dos rAF: os marcadores HTML usam-na)
    runRaf();             // 3) o jogo atualiza e desenha
    await yieldTask();
    syncAnimations();     // 4) animações CSS no tempo virtual
    checkAnchors();
  }

  // Avança até ao tick toTick. renderAt = o tick que se desenha (e que vai ser fotografado).
  async function advance(toTick, opt = {}) {
    newAnchor = false;
    const started = native.perfNow();
    while (tick < toTick) {
      renderGate = opt.renderAt === tick + 1;
      try { await doTick(); } finally { renderGate = false; }
      if (newAnchor && opt.stopOnAnchor) break;
    }
    const out = { tick, anchors: { ...anchors }, newAnchor, errors: errors.length, ms: native.perfNow() - started };
    if (opt.collect && tick === opt.renderAt) {
      out.frame = collect(opt.collect);
      await nativeFrames(2); // o quadro desenhado chega ao ecrã antes da fotografia
    }
    return out;
  }

  // ---------- Sondas (para o ficheiro .json ao lado de cada vídeo) ----------
  function collect(what) {
    const camera = game.camera;
    const frame = {
      tick,
      window: activeWindow?.key ?? null,
      override: !!override,
      pose: {
        position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), up: camera.up.toArray(), fov: camera.fov,
        target: override && lastPose ? lastPose.target : null, t: override && lastPose ? lastPose.t : null,
        s: override && lastPose ? lastPose.s : null, yaw: override && lastPose ? lastPose.yaw : null, pitch: override && lastPose ? lastPose.pitch : null,
      },
      phase: document.body.dataset.phase,
      info: document.getElementById('info')?.textContent ?? '',
      renders: stats.renders,
    };
    if (what.particles) frame.particles = probeParticles();
    if (what.markers) frame.markers = exportMarkers();
    if (what.corners) frame.corners = mapCorners();
    if (what.watch?.length) frame.watch = projectNames(what.watch, what.points || {});
    if (what.hud) frame.hud = { budget: document.getElementById('budget-value')?.textContent ?? '', budgetLeft: actions.remainingBudget(game.buildState) };
    return frame;
  }
  function probeParticles() {
    const camera = game.camera;
    camera.updateMatrixWorld(true);
    const height = game.renderer.domElement.height; // altura do buffer de desenho (píxeis reais)
    const p = camera.projectionMatrix.elements;
    const uScale = height * 0.5 * p[5];
    const modelView = new THREE.Matrix4();
    const out = { limit: pointMax, layers: {} };
    game.scene.traverse((object) => {
      if (!object.isPoints || !object.material?.uniforms?.uScale) return;
      const name = LAYERS[object.renderOrder] ?? `order${object.renderOrder}`;
      const g = object.geometry;
      const position = g.attributes.position?.array, size = g.attributes.aSize?.array, alpha = g.attributes.aAlpha?.array;
      if (!position || !size || !alpha) return;
      const count = Math.min(g.drawRange.count, g.attributes.position.count);
      modelView.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
      const e = modelView.elements;
      let total = 0, over100 = 0, over125 = 0, over150 = 0, maxPx = 0, n = 0;
      for (let i = 0; i < count; i++) {
        const x = position[i * 3], y = position[i * 3 + 1], z = position[i * 3 + 2];
        const vz = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (vz >= -camera.near) continue;
        const px = (size[i] * uScale) / -vz;
        const a = alpha[i];
        if (!(a > 0)) continue;
        // só conta o que toca no ecrã (um ponto grande fora do quadro não se vê)
        const vx = e[0] * x + e[4] * y + e[8] * z + e[12];
        const vy = e[1] * x + e[5] * y + e[9] * z + e[13];
        const ndcX = (p[0] * vx + p[8] * vz) / -vz, ndcY = (p[5] * vy + p[9] * vz) / -vz;
        const margin = 1 + px / height;
        if (Math.abs(ndcX) > margin || Math.abs(ndcY) > margin) continue;
        n++;
        total += a;
        if (px > maxPx) maxPx = px;
        if (pointMax && px > pointMax) over100 += a;
        if (pointMax && px > pointMax * 1.25) over125 += a;
        if (pointMax && px > pointMax * 1.5) over150 += a;
      }
      const prev = out.layers[name];
      const r = (v) => Math.round(v * 10000) / 10000;
      const entry = { n, maxPx: Math.round(maxPx), over100: total ? r(over100 / total) : 0, over125: total ? r(over125 / total) : 0, over150: total ? r(over150 / total) : 0, alpha: r(total) };
      out.layers[name] = prev ? { n: prev.n + entry.n, maxPx: Math.max(prev.maxPx, entry.maxPx), over100: Math.max(prev.over100, entry.over100), over125: Math.max(prev.over125, entry.over125), over150: Math.max(prev.over150, entry.over150), alpha: prev.alpha + entry.alpha } : entry;
    });
    return out;
  }
  function exportMarkers() {
    const list = [];
    for (const element of document.querySelectorAll('.map-marker')) {
      if (element.hidden || getComputedStyle(element).visibility !== 'visible') continue;
      const r = element.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      list.push({ kind: element.className.replace('map-marker', '').trim(), x: +(r.left + r.width / 2).toFixed(1), y: +(r.top + r.height / 2).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) });
    }
    return list;
  }
  function toScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(game.camera);
    return { x: +(((v.x + 1) / 2) * innerWidth).toFixed(1), y: +(((1 - v.y) / 2) * innerHeight).toFixed(1), behind: v.z > 1 };
  }
  // Os 4 cantos do mapa (no chão dos quadrados dos cantos), em píxeis CSS.
  function mapCorners() {
    const { width, height } = game.village;
    const corners = [[0, 0, -0.5, -0.5], [width - 1, 0, 0.5, -0.5], [width - 1, height - 1, 0.5, 0.5], [0, height - 1, -0.5, 0.5]];
    return corners.map(([tx, ty, dx, dz]) => { const g = game.view.worldPosition(tx, ty); return toScreen(g.x + dx, g.y, g.z + dz); });
  }
  // Pontos com nome: Q17_3 / T19_5 / C20_9 = centro do quadrado (x, y) no chão; outros vêm de points.
  function projectNames(names, points) {
    const out = {};
    for (const name of names) {
      let world = points[name];
      const match = /^[QTC](\d+)_(\d+)$/.exec(name);
      if (!world && match) { const g = game.view.worldPosition(+match[1], +match[2]); world = [g.x, g.y, g.z]; }
      if (!world) continue;
      const s = toScreen(world[0], world[1], world[2]);
      out[name] = { x: +((s.x / innerWidth) * 100).toFixed(1), y: +((s.y / innerHeight) * 100).toFixed(1), behind: s.behind };
    }
    return out;
  }

  // ---------- Ajudas para as ações do motor ----------
  // Põe a câmara na pose do plano `key` no tick k (para um clique usar a câmara desse fotograma)
  // e devolve o pixel (CSS) do centro do quadrado (x, y).
  function projectTile(key, k, x, y) {
    const w = windows.find((v) => v.key === key);
    if (w && w.camera && w.camera.mode !== 'game') putCamera(poseFor(w, k));
    const g = game.view.worldPosition(x, y);
    const s = toScreen(g.x, g.y, g.z);
    const hit = document.elementFromPoint(s.x, s.y);
    return { ...s, onCanvas: hit === game.renderer.domElement };
  }
  function tileState(x, y) {
    const change = game.buildState.changes[`${x},${y}`];
    return { type: game.village.tiles[y][x], change: change ? { ...change } : null, budgetLeft: actions.remainingBudget(game.buildState),
      budgetText: document.getElementById('budget-value')?.textContent ?? '' };
  }
  function elementCenter(selector) {
    const element = document.querySelector(selector);
    if (!element) return null;
    const r = element.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    return { x, y, hits: !!hit && (hit === element || element.contains(hit)), disabled: !!element.disabled };
  }
  function domClick(selector) {
    const element = document.querySelector(selector);
    if (!element) return false;
    element.click();
    return true;
  }
  function state() {
    const card = document.querySelector('.result-card:not(.fatal-card):not(.briefing-card)');
    return {
      tick, anchors: { ...anchors }, phase: game.phase, info: document.getElementById('info')?.textContent ?? '',
      budgetLeft: actions.remainingBudget(game.buildState), changes: Object.keys(game.buildState.changes).length,
      outcome: game.outcome ? { ...game.outcome } : null, ignition: game.ignition ? { x: game.ignition.x, y: game.ignition.y } : null,
      stars: card?.querySelector('.result-stars')?.getAttribute('aria-label') ?? null,
      resultTitle: card?.querySelector('.result-title')?.textContent ?? null,
      resultStats: card?.querySelector('.result-stats')?.innerText ?? null,
      errors: errors.slice(0, 20), errorCount: errors.length, stats: { ...stats },
    };
  }

  // ---------- Stills de interface ----------
  function stillRect(spec) {
    let elements = spec.selectors.flatMap((selector) => [...document.querySelectorAll(selector)]);
    if (spec.textContains) elements = elements.filter((e) => e.textContent.includes(spec.textContains));
    elements = elements.filter((e) => e.getClientRects().length > 0);
    if (!spec.union) elements = elements.slice(0, 1);
    if (!elements.length) return { error: `nenhum elemento para ${spec.selectors.join(', ')}` };
    elements[0].scrollIntoView({ block: 'center', inline: 'nearest' });
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const e of elements) {
      const r = e.getBoundingClientRect();
      left = Math.min(left, r.left); top = Math.min(top, r.top); right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom);
    }
    const pad = spec.pad ?? 12;
    const box = { x: Math.max(0, left - pad), y: Math.max(0, top - pad), right: Math.min(innerWidth, right + pad), bottom: Math.min(innerHeight, bottom + pad) };
    // O texto que fica DENTRO do recorte (para conferir mustNotContain).
    const root = elements[0].closest('.result-card') || document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const parts = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim()) continue;
      const parent = node.parentElement;
      if (!parent || getComputedStyle(parent).visibility !== 'visible') continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.right > box.x && r.left < box.right && r.bottom > box.y && r.top < box.bottom) { parts.push(node.textContent.trim()); break; }
      }
    }
    return { x: box.x, y: box.y, width: box.right - box.x, height: box.bottom - box.y, elements: elements.length,
      clipped: top - pad < 0 || bottom + pad > innerHeight, text: parts.join(' | ') };
  }
  function setStillMode(on) {
    stillStyle.textContent = on ? '#game { visibility: hidden !important; } html, body { background: #15110e !important; }' : '';
  }

  window.__cine = {
    install, setWindows, advance, nativeFrames, projectTile, tileState, elementCenter, domClick, state, stillRect, setStillMode,
    get tick() { return tick; },
  };
}
