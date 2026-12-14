// As placas com os CARTOES DO JOGO: imagens paradas capturadas a DSF 8 (8 pixeis por pixel CSS)
// em public/stills/hd/ (o motor de captura, com a mesma receita dos stills DSF 4 de public/stills/).
// Nada e redesenhado: sao os pixeis do jogo. Regra A7: no 4K, nunca acima de 1.0x da resolucao
// capturada, ou seja, escala <= 0.5 (pixeis do desenho 1080p por pixel da imagem), contando com o push.
//   S06  os tres planos: os tres nomes e as barras (os numeros e as estrelas ficam de fora: so aparecem no triptico S18).
//        As linhas revelam-se uma a uma. v12 (M3): o rotulo do video "Houses saved" por cima das barras (diz o que medem).
//        v11 (E4): sem o titulo do cartao ("Same night, three plans", que a frase 18 diz
//        mais tarde): 9 palavras, que se leem em 4.5 s (a regra de leitura do estudante).
//   S14  inset das estrelas e do quartel "Safe" (noite do teu plano), sem o titulo "The fire is out".
//   S15  a licao do jogo, v11 (E4): so "On this same night the expert plan saved 13 more houses" (o resto da frase do jogo fica
//        tapado com a cor do cartao), sublinhada com a voz.
//   S16  v11 (E4): so o botao "Try again (same night)", com o anel e o "carregar".
//   v4: S15 e S16 sao o MESMO cartao do jogo capturado com a janela estreita (400 px: o proprio CSS do jogo
//   parte o texto em 4 linhas), GRANDE no ecra (letra de ~54 px a 1080p = ~11 px num telemovel de 390 px),
//   por cima do ultimo fotograma do S14 (a manha do teu plano, o fundo do proprio jogo) desfocado e escuro.
//   S20  o cartao do perito: "Village saved!", 3 estrelas, 194/194 (SEM "Your plan": correcao a).
//   S27  inset do cartao da noite sem plano: quartel "Lost" (o espelho do "Safe" do S14).
import React from "react";
import { Easing, Img, interpolate, staticFile } from "remotion";
import { StillPlate } from "../components/StillPlate";
import { CUE } from "../narration";
import { COLORS, FONT } from "../theme";
import { clamp, cueIn, shotSeconds, useShotSeconds, useShotTime } from "./shotClock";

const BG = { backgroundColor: COLORS.night, position: "absolute", inset: 0 } as const;
// v18 (N4): um movimento que arranca devagar e depois segue a velocidade CONSTANTE ate ao fim (nunca para antes do corte): a velocidade sobe
// em linha reta durante a fracao r do plano e depois fica igual; x e u vao de 0 a 1
export const PUSH_EASE_IN = (u: number, r: number) => {
  const v = 1 / (1 - r / 2);
  return u < r ? (v * u * u) / (2 * r) : v * (u - r / 2);
};

// ---------- S06 ----------
// Pixeis da imagem hd/S06.png (4688x1200): as linhas do cartao (teu plano, nada, perito).
// v4: a 1.a linha ja esta no 1.o fotograma (o cartao nunca aparece vazio); as outras entram a seguir.
const S06_ROWS = [
  { y0: 236, y1: 526, at: -1 },
  { y0: 536, y1: 842, at: 0.35 },
  { y0: 876, y1: 1100, at: 0.75 },
];
// v12 (M3): o rotulo do VIDEO "Houses saved" por cima da coluna das barras (no jogo, src/render/ui/hud.js compareSection, cada barra
// e "casas salvas / total"). As mesmas palavras das caixas do triptico (S18): liga os dois ecras. Fora do recorte do still, no estilo
// do titulo do S22 (creme, 56 px, peso 600), centrado na coluna das barras (no still, x ~1075-3454: no ecra x ~610-1752, centro
// 1181) e por cima da placa (que comeca em y ~238 no fim do push). Entra com as barras (a 1.a linha ja esta no 1.o fotograma).
const S06_LABEL = { cx: 1181, bottom: 222, size: 56 };
export const S06ThreePlans: React.FC = () => {
  const t = useShotTime();
  const dur = useShotSeconds();
  const push = interpolate(t, [0, dur], [1, 1.04], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const label = interpolate(t, [0, 0.3], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <div style={BG}>
      <div
        style={{
          position: "absolute",
          left: S06_LABEL.cx - 400,
          width: 800,
          top: S06_LABEL.bottom - S06_LABEL.size * 1.12,
          textAlign: "center",
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: S06_LABEL.size,
          lineHeight: 1.12,
          color: COLORS.cream,
          whiteSpace: "nowrap",
          opacity: label,
        }}
      >
        Houses saved
      </div>
      {/* corte ate x 3560: os numeros e as estrelas ficam de fora (so aparecem no S18), com 40 px de margem branca */}
      {/* v11 (E4): o corte comeca em y 232, por baixo do titulo do cartao (a 1.a linha, "Your plan", comeca em y ~270). 0.48 -> 0.499
          com o push (abaixo de 0.5) */}
      <StillPlate file="hd/S06.png" full={{ w: 4688, h: 1200 }} crop={{ x: 48, y: 232, w: 3512, h: 888 }} scale={0.48} cx={960} cy={460} push={push} background="#ffffff">
        {/* o fim da linha destacada "Your plan": a mesma moldura do cartao, fechada com cantos redondos
            (sem isto, o destaque saia cortado a direito pela borda da placa) */}
        <div style={{ position: "absolute", left: 3434, top: 240, width: 200, height: 290, backgroundColor: "#ffffff" }} />
        <div style={{ position: "absolute", left: 3434, top: 268, width: 90, height: 232, boxSizing: "border-box", backgroundColor: "rgb(255,231,189)", borderStyle: "solid", borderColor: COLORS.brown, borderWidth: "16px 16px 16px 0", borderRadius: "0 96px 96px 0" }} />
        {S06_ROWS.map((r) => (
          // Cada linha aparece por inteiro (um veu branco, a cor do cartao, que se desvanece):
          // as barras nunca se veem cortadas a direito.
          <div
            key={r.y0}
            style={{
              position: "absolute",
              left: 0,
              top: r.y0,
              width: 3600,
              height: r.y1 - r.y0,
              backgroundColor: "#ffffff",
              opacity: interpolate(t, [r.at, r.at + 0.3], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) }),
            }}
          />
        ))}
      </StillPlate>
    </div>
  );
};

// ---------- S14 ----------
export const S14Inset: React.FC = () => {
  const t = useShotTime();
  const at = cueIn(CUE.two, "S14") - 0.1;
  const p = interpolate(t, [at, at + 0.35], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  if (p <= 0) return null;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: p, translate: `${(1 - p) * 30}px 0px` }}>
      {/* corta a borda da pilula escura do titulo "The fire is out" (correcao d) e as margens do cartao.
          v4: corte justo (so as estrelas e as duas caixas) e 10% maior: "181" com ~37 px a 1080p. Mais do que isto
          tapava a manga do quartel no fim do plano (a camara orbita e a manga sobe ate y ~370). */}
      <StillPlate file="hd/S14-inset.png" full={{ w: 4928, h: 1452 }} crop={{ x: 80, y: 96, w: 4768, h: 1270 }} scale={0.215} cx={1367} cy={287} radius={22} />
    </div>
  );
};

// ---------- S15 + S16 ----------
// O fundo: o ultimo fotograma do S14 (public/stills/S14-bg.jpg, tirado do clip do S14), desfocado e escuro,
// com um push lento. E o proprio jogo por tras do cartao (no jogo, o cartao aparece por cima da vila).
// v14 (N3): UM SO FUNDO do S15 ao S16. O push e uma reta: 1.00 no inicio do S15, 1.03 no fim dele (BACKDROP_PUSH), e o S16 CONTINUA a mesma
// reta (no v13 o S16 recomecava em ~1.017: um pequeno salto de escala no corte). O fundo continua parado e desfocado (Ronda v4).
const BACKDROP_PUSH = 0.03;
const backdropScale = (sinceS15: number) => 1 + (BACKDROP_PUSH * sinceS15) / shotSeconds("S15");
const GameBackdrop: React.FC<{ sinceS15: number }> = ({ sinceS15 }) => (
  <div style={{ position: "absolute", inset: 0, overflow: "hidden", backgroundColor: COLORS.night }}>
    <Img
      src={staticFile("stills/S14-bg.jpg")}
      style={{
        position: "absolute",
        left: -40,
        top: -22,
        width: 2000,
        height: 1125,
        filter: "blur(16px) brightness(0.42) saturate(0.85)",
        scale: String(backdropScale(Math.max(0, sinceS15))),
      }}
    />
  </div>
);

// Na imagem hd/S15-phone.png (2368x775, DSF 8, janela de 400 px): 4 linhas de texto (medido nos pixeis).
// "the expert plan saved 13" = linha 1, x 1017-2195 (base ~y 238); "more houses" = linha 2, x 103-700 (base ~y 368).
const S15_UNDER = [
  { x0: 1017, x1: 2195, y: 240 },
  { x0: 103, x1: 700, y: 372 },
];
// v5: push-in lento (1.00 -> 1.06, inOutSine) para a frase "the expert plan saved 13 more houses" (o fim da
// linha 1 e o inicio da linha 2: o ponto parado e o meio dessa frase). Regra A7: a escala base desce para
// 0.5 / 1.06, para o fim do push ficar em 0.5 (1 pixel da imagem por pixel do video 4K, nunca mais).
const S15_PUSH = 1.06;
// v11 (E4): a mascara do resto da 2.a linha (medida nos pixeis: "houses" acaba em x 699, os dois pontos comecam em x 712; a 2.a
// linha vai de y 276 a 352)
const S15_MASK = { x: 705, y0: 262, y1: 420 };
const S15_ORIGIN = { x: 1150, y: 240 };
export const S15Lesson: React.FC = () => {
  const t = useShotTime();
  const dur = useShotSeconds();
  const push = interpolate(t, [0, dur], [1, S15_PUSH], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const from = cueIn(CUE.expert15, "S15") - 0.05;
  const to = cueIn(CUE.houses15, "S15") + 0.35;
  // o sublinhado anda pelas duas linhas como uma so (proporcional ao comprimento de cada uma)
  const total = S15_UNDER.reduce((sum, u) => sum + (u.x1 - u.x0), 0);
  const done = interpolate(t, [from, to], [0, total], clamp);
  return (
    <>
      <GameBackdrop sinceS15={t} />
      {/* scale 0.5/1.06 -> 0.5 no fim do push (1 pixel da imagem por pixel do video 4K, nunca mais); 1070x321 -> 1134x340 px */}
      {/* v11 (E4): o recorte acaba por baixo da 2.a linha (a 3.a comeca em y 427) e o resto da 2.a linha (": firebreaks and cleared
          scrub", de x 705) fica tapado com o branco do cartao: so as palavras do jogo ate "13 more houses", pela ordem */}
      <StillPlate file="hd/S15-phone.png" full={{ w: 2368, h: 775 }} crop={{ x: 40, y: 70, w: 2268, h: 340 }} scale={0.5 / S15_PUSH} cx={960} cy={470} push={push} origin={S15_ORIGIN} radius={26} background="#ffffff">
        <div style={{ position: "absolute", left: S15_MASK.x, top: S15_MASK.y0, width: 2368 - S15_MASK.x, height: S15_MASK.y1 - S15_MASK.y0, backgroundColor: "#ffffff" }} />
        {S15_UNDER.map((u, i) => {
          const before = S15_UNDER.slice(0, i).reduce((sum, v) => sum + (v.x1 - v.x0), 0);
          const len = Math.max(0, Math.min(u.x1 - u.x0, done - before));
          return <div key={u.y} style={{ position: "absolute", left: u.x0, top: u.y, width: len, height: 20, borderRadius: 10, backgroundColor: COLORS.orange }} />;
        })}
      </StillPlate>
    </>
  );
};

// Na imagem hd/S16-phone.png (3072x1144, DSF 8): o botao "Try again (same night)" ocupa x 304-1840, y 618-988
// (os botoes partem-se em duas linhas no ecra estreito: The law | Look around / Try again | Play again).
const TRY = { x: 304, y: 618, w: 1536, h: 370 };
export const S16Buttons: React.FC = () => {
  const t = useShotTime();
  const at = cueIn(CUE.try16, "S16");
  const ring = interpolate(t, [at - 0.15, at], [0, 1], clamp);
  // "carregar" no botao: 0.97 durante 120 ms
  const press = interpolate(t, [at, at + 0.06, at + 0.18], [1, 0.97, 1], clamp);
  return (
    <>
      <GameBackdrop sinceS15={t + shotSeconds("S15")} />
      {/* v11 (E4): so o botao "Try again (same night)" (e o anel): os botoes de cima acabam em y 570, o "Play again" comeca em x 1920 */}
      <StillPlate file="hd/S16-phone.png" full={{ w: 3072, h: 1144 }} crop={{ x: 240, y: 572, w: 1660, h: 468 }} scale={0.5} cx={960} cy={470} radius={26}>
        {/* por baixo do botao "carregado": a cor do cartao (sem isto, o botao a encolher deixava ver a borda original) */}
        <div style={{ position: "absolute", left: TRY.x, top: TRY.y, width: TRY.w, height: TRY.h, backgroundColor: "#fff6e5" }} />
        <div style={{ position: "absolute", left: TRY.x, top: TRY.y, width: TRY.w, height: TRY.h, overflow: "hidden", scale: String(press), backgroundColor: "#fff6e5" }}>
          <Img src={staticFile("stills/hd/S16-phone.png")} style={{ position: "absolute", left: -TRY.x, top: -TRY.y, width: 3072, height: 1144 }} />
        </div>
        <div
          style={{
            position: "absolute",
            left: TRY.x - 40,
            top: TRY.y - 40,
            width: TRY.w + 80,
            height: TRY.h + 80,
            borderRadius: 140,
            border: `26px solid ${COLORS.orange}`,
            boxSizing: "border-box",
            opacity: ring,
          }}
        />
      </StillPlate>
    </>
  );
};

// ---------- S20 ----------
export const S20VillageSaved: React.FC = () => {
  const t = useShotTime();
  const dur = useShotSeconds();
  // v18 (N4, novo-produtor-youtube): o push nao para antes do corte (com inOut(sin) e 1.03 os ultimos ~2.4 s ficavam iguais): 1.00 -> 1.04 com
  // a velocidade a subir so no 1.o segundo e depois constante ate ao corte (escala 0.34 x 1.04 = 0.354, abaixo do limite de nitidez 0.5)
  const push = 1 + 0.04 * PUSH_EASE_IN(interpolate(t, [-0.2, dur], [0, 1], clamp), Math.min(0.5, 1 / (dur + 0.2)));
  return (
    <div style={BG}>
      <StillPlate file="hd/S20.png" full={{ w: 4928, h: 1940 }} crop={{ x: 0, y: 80, w: 4928, h: 1860 }} scale={0.34} cx={960} cy={430} push={push} />
    </div>
  );
};

// ---------- S27 ----------
// O cartao do proprio jogo ("Lost · Fire station") entra exatamente em "Even the fire station was lost",
// por cima e a esquerda do quartel (o sitio do quadro sem aneis vermelhos nem legenda: medido nos marcadores
// do sidecar de t=6.7 ao fim). O anel laranja a volta do quartel (Play.tsx) aponta para ele ao mesmo tempo.
export const S27StationLost: React.FC = () => {
  const t = useShotTime();
  const at = cueIn(CUE.even, "S27");
  const p = interpolate(t, [at, at + 0.35], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  if (p <= 0) return null;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: p, translate: `0px ${(1 - p) * 20}px` }}>
      <StillPlate file="hd/S27-inset.png" full={{ w: 2512, h: 1068 }} scale={0.207} cx={1262} cy={333} radius={20} />
    </div>
  );
};
