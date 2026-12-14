// Um plano de cinema gravado DENTRO do jogo (public/cinema/<file>.mp4): 3840x2160, 30 fps.
// O motor grava fotogramas a mais antes e depois do plano (os "handles": v4 = 1 s antes e 2 s depois),
// para o plano poder esticar quando a voz verdadeira for mais lenta. k = fotograma do plano no sidecar
// (k = 0 e o 1.o fotograma do plano; k < 0 = handle de antes). "fromK" = o k no 1.o fotograma da Sequence.
// Mostra-se a 1920x1080 na composicao; no render 4K (--scale=2) cada pixel do ficheiro vai direto
// para um pixel do video final: sem zoom digital.
import React from "react";
import { Video } from "@remotion/media";
import { staticFile } from "remotion";
import { placeClipWith, type ClipInfo } from "../cinemaShots";
import overlays from "../data/overlays.json";

const CLIPS = (overlays as unknown as { clips?: Record<string, ClipInfo> }).clips ?? {};
export const clipInfo = (file: string): ClipInfo => CLIPS[file] ?? { pre: 15, main: 100000, post: 30 };
export const placeClip = (file: string, opts: { frames: number; lead?: number; tail?: number; lastK?: number; endK?: number; startK?: number }) => placeClipWith(clipInfo(file), opts);

export const CinemaClip: React.FC<{ file: string; fromK?: number; style?: React.CSSProperties }> = ({ file, fromK = 0, style }) => (
  <Video
    name={file}
    src={staticFile(`cinema/${file}.mp4`)}
    trimBefore={clipInfo(file).pre + fromK}
    muted
    style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, ...style }}
  />
);
