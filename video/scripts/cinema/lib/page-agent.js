// O "AGENTE" DE CAPTURA dentro da página: liga-se ao jogo DEPOIS de os módulos carregarem.
// O motor chama installCinemaAgent(options) com page.evaluate. Fica em window.__cine.
// Não muda as regras do jogo: só
//   - põe a câmara do jogo na pose de cinema (desliga os OrbitControls durante o plano);
//   - pode saltar o DESENHO (não a lógica) de um tick, para avançar depressa sem capturar;
//   - esconde a interface com CSS nos planos de cinema;
//   - mede coisas (partículas, marcadores, cantos do mapa, estado do jogo) para o sidecar.
// eslint-disable-next-line no-unused-vars
async function installCinemaAgent(options) {
  if (window.__cine) return window.__cine.info;
  const clock = window.__vclock;
  const { game } = await import(new URL('src/render/main.js', location.href).href);
  const THREE = await import('three');
  // v4: o estado do SOM do proprio jogo (audio.js: fase do vento, nivel do fogo, ultimo som pedido),
  // lido em cada fotograma para o sidecar. O motor grava com o som desligado; a faixa de som do video
  // e depois sintetizada com o MESMO audio.js a partir destes numeros (scripts/v4/game-sound.mjs).
  let audioMod = null;
  try { audioMod = await import(new URL('src/render/audio.js', location.href).href); } catch { audioMod = null; }
  const { renderer, camera, controls } = game;
  const C = {};
  window.__cine = C;

  const gl = renderer.getContext();
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
  C.info = {
    pointLimit: Array.from(gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)),
    gpu: debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    pixelRatio: renderer.getPixelRatio(),
    drawingBuffer: [buffer.x, buffer.y],
    seed: game.seed,
    viewport: [innerWidth, innerHeight],
    devicePixelRatio,
  };

  // ---------- Câmara ----------
  let mode = 'game'; // 'game' = a câmara do jogo; 'override' = a pose de cinema
  let pose = null;
  let saved = null;
  const originalUpdate = controls.update;
  const lookTarget = new THREE.Vector3();
  function applyPose(p) {
    camera.position.set(p.position[0], p.position[1], p.position[2]);
    camera.up.set(p.up[0], p.up[1], p.up[2]);
    lookTarget.set(p.target[0], p.target[1], p.target[2]);
    camera.lookAt(lookTarget);
    if (p.yaw) camera.rotateY(p.yaw);
    if (p.pitch) camera.rotateX(p.pitch);
    camera.fov = p.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }
  C.setMode = (next) => {
    if (next === 'override' && mode !== 'override') {
      saved = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), up: camera.up.clone(), fov: camera.fov,
        enabled: controls.enabled };
      controls.enabled = false;
      controls.update = () => false;
    }
    if (next === 'game' && mode === 'override') {
      pose = null;
      controls.update = originalUpdate;
      if (saved) {
        camera.position.copy(saved.position); camera.quaternion.copy(saved.quaternion); camera.up.copy(saved.up);
        camera.fov = saved.fov; camera.updateProjectionMatrix(); controls.enabled = saved.enabled;
      }
    }
    mode = next;
  };
  C.applyPoseNow = (p) => { pose = p; applyPose(p); };

  // ---------- Desenho: um embrulho em renderer.render ----------
  // Instalado já, ANTES de a cena do cigarro existir: quando ela embrulhar por cima, o embrulho
  // dela corre primeiro (mexe na câmara) e o nosso a seguir (a nossa pose ganha).
  let draw = true;
  let probeOn = false;
  let lastProbe = null;
  let draws = 0;
  const realRender = renderer.render;
  renderer.render = function (scene, cam) {
    if (cam === camera && mode === 'override' && pose) applyPose(pose);
    if (!draw) return undefined;
    const result = realRender.call(this, scene, cam);
    draws++;
    if (probeOn && cam === camera) lastProbe = probeParticles();
    return result;
  };
  // A pose também entra ANTES dos callbacks de rAF: os marcadores HTML usam a câmara deste instante.
  clock.callbacks.beforeRaf = () => { if (mode === 'override' && pose) applyPose(pose); };

  // ---------- v4: regra da LENTE para as riscas de vento (windFx) ----------
  // So nos planos de cinema com overlay.lensStreaks = { near, far } (u do mundo): os SEGMENTOS de risca a
  // menos de "near" da camara nao se desenham e entre "near" e "far" desvanecem. A camara do jogador
  // nunca vai tao baixo; uma risca colada a lente vira uma mancha branca que tapa o plano. Fora disso
  // (e em todos os planos largos) as riscas ficam como no jogo: mostram a direcao do vento.
  let streakMesh = null;
  game.scene.traverse((o) => { if (!streakMesh && o.isMesh && o.material?.uniforms?.uWavePhase) streakMesh = o; });
  if (streakMesh) {
    const m = streakMesh.material;
    m.uniforms.uLensNear = { value: 0 };
    m.uniforms.uLensFar = { value: 0 };
    m.vertexShader = m.vertexShader
      .replace('uniform float uWavePhase;', 'uniform float uWavePhase; uniform float uLensNear; uniform float uLensFar;')
      .replace('vAlpha = aLook.x;', 'vAlpha = aLook.x * (uLensFar > 0.0 ? smoothstep(uLensNear, uLensFar, length(cameraPosition - p)) : 1.0);');
    m.needsUpdate = true;
  }
  let lensRule = null;
  const segDist = (c, a, b) => {
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const l2 = abx * abx + aby * aby + abz * abz || 1e-9;
    let u = ((c.x - a[0]) * abx + (c.y - a[1]) * aby + (c.z - a[2]) * abz) / l2;
    u = Math.max(0, Math.min(1, u));
    return Math.hypot(c.x - (a[0] + abx * u), c.y - (a[1] + aby * u), c.z - (a[2] + abz * u));
  };
  // Quantas riscas visiveis tem algum segmento dentro de "near" (escondido) ou entre near e far (a desvanecer).
  function lensCount() {
    if (!streakMesh || !lensRule || !streakMesh.visible) return null;
    const g = streakMesh.geometry;
    const tail = g.attributes.aTail.array, head = g.attributes.aHead.array, look = g.attributes.aLook.array;
    const c = camera.position;
    let hidden = 0, faded = 0, shown = 0;
    for (let i = 0; i < g.instanceCount; i++) {
      if (look[3 * i] < 0.01) continue;
      shown++;
      const d = segDist(c, [tail[3 * i], tail[3 * i + 1], tail[3 * i + 2]], [head[3 * i], head[3 * i + 1], head[3 * i + 2]]);
      if (d < lensRule.near) hidden++;
      else if (d < lensRule.far) faded++;
    }
    return { shown, hidden, faded };
  }

  // ---------- Sondas: partículas do fogo ----------
  // Tamanho pedido de cada ponto = aSize x uScale / -z (como o shader do fireFx). A placa gráfica
  // corta tudo acima de ALIASED_POINT_SIZE_RANGE[1]: medimos a fração (pesada pelo alpha) acima
  // de 1.0x, 1.25x e 1.5x desse limite, por camada.
  const LAYER_NAMES = { 1: 'smoke', 2: 'glow', 3: 'flame', 4: 'ember' };
  let layers = null;
  const viewMatrix = new THREE.Matrix4();
  function probeParticles() {
    if (!layers) {
      layers = [];
      game.scene.traverse((o) => { if (o.isPoints && o.material?.uniforms?.uScale) layers.push(o); });
    }
    const limit = C.info.pointLimit[1];
    const proj = camera.projectionMatrix.elements;
    const out = {};
    for (const points of layers) {
      const geometry = points.geometry;
      const count = Number.isFinite(geometry.drawRange.count) ? geometry.drawRange.count : 0;
      const pos = geometry.attributes.position.array, size = geometry.attributes.aSize.array, alpha = geometry.attributes.aAlpha.array;
      const uScale = points.material.uniforms.uScale.value;
      viewMatrix.multiplyMatrices(camera.matrixWorldInverse, points.matrixWorld);
      const e = viewMatrix.elements;
      let w = 0, w1 = 0, w125 = 0, w15 = 0, maxReq = 0, shown = 0;
      for (let i = 0; i < count; i++) {
        const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
        const vx = e[0] * x + e[4] * y + e[8] * z + e[12];
        const vy = e[1] * x + e[5] * y + e[9] * z + e[13];
        const vz = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (vz >= -camera.near) continue; // atrás da câmara
        const nx = (proj[0] * vx) / -vz, ny = (proj[5] * vy) / -vz; // coordenadas do ecrã (-1..1)
        if (Math.abs(nx) > 1.3 || Math.abs(ny) > 1.3) continue; // fora do quadro
        const requested = (size[i] * uScale) / -vz;
        const a = alpha[i];
        shown++;
        w += a;
        if (requested > limit) w1 += a;
        if (requested > 1.25 * limit) w125 += a;
        if (requested > 1.5 * limit) w15 += a;
        if (requested > maxReq) maxReq = requested;
      }
      out[LAYER_NAMES[points.renderOrder] ?? `layer${points.renderOrder}`] = {
        n: shown, alpha: +w.toFixed(3), over1: w ? w1 / w : 0, over125: w ? w125 / w : 0, over15: w ? w15 / w : 0, maxPx: Math.round(maxReq),
      };
    }
    return out;
  }

  // ---------- Acontecimentos que viram âncoras (Tf, R) ----------
  const info = document.getElementById('info');
  const events = { fire: null, result: null };
  function checkEvents() {
    const now = clock.now / 1000;
    if (events.fire === null && (info?.textContent || '').startsWith('Fire!')) events.fire = now;
    if (events.result === null && document.body.dataset.phase === 'result') events.result = now;
  }

  // ---------- Avançar o tempo ----------
  // subticks: [{ dt (s), pose|null, draw }]. Devolve o estado depois do último.
  C.frame = async (subticks, opts = {}) => {
    for (const s of subticks) {
      if (s.pose) pose = s.pose;
      draw = s.draw !== false;
      probeOn = !!opts.probe && draw;
      await clock.step(s.dt * 1000);
      checkEvents();
    }
    draw = true;
    probeOn = false;
    if (opts.waitNative) await clock.waitNativeFrames(opts.waitNative);
    const result = { vt: clock.now / 1000, events: { ...events } };
    if (opts.probe) { result.probe = lastProbe; lastProbe = null; }
    if (opts.readCamera) result.camera = readCamera();
    if (opts.markers) result.markers = C.markers();
    if (opts.readCamera) {
      const a = audioMod?.getAudioDebug?.();
      if (a) result.audio = { phase: a.phase, fire: +a.fireLevel.toFixed(4), last: a.lastSound };
      const lens = lensCount();
      if (lens) result.lens = lens;
    }
    return result;
  };
  // Muitos ticks seguidos (sem capturar). Pára logo a seguir a um acontecimento novo.
  C.run = async (dts, draws) => {
    const before = { ...events };
    let done = 0;
    for (const dt of dts) {
      draw = !!draws;
      await clock.step(dt * 1000);
      checkEvents();
      done++;
      if (events.fire !== before.fire || events.result !== before.result) break;
    }
    draw = true;
    return { done, vt: clock.now / 1000, events: { ...events } };
  };

  function readCamera() {
    camera.updateMatrixWorld(true);
    const dir = camera.getWorldDirection(new THREE.Vector3());
    return { position: camera.position.toArray(), up: camera.up.toArray(), fov: camera.fov, direction: dir.toArray(),
      quaternion: camera.quaternion.toArray() };
  }
  C.readCamera = readCamera;

  // ---------- Interface: esconder o HUD nos planos de cinema ----------
  const style = document.createElement('style');
  style.id = 'cinema-overlay';
  document.head.append(style);
  C.setOverlay = (overlay) => {
    lensRule = overlay?.lensStreaks ?? null;
    if (streakMesh) {
      streakMesh.material.uniforms.uLensNear.value = lensRule ? lensRule.near : 0;
      streakMesh.material.uniforms.uLensFar.value = lensRule ? lensRule.far : 0;
    }
    if (!overlay || overlay.hud === 'game') { style.textContent = ''; return; }
    const markers = overlay.markers || {};
    const rules = [
      // :where() tem especificidade 0: as regras de "show" (mais à frente) ganham sempre.
      ':where(body > :not(#game):not(.map-markers)), :where(body > :not(#game):not(.map-markers)) * { visibility: hidden !important; }',
    ];
    if (!markers.station) rules.push('.map-marker.station, .map-marker.station * { visibility: hidden !important; }');
    if (!markers.mystery) rules.push('.map-marker.mystery, .map-marker.mystery * { visibility: hidden !important; }');
    if (!markers.lost) rules.push('.map-marker.lost, .map-marker.lost * { visibility: hidden !important; }');
    for (const selector of overlay.show || []) rules.push(`:is(${selector}), :is(${selector}) * { visibility: visible !important; }`);
    // overlay.css: regras extra SO desta captura (ex.: os aneis vermelhos do proprio jogo maiores,
    // a escala de um plano de cinema). Nao mexem no jogo: so na pagina que o motor filma.
    for (const rule of overlay.css || []) rules.push(String(rule));
    style.textContent = rules.join('\n');
  };

  // ---------- Medidas para o sidecar e para os cliques ----------
  const projected = new THREE.Vector3();
  const toScreen = (p) => {
    projected.set(p.x, p.y, p.z).project(camera);
    return { x: ((projected.x + 1) / 2) * innerWidth, y: ((1 - projected.y) / 2) * innerHeight, behind: projected.z > 1 };
  };
  C.projectTile = (x, y) => {
    camera.updateMatrixWorld(true);
    const ground = game.view.worldPosition(x, y);
    const s = toScreen(ground);
    const canvas = renderer.domElement;
    const hit = document.elementFromPoint(s.x, s.y);
    return { ...s, onCanvas: hit === canvas, world: [ground.x, ground.y, ground.z] };
  };
  C.mapCorners = () => {
    camera.updateMatrixWorld(true);
    const w = game.village.width, h = game.village.height;
    return [[0, 0, -1, -1], [w - 1, 0, 1, -1], [w - 1, h - 1, 1, 1], [0, h - 1, -1, 1]].map(([tx, ty, dx, dz]) => {
      const p = game.view.worldPosition(tx, ty);
      const corner = { x: p.x + dx * 0.5, y: p.y, z: p.z + dz * 0.5 };
      return { tile: [tx, ty], world: [corner.x, corner.y, corner.z], ...toScreen(corner) };
    });
  };
  C.markers = () => [...document.querySelectorAll('.map-marker')].flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (el.hidden || r.width === 0 || getComputedStyle(el).visibility !== 'visible') return [];
    const kind = [...el.classList].find((c) => c !== 'map-marker') || '';
    return [{ kind, x: +(r.left + r.width / 2).toFixed(1), y: +r.bottom.toFixed(1), box: [r.left, r.top, r.width, r.height].map((v) => +v.toFixed(1)) }];
  });
  C.elementCenter = (selector) => {
    const el = document.querySelector(selector);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    return { x, y, hits: !!hit && (hit === el || el.contains(hit)) };
  };
  C.jsClick = (selector) => { const el = document.querySelector(selector); if (!el) return false; el.click(); return true; };
  C.tile = (x, y) => game.village.tiles[y]?.[x] ?? null;
  C.state = () => ({
    vt: clock.now / 1000,
    phase: game.phase,
    bodyPhase: document.body.dataset.phase,
    info: info?.textContent ?? '',
    seed: game.seed,
    budget: game.buildState?.budget ?? null,
    budgetText: document.getElementById('budget-value')?.textContent ?? null,
    changes: game.buildState ? Object.keys(game.buildState.changes).length : null,
    outcome: game.outcome ?? null,
    ignition: game.ignition ? { x: game.ignition.x, y: game.ignition.y } : null,
    resultCard: document.querySelector('.result-card:not(.fatal-card)')?.innerText ?? null,
    vclockErrors: clock.errors,
    draws,
  });
  C.change = (x, y) => game.buildState?.changes?.[`${x},${y}`] ?? null;

  // ---------- Stills de interface ----------
  // Caixa à volta dos elementos pedidos (union = uma caixa só) e o texto que fica lá dentro.
  C.elementBox = ({ selectors, union, textContains, pad = 0 }) => {
    // Só elementos à vista (o index.html tem um .result-card escondido: a carta de erro).
    let elements = selectors.flatMap((s) => [...document.querySelectorAll(s)]).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility === 'visible';
    });
    if (textContains) elements = elements.filter((el) => el.innerText.includes(textContains));
    if (elements.length === 0) return null;
    if (!union) elements = [elements[0]];
    const rects = elements.map((el) => el.getBoundingClientRect());
    const left = Math.min(...rects.map((r) => r.left)) - pad, top = Math.min(...rects.map((r) => r.top)) - pad;
    const right = Math.max(...rects.map((r) => r.right)) + pad, bottom = Math.max(...rects.map((r) => r.bottom)) + pad;
    const box = { x: Math.max(0, left), y: Math.max(0, top), width: Math.min(innerWidth, right) - Math.max(0, left), height: Math.min(innerHeight, bottom) - Math.max(0, top) };
    // Todo o texto que aparece DENTRO da caixa (mesmo de outros elementos), para o mustNotContain.
    const inside = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const hit = [...range.getClientRects()].some((r) => r.width > 0 && r.right > box.x && r.left < box.x + box.width && r.bottom > box.y && r.top < box.y + box.height);
      const parent = node.parentElement;
      if (hit && parent && getComputedStyle(parent).visibility === 'visible') inside.push(node.textContent.trim());
    }
    return { box, text: elements.map((el) => el.innerText).join('\n'), visibleText: inside.join(' | '), count: elements.length };
  };
  let stillSaved = null;
  C.stillMode = (on) => {
    const gameEl = document.getElementById('game');
    if (on) { stillSaved = { vis: gameEl.style.visibility, bg: document.body.style.background }; gameEl.style.visibility = 'hidden'; document.body.style.background = '#15110e'; }
    else if (stillSaved) { gameEl.style.visibility = stillSaved.vis; document.body.style.background = stillSaved.bg; }
  };

  return C.info;
}
