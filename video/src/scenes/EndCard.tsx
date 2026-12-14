// O cartao final (S28): entra na metade de cima um pouco antes de a voz dizer "Play the same night",
// com uma sombra escura so por tras do texto (a aldeia, de dia e intacta, continua a ver-se a mexer).
// v11 (E3, decisao do estudante: "muito texto desnecessario"): fica SO
//   - o titulo "Same Night";
//   - UMA linha de chamada: a legenda 29 ("Play the same night, free, in your browser.") + " · link in the description" na MESMA
//     linha (src/components/Captions.tsx, pos "endcard"; a legenda continua igual ao SCRIPT.md);
//   - os creditos dos dados numa linha pequena e discreta (creamMuted);
//   - "Game footage" em baixo a esquerda (src/SameNight.tsx).
// Sairam (para a descricao do YouTube, video/README.md): o subtitulo "One real wildfire, three plans", a linha laranja "On a
// computer · English for now, Portuguese next", a mensagem do publico em 2 linhas e a ranhura da playtestLine (R7 do v9). Nao se
// volta a por mais texto no cartao final.
// O link do jogo tem o utilizador do GitHub: so entra no video com a aprovacao do estudante (prop "playLink" em src/Root.tsx;
// null = "link in the description"). Com o link, ele vai para uma 2.a linha curta por baixo da chamada (nao cabe na mesma).
import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CAPTION } from "../components/Captions";
import { CUE, ENDCARD_LEAD } from "../narration";
import { COLORS, FONT } from "../theme";
import { clamp, cueIn, useShotTime } from "./shotClock";

// Os creditos numa so linha (medidos com a Fredoka 600: <= 1728 px, a zona segura de 90%; no v10, a 34 px, mediam 1750 px)
export const CREDITS = "Data: © OpenStreetMap contributors · Copernicus DEM · ERA5 via Open-Meteo (CC BY 4.0) · burn maps: ICNF, EFFIS";
export const CREDITS_FS = 31;
const CREDITS_LH = 1.25;
// a caixa da legenda 29 (Captions.tsx): do topo (CAPTION.endcard) ate ao fim (padding 10 + 60 x 1.16 + padding 14)
const CALL_BOTTOM = CAPTION.endcard + 10 + CAPTION.fontSize * CAPTION.lineHeight + 14;
const LINK_FS = 44;
const CREDITS_GAP = 24; // os creditos ~24 px abaixo da linha de chamada
// O veu: o patamar (escuro) vai ate 4 px abaixo da ultima linha de texto (os creditos) e a passagem para a aldeia clara tem
// 200 px; o quartel (em baixo a direita) fica mais a vista do que no v10 e a etiqueta "Game footage" nao e tocada.
const VEIL = { top: 0.74, plateau: 0.72, pad: 4, fade: 200, maxEnd: 960 };

export const EndCard: React.FC<{ playLink: string | null }> = ({ playLink }) => {
  const t = useShotTime();
  const at = cueIn(CUE.play, "S28") - ENDCARD_LEAD;
  const p = interpolate(t, [at, at + 0.6], [0, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const later = interpolate(t, [at + 0.35, at + 0.8], [0, 1], clamp);
  if (p <= 0) return null;
  const shadow = "0 3px 14px rgba(0,0,0,0.75), 0 0 2px rgba(0,0,0,0.9)";
  const linkTop = CALL_BOTTOM + 10;
  const creditsTop = (playLink ? linkTop + LINK_FS * 1.2 : CALL_BOTTOM) + CREDITS_GAP;
  const textBottom = creditsTop + CREDITS_FS * CREDITS_LH;
  const plateau = textBottom + VEIL.pad;
  const end = Math.min(VEIL.maxEnd, plateau + VEIL.fade);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 1080 }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: end,
          background: `linear-gradient(180deg, rgba(14,10,8,${VEIL.top}) 0px, rgba(14,10,8,${VEIL.plateau}) ${plateau}px, rgba(14,10,8,0) ${end}px)`,
          opacity: p,
        }}
      />
      <div style={{ position: "absolute", left: 0, right: 0, top: 60, textAlign: "center", fontFamily: FONT, color: COLORS.cream, textShadow: shadow }}>
        <div style={{ fontSize: 140, fontWeight: 700, lineHeight: 1.02, opacity: p, translate: `0px ${(1 - p) * 16}px`, textShadow: `0 8px 0 ${COLORS.brown}, ${shadow}` }}>
          Same Night
        </div>
      </div>
      {/* aqui (y CAPTION.endcard) entra a linha de chamada: a legenda 29 + " · link in the description" (Captions.tsx) */}
      {playLink ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: linkTop, textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: LINK_FS, lineHeight: 1.2, color: "#ffb05a", textShadow: shadow, opacity: later }}>
          {playLink}
        </div>
      ) : null}
      <div style={{ position: "absolute", left: 0, right: 0, top: creditsTop, textAlign: "center", fontFamily: FONT, fontWeight: 600, fontSize: CREDITS_FS, lineHeight: CREDITS_LH, color: COLORS.creamMuted, textShadow: shadow, whiteSpace: "nowrap", opacity: later }}>
        {CREDITS}
      </div>
    </div>
  );
};

// O fim do filme: tudo (imagem, etiquetas e legendas) escurece em "fade" fotogramas e fica "black"
// fotogramas em preto parado. Vai por cima de todas as faixas (SameNight.tsx).
export const FadeToBlack: React.FC<{ fade: number; black: number }> = ({ fade, black }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const start = durationInFrames - black - fade;
  const o = interpolate(frame, [start, start + fade], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  return <div style={{ position: "absolute", inset: 0, backgroundColor: "black", opacity: o }} />;
};
