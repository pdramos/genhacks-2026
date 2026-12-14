// As ETIQUETAS DE HONESTIDADE: dizem ao jurado o que esta a ver ("Game footage", "Dramatization",
// a velocidade). Pilula escura, letra creme de 44 px (cerca de 9 px num telemovel de 390 px),
// normalmente 1 ou 2 linhas (v6: 3 no S07, a regra da lei em metros) e no maximo ~1150 px de largura.
// Ficam no canto de cima a esquerda; quando a legenda vai em cima, a etiqueta passa para o canto de baixo a esquerda.
import React from "react";
import { COLORS, FONT, labelBgWith } from "../theme";

// v15 (S2): "bottom-center" = centrada na largura toda, no sitio da legenda (so no triptico, quando a legenda 18 ja saiu: o "2.5x speed"
// le-se como dos tres paineis, e nao como o subtitulo do painel "Doing nothing").
export type LabelCorner = "top-left" | "bottom-left" | "bottom-center";
// a etiqueta em baixo ao centro fica a meio da faixa da legenda de uma linha (src/components/Captions.tsx: bottom 52, ~94 px de altura)
export const LABEL_BOTTOM_CENTER = 64;

// v15 (N2): lineOpacity = a opacidade de cada linha (por omissao 1). A caixa tem sempre o tamanho de todas as linhas (nao salta quando
// uma linha aparece mais tarde: o S07).
// v16 (N3): dot = a cor de um ponto redondo antes do nome do plano, na 1.a linha (depois do ultimo " · "): o mesmo ponto amarelo /
// verde dos titulos do triptico (src/scenes/Triptych.tsx), para o jurado ligar "Your plan" e "Expert plan" as cores do S18.
// v20 (N1): bgOpacity = a fracao (0 a 1) da opacidade do fundo da caixa (por omissao 1: a de sempre). O texto e o sitio nao mudam.
export const Label: React.FC<{ lines: string[]; corner?: LabelCorner; top?: number; lineOpacity?: number[]; dot?: string; bgOpacity?: number }> = ({
  lines,
  corner = "top-left",
  top = 36,
  lineOpacity,
  dot,
  bgOpacity = 1,
}) => (
  <div
    style={{
      position: "absolute",
      ...(corner === "bottom-center" ? { left: 0, right: 0, marginLeft: "auto", marginRight: "auto", width: "fit-content" } : { left: 40 }),
      ...(corner === "top-left" ? { top } : corner === "bottom-center" ? { bottom: LABEL_BOTTOM_CENTER } : { bottom: 36 }),
      maxWidth: 1160,
      padding: "8px 24px 11px",
      borderRadius: 22,
      backgroundColor: labelBgWith(bgOpacity),
      color: COLORS.cream,
      fontFamily: FONT,
      fontWeight: 600,
      fontSize: 44,
      lineHeight: 1.12,
      whiteSpace: "nowrap",
    }}
  >
    {lines.map((l, i) => (
      <div key={l} style={{ opacity: lineOpacity?.[i] ?? 1 }}>
        {i === 0 && dot ? <DotLine text={l} color={dot} /> : l}
      </div>
    ))}
  </div>
);

// "Game footage · Your plan" -> "Game footage · " + ponto + "Your plan" (o ponto tem 22 px: 26 px nos titulos de 52 px, a mesma proporcao)
const DotLine: React.FC<{ text: string; color: string }> = ({ text, color }) => {
  const cut = text.lastIndexOf(" · ");
  const head = cut >= 0 ? text.slice(0, cut + 3) : "";
  const tail = cut >= 0 ? text.slice(cut + 3) : text;
  return (
    <>
      {head}
      <span style={{ display: "inline-block", width: 22, height: 22, borderRadius: 11, backgroundColor: color, marginRight: 12, verticalAlign: "-1px" }} />
      {tail}
    </>
  );
};
