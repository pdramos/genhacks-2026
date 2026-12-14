// "Esticar" um quadrado plano (o mapa oficial, desenhado em SVG) para quatro pontos do ecra
// (os cantos do mapa 3D, vistos de cima pela camara do jogo). E o que permite a dissolucao
// alinhada: o mapa oficial nasce exatamente por cima do mapa 3D e depois assenta no seu lugar.
// Devolve um "matrix3d" do CSS para um elemento de size x size px com transform-origin 0 0.
// Cantos por ordem: noroeste, nordeste, sudeste, sudoeste (o norte em cima).
export type Quad = [[number, number], [number, number], [number, number], [number, number]];

export function squareToQuad(size: number, q: Quad): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  let a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number;
  if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) {
    // paralelogramo (afim)
    a = x1 - x0; b = x3 - x0; c = x0;
    d = y1 - y0; e = y3 - y0; f = y0;
    g = 0; h = 0;
  } else {
    const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
    const den = dx1 * dy2 - dx2 * dy1;
    g = (sx * dy2 - dx2 * sy) / den;
    h = (dx1 * sy - sx * dy1) / den;
    a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; c = x0;
    d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0;
  }
  const s = size;
  // x' = (a u + b v + c) / (g u + h v + 1), com u = x/s, v = y/s
  const m = [a / s, d / s, 0, g / s, b / s, e / s, 0, h / s, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(8)).join(",")})`;
}

// Um quadrado (retangulo) no ecra como Quad.
export const rectQuad = (x: number, y: number, w: number, h: number): Quad => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

export const lerpQuad = (a: Quad, b: Quad, p: number): Quad =>
  a.map((pt, i) => [pt[0] + (b[i][0] - pt[0]) * p, pt[1] + (b[i][1] - pt[1]) * p]) as Quad;
