// LEGENDAS PARA O YOUTUBE (.srt), a partir da linha do tempo do video (v5).
// O texto e o das legendas do video (= as frases do SCRIPT.md, palavra a palavra, com as mesmas quebras em
// cartoes) e os tempos sao os do filme (src/timeline.ts CARDS). Assim a faixa de legendas do YouTube diz
// exatamente o mesmo que o video, e quem ve sem som (ou com o leitor de ecra) tem o texto certo.
// Correr outra vez depois de juntar a voz (os tempos mudam com a voz verdadeira).
// Uso (na pasta video/): node scripts/export-srt.mjs [out/same-night.en.srt]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS, fadeFrames, totalFrames } from '../src/timeline.ts';

const VIDEO = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] ?? join(VIDEO, 'out/same-night.en.srt');
const stamp = (s) => {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000), r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(r).padStart(3, '0')}`;
};
// No video, a legenda 29 fica dentro do cartao final e escurece com ele (src/scenes/EndCard.tsx, FadeToBlack, com os fotogramas de
// fadeFrames: de fim - black - fade ate fim - black). v16 (N5): no .srt a ultima legenda acaba quando COMECA o escurecimento (antes
// acabava no inicio do preto, depois de a imagem ja estar preta).
const ends = fadeFrames(30);
const fadeStart = (totalFrames() - ends.black - ends.fade) / 30;
const endOf = (c, i) => (i === CARDS.length - 1 ? Math.min(c.to, fadeStart) : c.to);
const blocks = CARDS.map((c, i) => `${i + 1}\n${stamp(c.from)} --> ${stamp(endOf(c, i))}\n${c.text}\n`);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, blocks.join('\n'), 'utf8');
console.log(`escrito ${out}: ${CARDS.length} legendas, de ${stamp(CARDS[0].from)} a ${stamp(endOf(CARDS.at(-1), CARDS.length - 1))} (o escurecimento final comeca em ${stamp(fadeStart)})`);
