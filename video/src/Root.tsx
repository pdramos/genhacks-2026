// Regista as composicoes que o Remotion Studio mostra e que se podem exportar (render).
//   SameNight   = o video (cinema gravado dentro do jogo). A duracao sai das frases (src/narration.ts +
//                 src/data/voiceTiming.ts). Render 4K (ver video/README.md, "Como juntar a voz"):
//     bash scripts/render-chunks.sh out/same-night-v6.mp4 master   (aos pedacos; ver video/README.md, passo 6)
//   SameNightV1 = a versao antiga (gravacoes do ecra), so para comparar.
// Props do SameNight: playLink (o link do jogo no cartao final; null = "link in the description"). v11 (E3): a playtestLine saiu
// (o estudante: "nao se volta a por mais texto no cartao final"; o resultado do questionario vai para a descricao e o Devpost).
import React from "react";
import { Composition, Folder } from "remotion";
import { SameNight } from "./SameNight";
import { FPS, totalFrames } from "./timeline";
import { SameNightV1 } from "./v1/SameNightV1";
import { FPS as FPS_V1, totalFrames as totalFramesV1 } from "./v1/timeline";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SameNight"
        component={SameNight}
        durationInFrames={totalFrames(FPS)}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={{ playLink: null, gameSound: true, music: true, bed: true }}
      />
      <Folder name="Antigo">
        <Composition
          id="SameNightV1"
          component={SameNightV1}
          durationInFrames={totalFramesV1(FPS_V1)}
          fps={FPS_V1}
          width={1920}
          height={1080}
          defaultProps={{ voiceSrc: null }}
        />
      </Folder>
    </>
  );
};
