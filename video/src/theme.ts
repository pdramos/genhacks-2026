// Cores e letra do video. Sao as mesmas do jogo (cartoes cor de creme, castanho escuro, laranja).
import { loadFont } from "@remotion/google-fonts/Fredoka";

// Fredoka: a mesma letra do jogo (SIL Open Font License).
export const { fontFamily: FONT } = loadFont("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

// Letra de "terminal" para a saida real dos comandos (fontes do sistema, nada descarregado).
export const MONO = "Consolas, 'Cascadia Mono', 'Courier New', monospace";

export const COLORS = {
  night: "#15110e", // fundo escuro dos cartoes do video
  cream: "#fff4dc", // texto claro
  creamMuted: "#cbbba3", // texto secundario
  brown: "#3b2a1f", // bordas dos cartoes do jogo
  orange: "#f28c28", // destaque (como os botoes do jogo)
  fireRed: "#d9482b", // area ardida oficial
  fireOrange: "#f6a031", // area ardida pelo nosso fogo
  forest: "#2c3a28", // quadrado que nao ardeu
  captionBg: "rgba(22, 15, 10, 0.86)", // fundo das legendas
  labelBg: "rgba(22, 15, 10, 0.82)", // fundo das etiquetas de honestidade ("Game footage"...) (v20: labelBgWith, abaixo, tem de ficar igual)
  // As cores das tres barras do cartao do jogo (medidas no still S06.png):
  yourPlan: "#ffc531", // amarelo: o teu plano
  nothing: "#e8452c", // vermelho: nao fazer nada (o --red do jogo)
  expert: "#3fa34d", // verde: o plano do perito (o --green do jogo)
  grey: "#a79c8c", // o circulo de referencia (a "batota" honesta: so serve de escala)
};

// v20 (N1): o fundo das etiquetas com uma fracao k (0 a 1) da opacidade de sempre (k = 1: COLORS.labelBg, igual). So o S22 o usa: a caixa
// fica transparente quando a malha da ponte aparece (src/SameNight.tsx, LABELS.S22.clearBg).
export const labelBgWith = (k: number) => (k >= 1 ? COLORS.labelBg : `rgba(22, 15, 10, ${(0.82 * Math.max(0, k)).toFixed(4)})`);
