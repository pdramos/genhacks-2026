// Uma "placa": um pedaco do ecra do jogo (um cartao), capturado como imagem parada em alta densidade
// (public/stills/<id>.png, a 4 pixeis por pixel CSS). Nada e redesenhado: sao os pixeis do jogo.
// crop = o retangulo da imagem a mostrar (pixeis da imagem); scale = pixeis do video por pixel da imagem.
// No render 4K (--scale=2), scale 0.5 = um pixel da imagem por pixel do video: nunca passamos disso
// (o "push" lento acaba no maximo em ~1.0x), para a letra ficar sempre nitida.
import React from "react";
import { Img, staticFile } from "remotion";
import { COLORS } from "../theme";

export type CropRect = { x: number; y: number; w: number; h: number };

export const StillPlate: React.FC<{
  file: string;
  full: { w: number; h: number }; // tamanho da imagem inteira
  crop?: CropRect;
  scale: number;
  cx: number; // centro da placa no ecra
  cy: number;
  push?: number; // escala extra (1 = nenhuma), animada por quem usa
  origin?: { x: number; y: number }; // v5: o ponto (pixeis da imagem) que fica parado no "push" (omissao: o centro)
  radius?: number;
  framed?: boolean;
  background?: string; // a cor do cartao por tras da imagem
  children?: React.ReactNode; // desenhos por cima, em pixeis da imagem
}> = ({ file, full, crop, scale, cx, cy, push = 1, origin, radius = 26, framed = true, background = "#fff6e5", children }) => {
  const c = crop ?? { x: 0, y: 0, w: full.w, h: full.h };
  const w = c.w * scale;
  const h = c.h * scale;
  return (
    <div
      style={{
        position: "absolute",
        left: cx - w / 2,
        top: cy - h / 2,
        width: w,
        height: h,
        overflow: "hidden",
        borderRadius: radius,
        border: framed ? `5px solid ${COLORS.brown}` : undefined,
        boxShadow: framed ? "0 18px 50px rgba(0,0,0,0.55)" : undefined,
        backgroundColor: background,
        scale: String(push),
        transformOrigin: origin ? `${(origin.x - c.x) * scale}px ${(origin.y - c.y) * scale}px` : undefined,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: full.w * scale,
          height: full.h * scale,
          translate: `${-c.x * scale}px ${-c.y * scale}px`,
        }}
      >
        <Img src={staticFile(`stills/${file}`)} style={{ width: full.w * scale, height: full.h * scale, display: "block" }} />
        {children ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: full.w, height: full.h, transformOrigin: "0 0", scale: String(scale) }}>
            {children}
          </div>
        ) : null}
      </div>
    </div>
  );
};
