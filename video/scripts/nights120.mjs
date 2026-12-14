// v16 (E7, pedido do estudante de 03/12: "eu nao vejo isso acontecendo"): AS 120 NOITES DE VERDADE.
// Joga a noite de Sintra (o mapa real de Malveira da Serra) nas MESMAS 120 sementes do teste de equilibrio
// (tests/balance.test.js: sementes 1-120, o vento real hora a hora, o cigarro num dos seis "?"), com "nao fazer nada" e com o
// plano do perito (data/levels/sintra.json, expertPlan), exatamente como o teste joga (vila nova, gastar o orcamento,
// resolveIgnition, runDisaster, countStars). So LE o codigo do jogo (src/sim) e o nivel: nao muda nada no jogo.
// Escreve src/data/nights120.json, que o grafico do S22 (src/scenes/Nights.tsx) desenha: 120 mapas pequenos da aldeia vista de cima,
// e as barras 68 / 10 nascem dessas noites.
// Uso (na pasta video/): node scripts/nights120.mjs   (confirma no fim: 82 de 120 noites com 3 estrelas para o perito, 12 para nao fazer nada)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const VIDEO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = join(VIDEO, '..');
const url = (p) => pathToFileURL(join(GAME, p));
const { createVillage } = await import(url('src/sim/village.js'));
const { createBuildState, applyAction } = await import(url('src/sim/actions.js'));
const { runDisaster } = await import(url('src/sim/fire.js'));
const { resolveIgnition } = await import(url('src/sim/ignition.js'));
const { windForLevel } = await import(url('src/sim/weather.js'));
const { countStars } = await import(url('src/sim/stars.js'));

const level = JSON.parse(readFileSync(join(GAME, 'data/levels/sintra.json'), 'utf8'));
const SEEDS = Array.from({ length: 120 }, (_, i) => i + 1); // as do tests/balance.test.js (SEED_COUNT 120, FIRST_SEED 1)
const LETTER = { grass: 'G', brush: 'B', eucalyptus: 'E', broadleaf: 'O', house: 'H', school: 'S', road: 'R', water: 'W', cleared: 'C', firebreak: 'F' };
// o passo em que cada quadrado comecou a arder, num caracter: "." = nunca; senao ALPHA[min(63, floor(passo / 2))]
const ALPHA = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';

const strategies = {
  nothing: () => {},
  expert: (state) => { for (const { x, y, action } of level.expertPlan.actions) applyAction(state, x, y, action); },
};

const mapOf = (village) => village.tiles.map((row) => row.map((t) => LETTER[t]).join(''));
let expertMap = null;
const nights = SEEDS.map((seed) => {
  const night = { seed };
  for (const [name, strategy] of Object.entries(strategies)) {
    const village = createVillage(level);
    const state = createBuildState(village, level.budget);
    strategy(state, seed);
    if (name === 'expert' && !expertMap) expertMap = mapOf(village);
    const ignition = resolveIgnition(village, level, seed);
    const { steps, outcome } = runDisaster(village, { ignition, wind: windForLevel(level), seed });
    const first = new Map();
    for (const s of steps) for (const [x, y] of s.burning) { const k = y * village.width + x; if (!first.has(k)) first.set(k, s.step); }
    let burn = '';
    for (let k = 0; k < village.width * village.height; k++) burn += first.has(k) ? ALPHA[Math.min(63, Math.floor(first.get(k) / 2))] : '.';
    const stars = countStars(outcome);
    night[name] = { stars, whole: stars === 3, housesSaved: outcome.housesSaved, housesTotal: outcome.housesTotal, stationSaved: outcome.schoolSaved, ignition: { x: ignition.x, y: ignition.y }, steps: steps.length - 1, burn };
  }
  return night;
});

const count = (name) => nights.filter((n) => n[name].whole).length;
const out = {
  _about: 'v16 (E7): as 120 noites do tests/balance.test.js (sementes 1-120), jogadas com o codigo do jogo (src/sim) por scripts/nights120.mjs. NAO editar a mao.',
  level: level.name,
  width: level.map[0].length,
  height: level.map.length,
  seeds: [SEEDS[0], SEEDS.at(-1)],
  map: level.map,
  expertMap,
  candidates: level.ignitionCandidates,
  burnAlphabet: ALPHA,
  wholeSaved: { expert: count('expert'), nothing: count('nothing'), of: SEEDS.length },
  nights,
};
writeFileSync(join(VIDEO, 'src/data/nights120.json'), JSON.stringify(out));
const pct = (n) => Math.round((100 * n) / SEEDS.length);
console.log(`120 noites: o perito salvou a aldeia toda em ${count('expert')} (${pct(count('expert'))}%), nao fazer nada em ${count('nothing')} (${pct(count('nothing'))}%)`);
