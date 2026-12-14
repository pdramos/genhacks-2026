// Os planos de cinema que precisam de mais do que o video: cliques, aneis, contornos e a cortina A/B.
// Posicoes: src/data/overlays.json (do sidecar de cada plano). Momentos: src/narration.ts (CUE).
// v4: tudo segue o fotograma do clip (useClipK), por isso continua certo quando o plano estica com a voz.
import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { CinemaClip } from "../components/CinemaClip";
import { GroundRing, MarkerRing, PressRing, TileOutline, TrackedClickRing } from "../components/Overlays";
import overlays from "../data/overlays.json";
import { CUE } from "../narration";
import { COLORS } from "../theme";
import { clamp, cueIn, ShotContext, shotSeconds, useShotTime } from "./shotClock";

type Pt = [number, number];
const O = overlays as unknown as {
  S09ClickTracks: { t: number; tile: number[]; track: { k: number; x: number; y: number }[] }[];
  S09Outline: { k: number; segs: Pt[][] }[];
  S10Click: { t: number; x: number; y: number };
  S13Strip: { k: number; segs: Pt[][] }[];
  S27StationRing: { k: number; pts: Pt[] }[];
  S17aRing: { k: number; pts: Pt[] }[];
  S17bRing: { k: number; pts: Pt[] }[];
  S17aMystery: Record<string, { k: number; x: number; y: number }[]>;
  S21Mystery: Record<string, { k: number; x: number; y: number }[]>;
  S08Mystery: Record<string, { k: number; x: number; y: number }[]>;
  S09Mystery: Record<string, { k: number; x: number; y: number }[]>;
};

// v5: os aneis dos "?" (S08, S09): traco de 7 px e raio de 54 px (mais do dobro do "?" do jogo, ~25 px) para se
// verem num telemovel de 390 px. Laranja tracejado = um "?". (Era Q_RING = { radius: 54, stroke: 7 }; v19: o S08 passou a S08_RING; v20: o S09
// a S09_RING, abaixo. Ja nenhum plano usa Q_RING.)
// v19 (S1): no plano largo do S08 (41-44.2 s) os aneis de Q_RING quase desapareciam a 390 px (um anel de ~22 px com um traco de ~1.4 px
// e um contorno de ~0.4 px), e o "?" do jogo (um disco amarelo de ~5 px a 390) e igual aos cadeados amarelos do Parque: o anel e o que
// distingue um "?". O S08 passa a ter o seu anel: raio 64 px, traco 11 px, contorno escuro de 3.25 px de cada lado a 0.72 de opacidade
// (a 390 px: um anel de ~26 px, traco ~2.2 px, contorno ~0.7 px) e, depois de assentar, fica a 0.92 (era 0.6). O tracejado continua
// proporcional ao traco (laranja tracejado = um "?"). Sem pulsos novos, sem preenchimento. O mesmo anel o plano todo: o "?" do jogo tem
// tamanho fixo no ecra (CSS), por isso o anel nao precisa de mudar com a camara. Guarda: no fim do S08 o anel de baixo (o "?" perto do
// quartel, y 784) acaba em y ~857, acima da legenda 8 (comeca em y ~865); scripts/check-captions.mjs (S08_RING_OUT) usa as mesmas medidas.
const S08_RING = { radius: 64, stroke: 11, casing: 3.25, casingColor: "rgba(20,12,6,0.72)", settleOpacity: 0.92 };
// v20 (N2, novo-colorista): o S09, logo a seguir ao S08 (corte 44.233 s), ficava com Q_RING (traco 7, contorno 1.75 px a 0.6): os seus aneis
// eram mais finos e palidos sobre o mesmo chao bege e a 390 px voltavam ao traco de ~1.4 px que o S1 corrigiu. Um so estilo de anel "?" no
// filme: o traco e o contorno do S08 (11 px; 3.25 px de cada lado a 0.72), com o raio de sempre do S09 (54: o plano e proximo). Sem pulso,
// sem preenchimento, opacidade 1 (o S09 nao usa settle). A guarda inside() passa a usar a BORDA DE FORA do anel (54 + 5.5 + 3.25 = 62.75 px):
// nenhum anel fica por baixo da legenda (em baixo, ate y ~860) nem a sair do quadro. Os dois aneis do v19 ("20,7" e "20,10") continuam; o
// "20,7" (a direita, a sair do quadro) desvanece 0.08 s mais cedo (48.55 s; era 48.63). scripts/check-captions.mjs usa as mesmas medidas.
const S09_RING = { radius: 54, stroke: 11, casing: 3.25, casingColor: "rgba(20,12,6,0.72)" };
const S09_RING_OUT = S09_RING.radius + S09_RING.stroke / 2 + S09_RING.casing;
// O "?" mais perto do quartel (o quadrado (19,15)): no S08 e ele que pulsa em "question mark".
const NEAR_STATION = "20,10";

// S08: "Each question mark": um anel em cada "?" do jogo, quando a voz diz "question mark" ou, se o "?" ainda nao
// esta no quadro, quando ele entra (a camara recua e abre). v5: mais grosso e maior (Q_RING), nao encolhe depois
// de assentar, e o "?" perto do quartel da UM pulso logo a seguir (o mais importante para a historia). v19 (S1): S08_RING.
const onScreen = (m: { x: number; y: number }) => m.x > 50 && m.x < 1870 && m.y > 60 && m.y < 1030;
export const S08Rings: React.FC = () => {
  const { kCut } = React.useContext(ShotContext);
  const cue = cueIn(CUE.question8, "S08");
  return (
    <>
      {Object.entries(O.S08Mystery).map(([key, track]) => {
        const first = track.find((m) => m.k >= Math.round(cue * 30) + kCut && onScreen(m));
        if (!first) return null;
        return (
          <MarkerRing
            key={key}
            track={track}
            fromSec={(first.k - kCut) / 30}
            durSec={0.6}
            radius={S08_RING.radius}
            stroke={S08_RING.stroke}
            casing={S08_RING.casing}
            casingColor={S08_RING.casingColor}
            settleOpacity={S08_RING.settleOpacity}
            settle
            settleScale={1}
            pulseAt={key === NEAR_STATION ? 0.35 : undefined}
          />
        );
      })}
    </>
  );
};

// S09 (v5): "between the question marks and the houses": um anel em cada "?" que se ve no quadro, preso ao mundo,
// de "question" ate "houses" (+0.3 s). Se o "?" estiver para sair do quadro (a camara anda para a direita), o anel
// desvanece antes; nunca fica por baixo da legenda (em baixo, ate y ~860).
export const S09QuestionRings: React.FC = () => {
  const { kCut } = React.useContext(ShotContext);
  const from = cueIn(CUE.question9, "S09") - 0.05;
  const to = cueIn(CUE.houses9, "S09") + 0.3;
  const R = S09_RING_OUT; // v20 (N2): a borda de fora (era Q_RING.radius)
  const inside = (m: { x: number; y: number }) => m.x > 60 + R && m.x < 1860 - R && m.y > 60 + R && m.y < 860 - R;
  return (
    <>
      {Object.entries(O.S09Mystery).map(([key, track]) => {
        const k0 = Math.round(from * 30) + kCut, k1 = Math.round(to * 30) + kCut;
        const seen = track.filter((m) => m.k >= k0 && m.k <= k1);
        if (!seen.length || !inside(seen[0])) return null;
        const out = seen.find((m) => !inside(m)); // sai do quadro (ou desce para a legenda) antes do fim?
        const end = out ? (out.k - kCut) / 30 - 0.05 : to;
        if (end - from < 0.5) return null;
        return (
          <MarkerRing
            key={key}
            track={track}
            fromSec={from}
            durSec={end - from}
            radius={S09_RING.radius}
            stroke={S09_RING.stroke}
            casing={S09_RING.casing}
            casingColor={S09_RING.casingColor}
          />
        );
      })}
    </>
  );
};

// S09: os seis cliques reais de "Clear brush": um anel preso ao quadrado clicado (1.5 s: ve-se o mato
// passar a limpo) e, no fim, o contorno tracejado dos 6 quadrados limpos (a linguagem do S13), que fica
// ate a dissolucao para o S10.
export const S09Clicks: React.FC = () => {
  const { kCut, frames } = React.useContext(ShotContext);
  const outlineFrom = 207; // k do clip (6.9 s): depois do ultimo clique
  const until = kCut + frames + 6; // ate ao meio da dissolucao de saida
  return (
    <>
      <S09QuestionRings />
      {O.S09ClickTracks.map((c) => (
        <TrackedClickRing key={c.t} track={c.track} atK={Math.round(c.t * 30)} />
      ))}
      <TileOutline track={O.S09Outline} fromK={outlineFrom} durSec={Math.max(1.3, (until - outlineFrom) / 30)} />
    </>
  );
};

// S10: o clique de rato real em "Start disaster" (instante e pixel do sidecar): o anel chega no clique,
// que e o ULTIMO fotograma do plano (o jogo tira o HUD logo a seguir).
export const S10Click: React.FC = () => <PressRing x={O.S10Click.x} y={O.S10Click.y} clickK={Math.round(O.S10Click.t * 30)} />;

// S13: contorno creme da faixa que o teu plano limpou, quando a voz diz "your plan".
// v14 (S2): fica ate ao corte do S14 menos 0.25 s (com a mesma saida de 0.25 s): no v13 durava 2.35 s fixos e o respiro novo do E5 mostrava
// ~1.7 s de imagem escura sem a marca do que se deve ver. A duracao vem da linha do tempo (segue os respiros elasticos a qualquer ritmo).
export const S13Strip: React.FC = () => {
  const from = cueIn(CUE.yourPlan, "S13") - 0.05;
  return <TileOutline track={O.S13Strip} fromSec={from} durSec={Math.max(2.35, shotSeconds("S13") - from - 0.25)} />;
};

// S17a: a mesma camara (motion control) sobre o teu plano (A) e o do perito (B).
// A cortina desce de norte para sul (como o vento) quando a voz diz "The expert".
// v4: a camara esta mais alta e o "?" mais abaixo no quadro: o anel fica todo abaixo da legenda de cima.
export const S17aCompare: React.FC<{ fromK: number }> = ({ fromK }) => {
  const t = useShotTime();
  const wipeFrom = cueIn(CUE.but17, "S17a") - 0.05;
  const p = interpolate(t, [wipeFrom, wipeFrom + 0.8], [0, 100], { ...clamp, easing: Easing.inOut(Easing.sin) });
  return (
    <AbsoluteFill>
      <CinemaClip file="S17a-a" fromK={fromK} />
      <AbsoluteFill style={{ clipPath: `inset(0 0 ${100 - p}% 0)` }}>
        <CinemaClip file="S17a-b" fromK={fromK} />
      </AbsoluteFill>
      {p > 0 && p < 100 ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: `calc(${p}% - 3px)`, height: 6, backgroundColor: COLORS.cream, boxShadow: "0 0 12px rgba(0,0,0,0.5)" }} />
      ) : null}
      <GroundRing track={O.S17aRing} fromSec={cueIn(CUE.sameCig, "S17a") - 0.05} stroke={6} />
      {/* "every question mark": os outros "?" que se veem neste quadro (o (20,5) em baixo a direita) */}
      <MarkerRing track={O.S17aMystery["20,5"]} fromSec={cueIn(CUE.every, "S17a")} durSec={1.0} radius={40} stroke={6} />
    </AbsoluteFill>
  );
};

// S17b: o mesmo anel (1 quadrado de raio, como no S17a), no chao; a beata do plano do perito aterra
// dentro dele. A camara esta alta e larga: o anel fica todo no quadro o plano inteiro.
export const S17bRing: React.FC = () => <GroundRing track={O.S17bRing} fromSec={0} stroke={6} />;

// S21: v16 (E7) os seis aneis nos "?" e a etiqueta "Each time, the fire starts at a random ?" (v11-v15) SAIRAM: o S21 fica so com a
// pergunta ("Was that the plan, or just luck?") e corta para as 120 noites com "So we played" (src/scenes/Nights.tsx), onde cada noite
// mostra o cigarro a cair noutro sitio (o ponto claro) e o fogo a espalhar-se.

// S27: "Even the fire station was lost": o anel tracejado laranja ("olha aqui") a volta do quartel,
// que agora fica carbonizado no proprio jogo (v4). Traco de 7 px (legivel a 390 px).
export const S27StationRing: React.FC = () => <GroundRing track={O.S27StationRing} fromSec={cueIn(CUE.even, "S27") - 0.05} stroke={7} />;
