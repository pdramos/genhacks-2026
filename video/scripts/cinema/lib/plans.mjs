// Os planos que o motor carrega com o "Try again" (sessionStorage 'brace-retry'):
//   sensible = GOOD_PLAN de tests/balance.test.js (retângulos; mato -> clearBrush, resto -> firebreak),
//              só com as ações que applyAction aceita (44 ações, gasto EUR 18,590);
//   expert   = data/levels/sintra.json expertPlan.actions (campo action -> actionName).
// Usa as regras do PRÓPRIO jogo (src/sim), sem as copiar.
import { readFileSync } from 'node:fs';

const ROOT = new URL('../../../../', import.meta.url);
const GOOD_PLAN = [[17, 9, 20, 11], [13, 9, 16, 11], [6, 11, 12, 12], [0, 13, 5, 14]];

export async function makePlans(levelName = 'sintra') {
  const level = JSON.parse(readFileSync(new URL(`data/levels/${levelName}.json`, ROOT), 'utf8'));
  const { createVillage } = await import(new URL('src/sim/village.js', ROOT).href);
  const { createBuildState, applyAction } = await import(new URL('src/sim/actions.js', ROOT).href);
  const state = createBuildState(createVillage(level), level.budget);
  const startBudget = state.budget;
  const sensible = [];
  for (const [x0, y0, x1, y1] of GOOD_PLAN) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const actionName = state.village.tiles[y][x] === 'brush' ? 'clearBrush' : 'firebreak';
        if (applyAction(state, x, y, actionName).ok) sensible.push({ x, y, actionName });
      }
    }
  }
  const expert = level.expertPlan.actions.map((a) => ({ x: a.x, y: a.y, actionName: a.action }));
  return { sensible, expert, sensibleSpent: startBudget - state.budget };
}
