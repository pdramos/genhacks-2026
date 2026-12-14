// O RELÓGIO VIRTUAL, injetado na página (page.addInitScript) ANTES de qualquer módulo do jogo.
// A partir daqui o tempo da página só anda quando o motor manda (window.__vclock.step):
//   performance.now, Date.now, requestAnimationFrame/cancelAnimationFrame,
//   setTimeout/clearTimeout, setInterval/clearInterval passam a usar o tempo virtual,
//   e Math.random passa a ser um gerador com semente (as tomas repetem-se iguais).
// As animações CSS (document.getAnimations) ficam em pausa e são postas no tempo virtual.
// Este ficheiro é um "script clássico": o motor lê-o e passa-o como texto ao Playwright.
// eslint-disable-next-line no-unused-vars
function installVirtualClock(options) {
  if (window.__vclock) return;
  const native = {
    setTimeout: window.setTimeout.bind(window),
    raf: window.requestAnimationFrame.bind(window),
    now: performance.now.bind(performance),
  };
  const EPOCH = options.epochMs; // Date.now() = época fixa + tempo virtual
  let vt = 0; // milissegundos virtuais desde o arranque da página
  let nextId = 1, nextSeq = 1;
  const timers = new Map(); // id -> { at, fn, args, every, seq }
  let rafs = new Map(); // id -> callback

  performance.now = () => vt;
  Date.now = () => EPOCH + vt;
  window.requestAnimationFrame = (fn) => { const id = nextId++; rafs.set(id, fn); return id; };
  window.cancelAnimationFrame = (id) => { rafs.delete(id); };
  const addTimer = (fn, ms, args, repeat) => {
    const id = nextId++;
    const delay = Math.max(0, Number(ms) || 0);
    const every = repeat ? Math.max(1, delay) : 0;
    timers.set(id, { at: vt + (repeat ? every : delay), fn, args, every, seq: nextSeq++ });
    return id;
  };
  window.setTimeout = (fn, ms, ...args) => addTimer(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => addTimer(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };

  // Math.random com semente (mulberry32), como o resto do jogo.
  let seed = options.randomSeed >>> 0;
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // Uma "tarefa" verdadeira do browser (MessageChannel): deixa correr TODAS as promessas
  // pendentes (ex.: o await da cena do cigarro) antes de continuar.
  const channel = new MessageChannel();
  const waiting = [];
  channel.port1.onmessage = () => waiting.shift()?.();
  const drain = () => new Promise((resolve) => { waiting.push(resolve); channel.port2.postMessage(0); });

  // Animações CSS: cada uma "nasce" no tempo virtual em que a vemos pela primeira vez.
  const born = new WeakMap();
  function syncAnimations() {
    for (const animation of document.getAnimations()) {
      if (!born.has(animation)) born.set(animation, vt - (Number(animation.currentTime) || 0));
      if (animation.playState === 'finished') continue;
      const local = (vt - born.get(animation)) * (animation.playbackRate || 1);
      const end = animation.effect?.getComputedTiming?.().endTime;
      if (Number.isFinite(end) && local >= end) { animation.finish(); continue; }
      animation.pause();
      animation.currentTime = local;
    }
  }

  const callbacks = { beforeRaf: null, afterRaf: null };
  let errors = 0;
  const safe = (fn, ...args) => { try { fn(...args); } catch (error) { errors++; console.error('[vclock]', error); } };

  // Um sub-tick: avançar o relógio -> timers vencidos (por ordem) -> pose -> rAF -> animações.
  async function step(dtMs, hookArg) {
    const target = vt + dtMs;
    for (let guard = 0; guard < 5000; guard++) {
      let pick = null;
      for (const [id, t] of timers) {
        if (t.at <= target && (!pick || t.at < pick.t.at || (t.at === pick.t.at && t.seq < pick.t.seq))) pick = { id, t };
      }
      if (!pick) break;
      vt = Math.max(vt, pick.t.at);
      if (pick.t.every) { pick.t.at += pick.t.every; pick.t.seq = nextSeq++; } else timers.delete(pick.id);
      if (typeof pick.t.fn === 'function') safe(pick.t.fn, ...pick.t.args);
      await drain();
    }
    vt = target;
    if (callbacks.beforeRaf) safe(callbacks.beforeRaf, vt, hookArg);
    const due = rafs;
    rafs = new Map();
    for (const fn of due.values()) safe(fn, vt);
    await drain();
    if (callbacks.afterRaf) safe(callbacks.afterRaf, vt, hookArg);
    syncAnimations();
  }

  window.__vclock = {
    native,
    callbacks,
    step,
    drain,
    syncAnimations,
    get now() { return vt; },
    get errors() { return errors; },
    get pendingTimers() { return timers.size; },
    // Espera n desenhos VERDADEIROS do browser (para o ecrã mostrar o último desenho do jogo).
    waitNativeFrames(n = 2) {
      return new Promise((resolve) => {
        const next = (left) => (left <= 0 ? resolve() : native.raf(() => next(left - 1)));
        next(n);
      });
    },
  };
}
