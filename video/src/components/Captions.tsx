// As legendas (as frases do SCRIPT.md), sempre com o texto completo. Letra grande, fundo escuro, no maximo 2 linhas.
// Lidas num telemovel com 320 px de largura: 60 px aqui ficam com cerca de 10 px la.
// Os tempos saem das frases (src/timeline.ts CARDS): quando a voz mudar, as legendas seguem-na.
import React from "react";
import { interpolate, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { CARDS, GAP_FRAMES, type Card } from "../timeline";
import { COLORS, FONT } from "../theme";

const FADE = 4; // fotogramas para aparecer e desaparecer (so quando nao ha outro cartao colado)
// endcard = a legenda 29 dentro do cartao final, logo por baixo do titulo (v11, E3: onde estava o subtitulo; era y 318), com o
// sufixo "  Link in the description" (v12, N4; era " · link in the description") na MESMA linha (laranja, 44 px / 700): e a unica linha de chamada do cartao
export const CAPTION = { fontSize: 60, lineHeight: 1.16, maxWidth: 1440, bottom: 52, top: 40, underHud: 150, endcard: 214, endcardMaxWidth: 1800 };
export const SUFFIX_STYLE = { fontSize: 44, fontWeight: 700, color: "#ffb05a" } as const;

const topOf = (pos: Card["pos"]) => (pos === "under-hud" ? CAPTION.underHud : pos === "endcard" ? CAPTION.endcard : CAPTION.top);

const CaptionCard: React.FC<{ card: Card; frames: number; fadeIn: boolean; fadeOut: boolean; suffix?: string | null }> = ({ card, frames, fadeIn, fadeOut, suffix }) => {
  const frame = useCurrentFrame();
  const pos = card.pos ?? "bottom";
  // O texto inteiro desde o primeiro fotograma; "\n" = quebra de linha escolhida a mao.
  const lines = card.text.split("\n");
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        ...(pos === "bottom" ? { bottom: CAPTION.bottom } : { top: topOf(pos) }),
        opacity: Math.min(
          fadeIn ? interpolate(frame, [0, FADE], [0, 1], { extrapolateRight: "clamp" }) : 1,
          fadeOut ? interpolate(frame, [frames - FADE, frames], [1, 0], { extrapolateLeft: "clamp" }) : 1,
        ),
      }}
    >
      <div
        style={{
          maxWidth: pos === "endcard" ? CAPTION.endcardMaxWidth : CAPTION.maxWidth,
          padding: "10px 34px 14px",
          borderRadius: 22,
          backgroundColor: COLORS.captionBg,
          color: COLORS.cream,
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: CAPTION.fontSize,
          lineHeight: CAPTION.lineHeight,
          textAlign: "center",
          textWrap: "balance",
        }}
      >
        {lines.map((l, i) => (
          <div key={i} style={{ whiteSpace: lines.length > 1 || (pos === "endcard" && suffix) ? "nowrap" : undefined }}>
            {l}
            {/* v11 (E3): no cartao final, "  Link in the description" (v12, N4) na mesma linha (nao faz parte da legenda nem do SRT) */}
            {/* v12 (N4): white-space pre: os dois espacos de "  Link in the description" nao se juntam num so */}
            {pos === "endcard" && suffix && i === lines.length - 1 ? <span style={{ ...SUFFIX_STYLE, whiteSpace: "pre" }}>{suffix}</span> : null}
          </div>
        ))}
      </div>
    </div>
  );
};

// A faixa das legendas do filme inteiro. endcardSuffix = o sufixo da legenda 29 no cartao final (null com o playLink).
export const Captions: React.FC<{ endcardSuffix?: string | null }> = ({ endcardSuffix = null }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {CARDS.map((card, i) => {
        const from = Math.round(card.from * fps);
        const to = Math.round(card.to * fps);
        const prev = CARDS[i - 1];
        const next = CARDS[i + 1];
        // Dois cartoes colados no mesmo sitio: troca seca, sem piscar. v10 (N3): fora dos cortes ha 2 fotogramas vazios entre
        // eles (GAP_FRAMES, src/timeline.ts): a troca continua seca (sai e entra sem fade), so com o intervalo de broadcast.
        const chained = (a: Card, b: Card) => {
          const gap = Math.round(b.from * fps) - Math.round(a.to * fps);
          return gap >= 0 && gap <= GAP_FRAMES && (a.pos ?? "bottom") === (b.pos ?? "bottom");
        };
        const fadeIn = !(prev && chained(prev, card));
        const fadeOut = !(next && chained(card, next));
        return (
          <Sequence key={`${card.line}-${i}`} name={`Legenda ${card.line}: ${card.text.slice(0, 28)}`} from={from} durationInFrames={to - from} layout="absolute-fill">
            <CaptionCard card={card} frames={to - from} fadeIn={fadeIn && from > 0} fadeOut={fadeOut} suffix={endcardSuffix} />
          </Sequence>
        );
      })}
    </>
  );
};
