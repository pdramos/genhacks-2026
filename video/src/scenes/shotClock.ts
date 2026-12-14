// Ajudas de tempo para as cenas.
// Cada plano esta numa Sequence que comeca no seu corte (ou meia dissolucao antes, "lead").
// tShot = segundos desde o CORTE do plano (pode ser negativo durante a dissolucao de entrada).
// cueIn(cue, id) = um momento da voz (segundos do filme, src/narration.ts CUE) em segundos do plano.
// v4: o plano sabe tambem que fotograma do clip de cinema esta no corte (kCut: 0 normalmente; negativo
// quando a voz pede mais tempo e o plano usa o handle de ANTES; ver placeClip em components/CinemaClip.tsx).
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { cutAt, FPS, framesOf, type ShotId } from "../timeline";

export type ShotInfo = { id: ShotId | null; lead: number; kCut: number; frames: number };
export const ShotContext = React.createContext<ShotInfo>({ id: null, lead: 0, kCut: 0, frames: 0 });

// Segundos desde o corte do plano. "lead" so para quem esta fora de um ShotContext.
export const useShotTime = (lead?: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ctx = React.useContext(ShotContext);
  return (frame - (lead ?? ctx.lead)) / fps;
};
// O fotograma do clip de cinema (k do sidecar) que esta no ecra agora.
export const useClipK = () => {
  const frame = useCurrentFrame();
  const ctx = React.useContext(ShotContext);
  return frame - ctx.lead + ctx.kCut;
};
export const useShotSeconds = () => {
  const ctx = React.useContext(ShotContext);
  return ctx.frames / FPS;
};

export const cueIn = (cueSec: number, id: ShotId) => cueSec - cutAt(id) / FPS;
export const shotSeconds = (id: ShotId) => framesOf(id) / FPS;

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
