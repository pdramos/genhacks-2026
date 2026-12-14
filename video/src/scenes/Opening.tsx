// Os desenhos por cima dos planos do inicio:
//   S03: o titulo "Same Night" entra no ceu quando a voz diz "game";
//   S04: as fontes dos dados reais, por baixo da etiqueta (o vento e a aldeia; v12, S3: sem siglas).
import React from "react";
import { Easing, interpolate } from "remotion";
import { CUE } from "../narration";
import { COLORS, FONT } from "../theme";
import { clamp, cueIn, useShotTime } from "./shotClock";

export const S03Title: React.FC = () => {
  const t = useShotTime();
  const at = cueIn(CUE.game, "S03") - 0.1;
  const p = interpolate(t, [at, at + 0.7], [0, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 190,
        textAlign: "center",
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: 180,
        lineHeight: 1,
        color: COLORS.cream,
        textShadow: `0 9px 0 ${COLORS.brown}, 0 18px 50px rgba(0,0,0,0.45)`,
        opacity: p,
        translate: `0px ${(1 - p) * 24}px`,
      }}
    >
      Same Night
    </div>
  );
};

// v15 (S1): a largura de uma linha de texto (o mesmo tipo da pilula), medida com o canvas do proprio browser do render. A fonte ja esta
// carregada quando o Remotion desenha os fotogramas (loadFont em src/theme.ts espera por ela), por isso a medida e a do texto que se ve.
let measureCtx: CanvasRenderingContext2D | null = null;
const textWidth = (text: string, size: number, weight: number) => {
  if (typeof document === "undefined") return text.length * size * 0.5;
  measureCtx ??= document.createElement("canvas").getContext("2d");
  if (!measureCtx) return text.length * size * 0.5;
  measureCtx.font = `${weight} ${size}px ${FONT}`;
  return Math.ceil(measureCtx.measureText(text).width) + 2; // + 2 px de folga (o arredondamento do texto no ecra)
};

// v15 (S1, novo-tipografo): UMA SO PILULA. No v14 o rotulo "Wind: real 2018 weather data" so ficava opaco ~1.3 s (com uma legenda de 2
// linhas e a voz ao mesmo tempo) e saia em "and", quando entrava a pilula da aldeia: quase ninguem o lia, e e a prova escrita de "That
// night's real wind". Agora a linha do vento fica de +0.3 s ate ao fim da etiqueta (5.5 s) e as duas linhas da aldeia entram POR BAIXO em
// "and": a caixa cresce para baixo (e para a largura da linha mais comprida) em 0.35 s, com as linhas a aparecer, sem saltar. O texto, o
// tamanho e os tempos das linhas da aldeia nao mudam.
// Folga a manga do vento (que passa perto: x ~660-1000, y ~180-320 no inicio do S04) e ao quartel: a caixa de 3 linhas vai de x 40 a ~664
// e de y 112 a ~271, e so cresce depois de "and" (k >= 58); quando chega a largura toda (~0.35 s depois) a manga ja esta a direita de x ~684.
// O padding dos lados passou de 22 para 16 px para a folga ficar >= 16 px em todos os fotogramas (medido no fotograma do render, com a manga
// encontrada pelos pixeis vermelhos: review-v15/CORRECOES.md, S1). O quartel fica longe (abaixo de y ~380).
// v16 (N1, novo-tipografo): o texto das 3 linhas comeca em x = 64, alinhado com "Game footage" da etiqueta de cima (x 40 + 24 px de padding:
// src/components/Label.tsx): o padding da esquerda passa de 16 para 24 px e o da direita de 16 para 12 px. A caixa cresce 4 px para a direita;
// a folga a manga, medida fotograma a fotograma no render, continua >= 16 px (review-v16/CORRECOES.md, N1). O peso 500 e a letra de 40 px ficam.
const SRC = { left: 40, top: 112, size: 40, weight: 500, lineH: 48, padTop: 6, padBottom: 9, padLeft: 24, padRight: 12, grow: 0.35 };
const WIND = "Wind: real 2018 weather data";
// v5: o quartel aparece como parte da aldeia real, mas e um substituto do jogo (docs/devpost.md: Malveira nao tem quartel). v12 (S3): "added
// for the game" (era "a game stand-in", ambiguo para um nativo). v14 (N1): o nome da aldeia real ("Malveira da Serra: real map data"). Sem
// "Sintra" ao lado (a aldeia e do concelho de Cascais).
const VILLAGE = ["Malveira da Serra: real map data", "Fire station: added for the game"];
export const S04Sources: React.FC = () => {
  const t = useShotTime();
  const and = cueIn(CUE.and, "S04");
  const from = 0.3, to = 5.5;
  const o = Math.min(interpolate(t, [from, from + 0.25], [0, 1], clamp), interpolate(t, [to - 0.25, to], [1, 0], clamp));
  if (o <= 0) return null;
  // g: a caixa a crescer (0 = so o vento; 1 = as tres linhas); v: as linhas da aldeia a aparecer (comecam um pouco depois de a caixa abrir)
  const g = interpolate(t, [and, and + SRC.grow], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const v = interpolate(t, [and + 0.1, and + SRC.grow + 0.05], [0, 1], clamp);
  const wWind = textWidth(WIND, SRC.size, SRC.weight);
  const wAll = Math.max(wWind, ...VILLAGE.map((l) => textWidth(l, SRC.size, SRC.weight)));
  const width = SRC.padLeft + SRC.padRight + wWind + (wAll - wWind) * g;
  const height = SRC.padTop + SRC.padBottom + SRC.lineH * (1 + 2 * g);
  const line: React.CSSProperties = { height: SRC.lineH, lineHeight: `${SRC.lineH}px`, whiteSpace: "nowrap" };
  // v12 (S3): sem siglas (ERA5, Copernicus DEM: um jurado nao as conhece; ficam nos creditos do cartao final e na descricao)
  return (
    <div
      style={{
        position: "absolute",
        left: SRC.left,
        top: SRC.top,
        width,
        height,
        boxSizing: "border-box",
        padding: `${SRC.padTop}px ${SRC.padRight}px ${SRC.padBottom}px ${SRC.padLeft}px`,
        borderRadius: 20,
        overflow: "hidden",
        backgroundColor: "rgba(22, 15, 10, 0.72)",
        color: COLORS.cream,
        fontFamily: FONT,
        fontWeight: SRC.weight,
        fontSize: SRC.size,
        opacity: o,
      }}
    >
      <div style={line}>{WIND}</div>
      {VILLAGE.map((l) => (
        <div key={l} style={{ ...line, opacity: v }}>
          {l}
        </div>
      ))}
    </div>
  );
};
