#!/usr/bin/env bash
# RENDER DO VIDEO AOS PEDACOS (v5). Um render inteiro em 4K ja parou a meio ("Timeout while extracting frame":
# o descodificador do browser ficou preso num plano 4K). Aqui ha UM bundle do Remotion, a imagem e feita em
# pedacos de ate 1020 fotogramas (um pedaco que falhe repete-se sozinho, sem perder os outros), o som do filme
# inteiro faz-se num so wav, e no fim junta-se tudo sem recodificar a imagem.
#
# Uso (na pasta video/):
#   bash scripts/render-chunks.sh out/same-night-final.mp4            (master 4K, o que se publica)
#   bash scripts/render-chunks.sh out/same-night-preview.mp4 preview  (1080p, crf 18, para ver depressa)
#
# A CACHE (os pedacos ja feitos) guarda-se em out/.render-<nome>/ e e INVALIDADA por um hash de tudo o que muda
# a imagem ou o som: src/ (narration.ts, timeline.ts, voiceTiming.ts, overlays.json, as cenas...), os sidecars e
# os clips de public/cinema/, public/stills/, public/sound/ (o som do jogo, a cama de vento e a musica score.wav),
# public/voice/ (a voz) e scripts/score.mjs. Se o hash mudar, os pedacos e o som antigos sao apagados.
# Verificacao automatica no fim: o numero de fotogramas = totalFrames() da linha do tempo; e, com voz, a loudness
# integrada tem de ficar entre -15 e -13.5 LUFS (fora disso o som esta errado: wav antigo, voz em falta ou musica
# alta demais). Sem voz (so musica, som do jogo e cama) fica cerca de -24 a -22 LUFS e o script so a mostra.
# v6 (N4): com voz, o master leva um GANHO FIXO para -14 LUFS (o YouTube baixa o que passa de -14, mas nao sobe o que
# fica abaixo) e true peak <= -1.5 dBTP; o limitador so entra se o ganho levar os picos acima de -2 dBFS.
set -u
OUT="${1:?uso: bash scripts/render-chunks.sh <saida.mp4> [master|preview]}"
MODE="${2:-master}"
# no Git Bash do Windows, "pwd -W" da o caminho do Windows (C:/...): o ffmpeg le os caminhos da lista do concat
# tal e qual (com /c/... falhava a juntar); noutros sistemas fica o pwd normal
V="$(cd "$(dirname "$0")/.." && (pwd -W 2>/dev/null || pwd))"
cd "$V"
NAME="$(basename "$OUT" .mp4)"
W="${RENDER_WORK:-$V/out/.render-$NAME}"
B="$W/bundle"
mkdir -p "$W/tmp"
# os ficheiros temporarios do Remotion ficam dentro da pasta do render (no v5, uma pasta temporaria do sistema
# desapareceu a meio de um pedaco; o pedaco repetiu-se sozinho, mas assim nada de fora lhes mexe)
export TMP="$W/tmp" TEMP="$W/tmp" TMPDIR="$W/tmp"

# o total de fotogramas sai da linha do tempo (muda quando as frases mudam)
TOTAL=$(node -e 'import("./src/timeline.ts").then((m) => console.log(m.totalFrames()))' 2>/dev/null)
[ -n "$TOTAL" ] || { echo "FALHOU: nao consegui ler o total de fotogramas"; exit 1; }
HAS_VOICE=$(node -e 'import("./src/narration.ts").then((m) => console.log(m.LINES.some((l) => m.voiceFile(l.n)) ? 1 : 0))' 2>/dev/null)
echo "== $NAME ($MODE): $TOTAL fotogramas; voz: $HAS_VOICE"

# ---------- o hash (a cache so serve se nada mudou) ----------
HASH=$( {
  find src public/stills public/sound scripts/score.mjs -type f -print0 2>/dev/null | sort -z | xargs -0 sha1sum
  find public/voice -type f -print0 2>/dev/null | sort -z | xargs -0 -r sha1sum
  # os clips 4K sao grandes: o tamanho e a data chegam (mudam sempre que o motor grava de novo); os sidecars, o conteudo
  find public/cinema -name '*.json' -print0 | sort -z | xargs -0 sha1sum
  find public/cinema -name '*.mp4' -print0 | sort -z | xargs -0 stat -c '%n %s %Y'
  echo "$MODE $TOTAL"
} | sha1sum | cut -c1-16 )
if [ "$(cat "$W/hash" 2>/dev/null)" != "$HASH" ]; then
  echo "== hash novo ($HASH): apago os pedacos, o som e o bundle antigos"
  rm -rf "$W/chunks" "$W/audio.wav" "$B"
  echo "$HASH" > "$W/hash"
fi
mkdir -p "$W/chunks"

if [ "$MODE" = master ]; then
  ARGS="--scale=2 --image-format=png --color-space=bt709 --pixel-format=yuv420p --crf=12 --x264-preset=slow"
else
  ARGS="--color-space=bt709 --pixel-format=yuv420p --crf=18"
fi

# ---------- 0. o bundle (uma vez) ----------
if [ ! -s "$B/index.html" ]; then
  echo "== bundle $(date +%T)"
  npx remotion bundle --out-dir="$B" --log=warn || { echo "FALHOU o bundle"; exit 1; }
fi

# ---------- 1. o som do filme inteiro (voz, som do jogo, cama de vento e musica) ----------
if [ ! -s "$W/audio.wav" ]; then
  echo "== som $(date +%T)"
  npx remotion render "$B" SameNight "$W/audio.wav" --codec=wav --log=warn || { echo "FALHOU o som"; exit 1; }
fi

# ---------- 2. os pedacos de imagem ----------
STEP=1020
: > "$W/chunks/list.txt"
i=0
for ((a=0; a<TOTAL; a+=STEP)); do
  b=$((a+STEP-1)); [ $b -ge $TOTAL ] && b=$((TOTAL-1))
  f=$(printf "%s/chunks/part-%02d.mp4" "$W" $i)
  echo "file '$f'" >> "$W/chunks/list.txt"
  if [ -s "$f.ok" ]; then echo "== pedaco $i ($a-$b) ja feito"; i=$((i+1)); continue; fi
  for try in 1 2 3; do
    echo "== pedaco $i ($a-$b) tentativa $try $(date +%T)"
    if npx remotion render "$B" SameNight "$f" --frames=$a-$b --muted $ARGS --log=warn; then
      n=$(ffprobe -v error -count_packets -select_streams v:0 -show_entries stream=nb_read_packets -of csv=p=0 "$f")
      if [ "$n" = "$((b-a+1))" ]; then echo "$n" > "$f.ok"; echo "   ok $n fotogramas $(date +%T)"; break; fi
      echo "   numero de fotogramas errado: $n"
    fi
  done
  [ -s "$f.ok" ] || { echo "FALHOU o pedaco $i"; exit 1; }
  i=$((i+1))
done

# ---------- 3. juntar: a imagem copiada sem recodificar + o som em AAC 384k (v16, N6: o que o YouTube recomenda para AAC estereo) ----------
# Um limitador de seguranca a -2 dBFS (so atua se algum pico passar; o objetivo e true peak <= -1.5 dBTP).
# v17 (N5): latency=1 nos dois limitadores: o alimiter compensa o seu atraso (lookahead), e o som do master fica alinhado com a imagem
# (0 amostras de atraso, medido por correlacao cruzada do master contra o wav da mistura).
echo "== juntar $(date +%T)"
mkdir -p "$(dirname "$OUT")"
AF="alimiter=limit=0.794:attack=2:release=60:level=false:latency=1"
if [ "$HAS_VOICE" = 1 ]; then
  # v6 (N4): com voz, um ganho FIXO para -14 LUFS (o nivel do YouTube); o limitador (-3 dBFS) so se o ganho levar os
  # picos acima de -2 dBFS
  ALOUD=$(ffmpeg -hide_banner -nostats -i "$W/audio.wav" -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary:/,$p')
  AI=$(echo "$ALOUD" | sed -n 's/^ *I: *\(-\{0,1\}[0-9.]*\) LUFS/\1/p' | head -1)
  ATP=$(echo "$ALOUD" | sed -n 's/^ *Peak: *\(-\{0,1\}[0-9.]*\) dBFS/\1/p' | tail -1)
  G=$(awk -v i="$AI" 'BEGIN { printf "%.2f", -14 - i }')
  LIM=$(awk -v t="$ATP" -v g="$G" 'BEGIN { print (t + g > -2.0) ? 1 : 0 }')
  AF="volume=${G}dB"
  [ "$LIM" = 1 ] && AF="$AF,alimiter=limit=0.708:attack=2:release=60:level=false:latency=1"
  echo "   com voz: o som do render mede $AI LUFS (true peak $ATP dBTP); ganho fixo de $G dB para -14 LUFS (limitador: $LIM)"
fi
ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i "$W/chunks/list.txt" -i "$W/audio.wav" \
  -map 0:v:0 -map 1:a:0 -c:v copy -af "$AF" -c:a aac -b:a 384k -ar 48000 \
  -shortest -movflags +faststart "$OUT" || { echo "FALHOU juntar"; exit 1; }

# ---------- 4. verificar ----------
N=$(ffprobe -v error -count_packets -select_streams v:0 -show_entries stream=nb_read_packets -of csv=p=0 "$OUT")
LOUD=$(ffmpeg -hide_banner -nostats -i "$OUT" -map 0:a:0 -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary:/,$p')
I=$(echo "$LOUD" | sed -n 's/^ *I: *\(-\{0,1\}[0-9.]*\) LUFS/\1/p' | head -1)
TP=$(echo "$LOUD" | sed -n 's/^ *Peak: *\(-\{0,1\}[0-9.]*\) dBFS/\1/p' | tail -1)
echo "== $OUT: $N fotogramas (esperado $TOTAL); som $I LUFS integrado, true peak $TP dBTP"
BAD=0
[ "$N" = "$TOTAL" ] || { echo "ERRO: o numero de fotogramas nao bate certo"; BAD=1; }
if [ "$HAS_VOICE" = 1 ]; then
  awk -v i="$I" 'BEGIN { exit !(i >= -15 && i <= -13.5) }' || { echo "ERRO: com voz, o som devia ficar entre -15 e -13.5 LUFS (wav antigo, voz em falta ou musica alta demais?)"; BAD=1; }
else
  echo "   (sem voz: so musica, som do jogo e cama de vento; esperado cerca de -24 a -22 LUFS)"
fi
awk -v t="$TP" 'BEGIN { exit !(t <= -1.5) }' || echo "AVISO: true peak acima de -1.5 dBTP"
# v13 (N6): sem voz o master fica a ~-26 LUFS e o YouTube nao sobe o que fica abaixo de -14: este master e so para rever
if [ "$HAS_VOICE" != 1 ]; then
  echo ""
  echo "!!! SEM VOZ: este master fica a ~-26 LUFS. NAO enviar para o YouTube (so para rever) !!!"
  echo ""
fi
echo "== FIM $MODE $(date +%T)"
exit $BAD
