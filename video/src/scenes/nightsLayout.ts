// v16 (E7): ONDE fica cada coisa no ecra das 120 noites (src/scenes/Nights.tsx), em pixeis do quadro 1920x1080.
// Fica num ficheiro so de numeros (sem React) para o scripts/check-captions.mjs poder confirmar que a legenda nao tapa nada.
//
//   - o titulo/contador em cima, ao centro (y 176, como o titulo das barras no v11-v15);
//   - dois BLOCOS de 120 mapas pequenos (30 colunas x 4 linhas): o plano do perito em cima, "nao fazer nada" em baixo, cada um com o
//     seu nome por cima, a esquerda. A noite j (semente j+1) fica na mesma casa nos dois blocos: a mesma sorte, os dois planos;
//   - as duas BARRAS (as mesmas do v11-v15: o nome a esquerda, a calha de 0 a 100 com 1000 px e o numero a direita).
export const NIGHTS_LAYOUT = {
  W: 1920,
  H: 1080,
  title: { top: 176, fontSize: 72 },
  cols: 30,
  rows: 4,
  cell: 54,
  gap: 4,
  // o nome de cada bloco (por cima, a esquerda) e o y de cima de cada bloco
  blockLabel: { fontSize: 56, dy: -66 },
  blockTop: { expert: 338, nothing: 664 },
  // as barras: a calha (com a borda de 4 px), o nome a esquerda e o numero a direita (iguais ao Bar do v11-v15)
  rail: { x: 580, w: 1000, h: 88, border: 4, radius: 44 },
  railTop: { expert: 428, nothing: 658 },
  barLabel: { right: 546, width: 420, fontSize: 62 },
  barNumber: { x: 1614, fontSize: 104 },
} as const;

const L = NIGHTS_LAYOUT;
export const BLOCK_W = L.cols * L.cell + (L.cols - 1) * L.gap;
export const BLOCK_H = L.rows * L.cell + (L.rows - 1) * L.gap;
export const BLOCK_X = Math.round((L.W - BLOCK_W) / 2);
// o retangulo da casa da noite j (0..119) num bloco
export const cellRect = (j: number, top: number) => {
  const c = j % L.cols;
  const r = Math.floor(j / L.cols);
  return { x: BLOCK_X + c * (L.cell + L.gap), y: top + r * (L.cell + L.gap), w: L.cell, h: L.cell };
};
// o retangulo da fatia n (0..119) dentro da calha (por dentro da borda): cada noite e 1/120 da calha
export const sliceRect = (n: number, railTop: number) => {
  const inner = L.rail.w - 2 * L.rail.border;
  const w = inner / 120;
  return { x: L.rail.x + L.rail.border + n * w, y: railTop + L.rail.border, w, h: L.rail.h - 2 * L.rail.border };
};
// a caixa de tudo o que o ecra desenha abaixo do titulo (para o check-captions): o fundo do bloco de baixo
export const NIGHTS_BOTTOM = L.blockTop.nothing + BLOCK_H;
// v17 (E9): a geometria do S25 (E8_LAYOUT, E8_WIN_BOTTOM) saiu com o S25.

// v17 (E7 + S1): AS PRIMEIRAS NOITES EM GRANDE E EM MEDIO, o contador e o rotulo do "?".
//   - counter: "Played N times" em cima, ao centro (y 104, 72 px); quando as noites voam para a barra sobe e encolhe (y 92, 54 px, creme
//     apagado) e fica por cima do titulo das barras (y 176) ate ao fim do S22 (S1);
//   - label: "Each time, the fire starts at a random ?" por baixo do contador (y 196; v18: 56 px), com o "?" desenhado como no jogo (um disco
//     dourado de 62 px, contorno castanho, "?" escuro); acaba em y ~260, antes dos nomes dos mapas (y 306) e dos blocos (y 272);
//   - big: os dois mapas da 1.a noite (520 px: um quadrado = 16.25 px), o do perito a esquerda (centro x 650) e o de "Doing nothing" a
//     direita (centro x 1270), de y 372 a 892 (o fundo do bloco de baixo, como no v16); os nomes por cima, centrados (y 306, 52 px);
//   - medium: a 2.a noite (300 px), com o mesmo centro e o mesmo topo (os nomes nao mexem).
export const NIGHTS_V17 = {
  counter: { top: 104, fontSize: 72, topSmall: 92, fontSizeSmall: 54 },
  // v18 (N2, novo-telemovel-sem-som): 50 -> 56 px (11.4 px a 390) e o disco na mesma proporcao (56 -> 62 px); a caixa acaba em y ~260 (<= 262;
  // os blocos comecam em y 272) e mede ~1050 px de largura. A grelha e o contador nao mexem.
  label: { top: 196, fontSize: 56, disc: 62, discBorder: 5.5, gap: 16 },
  big: { size: 520, top: 372, cx: { expert: 650, nothing: 1270 } },
  medium: { size: 300 },
  names: { fontSize: 52, dy: -66 },
} as const;
const V = NIGHTS_V17;
export const bigRectOf = (plan: "expert" | "nothing") => ({ x: V.big.cx[plan] - V.big.size / 2, y: V.big.top, w: V.big.size, h: V.big.size });
export const mediumRectOf = (plan: "expert" | "nothing") => ({ x: V.big.cx[plan] - V.medium.size / 2, y: V.big.top, w: V.medium.size, h: V.medium.size });
// a caixa do rotulo (para o check-captions): largura medida na Fredoka 600 (0.457 em por letra, como CHAR_W do check-captions) + o disco
export const LABEL_BOX = (() => {
  const w = 38 * 0.457 * V.label.fontSize + V.label.gap + V.label.disc;
  return { x0: 960 - w / 2, x1: 960 + w / 2, y0: V.label.top, y1: V.label.top + Math.max(V.label.fontSize * 1.15, V.label.disc) };
})();
// v18 (E5): a curva do DESDOBRAR da ponte (src/scenes/Nights.tsx, MORPH_EASE): uma Bezier cubica ease-in-out (arranca e para devagar), com a
// parte rapida mais cedo, enquanto o mapa ainda e grande. Aqui para o scripts/check-captions.mjs medir a escala por fotograma.
export const MORPH_BEZIER = [0.3, 0, 0.45, 1] as const;
