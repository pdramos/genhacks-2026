// S18 + S19: "Same night, three plans" como regra visual.
// Tres gravacoes com a MESMA camara (os mesmos keyframes e a mesma deriva), cada uma alinhada pelo
// seu primeiro passo do fogo, a 2.5x. De cada uma mostra-se o terco do meio (x 640-1280 a 1080p),
// sem zoom: Doing nothing | Your plan | Expert plan. Os numeros sao os dos cartoes do jogo.
// S19: a coluna do perito alarga ate ao ecra inteiro (revela-se o resto da MESMA imagem).
import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { placeClipWith } from "../cinemaShots";
import { CinemaClip } from "../components/CinemaClip";
import overlays from "../data/overlays.json";
import { CUE } from "../narration";
import { COLORS, FONT } from "../theme";
import { DISSOLVE_AFTER, framesOf, TRIPTYCH_SCORES } from "../timeline";
import { clamp, cueIn, useShotTime } from "./shotClock";

// v13 (E5): o k das tres tomas no corte do S18. O S18 e o S19 usam a MESMA toma (o S19 continua do fotograma em que o S18 acabou); com os
// respiros E5 o S18 cresce e, numa voz rapida (a regra de leitura E5 inteira), o S18 + o S19 podiam passar o fim da toma (main + post). Nesse
// caso as tres tomas comecam mais cedo, dentro do handle de antes (1 s), como os outros planos (placeClipWith). A 2.1 palavras/s fica 0.
// O som do jogo do triptico (src/SameNight.tsx) usa o mesmo k.
const EXPERT = (overlays as unknown as { clips: Record<string, { pre: number; main: number; post: number }> }).clips["S18-expert-plan"];
export const TRIPTYCH_K = placeClipWith(EXPERT, { frames: framesOf("S18") + framesOf("S19"), tail: (DISSOLVE_AFTER.S19 ?? 0) / 2 }).kCut;

const COLS = [
  { file: "S18-doing-nothing", name: "Doing nothing", color: COLORS.nothing, score: "100/194", note: "fire station lost" },
  { file: "S18-your-plan", name: "Your plan", color: COLORS.yourPlan, score: "181/194", note: null },
  { file: "S18-expert-plan", name: "Expert plan", color: COLORS.expert, score: "194/194", note: null },
];
const W = 640; // largura de cada coluna (um terco de 1920)
// v9 (R6): as tres caixas entram uma a uma (TRIPTYCH_SCORES em src/timeline.ts, lido tambem pelo score.mjs).
const { step: SCORE_STEP, in: SCORE_IN } = TRIPTYCH_SCORES;

const Header: React.FC<{ name: string; color: string; cx: number; sub?: string | null; opacity?: number }> = ({ name, color, cx, sub, opacity = 1 }) => (
  <div style={{ position: "absolute", left: cx - 320, width: 640, top: 22, display: "flex", flexDirection: "column", alignItems: "center", opacity }}>
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "4px 24px 8px",
        borderRadius: 22,
        backgroundColor: "rgba(22, 15, 10, 0.82)",
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: 52,
        color: COLORS.cream,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: color }} />
      {name}
    </div>
    {sub ? (
      <div style={{ marginTop: 8, padding: "3px 16px 6px", borderRadius: 16, backgroundColor: "rgba(22, 15, 10, 0.78)", fontFamily: FONT, fontWeight: 500, fontSize: 34, color: COLORS.cream, whiteSpace: "nowrap" }}>
        {sub}
      </div>
    ) : null}
  </div>
);

// O numero e o resultado FINAL da noite (o cartao do jogo de manha), nao um contador ao vivo. v11 (E4, o estudante: "cada numero
// tem de se perceber pelo rotulo"): cada caixa diz o que conta e em que ("houses saved", de 194); sai "by morning".
// v9 (R6): "pop" = 0..1 da entrada da caixa no S18 (um scale ligeiro 0.92 -> 1, a partir do centro da caixa); "drift" = os
// px que a caixa desce ao sair no S19 (como antes: (1 - opacidade) x 14 px).
const ScoreBox: React.FC<{ cx: number; color: string; score: string; note: string | null; opacity: number; pop?: number; drift?: number }> = ({ cx, color, score, note, opacity, pop = 1, drift = 0 }) => (
  <div style={{ position: "absolute", left: cx - 300, width: 600, top: 570, display: "flex", justifyContent: "center", opacity, scale: String(0.92 + 0.08 * pop), transformOrigin: "300px 120px", translate: `0px ${drift}px` }}>
    <div style={{ padding: "6px 30px 12px", borderRadius: 24, backgroundColor: "rgba(22, 15, 10, 0.9)", border: `4px solid ${color}`, textAlign: "center", fontFamily: FONT, color: COLORS.cream }}>
      <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1 }}>{score}</div>
      <div style={{ fontSize: 40, fontWeight: 600, color: COLORS.cream }}>houses saved</div>
      {note ? <div style={{ fontSize: 40, fontWeight: 700, color: "#ff7a5c" }}>{note}</div> : null}
    </div>
  </div>
);

// Uma coluna: a gravacao inteira deslocada para o terco do meio cair em [left, left + width].
const Column: React.FC<{ file: string; left: number; width: number; srcLeft: number; fromK?: number }> = ({ file, left, width, srcLeft, fromK = 0 }) => (
  <div style={{ position: "absolute", left, top: 0, width, height: 1080, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: -srcLeft, top: 0, width: 1920, height: 1080 }}>
      <CinemaClip file={file} fromK={fromK} />
    </div>
  </div>
);

export const S18Triptych: React.FC = () => {
  const t = useShotTime();
  // os numeros entram quando a voz acaba "Same night, three plans" (e leem-se no silencio que se segue). v11 (E4): o S18 fica o
  // tempo da regra de leitura (os nomes e as tres caixas: ~7.5 s), dentro das tomas regravadas com handles maiores (v11)
  // v9 (R6): uma caixa de cada vez, pela ordem da historia (sem plano, o teu plano, o perito: o climax), a 0.25 s umas das
  // outras; cada uma entra em 0.25 s (ease-out). As tres notas do score.mjs caem nas mesmas entradas (SCORE_STEP).
  const at = cueIn(CUE.scores18, "S18");
  const pops = COLS.map((_, i) => interpolate(t, [at + i * SCORE_STEP, at + i * SCORE_STEP + SCORE_IN], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) }));
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {COLS.map((c, i) => (
        <Column key={c.file} file={c.file} left={i * W} width={W} srcLeft={640} fromK={TRIPTYCH_K} />
      ))}
      {/* divisorias finas entre as colunas */}
      <div style={{ position: "absolute", left: W - 3, top: 0, width: 6, height: 1080, backgroundColor: COLORS.night }} />
      <div style={{ position: "absolute", left: 2 * W - 3, top: 0, width: 6, height: 1080, backgroundColor: COLORS.night }} />
      {COLS.map((c, i) => (
        <Header key={c.name} name={c.name} color={c.color} cx={i * W + W / 2} />
      ))}
      {COLS.map((c, i) => (
        <ScoreBox key={c.score} cx={i * W + W / 2} color={c.color} score={c.score} note={c.note} opacity={pops[i]} pop={pops[i]} />
      ))}
    </AbsoluteFill>
  );
};

// S19: continua a gravacao do perito (do fotograma em que o S18 acabou: framesOf("S18"); v3 = 148).
// Por baixo esta SEMPRE a toma completa do perito em 16:9 (a 1:1, sem zoom): so o recorte se abre,
// de "terco do meio a direita" para o quadro inteiro. As colunas "Doing nothing" e "Your plan" ficam
// montadas por cima e saem pela esquerda, coladas a janela do perito (no v2 saltavam logo 1280 px
// e destapavam preto). A janela do perito comeca no terco do meio da toma (como no S18) e desliza.
export const S19ExpertWidens: React.FC = () => {
  const t = useShotTime();
  const k0 = TRIPTYCH_K + framesOf("S18"); // a mesma toma, sem salto
  const p = interpolate(t, [0, 1.2], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const left = 2 * W * (1 - p); // a margem esquerda da janela do perito: 1280 -> 0
  const shift = -2 * W * p; // as outras colunas saem pela esquerda
  const out = interpolate(t, [0, 0.3], [1, 0], clamp);
  // a toma do perito, deslocada para o terco do meio cair na coluna da direita no inicio (srcLeft 640 -> 0)
  const srcShift = 640 * (1 - p);
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <AbsoluteFill style={{ clipPath: `inset(0 0 0 ${left}px)` }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, translate: `${srcShift}px 0px` }}>
          <CinemaClip file={COLS[2].file} fromK={k0} />
        </div>
      </AbsoluteFill>
      {p < 1 ? (
        <>
          <Column file={COLS[0].file} left={shift + 0} width={W} srcLeft={640} fromK={k0} />
          <Column file={COLS[1].file} left={shift + W} width={W} srcLeft={640} fromK={k0} />
          <div style={{ position: "absolute", left: left - 3, top: 0, width: 6, height: 1080, backgroundColor: COLORS.night }} />
        </>
      ) : null}
      <Header name={COLS[0].name} color={COLS[0].color} cx={shift + W / 2} opacity={out} />
      <Header name={COLS[1].name} color={COLS[1].color} cx={shift + W + W / 2} opacity={out} />
      <Header name={COLS[2].name} color={COLS[2].color} cx={left + (1920 - left) / 2} />
      {COLS.map((c, i) => (
        <ScoreBox key={c.score} cx={i < 2 ? shift + i * W + W / 2 : left + (1920 - left) / 2} color={c.color} score={c.score} note={c.note} opacity={out} drift={(1 - out) * 14} />
      ))}
    </AbsoluteFill>
  );
};
