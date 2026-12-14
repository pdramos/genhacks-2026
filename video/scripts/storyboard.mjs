// Escreve o storyboard do video (v6; v11: com a regra de leitura dos ecras; v12: S05, S06, S21, S22 e S23b novos; v13: os respiros E5; v14: a ordem nova dos respiros; v15: sem a frase 6 e o S06 (E6), o S09 nos planos do jogo (E5); v16: as 120 noites no S22 (E7) e o que e um teste no S25 (E8); v17: sem a frase 25 e o S25 (E9), a ponte S21 -> S22 e a 1.a noite em grande (E7); v19: a etiqueta do S22 com "sped up" (N2), os aneis do S08 (S1) e o vale do S18 (N1); v20: o fundo da caixa da etiqueta do S22 (N1) e os aneis do S09 (N2), pelas notas do shotlist) (plano a plano: tempo, imagem, etiqueta, legendas exatas, ficheiro),
// a partir de src/timeline.ts, src/narration.ts e src/data/shotlist.json, para nunca ficar desatualizado.
// Os tempos sao os da voz que estiver em src/data/voiceTiming.ts (sem voz: o ritmo de referencia, 2.1 palavras/s).
// Uso (na pasta video/): node scripts/storyboard.mjs > storyboard.md
import { readFileSync, existsSync } from 'node:fs';
import { SHOTS, FPS, cutAt, framesOf, DISSOLVE_AFTER, dissolveLeadOf, totalFrames, CARDS, CARD_GAPS, GAP_FRAMES, LINE_TIMES } from '../src/timeline.ts';
import { LINES, REF_PACE, wordsOf, readReport, readReportE5, ELASTIC } from '../src/narration.ts';
import { VOICE } from '../src/data/voiceTiming.ts';

const list = JSON.parse(readFileSync(new URL('../src/data/shotlist.json', import.meta.url), 'utf8'));
const byId = Object.fromEntries(list.shots.map((s) => [s.id, s]));
const mmss = (sec) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, '0')}`;
const FILE = {
  S05: 'codigo (src/scenes/Proof.tsx ProofMini + src/data/proof.json: v12, so o mapa oficial, "What really burned", sem numero)',
  S15: 'public/stills/hd/S15-phone.png (DSF 8, janela do jogo de 400 px; v11: so ate "13 more houses") sobre public/stills/S14-bg.jpg (desfocado)',
  S16: 'public/stills/hd/S16-phone.png (DSF 8, janela do jogo de 400 px; v11: so o botao "Try again (same night)") sobre public/stills/S14-bg.jpg (desfocado)',
  S17a: 'public/cinema/S17a-a.mp4 + S17a-b.mp4 (motion control)',
  S18: 'public/cinema/S18-doing-nothing.mp4 + S18-your-plan.mp4 + S18-expert-plan.mp4 (2.5x; v11: regravadas com handles maiores)',
  S19: 'public/cinema/S18-expert-plan.mp4 (continua a toma do S18, 2.5x)',
  S20: 'public/stills/hd/S20.png (DSF 8)',
  S21: 'public/cinema/S21.mp4 (v13, E5: regravado; a orbita acaba parada antes de "So we played"; v16, E7: sem os aneis e a etiqueta, o corte cai em "So we played")',
  S22: 'codigo + dados do simulador (v17, E7: a ponte do S21 para o mapa da 1.a noite do perito, alinhado pelos cantos (homografia); a 1.a noite em grande, a 2.a em medio, o rotulo "Each time, the fire starts at a random ?"; S1: o contador fica por cima das barras; v16, E7: src/scenes/Nights.tsx + src/data/nights120.json, gerado por scripts/nights120.mjs com o simulador do jogo, sementes 1-120: as 120 noites a jogar e as barras 68 e 10 a nascer delas; v16, N2: "Whole village saved, out of every 100 nights played"; v13, N2: o "10" em #ff7a5c)',
  S23b: 'codigo (src/scenes/Proof.tsx Proof + src/data/proof.json: v13, UM mapa de 768 px de y 80 a 848 (N1): o real e um preenchimento vermelho, o nosso fogo uma linha laranja; a direcao, nao a forma; v14, S3: o ponto do inicio diz "near the real start")',
};
const words = LINES.reduce((s, l) => s + wordsOf(l.n), 0);
const out = [];
out.push('# Storyboard do video v20 (Same Night)\n');
// v15 (E6): a frase 6 e o cartao S06 sairam (decisao do estudante): 28 frases, numeradas 1-5 e 7-29
out.push(`Frases: ${LINES.length} (${LINES.map((l) => l.n).join(', ')}); v15 (E6): a frase 6 ("After the fire, you compare three plans.") e o cartao S06 sairam; o S05 corta direto para o S07. v17 (E9): a frase 25 ("Anyone can rerun our tests.") e o S25 (o terminal) sairam; o mapa do S23b corta direto para o S27. A numeracao das outras frases e os ids dos planos nao mudaram.\n`);
out.push(`Gerado por \`node scripts/storyboard.mjs\`. Total ${mmss(totalFrames(FPS) / FPS)} (${totalFrames(FPS)} fotogramas a ${FPS} fps).`);
out.push(`Tempos no video final (min:seg). Voz: ${VOICE.source === 'reference' ? `ainda nao existe; as frases seguem o ritmo de referencia (${REF_PACE} palavras ditas por segundo, ${words} palavras)` : VOICE.note}.`);
out.push('A linha do tempo e guiada pelas frases: cada corte, legenda e numero de grafico esta marcado relativo a uma frase (src/narration.ts, src/timeline.ts).\n');
// v10 (N3): as trocas de legenda no mesmo sitio, fora dos cortes, tem 2 fotogramas vazios (CARD_GAPS em src/timeline.ts)
out.push(`Legendas: ${CARDS.length} cartoes; ${CARD_GAPS.length} trocas no mesmo sitio e fora dos cortes com ${GAP_FRAMES} fotogramas vazios entre os cartoes (v10, N3): ${CARD_GAPS.map((g) => `${mmss(g.atSec)} "${g.text.replace(/\n/g, ' / ').slice(0, 28)}..."`).join('; ')}.\n`);
// v11 (E4): a regra de leitura em cada ecra que nao e o jogo, e as pausas que ela fez crescer
out.push('## Leitura dos ecras (v11, E4: 1.5 s + 1 s por cada 3 palavras ou numeros, >= 3 s; numero grande >= 2.5 s depois de dito)\n');
out.push(`Pausas que a regra fez crescer: ${ELASTIC.reading.map((c) => `antes da ${c.n} ${c.from.toFixed(2)} -> ${c.to.toFixed(2)} s`).join('; ')}.\n`);
for (const x of readReport()) out.push(`- ${x.id}: W = ${x.words}; precisa ${(x.need - x.t1).toFixed(2)} s, tem ${(x.exit - x.t1).toFixed(2)} s (${mmss(x.t1)} - ${mmss(x.exit)}): ${x.what}`);
out.push('');
// v13 (E5): a regra de leitura E5 (o ideal) e os respiros elasticos
out.push('## Respiros (v13, E5: mais tempo para analisar; o minimo e a E4, o ideal a E5, elasticos ate 2:55 com a voz simulada; v14: os pisos antes dos ideais)\n');
{
  const T = ELASTIC.fill.tiers;
  const pct = (t) => (T[t].extra > 1e-9 ? `${Math.round((100 * T[t].given) / T[t].extra)}%` : '-');
  out.push(`Minimo E4 ${mmss(ELASTIC.fill.minTotal)}; ideal E5 inteiro ${mmss(ELASTIC.fill.idealTotal)}; o filme enche ate ${mmss(ELASTIC.fill.limit)}: momentos-chave ${pct('key')}, planos do jogo ${pct('game')}, outros ecras ${pct('read')} do respiro E5.\n`);
  // v14: a imagem depois da frase em todos os respiros com corte (BREATH_CUT) e o maximo que a toma gravada da (BREATH_TAKE)
  for (const b of ELASTIC.breaths) {
    out.push(`- ${b.shot} (${b.tier}): ${b.line === 'end' ? 'o cartao final sozinho' : `antes da frase ${b.line}`} ${b.min.toFixed(2)} -> ${b.final.toFixed(2)} s (ideal ${b.ideal.toFixed(2)} s)${b.image !== null ? `; imagem depois da frase ${b.image.toFixed(2)} s` : ''}${b.cap !== null ? `; a toma da no maximo ${b.cap.toFixed(2)} s` : ''}`);
  }
  out.push('');
  // v14 (E5, Ronda 10): as etapas (os pisos antes dos ideais) e quanto recebeu cada uma
  out.push('Etapas (v14, por esta ordem; numa voz mais lenta encolhem pela ordem inversa):\n');
  ELASTIC.fill.stages.forEach((st, i) => out.push(`${i + 1}. ${st.why}: ${st.given.toFixed(2)} de ${st.want.toFixed(2)} s${st.want > 1e-6 ? ` (${Math.round((100 * st.given) / st.want)}%)` : ''}`));
  out.push('');
  out.push('Regra de leitura E5 (2 s + 1 s por cada 2.5 palavras ou numeros, >= 4 s; numero grande >= 3 s depois de dito), so informacao:\n');
  for (const x of readReportE5()) out.push(`- ${x.id}: ideal ${(x.need - x.t1).toFixed(2)} s, tem ${(x.exit - x.t1).toFixed(2)} s${x.slack < -1e-3 ? ` (faltam ${(-x.slack).toFixed(2)} s)` : ' (cumprida)'}`);
  out.push('');
}
out.push('## Frases (inicio - fim da voz)\n');
for (const l of LINE_TIMES) out.push(`- ${l.n}: ${mmss(l.start)} - ${mmss(l.end)} (${(l.end - l.start).toFixed(2)} s, ${wordsOf(l.n)} palavras) "${LINES.find((x) => x.n === l.n).text}"`);
out.push('');
// v5: a musica (scripts/score.mjs escreve public/sound/score.json com as secoes, presas as frases)
const scoreFile = new URL('../public/sound/score.json', import.meta.url);
const score = existsSync(scoreFile) ? JSON.parse(readFileSync(scoreFile, 'utf8')) : null;
if (score) {
  out.push(`## Musica (composta em codigo: scripts/score.mjs; ${score.lufs} LUFS sozinha, true peak ${score.truePeakDbtp} dBTP)\n`);
  for (const m of score.sections) out.push(`- ${m.name}: ${mmss(m.from)} - ${mmss(m.to)}: ${m.why}`);
  out.push('');
}
for (const s of SHOTS) {
  const from = cutAt(s.id, FPS) / FPS;
  const to = from + framesOf(s.id, FPS) / FPS;
  const sh = byId[s.id] ?? {};
  out.push(`## ${s.id} (${mmss(from)} - ${mmss(to)}, ${(to - from).toFixed(2)} s): ${s.what}\n`);
  if (sh.camera) out.push(`- **Camara:** ${sh.camera.split(' Keyframes')[0]}`);
  if (sh.purpose) out.push(`- **Porque:** ${sh.purpose}`);
  if (sh.label) out.push(`- **Etiqueta (lista):** ${sh.label}`);
  // v11 (N6): a nota das legendas do plano (por exemplo a excecao do "Doing nothing: only 10." no S22)
  if (sh.caption?.note) out.push(`- **Legendas (nota):** ${sh.caption.note}`);
  out.push(`- **Fonte:** ${FILE[s.id] ?? `public/cinema/${s.id}.mp4`}`);
  // v18 (E5): a dissolucao do S21 comeca 15 fotogramas antes do corte e acaba 3 antes (DISSOLVE_LEAD em src/timeline.ts); as outras, centradas
  if (DISSOLVE_AFTER[s.id]) {
    const d = DISSOLVE_AFTER[s.id], lead = dissolveLeadOf(s.id);
    out.push(`- **Saida:** dissolucao de ${d} fotogramas ${lead * 2 === d ? 'centrada no corte' : `de ${lead} fotogramas antes do corte a ${lead - d} antes (acaba antes do corte; a legenda troca no corte, com a imagem nova ja parada)`}`);
  }
  if (score) out.push(`- **Musica:** ${score.sections.filter((m) => m.from < to && m.to > from).map((m) => m.name).join(', ') || 'silencio'}`);
  const f0 = cutAt(s.id, FPS), f1 = f0 + framesOf(s.id, FPS);
  const cards = CARDS.filter((c) => Math.round(c.from * FPS) < f1 && Math.round(c.to * FPS) > f0);
  for (const c of cards) out.push(`- **Legenda ${c.line}** (${mmss(c.from)}-${mmss(c.to)}, ${c.pos ?? 'bottom'}): "${c.text.replace(/\n/g, ' / ')}"`);
  out.push('');
}
console.log(out.join('\n'));
