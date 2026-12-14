// A PROVA, desenhada em codigo a partir de src/data/proof.json (dados reais, os mesmos de npm run validate):
// o que ardeu de verdade (mapa oficial do ICNF) e o nosso fogo com o vento real dessa noite, sem jogador
// (cada quadrado laranja ardeu em pelo menos metade das corridas; docs/validation.md).
// v11 (E4, decisao do estudante: MENOS NUMEROS): nenhum numero no ecra. Os numeros da prova (0.65, 0.47, 0.68, 0.78,
// "1,000 runs") ficam so na pagina do Devpost, onde ja estao.
//   S05  (frase 5; v12, S1): SO o mapa oficial, a nascer EM CIMA da vista de cima do 3D (alinhado pelos cantos do mapa que o motor
//        exportou) e a assentar ao centro, com o titulo "What really burned" e um push lento. Sairam o 2.o mapa ("Our fire, real
//        wind"), a bussola e a linha creme.
//   S23b (frases 22-24; v12, M1): UMA marca para cada fogo, do principio ao fim. O real (o mapa oficial) e um PREENCHIMENTO vermelho
//        (o mesmo vermelho do S05), sempre por baixo, que nunca muda de cor; o nosso fogo e uma LINHA laranja grossa so no contorno,
//        por cima, sem preenchimento. Em dois passos presos as palavras: na 22 o real fica SOZINHO (so a 1.a linha da legenda,
//        "What really burned (within the game area)"); em "It burns" a linha laranja desenha-se a partir do ponto do inicio e entra a
//        2.a linha da legenda ("Our fire"); em "same direction" a seta; em "pushed" o vento; em "not" pulsam 2 vezes so os trocos da
//        linha laranja que ficam fora do vermelho. A afirmacao continua a ser "a direcao, nao a forma exata".
import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { placeClip } from "../components/CinemaClip";
import { FireMap, GRIDS, N, outlineSegments, START_TILE } from "../components/FireMap";
import { lerpQuad, rectQuad, squareToQuad, type Quad } from "../components/homography";
import overlays from "../data/overlays.json";
import { CUE } from "../narration";
import { COLORS, FONT } from "../theme";
import { DISSOLVE_AFTER, framesOf } from "../timeline";
import { clamp, cueIn, useShotSeconds, useShotTime } from "./shotClock";

const O = overlays as unknown as { S04MapCorners: Quad; S23aMapCorners: Quad; S04MapCornersTrack?: { k: number; q: Quad }[]; S23aMapCornersTrack?: { k: number; q: Quad }[] };
// Os cantos do mapa 3D no fotograma do CORTE (o plano pode ter esticado com a voz): a dissolucao fica alinhada.
const cornersAtCut = (id: "S04" | "S23a"): Quad => {
  const track = id === "S04" ? O.S04MapCornersTrack : O.S23aMapCornersTrack;
  const fallback = id === "S04" ? O.S04MapCorners : O.S23aMapCorners;
  if (!track || track.length === 0) return fallback;
  const frames = framesOf(id);
  const { kCut } = placeClip(id, { frames, tail: (DISSOLVE_AFTER[id] ?? 0) / 2 });
  const k = kCut + frames;
  let best = track[0];
  for (const it of track) if (Math.abs(it.k - k) < Math.abs(best.k - k)) best = it;
  return best.q;
};
const ease = { ...clamp, easing: Easing.inOut(Easing.cubic) };
const fadeAt = (t: number, at: number, dur = 0.3) => interpolate(t, [at, at + dur], [0, 1], clamp);

// O mapa oficial a "sair" do mapa 3D: de 4 cantos do ecra (quad) para um retangulo.
const WarpedMap: React.FC<{ from: Quad; to: Quad; p: number; tile: number; children: React.ReactNode }> = ({ from, to, p, tile, children }) => {
  const size = N * tile;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: size, height: size, transformOrigin: "0 0", transform: squareToQuad(size, lerpQuad(from, to, p)) }}>
      {children}
    </div>
  );
};

const Title: React.FC<{ x: number; y: number; w: number; text: string; size?: number; opacity?: number; color?: string; align?: "center" | "left" | "right" }> = ({
  x, y, w, text, size = 44, opacity = 1, color = COLORS.cream, align = "center",
}) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, fontFamily: FONT, fontWeight: 600, fontSize: size, color, opacity, whiteSpace: "nowrap", lineHeight: 1.1 }}>
    {text}
  </div>
);

// v6 (B3): a bussola "N ↑" (o norte e em cima nos mapas: docs/validation.md), fora dos mapas.
const Compass: React.FC<{ x: number; y: number; size?: number; opacity?: number }> = ({ x, y, size = 40, opacity = 1 }) => (
  <div style={{ position: "absolute", left: x - size * 0.7, top: y, width: size * 1.4, textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: size, lineHeight: 1, color: COLORS.cream, opacity }}>
    N
    <svg width={size * 0.7} height={size * 1.25} viewBox="0 0 24 42" style={{ display: "block", margin: `${size * 0.12}px auto 0` }}>
      <path d="M12 40 V4 M3 14 L12 3 L21 14" stroke={COLORS.cream} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </div>
);

// ---------------------------------------------------------------------------------------------
// S05 (v12, S1): SO o mapa oficial (o vermelho que volta no S23b), centrado, com o titulo "What really burned" (0.5-0.8 s, depois de o
// morph quase assentar). Le-se pela regra de leitura (READ_SCREENS "S05" em src/narration.ts: W = 3).
const M = { tile: 20, y: 196, titleY: 112 };
const MORPH: [number, number] = [0.25, 0.8];
const MAP_X = 960 - (N * M.tile) / 2;
export const ProofMini: React.FC = () => {
  const t = useShotTime();
  const size = N * M.tile;
  const settle = interpolate(t, MORPH, [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const title = fadeAt(t, 0.5, 0.3);
  const dur = useShotSeconds();
  const push = interpolate(t, [MORPH[1], dur], [1, 1.03], { ...clamp, easing: Easing.inOut(Easing.sin) });
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.night }}>
      <AbsoluteFill style={{ scale: String(push), transformOrigin: "960px 520px" }}>
        <Title x={MAP_X - 40} y={M.titleY} w={size + 80} text="What really burned" size={52} opacity={title} />
        <WarpedMap from={cornersAtCut("S04")} to={rectQuad(MAP_X, M.y, size, size)} p={settle} tile={M.tile}>
          <FireMap grid={GRIDS.official} color={COLORS.fireRed} tile={M.tile} outline={0} />
        </WarpedMap>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// S23b (v12, M1): UM mapa de 800 px (quadrado de 25 px; era 640), a esquerda do centro para a legenda caber a direita. Fica por cima
// das legendas das frases (a de 2 linhas da 23 comeca em y 865; o mapa acaba em y 848).
// v13 (N1): o mapa desce para a zona segura do titulo (a barra do titulo do YouTube, em pausa, tapava o topo): 768 px (quadrado de 24 px),
// de y 80 a 848 (a legenda 23 continua a comecar em y 865); o bordo direito fica em x 1320, por isso a legenda das cores (LEG) nao muda de x.
// O morph do S23a segue ONE sozinho (big = rectQuad(ONE...)).
const ONE = { tile: 24, x: 552, y: 80 };
const SIZE = N * ONE.tile;
// A LINHA do nosso fogo: laranja (COLORS.fireOrange, a cor exata da amostra da legenda), 7 px, com um contorno escuro OPACO de 2.5 px
// de cada lado (nao mistura cores com o vermelho nem com o verde por baixo: e um traco a parte, como o halo da seta).
const LINE = { w: 7, casing: 2.5, dark: "#15110e" };
const OURS = outlineSegments(GRIDS.realWind, ONE.tile);
// os trocos FORA do vermelho: os do contorno de um quadrado nosso que nao ardeu de verdade (o nosso fogo passou do real)
const isOut = (sg: { r: number; c: number }) => GRIDS.official[sg.r][sg.c] !== 1;
const DIST = OURS.map((sg) => Math.hypot(sg.mx - (START_TILE.x + 0.5), sg.my - (START_TILE.y + 0.5)));
const MAX_DIST = Math.max(...DIST);
// v9 (R2): A SETA DA DIRECAO, do ponto do nosso inicio (2, 0) para sul, pela faixa oeste (a coluna 2), ate a borda de baixo.
// docs/validation.md: "The real fire ran south ... along the west side of the map, and so does the model". Branca, com um
// halo escuro e uma ponta cheia. Desenha-se em 0.5 s (ease-out). v12: a largura cresce com o quadrado (25 px: 8.75 px).
const ARROW = { y0: 1.85, tip: 31.4, headLen: 1.7, headHalf: 1.05, width: 0.35, halo: 0.2 };
const DirectionArrow: React.FC<{ tile: number; p: number }> = ({ tile, p }) => {
  if (p <= 0) return null;
  const size = N * tile;
  const x = (START_TILE.x + 0.5) * tile;
  const y0 = ARROW.y0 * tile;
  const tip = ARROW.tip * tile;
  const hl = ARROW.headLen * tile;
  const hw = ARROW.headHalf * tile;
  const width = ARROW.width * tile;
  const halo = ARROW.halo * tile;
  const shaft = `M${x} ${y0} V${tip - hl * 0.6}`;
  const head = `M${x - hw} ${tip - hl} L${x} ${tip} L${x + hw} ${tip - hl} Z`;
  const headOp = interpolate(p, [0.85, 1], [0, 1], clamp);
  const dash = { pathLength: 1, strokeDasharray: "1 1", strokeDashoffset: 1 - p, strokeLinecap: "round" as const, fill: "none" };
  return (
    <svg width={size} height={size} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <path d={shaft} stroke="rgba(21,17,14,0.85)" strokeWidth={width + 2 * halo} {...dash} />
      <path d={head} fill="#ffffff" stroke="rgba(21,17,14,0.85)" strokeWidth={halo * 1.5} strokeLinejoin="round" opacity={headOp} paintOrder="stroke" />
      <path d={shaft} stroke="#ffffff" strokeWidth={width} {...dash} />
    </svg>
  );
};

// A linha do nosso fogo, por cima do vermelho do real. grow = o raio (em quadrados, a partir do inicio) ate onde a linha ja se
// desenhou; pulse = 0..1, a espessura a mais (x 1.6) so nos trocos fora do vermelho.
const OurLine: React.FC<{ grow: number; pulse: number }> = ({ grow, pulse }) => {
  if (grow <= 0) return null;
  const vis = OURS.map((sg, i) => ({ sg, o: Math.min(1, Math.max(0, (grow - DIST[i]) / 1.2)) })).filter((x) => x.o > 0);
  const k = (sg: { r: number; c: number }) => (isOut(sg) ? 1 + 0.6 * pulse : 1);
  return (
    <svg width={SIZE} height={SIZE} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      {vis.map(({ sg, o }, i) => (
        <path key={`c${i}`} d={sg.d} stroke={LINE.dark} strokeWidth={(LINE.w + 2 * LINE.casing) * k(sg)} strokeLinecap="square" fill="none" opacity={o} />
      ))}
      {vis.map(({ sg, o }, i) => (
        <path key={`l${i}`} d={sg.d} stroke={COLORS.fireOrange} strokeWidth={LINE.w * k(sg)} strokeLinecap="square" fill="none" opacity={o} />
      ))}
    </svg>
  );
};

// a legenda, a direita do mapa (fora dele), na ordem em que as coisas aparecem: o real (um quadrado CHEIO com o vermelho exato do
// mapa) e o nosso fogo (um quadrado VAZIO com a linha laranja exata do mapa e o mesmo contorno escuro)
const LEG = { x: ONE.x + SIZE + 46, y: ONE.y + 250, size: 46, swatch: 46 };
const SW_IN = LINE.w / 2 + LINE.casing;
const Legend: React.FC<{ real: number; ours: number }> = ({ real, ours }) => (
  <div style={{ position: "absolute", left: LEG.x, top: LEG.y, fontFamily: FONT, fontWeight: 600, fontSize: LEG.size, lineHeight: 1.15, color: COLORS.cream }}>
    <div style={{ display: "flex", alignItems: "flex-start", gap: 22, opacity: real }}>
      <span style={{ width: LEG.swatch, height: LEG.swatch, borderRadius: 4, backgroundColor: COLORS.fireRed, flex: "none", marginTop: 3 }} />
      <div>
        <div>What really burned</div>
        {/* v15 (N4, novo-tipografo): a ressalva de honestidade lia-se mal a 390 px (creamMuted a 40 px: ~8 px no telemovel). Passa a cream e a
            42 px (a 44 px a linha chegava a x ~1899, a 21 px da borda: fica ate x ~1878, dentro da margem de "wind from the north", x ~1888). */}
        <div style={{ fontSize: 42, color: COLORS.cream }}>(within the game area)</div>
      </div>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 40, opacity: ours }}>
      <svg width={LEG.swatch} height={LEG.swatch} style={{ flex: "none", overflow: "visible" }}>
        <rect x={SW_IN} y={SW_IN} width={LEG.swatch - 2 * SW_IN} height={LEG.swatch - 2 * SW_IN} fill="none" stroke={LINE.dark} strokeWidth={LINE.w + 2 * LINE.casing} />
        <rect x={SW_IN} y={SW_IN} width={LEG.swatch - 2 * SW_IN} height={LEG.swatch - 2 * SW_IN} fill="none" stroke={COLORS.fireOrange} strokeWidth={LINE.w} />
      </svg>
      Our fire
    </div>
  </div>
);
// v14 (S3): "near the real start" (era "where our fire starts"). O teste da prova (dev/validate.js, findStartTile) comeca no quadrado do mapa
// MAIS PERTO do inicio registado do fogo de 2018 (que fica ~360 m a norte do mapa: docs/devpost.md, linhas 74 e 292-296), e esse ponto nao e
// nenhum dos "?" do jogo; 23 s antes, a etiqueta do S21 diz "the fire starts at a random ?". O rotulo diz o que o ponto e: perto do inicio
// real (nunca "real start" sem "near": o inicio real fica fora do mapa). 4 palavras, como antes: o W e os tempos nao mudam; uma linha.
// O rotulo fica a esquerda do mapa, a altura do ponto branco (o quadrado (2, 0), na borda de cima). (v12: era "our start")
// v13 (N1): 46 -> 52 px (+13%: a 390 px passa de ~7 para ~8 px). O texto mede 484 px a 52 px e acaba 16 px antes do mapa (x 536): comeca em
// x 52, >= 48 px da borda do quadro. Caixa de 488 px (era 480), alargada para a esquerda.
const START_TAG = { size: 52, w: 488 };
const StartTag: React.FC<{ opacity: number }> = ({ opacity }) => (
  <div style={{ position: "absolute", left: ONE.x - 16 - START_TAG.w, top: ONE.y + 0.5 * ONE.tile - START_TAG.size * 0.62, width: START_TAG.w, textAlign: "right", fontFamily: FONT, fontWeight: 600, fontSize: START_TAG.size, lineHeight: 1.1, color: COLORS.cream, opacity, whiteSpace: "nowrap" }}>
    near the real start
  </div>
);

export const Proof: React.FC = () => {
  const t = useShotTime();
  const dur = useShotSeconds();
  const settle = interpolate(t, [0.2, 0.75], [0, 1], ease);
  const big = rectQuad(ONE.x, ONE.y, SIZE, SIZE);
  // (a) frase 22: o real sozinho, com a 1.a linha da legenda e a bussola, logo a seguir ao morph
  const real = interpolate(t, [0.6, 0.9], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  // (b) "It burns": a linha laranja desenha-se a partir do inicio (0.6 s) e entram a 2.a linha da legenda, o ponto e "near the real start"
  const burns = cueIn(CUE.itBurns, "S23b");
  const grow = interpolate(t, [burns, burns + 0.6], [0, MAX_DIST + 1.2], { ...clamp, easing: Easing.out(Easing.quad) });
  const ours = fadeAt(t, burns, 0.3);
  // (c) "same direction": a seta; "pushed": o vento, com um pulso
  const dir = cueIn(CUE.direction, "S23b");
  const pushed = cueIn(CUE.pushed, "S23b");
  const arrow = interpolate(t, [dir, dir + 0.5], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const wind = fadeAt(t, pushed, 0.3);
  const windPulse = interpolate(t, [pushed, pushed + 0.15, pushed + 0.5, pushed + 0.8], [0, 1, 1, 0], clamp);
  // (d) "not": 2 pulsos de 0.4 s (espessura 1 -> 1.6 -> 1) so nos trocos fora do vermelho. Nenhuma cor muda.
  const notAt = cueIn(CUE.not24, "S23b");
  const u = (t - notAt) / 0.4;
  const pulse = u > 0 && u < 2 ? Math.abs(Math.sin(Math.PI * u)) : 0;
  const push = interpolate(t, [notAt + 0.8, dur], [1, 1.02], { ...clamp, easing: Easing.inOut(Easing.sin) });
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.night, fontFamily: FONT }}>
      <AbsoluteFill style={{ scale: String(push), transformOrigin: "960px 480px" }}>
        {/* "wind from the north ↓" em cima a direita (ao lado da borda norte do mapa), com um pulso em "pushed" */}
        {/* v13 (N1): 50 -> 52 px (+4%, o maximo que cabe): 506 px, de x 1366 a 1872, a 48 px da borda do quadro (a 57 px, +15%, acabava a
            1921). O pulso de "pushed" passa de x 1.1 para x 1.06: no pico chega a x 1902, o mesmo sitio do v12 (dentro do quadro). */}
        <div style={{ position: "absolute", left: LEG.x, top: ONE.y + 14, fontFamily: FONT, fontWeight: 600, fontSize: 52, lineHeight: 1.1, color: COLORS.cream, opacity: wind, scale: String(1 + 0.06 * windPulse), transformOrigin: "left center", whiteSpace: "nowrap" }}>
          wind from the north ↓
        </div>
        <Compass x={ONE.x - 110} y={ONE.y + 300} size={44} opacity={real} />
        <StartTag opacity={ours} />
        {t < 0.8 ? (
          // o mapa oficial a sair da vista de cima do jogo (o vermelho, sem contorno)
          <WarpedMap from={cornersAtCut("S23a")} to={big} p={settle} tile={ONE.tile}>
            <FireMap grid={GRIDS.official} color={COLORS.fireRed} tile={ONE.tile} outline={0} />
          </WarpedMap>
        ) : (
          <div style={{ position: "absolute", left: ONE.x, top: ONE.y }}>
            <FireMap grid={GRIDS.official} color={COLORS.fireRed} tile={ONE.tile} outline={0} />
            <OurLine grow={grow} pulse={pulse} />
            {/* o nosso inicio (o ponto branco) e a seta da direcao */}
            <svg width={SIZE} height={SIZE} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: ours }}>
              <circle cx={(START_TILE.x + 0.5) * ONE.tile} cy={(START_TILE.y + 0.5) * ONE.tile} r={ONE.tile * 0.9} fill="white" stroke="#15110e" strokeWidth={ONE.tile * 0.3} />
            </svg>
            <DirectionArrow tile={ONE.tile} p={arrow} />
          </div>
        )}
        <Legend real={real} ours={ours} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
