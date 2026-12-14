// O VIDEO COMPLETO (v4): os planos de cinema gravados DENTRO do jogo (public/cinema/), os cartoes do
// jogo em alta densidade (public/stills/), os graficos da prova (desenhados em codigo), as etiquetas
// de honestidade, as legendas (= as frases do SCRIPT.md), a VOZ (uma faixa por frase, quando existir),
// o SOM do proprio jogo por baixo (sintetizado pelo audio.js do jogo: scripts/game-sound.mjs) e, desde o v5,
// a MUSICA composta em codigo (scripts/score.mjs -> public/sound/score.wav, presa as frases) e uma CAMA de
// vento do jogo (public/sound/bed.wav; v11: -49 LUFS e mais escura) para o fundo nunca cair a zero digital.
// v11 (E1, decisao do estudante: o vento e o fogo estavam "muito altos e desconfortaveis"): o som do jogo e FUNDO. Cada plano
// tem o seu ganho (GAME_DB), os wav do jogo passam por um filtro de chiado (scripts/game-sound.mjs) e os planos de fogo entram
// mais devagar (FADE_IN). A musica (e, mais tarde, a voz) ouve-se primeiro.
//   Frases e momentos da voz: src/narration.ts   Cortes e legendas com tempos: src/timeline.ts
//   Duracao de cada frase (voz ou ritmo de referencia): src/data/voiceTiming.ts (scripts/fit-voice.mjs)
//   Lista de planos (o que cada um mostra e porque): src/data/shotlist.json
// Faixas, de baixo para cima: IMAGEM (um plano a seguir ao outro), ETIQUETAS, LEGENDAS, ESCURECER; e o som.
// A composicao e 1920x1080; o render final e 4K com --scale=2 (cada pixel dos planos 4K vai direto
// para o video: sem zoom digital).
import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, Easing, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Captions } from "./components/Captions";
import { CINEMA_FILES, END_K, SILENT_SHOTS, soundFadeOf, soundTailOf } from "./cinemaShots";
import { CinemaClip, placeClip } from "./components/CinemaClip";
import { Label, type LabelCorner } from "./components/Label";
import overlays from "./data/overlays.json";
import { CUE, ELASTIC_LEVEL0, ENDCARD_SUFFIX, LINES, lineEnd, lineStart, voiceFile } from "./narration";
import { S14Inset, S15Lesson, S16Buttons, S20VillageSaved, S27StationLost } from "./scenes/Cards";
import { EndCard, FadeToBlack } from "./scenes/EndCard";
import { Nights } from "./scenes/Nights";
import { S03Title, S04Sources } from "./scenes/Opening";
import { S08Rings, S09Clicks, S10Click, S13Strip, S17aCompare, S17bRing, S27StationRing } from "./scenes/Play";
import { Proof, ProofMini } from "./scenes/Proof";
import { ShotContext } from "./scenes/shotClock";
import { COLORS } from "./theme";
import { S18Triptych, S19ExpertWidens, TRIPTYCH_K } from "./scenes/Triptych";
import { cutAt, DISSOLVE_AFTER, DISSOLVE_LEAD, dissolveLeadOf, fadeFrames, framesOf, S18_SPEED_SWAP, SHOTS, START_K, totalFrames, type ShotId } from "./timeline";

export type SameNightProps = {
  // O link do jogo no cartao final (tem o utilizador do GitHub): so com a tua aprovacao.
  // null = o cartao diz "link in the description".
  playLink: string | null;
  // O som do proprio jogo por baixo (public/sound/). false = so a voz (ou silencio).
  gameSound: boolean;
  // v5: a musica (public/sound/score.wav, de scripts/score.mjs). false = sem musica (para medir as outras pistas).
  music?: boolean;
  // v5: a cama de vento do jogo (public/sound/bed.wav), continua do inicio ao fim.
  bed?: boolean;
};

// Os planos de cinema: que ficheiro e, se o ultimo fotograma tem de ser um certo k (S10: o clique real).
const S10_CLICK_K = Math.round((overlays as unknown as { S10Click: { t: number } }).S10Click.t * 30);
const CINEMA: Partial<Record<ShotId, { file: string; lastK?: number }>> = Object.fromEntries(
  Object.entries(CINEMA_FILES)
    .filter(([id]) => id !== "S18" && id !== "S19") // o triptico monta as suas tres tomas (Triptych.tsx)
    .map(([id, file]) => [id, { file, lastK: id === "S10" ? S10_CLICK_K : undefined }]),
);

// O que se ve em cada plano.
const picture = (id: ShotId, fromK: number, playLink: string | null): React.ReactNode => {
  const clip = CINEMA[id] ? <CinemaClip file={CINEMA[id]!.file} fromK={fromK} /> : null;
  switch (id) {
    case "S03":
      return (<>{clip}<S03Title /></>);
    case "S04":
      return (<>{clip}<S04Sources /></>);
    case "S05":
      return <ProofMini />;
    // v15 (E6): o S06 (S06ThreePlans, em scenes/Cards.tsx, fica no codigo sem uso) saiu com a frase 6
    case "S08":
      return (<>{clip}<S08Rings /></>);
    case "S09":
      return (<>{clip}<S09Clicks /></>);
    case "S10":
      return (<>{clip}<S10Click /></>);
    case "S13":
      return (<>{clip}<S13Strip /></>);
    case "S14":
      return (<>{clip}<S14Inset /></>);
    case "S15":
      return <S15Lesson />;
    case "S16":
      return <S16Buttons />;
    case "S17a":
      return <S17aCompare fromK={fromK} />;
    case "S17b":
      return (<>{clip}<S17bRing /></>);
    case "S18":
      return <S18Triptych />;
    case "S19":
      return <S19ExpertWidens />;
    case "S20":
      return <S20VillageSaved />;
    // v16 (E7): o S21 so com o plano (a pergunta); o S22 sao as 120 noites a jogar e as barras que nascem delas
    case "S22":
      return <Nights />;
    case "S23b":
      return <Proof />;
    case "S27":
      return (<>{clip}<S27StationRing /><S27StationLost /></>);
    case "S28":
      return (<>{clip}<EndCard playLink={playLink} /></>);
    default:
      // S01, S02, S07, S11, S12, S21, S23a: so o plano de cinema
      return clip;
  }
};

// As etiquetas de honestidade de cada plano (os graficos S05 e S23b tem os seus titulos; v7: o S22 tem etiqueta; v17, E9: o S25 saiu).
// v15 (N2): lineDelay = segundos depois do inicio da etiqueta em que cada linha aparece (fade de 0.3 s; a caixa ja tem o tamanho de todas)
// v16 (N3): dot = a cor do ponto antes do nome do plano (src/components/Label.tsx), so no S17a
// v20 (N1): clearBg = numero de fotogramas, no fim da entrada da etiqueta numa dissolucao DISSOLVE_LEAD, em que o fundo da caixa fica
// transparente (e assim fica ate ao fim do plano); o texto, o sitio e o instante da troca nao mudam. So no S22.
type LabelSpec = { lines: string[]; corner?: LabelCorner; top?: number; lineDelay?: number[]; dot?: string; clearBg?: number };
const FOOTAGE: LabelSpec = { lines: ["Game footage"] };
// v7 (R1): a abertura diz o mesmo que o fecho (S27): esta noite NAO e o fogo de 2018 (o fogo real passou a oeste da
// aldeia; devpost: "came down the mountain along the west side of Malveira da Serra"). Continua em 2 linhas, com a 1.a
// linha do S27 (683 px; caixa de 731 px). Com "a what-if night (no plan)" (795 px) a caixa tapava a frente do fogo no
// S01 em 84 fotogramas (ate 1725 px de chama, medido no clip); com esta, so pontas de chama soltas tocam a borda de
// baixo (no maximo 112 px; a frente fica a direita, x > 750).
const WHAT_IF: LabelSpec = { lines: ["Game footage · a what-if (no plan)", "not the 2018 fire"] };
const SCREEN: LabelSpec = { lines: ["Game screen"] };
const DRAMA: LabelSpec = { lines: ["Dramatization", "the real cause was never confirmed"] };
const SPEED: LabelSpec = { lines: ["Game footage · 2.5× speed"], top: 112 };
const LABELS: Partial<Record<ShotId, LabelSpec>> = {
  S01: WHAT_IF,
  S02: WHAT_IF,
  S03: FOOTAGE,
  S04: FOOTAGE,
  // v6 (B4): quanto pede a lei e que o jogo arredonda PARA CIMA. v7 (R3c): tambem os 100 m a volta das aldeias (a regra
  // que conta na Malveira) e ate onde o jogo deixa limpar. v8 (N1): 2 linhas (eram 3, com 6-7 px de letra a 320 px ao
  // mesmo tempo que uma legenda de 2 linhas): a lei a volta das aldeias contra o jogo; os 50 m e os 10 m ficam no
  // devpost (linha 156: "100 m around villages next to forest"; linhas 311-312: "up to 2 tiles (about 130 m) from any
  // house"). "the law: ... · the game: ..." media 1082 px (caixa de 1130 px, mais larga do que a do v7, 1098 px): fica a
  // forma curta, 929 px (caixa de 977 px). O S07 mostra a banda no meio do quadro: em cima a esquerda so ha Parque.
  // v12 (S3, E4 "menos numeros"): sem os metros ("100 m", "~130 m": a voz nao os diz; ficam no Devpost, linhas 156 e 311-312). A
  // ressalva de honestidade continua: as faixas sao a lei SIMPLIFICADA pelo jogo. 621 px (era 929).
  // v13 (S2): os jurados sao canadianos e o proprio jogo faz a ponte (data/levels/sintra.json, o cartao "The law": "In Canada, FireSmart
  // (advice, not a law)..."; data/quiz.json). Uma linha honesta: "FireSmart Canada: similar advice" ("advice", nunca "law" nem "the same";
  // sem numeros, sem voz e sem tempo novo). Pedida como 3.a linha; com 3 linhas a caixa (40-742 x 36-203) ficava a 6 px da faixa que
  // brilha (67 de 205 fotogramas < 16 px, do k 132 ao 200: a faixa sobe para o canto no fim do plano). Ficam 2 linhas: "Game footage" junta-se a
  // 1.a, como no S01/S17a ("Game footage · ..."): caixa 40-1020 x 36-154, folga minima 48 px em todos os fotogramas (k 0-204).
  // v15 (N2, E5 "uma coisa de cada vez"): no corte do S07 entravam ao mesmo tempo 2 linhas de etiqueta e 2 de legenda. A 2.a linha
  // ("FireSmart Canada: similar advice") entra 1.5 s depois do corte, em fade; a caixa ja tem as 2 linhas desde o corte (nao salta) e a
  // folga a faixa que brilha (48 px) fica igual.
  S07: { lines: ["Game footage · the law, simplified for the game", "FireSmart Canada: similar advice"], lineDelay: [0, 1.5] },
  S08: FOOTAGE,
  // o S10 mostra o porta-moedas do plano inteiro: aqui so se veem os primeiros cliques. v12 (S3): sem o "6" e o "44" (a voz nao os
  // diz): "a few of the plan's clicks" (478 px; era 488)
  S09: { lines: ["Game footage", "a few of the plan's clicks"] },
  S10: { ...SCREEN, corner: "bottom-left" }, // a legenda vai em cima (o HUD do jogo esta em baixo)
  S11: DRAMA,
  S12: FOOTAGE,
  S13: { ...FOOTAGE, corner: "bottom-left" },
  S14: { ...FOOTAGE, corner: "bottom-left" },
  S15: SCREEN,
  S16: SCREEN,
  // v16 (N3): com o ponto amarelo do triptico (COLORS.yourPlan); depois da cortina, o verde do perito (COLORS.expert)
  S17a: { lines: ["Game footage · Your plan"], corner: "bottom-left", dot: COLORS.yourPlan },
  S17b: { ...DRAMA, corner: "bottom-left" },
  S18: SPEED,
  S19: SPEED,
  S20: { lines: ["Game screen · Expert plan"] },
  S21: FOOTAGE,
  // v7 (R2): os 68% / 10% vem das regras do jogo, nao de fisica do fogo (devpost: "120 replays of the night in the game";
  // "The fire rules are game rules, tuned for play, not fire physics"). Em cima a esquerda: a caixa (380 px) acaba em
  // x = 420 e o titulo comeca em x = 515. Em baixo a esquerda tocava na legenda da frase 21 (comeca em x = 382).
  // v9 (N2): a 2.a linha e "not fire physics" (era "game fire rules", que repetia "game"; devpost, linha 300: "The fire
  // rules are game rules, tuned for play, not fire physics"). 301 px a 44 px: a caixa continua a acabar em x = 420.
  // v19 (N2, a regra fixa "a velocidade quando acelerado"): as noites do S22 passam a 26-100x a velocidade do jogo (a 1.a a ~42 passos/s,
  // a 2.a a ~161, as outras 118 em ~0.6 s). A 2.a linha diz-o, com o mesmo "·" do triptico ("Game footage · 2.5× speed"), na MESMA linha
  // (uma 3.a linha descia a caixa para o titulo das barras, x ~125, y ~185). Medido no render: a caixa vai de x 40 a 571 (era 420; o
  // "Played 120 times" comeca em x ~755) e de y 36 a ~156, como antes (as mesmas 2 linhas). A troca dentro da dissolucao do S21 (117.933-118.133 s) nao muda.
  // v20 (N1): com a malha parada da ponte (118.167-118.533 s) o canto de baixo a direita da caixa nova (x 40-571, y 36-153) entrava na crista
  // verde do morro da malha (um entalhe escuro de ~107 x 17 px, x ~465-571, y ~140-153). O fundo do S22 (20, 15, 12) ja e quase o da caixa
  // (por cima dele a caixa muda 1-3 niveis): o fundo da caixa fica transparente nos 2 ultimos fotogramas da entrada da etiqueta (118.067 ->
  // 118.133 s, o fim da troca, ainda dentro da dissolucao) e assim fica o resto do S22. Na fase 01 da troca (118.067 s, a vila 3D por baixo) a
  // caixa e a de sempre. O texto, as 2 linhas, o sitio e a troca (117.933-118.133 s) nao mudam.
  S22: { lines: ["Game simulation", "not fire physics · sped up"], clearBg: 2 },
  S23a: FOOTAGE,
  // v6 (B5): a frase 27 diz "Even the fire station was lost" sobre esta noite: a etiqueta diz que NAO e o fogo de 2018
  // e que o quartel e um substituto do jogo (devpost: os fogos do jogo comecam nos "?"; o quartel e um "stand-in").
  // Cada linha tem no maximo ~730 px: mais larga, a etiqueta tocava nos aneis vermelhos do canto (medido no sidecar).
  // v12 (S3): "stand-in" e ambiguo para um nativo. "fire station added for the game" (974 px) e "invented fire station" (758 px) sao
  // mais largos do que os 717 px de hoje e tocavam nos aneis vermelhos em mais fotogramas (medido no sidecar do S27: 82 fotogramas
  // com 806 px de caixa, contra 40 com a de hoje): fica "invented station" (678 px), a mais curta que diz o mesmo.
  S27: { lines: ["Game footage · a what-if (no plan)", "not the 2018 fire · invented station"], corner: "bottom-left" },
  // v4: a legenda 28 vai em cima (em baixo tapava a base do quartel): a etiqueta passa para baixo
  S28: { ...FOOTAGE, corner: "bottom-left" },
};

// v20 (N1): bgOut = [de, ate] em fotogramas desde o inicio da etiqueta: o fundo da caixa vai de 1 a 0 (fica 0 depois)
type Segment = LabelSpec & { from: number; to: number; fadeIn?: number; fadeOut?: number; bgOut?: [number, number] };
const labelSegments = (fps: number): Segment[] => {
  const raw: Segment[] = [];
  for (const s of SHOTS) {
    const spec = LABELS[s.id];
    if (!spec) continue;
    const from = cutAt(s.id, fps);
    const to = from + framesOf(s.id, fps);
    if (s.id === "S17a") {
      // a etiqueta muda com a cortina ("The expert"): Your plan -> Expert plan
      const swap = Math.round((CUE.but17 + 0.35) * fps);
      raw.push({ ...spec, from, to: swap });
      // v7 (N3): o perito e um plano afinado por computador (devpost: "The expert plan was tuned by computer"), nao uma
      // pessoa. Uma linha (911 px), em baixo a esquerda: os aneis do "?" (17,3) e do "?" (20,5) ficam acima e a direita.
      raw.push({ ...spec, lines: ["Game footage · Expert plan (computer-tuned)"], dot: COLORS.expert, from: swap, to });
      continue;
    }
    if (s.id === "S18" && S18_SPEED_SWAP.on) {
      // v15 (S2): a etiqueta da velocidade passa para baixo, ao centro (le-se como dos tres paineis): sai de cima em 8 fotogramas e entra
      // em baixo em 9, depois de a legenda 18 sair e as tres caixas entrarem (src/timeline.ts, S18_SPEED_SWAP)
      const swap = Math.round(S18_SPEED_SWAP.at * fps);
      raw.push({ ...spec, from, to: swap, fadeOut: 8 });
      raw.push({ lines: spec.lines, corner: "bottom-center", from: swap + 4, to, fadeIn: 9 });
      continue;
    }
    raw.push({ ...spec, from, to });
  }
  // planos seguidos com a mesma etiqueta = uma so etiqueta (nao pisca no corte)
  const same = (a: Segment, b: Segment) => a.to === b.from && a.lines.join("|") === b.lines.join("|") && a.corner === b.corner && a.top === b.top;
  const out: Segment[] = [];
  for (const seg of raw) {
    const last = out[out.length - 1];
    if (last && same(last, seg)) last.to = seg.to;
    else out.push({ ...seg });
  }
  // Nas dissolucoes, a etiqueta acompanha a imagem: desvanece-se (ou aparece) durante a dissolucao.
  // v9 (N1): quando a etiqueta que sai e a que entra estao no MESMO canto (S19 -> S20: "Game footage · 2.5× speed" e
  // "Game screen · Expert plan", as duas em cima a esquerda), nunca ficam as duas meio transparentes uma por cima da outra:
  // a antiga sai na 1.a metade da dissolucao (acaba no corte) e a nova entra na 2.a (comeca no corte). Em cantos diferentes
  // (S09 -> S10) ou com um so lado com etiqueta (S04 -> S05, S23a -> S23b) fica como antes.
  const cornerOf = (seg: Segment) => seg.corner ?? "top-left";
  for (const s of SHOTS) {
    const d = DISSOLVE_AFTER[s.id];
    if (!d) continue;
    const cut = cutAt(s.id, fps) + framesOf(s.id, fps);
    const old = out.find((seg) => seg.to === cut);
    const neu = out.find((seg) => seg.from === cut);
    // v18 (E5): a dissolucao que acaba ANTES do corte (S21 -> S22, DISSOLVE_LEAD): a etiqueta troca DENTRO dela, no mesmo canto e sem as duas
    // por cima uma da outra: a antiga sai no 1.o terco (enquanto a malha ainda mal se ve) e a nova entra logo a seguir, em 6 fotogramas (a
    // malha da simulacao nunca fica com "Game footage"); as duas trocas acabam antes da troca da legenda (no corte)
    const early = DISSOLVE_LEAD[s.id];
    if (early !== undefined && old && neu) {
      const start = cut - early;
      const out1 = start + Math.round(d / 3);
      old.to = out1;
      old.fadeOut = out1 - start;
      neu.from = out1;
      neu.fadeIn = Math.round(d / 2);
      // v20 (N1): o fundo da caixa sai nos ultimos clearBg fotogramas da entrada (S22: 3542 -> 3544, 118.067 -> 118.133 s)
      if (neu.clearBg) neu.bgOut = [neu.fadeIn - neu.clearBg, neu.fadeIn];
      continue;
    }
    if (old && neu && cornerOf(old) === cornerOf(neu)) {
      old.fadeOut = d / 2;
      neu.fadeIn = d / 2;
      continue;
    }
    if (old) { old.to += d / 2; old.fadeOut = d; }
    if (neu) { neu.from -= d / 2; neu.fadeIn = d; }
  }
  return out;
};

const FadingLabel: React.FC<Segment> = (seg) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const total = seg.to - seg.from;
  const lineOpacity = seg.lineDelay?.map((d) => (d <= 0 ? 1 : interpolate(frame, [d * fps, (d + 0.3) * fps], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const opacity = Math.min(
    seg.fadeIn ? interpolate(frame, [0, seg.fadeIn], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1,
    seg.fadeOut ? interpolate(frame, [total - seg.fadeOut, total], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1,
  );
  const bgOpacity = seg.bgOut ? interpolate(frame, seg.bgOut, [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  return (
    <AbsoluteFill style={{ opacity }}>
      <Label lines={seg.lines} corner={seg.corner} top={seg.top} lineOpacity={lineOpacity} dot={seg.dot} bgOpacity={bgOpacity} />
    </AbsoluteFill>
  );
};

const DissolveIn: React.FC<{ frames: number; children: React.ReactNode }> = ({ frames, children }) => {
  const frame = useCurrentFrame();
  const opacity = frames > 0 ? interpolate(frame, [0, frames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

// ---------- O SOM ----------
// Ha voz quando existe pelo menos um ficheiro de frase (voiceTiming.ts, escrito por scripts/fit-voice.mjs).
const HAS_VOICE = LINES.some((l) => voiceFile(l.n));
// O som do jogo: sem voz, a um nivel agradavel; com voz, ~20 dB por baixo dela e mais baixo ainda (ducking)
// enquanto alguem fala (os ficheiros ja vem a ~-22..-32 LUFS de scripts/game-sound.mjs; a voz fica a -16 LUFS).
// v11 (E1g): duckFire 0.3 -> 0.33, medido com a voz simulada: o fogo continua a ser um fundo audivel por baixo da voz (jogo - musica
// >= -12 LU; com 0.3 o S17b ficava em -11.9).
// v6 (A2): nos planos com FOGO o som do jogo baixa so ate 0.3 (era 0.2: num portatil o fogo quase desaparecia);
// nos cartoes, nos graficos, na cama de vento e no S27 (so vento calmo) fica 0.2. As pausas < 0.6 s entre duas
// frases contam como voz (o som nao "bombeia" nas pausas curtas), como na musica (scripts/score.mjs).
const SOUND = { alone: 1.0, underVoice: 0.32, duck: 0.2, duckFire: 0.33, rampSec: 0.4, mergeGap: 0.6 }; // v11 (E1g): rampSec 0.25 -> 0.4
const FIRE_SHOTS = new Set<ShotId>(["S01", "S02", "S11", "S12", "S13", "S17b", "S18", "S19"]);
// v10 (N1): as tres respiracoes das viragens (antes das frases 3, 11 e 20) tambem contam como voz (como na musica,
// scripts/score.mjs): o som do jogo nao sobe e volta a descer em 0.8-0.9 s.
const BREATHS = new Set<number>(ELASTIC_LEVEL0.lines);
// v12 (S4): como na musica (scripts/score.mjs, BREATH_MAX), uma respiracao so conta como voz se a pausa for < 1.2 s (antes da 20 a pausa
// cresceu para 1.97 s com a regra de leitura do S20: o som do jogo ficava em baixo sem ninguem a falar)
const BREATH_MAX = 1.2;
const voiceLevelAt = (sec: number, duck: number = SOUND.duck) => {
  if (!HAS_VOICE) return SOUND.alone;
  let near = Infinity;
  for (const [i, l] of LINES.entries()) {
    const s = lineStart(l.n), e = lineEnd(l.n);
    if (sec >= s && sec <= e) return duck;
    const next = LINES[i + 1];
    if (next && sec > e && sec < lineStart(next.n) && (lineStart(next.n) - e < SOUND.mergeGap || (BREATHS.has(next.n) && lineStart(next.n) - e < BREATH_MAX))) return duck;
    near = Math.min(near, Math.abs(sec - s), Math.abs(sec - e));
  }
  return near < SOUND.rampSec ? duck + (SOUND.underVoice - duck) * (near / SOUND.rampSec) : SOUND.underVoice;
};

// Que ficheiros de som do jogo vao por baixo de cada plano (public/sound/<nome>.wav; frame 0 = k -pre do clip,
// como o video). Os cartoes do jogo usam "result" (o vento leve da fase de resultado). Os graficos feitos em
// codigo (S05, S22, S23b) ficam sem som do jogo.
type SoundPart = { file: string; gain: number; clip?: string; duck?: number };
// v12 (S6): o S09 e o S10 tocam em DUAS pistas (scripts/game-sound.mjs): "-amb" (o vento e os passaros, com o ducking de sempre, 0.2) e
// "-sfx" (os efeitos do jogo). Sem voz da o mesmo que o ficheiro inteiro (a soma das duas e o wav de antes, -65 dB de residuo).
// S09: os 6 cliques reais de "Clear brush" SEM ducking (1.0) por baixo da voz. O v12-FIXES pedia 0.5 (-6 dB, como a musica); medido com a
// voz simulada (som12x.py), a 0.5 os cliques ficavam so +1.7 a +5.2 dB acima da banda de 400-1000 Hz (meta >= +6). Sem voz nada muda (as
// metas do E1 do S09 continuam). S10: o -sfx fica com o ducking de antes (0.2): o carro do "Start disaster" continua no S11, que entra a
// subir de -14 dB; a 0.5 o carro do S10 caia 13.5 dB no corte (voz simulada), e o "tic" de 58 s fica igual ao do v11, como pede a meta.
const SPLIT_SFX: Partial<Record<ShotId, { amb: number; sfx: number }>> = { S09: { amb: 0.2, sfx: 1.0 }, S10: { amb: 0.2, sfx: 0.2 } };
const SOUND_OF: Partial<Record<ShotId, SoundPart[]>> = {
  S15: [{ file: "result", gain: 0.8 }],
  S16: [{ file: "result", gain: 0.8 }],
  S18: [
    { file: "S18-doing-nothing", gain: 0.5, clip: "S18-doing-nothing" },
    { file: "S18-your-plan", gain: 0.4, clip: "S18-your-plan" },
    { file: "S18-expert-plan", gain: 0.4, clip: "S18-expert-plan" },
  ],
  S20: [{ file: "result", gain: 0.8 }],
};
// v14 (S1): SOUND_TAIL (8 fotogramas a mais depois do corte: o som desvanece por cima do plano seguinte), LONG_TAIL e SILENT_SHOTS passaram
// para src/cinemaShots.ts (o scripts/timeline-report.mjs tambem os usa), com a descida que nunca passa do fim do ficheiro (soundFadeOf).
// O comprimento de cada ficheiro de som (fotogramas): os dos planos de cinema = pre + main + post do clip (scripts/game-sound.mjs grava o
// clip inteiro); result.wav = 16 s.
const CLIP_INFO = (overlays as unknown as { clips?: Record<string, { pre: number; main: number; post: number }> }).clips ?? {};
const fileFramesOf = (part: SoundPart, fps: number) => {
  const c = part.clip ? CLIP_INFO[part.clip] : undefined;
  if (c) return c.pre + c.main + c.post;
  return part.file === "result" ? 16 * fps : Infinity;
};
// v11 (E1a): o GANHO DO SOM DO JOGO por plano (dB), com e sem voz: o vento e o fogo passam a fundo. Metas (sem voz, loudness de
// cada pista no plano): planos de fogo, jogo - musica entre -4 e -8 LU; calmos <= -10 LU; S27, S09 e S10 <= -8 LU (a perda
// depois de "lost" respira com o vento; os cliques de "Clear brush" e de "Start disaster" ouvem-se). Medido no pacote
// review-v11/som/.
export const GAME_DB: Partial<Record<ShotId, number>> = {
  // fogo: os valores de partida do v11-FIXES (-10 / -8) davam jogo - musica de -8.6 a -10 LU depois do filtro (que tambem baixa a
  // loudness): subiram 1.5-2.5 dB para ficarem dentro de -8..-4 LU. S19: a toma do perito ja esta de madrugada, sem fogo (calmo).
  S01: -8, S02: -7.5, S11: -6.5, S12: -8, S13: -7.5, S17b: -10, S18: -6.5, S19: -8, S27: -8,
  S03: -8, S04: -8, S07: -8, S08: -8, S09: -8, S10: -8, S14: -8, S17a: -8, S21: -8, S23a: -8, S28: -8,
  S15: -8, S16: -8, S20: -8,
};
// v11 (E1d): sem saltos. O som do jogo entra devagar (fotogramas, Easing.inOut(sin)) no 1.o plano (o filme abre a subir em ~0.8 s),
// na entrada da noite (S11, dentro da respiracao antes da 11) e no S17b (o fogo do perito). Os outros ficam como estavam.
// S11 e S27 (v11): o som entra ANTES do corte (FADE_LEAD fotogramas, dentro do handle de antes do clip) e sobe em ~1.5 s, porque
// vem de um silencio (a respiracao antes da 11; o S27 vinha do terminal do S25 e, no v17 (E9), vem do mapa do S23b, os dois sem som do
// jogo): com 0.8 s subia +6 LU em 1 s.
// Nestes dois a subida e uma reta em dB (de FADE_DB ate 0 dB), e nao em amplitude: uma subida em amplitude a partir do zero sobe
// quase tudo no fim. 90 fotogramas = 3 s, a partir de -14 dB.
// v12 (N1): o S11 sobe em 4 s (120 fotogramas; era 3 s): com o drone da noite numa reta de 3.5 s (scripts/score.mjs), o som do jogo passou a
// ser o que mais sobe na entrada da noite (+6.2 LU em 1 s); a 4 s fica <= 6 LU.
const FADE_IN: Partial<Record<ShotId, number>> = { S01: 24, S11: 120, S17b: 15, S27: 90 };
const FADE_LEAD: Partial<Record<ShotId, number>> = { S11: 15, S27: 20 };
const FADE_DB: Partial<Record<ShotId, number>> = { S11: -14, S27: -14 };
// v5: a volta dos graficos sem som do jogo (S05, S22, S23b) as passagens sao mais longas: o som do jogo
// sai em ~0.75 s por cima do grafico e entra ~0.25 s antes do corte, a subir em 0.5 s (a cama fica por baixo).
const LONG_IN = { pre: 8, fade: 15 };
// No fim do filme o som do jogo desce com a imagem (o mesmo escurecimento) e o preto parado fica em silencio.
// v6 (A5): a descida e uma reta em dB (exponencial), de 0 dB a END_SOUND_DB no inicio do preto, onde para (o som do
// jogo e da cama esta entao a ~-64 dBFS, por baixo da cauda da musica). Antes era linear em amplitude: nos ultimos
// 0.2 s do escurecimento a mistura caia ~5 dB por 0.1 s, e a regra do A5 e "nenhum bloco de 0.1 s cai mais de 4 dB".
const END_SOUND_DB = -30;
const endSoundLevel = (frame: number, fps: number) => {
  const { fade, black } = fadeFrames(fps);
  const blackAt = totalFrames(fps) - black;
  const u = (frame - (blackAt - fade)) / fade;
  if (u <= 0) return 1;
  if (u >= 1) return 0;
  return Math.pow(10, (END_SOUND_DB * u) / 20);
};
const GameSoundPart: React.FC<{ part: SoundPart; trim: number; from: number; frames: number; tail: number; pre: number; fadeIn: number; fadeDb?: number }> = ({ part, trim, from, frames, tail, pre, fadeIn, fadeDb }) => {
  const { fps } = useVideoConfig();
  // "pre" fotogramas antes do corte (o som entra antes da imagem), se o clip tiver som para isso
  const lead = Math.min(pre, Math.max(0, trim));
  // v14 (S1): os fotogramas de som que o ficheiro ainda tem depois do corte; a descida acaba antes do fim dele (src/cinemaShots.ts)
  const avail = fileFramesOf(part, fps) - (trim - lead) - (lead + frames);
  const fade = soundFadeOf({ lead, frames, tail, avail });
  return (
    <Sequence name={`Som do jogo: ${part.file}`} from={from - lead} durationInFrames={frames + lead + tail} layout="none">
      <Audio
        src={staticFile(`sound/${part.file}.wav`)}
        trimBefore={Math.max(0, trim - lead)}
        volume={(f) =>
          part.gain *
          voiceLevelAt((from - lead + f) / fps, part.duck) *
          endSoundLevel(from - lead + f, fps) *
          Math.min(
            fadeDb !== undefined
              ? // v11 (E1d): a subida como uma reta em dB (de fadeDb a 0 dB), com 6 fotogramas a sair do silencio
                Math.pow(10, (fadeDb * (1 - interpolate(f, [0, fadeIn], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }))) / 20) * interpolate(f, [0, 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
              : interpolate(f, [0, fadeIn], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) }),
            interpolate(f, [fade.from, fade.to], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) }),
          )
        }
      />
    </Sequence>
  );
};

// v5: a cama de vento (o mesmo vento calmo do jogo, do inicio ao fim), com o mesmo ducking e o mesmo fim.
const Bed: React.FC = () => {
  const { fps } = useVideoConfig();
  return (
    <Sequence name="Cama de vento do jogo (bed.wav, -45 LUFS)" layout="none">
      <Audio
        src={staticFile("sound/bed.wav")}
        volume={(f) => voiceLevelAt(f / fps) * endSoundLevel(f, fps) * interpolate(f, [0, 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
      />
    </Sequence>
  );
};
// v5: o acorde das estrelas do PROPRIO jogo ("win", public/sound/sfx-win.wav, com o ganho do S14) quando o
// cartao das estrelas aparece no S14 ("Two stars"). A musica nao o repete (scripts/score.mjs).
// v6 (A8): com voz, nos primeiros 0.8 s o acorde baixa no maximo 3 dB (>= 0.7 de 0.7); depois, numa rampa de 0.4 s,
// passa ao ducking normal do som do jogo. Fica no mesmo momento (o inset das estrelas entra com "Two").
// v11 (E1): o acorde leva o MESMO ganho do vento do S14 (GAME_DB.S14), como no jogo (era 0.7 sem ganho de plano: ficava 3.7 LU
// acima da musica e subia +5.6 LU em 1 s)
const STARS_GAIN = 0.7 * Math.pow(10, (GAME_DB.S14 ?? 0) / 20);
const StarsChord: React.FC = () => {
  const { fps } = useVideoConfig();
  const from = Math.round((CUE.two - 0.1) * fps); // o inset das estrelas entra 0.1 s antes da voz (Cards.tsx)
  return (
    <Sequence name="Som do jogo: acorde das estrelas (win)" from={from} durationInFrames={2 * fps} layout="none">
      <Audio
        src={staticFile("sound/sfx-win.wav")}
        volume={(f) => {
          const duck = voiceLevelAt((from + f) / fps);
          const keep = interpolate(f, [0.8 * fps, 1.2 * fps], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
          return STARS_GAIN * Math.max(duck, 0.7 * keep);
        }}
      />
    </Sequence>
  );
};

export const SameNight: React.FC<SameNightProps> = ({ playLink, gameSound, music = true, bed = true }) => {
  const { fps } = useVideoConfig();
  const ends = fadeFrames(fps);
  const shots = SHOTS.map((s, i) => {
    const prev = SHOTS[i - 1];
    const dIn = prev ? DISSOLVE_AFTER[prev.id] ?? 0 : 0; // dissolucao de entrada (fotogramas)
    // v18 (E5): a dissolucao comeca dissolveLeadOf(prev) fotogramas antes do corte (por omissao metade: centrada; S21 -> S22: 14, acaba antes)
    const lead = prev ? dissolveLeadOf(prev.id) : 0;
    const tail = (DISSOLVE_AFTER[s.id] ?? 0) / 2;
    const frames = framesOf(s.id, fps);
    const cine = CINEMA[s.id];
    const place = cine ? placeClip(cine.file, { frames, lead, tail, lastK: cine.lastK, endK: END_K[s.id], startK: START_K[s.id] }) : { kCut: 0, fromK: -lead, short: 0 };
    return { ...s, dIn, lead, tail, frames, place };
  });
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {/* FAIXA 1: A IMAGEM */}
      {shots.map((s) => (
        <Sequence key={s.id} name={`${s.id} ${s.what}`} from={cutAt(s.id, fps) - s.lead} durationInFrames={s.frames + s.lead + s.tail} premountFor={fps}>
          <ShotContext.Provider value={{ id: s.id, lead: s.lead, kCut: s.place.kCut, frames: s.frames }}>
            <DissolveIn frames={s.dIn}>{picture(s.id, s.place.fromK, playLink)}</DissolveIn>
          </ShotContext.Provider>
        </Sequence>
      ))}
      {/* FAIXA 2: AS ETIQUETAS DE HONESTIDADE */}
      {labelSegments(fps).map((seg) => (
        <Sequence key={`${seg.from}-${seg.lines[0]}`} name={`Etiqueta: ${seg.lines.join(" · ")}`} from={seg.from} durationInFrames={seg.to - seg.from} layout="absolute-fill">
          <FadingLabel {...seg} />
        </Sequence>
      ))}
      {/* FAIXA 3: AS LEGENDAS */}
      {/* v11 (E3): no cartao final, a legenda 29 leva "  Link in the description" (v12, N4) na mesma linha (com o playLink, nao) */}
      <Captions endcardSuffix={playLink ? null : ENDCARD_SUFFIX} />
      {/* FAIXA 4: o fim escurece tudo (imagem, etiquetas e legendas) e fica preto */}
      <FadeToBlack fade={ends.fade} black={ends.black} />
      {/* SOM 1: A VOZ, uma faixa por frase (public/voice/line-NN.wav), no inicio de cada frase */}
      {LINES.map((l) => {
        const file = voiceFile(l.n);
        if (!file) return null;
        return (
          <Sequence key={`voz-${l.n}`} name={`Voz ${l.n}`} from={Math.round(lineStart(l.n) * fps)} layout="none">
            <Audio src={staticFile(file)} />
          </Sequence>
        );
      })}
      {/* SOM 2: O SOM DO PROPRIO JOGO por baixo (o mesmo audio.js do jogo, conduzido pelo estado gravado em cada fotograma) */}
      {gameSound
        ? shots.flatMap((s) => {
            const cine = CINEMA[s.id];
            const split = SPLIT_SFX[s.id];
            const parts: SoundPart[] = (s.id === "S19"
              ? [{ file: "S18-expert-plan", gain: 0.8, clip: "S18-expert-plan" }]
              : cine && split
                ? [{ file: `${cine.file}-amb`, gain: 1, clip: cine.file, duck: split.amb }, { file: `${cine.file}-sfx`, gain: 1, clip: cine.file, duck: split.sfx }]
                : cine ? [{ file: cine.file, gain: 1, clip: cine.file }] : SOUND_OF[s.id] ?? []
            ).map((p) => ({ ...p, gain: p.gain * Math.pow(10, (GAME_DB[s.id] ?? 0) / 20), duck: p.duck ?? (FIRE_SHOTS.has(s.id) ? SOUND.duckFire : SOUND.duck) }));
            return parts.map((part) => {
              // o som comeca no mesmo fotograma do clip que a imagem (k no corte)
              const pre = part.clip ? (overlays as unknown as { clips?: Record<string, { pre: number }> }).clips?.[part.clip]?.pre ?? 15 : 0;
              const kAtCut = s.id === "S19" ? TRIPTYCH_K + framesOf("S18") : s.id === "S18" ? TRIPTYCH_K : part.clip ? s.place.kCut : Math.round(cutAt(s.id, fps) % (8 * fps));
              const i = SHOTS.findIndex((x) => x.id === s.id);
              const prevSilent = i > 0 && SILENT_SHOTS.has(SHOTS[i - 1].id);
              return (
                <GameSoundPart
                  key={`${s.id}-${part.file}`}
                  part={part}
                  trim={pre + kAtCut}
                  from={cutAt(s.id, fps)}
                  frames={s.frames}
                  tail={soundTailOf(SHOTS[i + 1]?.id)}
                  pre={FADE_LEAD[s.id] ?? (prevSilent ? LONG_IN.pre : 0)}
                  fadeIn={FADE_IN[s.id] ?? (prevSilent ? LONG_IN.fade : 4)}
                  fadeDb={FADE_DB[s.id]}
                />
              );
            });
          })
        : null}
      {gameSound ? <StarsChord /> : null}
      {/* SOM 3 (v5): a cama de vento do jogo, continua */}
      {bed ? <Bed /> : null}
      {/* SOM 4 (v5): A MUSICA, composta em codigo e presa as frases (scripts/score.mjs). O nivel, o ducking por
          baixo da voz e o fim ja vem no ficheiro: o script le a mesma linha do tempo. */}
      {music ? (
        <Sequence name="Musica (scripts/score.mjs)" layout="none">
          <Audio src={staticFile("sound/score.wav")} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};
