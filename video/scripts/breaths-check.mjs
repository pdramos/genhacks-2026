// v13 (E5): O TESTE DOS RESPIROS ELASTICOS (src/narration.ts: BREATH_GAME, BREATH_TIER, BREATH_STAGES, BREATH_FILL).
// v14 (E5, Ronda 10): a ordem nova, pelos numeros que o estudante escreveu: os PISOS antes dos IDEAIS (BREATH_STAGES).
// Corre a mesma conta do filme com varios ritmos de voz (como o scripts/fit-voice.mjs) e confirma:
//   1. com a voz simulada (2.1 palavras/s) o filme fica <= 2:55; com a voz gravada nunca passa de 2:58 (a nao ser que nem o minimo caiba);
//   2. nenhum respiro fica abaixo do minimo E4 (a nao ser quando os niveis elasticos antigos tem de atuar: o filme nao cabia nem no minimo);
//   3. a regra de leitura E4 passa em todos os ecras, em todos os ritmos;
//   4. A ORDEM: uma etapa so recebe tempo quando as de antes estao cheias (1. o piso de 2.0 s dos momentos-chave, 2. o piso de 1.5 s dos
//      planos do jogo, 3. os momentos-chave ate ao ideal, 4. a leitura E5, um ecra de cada vez, 5. o resto); numa voz mais lenta encolhem
//      pela ordem inversa: o piso dos momentos-chave e o ultimo a encolher, e nenhuma imagem cresce;
//   5. a 2.1 palavras/s: com a voz simulada, o S14, o S20 e o S27 com >= 2.0 s de imagem depois da frase e os planos do jogo com mais do que
//      no v13 (0.71 s); com a voz gravada, os planos do jogo com >= 1.4 s (ou o maximo da toma);
//   6. a toma gravada chega: nenhum plano com respiro passa de framesMain + postFrames (+ o recuo permitido) e os numeros de BREATH_TAKE sao
//      os de src/data/overlays.json.
// v15 (E6 + E5, Ronda 11): a frase 6 saiu (28 frases: 1-5 e 7-29, sem renumerar) e o S09 entrou nos planos do jogo (etapa 2). A 2.1 palavras/s
// com a voz simulada: os 6 planos do jogo (com o S09) com >= 1.5 s de imagem depois da frase; o S14 e o S27 no maximo das tomas (a etapa 3
// parte-se: primeiro eles); os momentos-chave >= 2.0 s; <= 2:55 com a voz simulada e <= 2:58 com a gravada.
// v16 (E5, Ronda 12): o S17b ("this one too.", a beata do perito) e o 7.o plano do jogo, numa etapa so dele logo a seguir aos outros 6 (fica com
// o que sobra, ate 1.5 s; o teto e o ultimo fotograma sem chama da toma regravada). Os pisos medem-se no FOTOGRAMA DO CORTE (o 1.o fotograma do
// plano seguinte / 30 - o fim da frase), como na E5-tabela: o passo 3b de src/narration.ts (os pisos ao fotograma) tira a folga de meio
// fotograma onde ela nao faz falta e da-a ao S17b, ao S27 e ao cartao final. A 2.1 com a voz simulada: os 7 planos do jogo >= 1.5 s
// (o S17b >= 1.4 s, alvo 1.5 s) e os momentos-chave S14/S20/S27 >= 2.0 s.
// v16 (E7, o estudante: "eu nao vejo isso acontecendo"): o corte para o S22 passou para o meio da frase 20 ("So we played"): as 120 noites
// jogam-se no ecra enquanto a voz o diz. O S21 deixou de acabar num respiro (sai dos planos do jogo: ficam 5 + o S17b) e a pausa antes da 21 e
// a do ecra das noites (a regra de leitura "S22-nights"). (E8) o S25 explica o que e um teste: a regra de leitura dele cresce (W 8 -> 20).
// v17 (E9, decisao do estudante: "Sim, tirar"): a frase 25 e o S25 (o terminal) SAIRAM: 27 frases (1-5, 7-24 e 26-29), 273 palavras ditas.
// O respiro do mapa do S23b (um momento-chave) passa a ser a pausa antes da 26 (o corte e para o S27); a etapa de leitura do S25 saiu e os
// ~8 s ganhos vao para as etapas pela ordem de sempre. (E7) o rotulo "Each time, the fire starts at a random ?" volta ao S22, como um ecra de
// leitura a parte ("S22-label", W 8: E4 >= 4.17 s, E5 5.2 s).
// Uso (na pasta video/): node --test scripts/breaths-check.mjs
// (Nao tem o nome *.test.mjs de proposito: o "npm test" da raiz do repositorio so corre os testes do jogo.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VIDEO = join(dirname(fileURLToPath(import.meta.url)), '..');
const EVAL = `
const N = await import('./src/narration.ts');
const T = await import('./src/timeline.ts');
const tiers = Object.fromEntries(Object.entries(N.ELASTIC.fill.tiers).map(([k, v]) => [k, v.extra > 1e-9 ? v.given / v.extra : 1]));
const takes = Object.entries(N.BREATH_TAKE).map(([k, t]) => ({ k, shot: t.shot, frames: T.framesOf(t.shot), take: t.frames, recede: t.recede, startK: T.START_K[t.shot] ?? 0 }));
// v16: a imagem depois da frase medida no FOTOGRAMA do corte que acaba cada respiro (o plano seguinte)
const NEXT = { 8: 'S08', 9: 'S09', 10: 'S10', 13: 'S13', 14: 'S14', 15: 'S15', 18: 'S18', 19: 'S19', 20: 'S21', 22: 'S23a', 26: 'S27', 28: 'S28' };
const frameImg = Object.fromEntries(Object.entries(NEXT).map(([k, shot]) => [k, T.cutAt(shot) / T.FPS - N.lineEnd(N.prevLine(+k))]));
console.log(JSON.stringify({ total: T.totalFrames() / T.FPS, fill: N.ELASTIC.fill, tiers, level: N.ELASTIC.level, left: N.ELASTIC.left, takes, frameImg,
  breaths: N.ELASTIC.breaths, reading: N.readReport().map((x) => ({ id: x.id, slack: x.slack })) }));`;
const run = (voice) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', EVAL], {
  cwd: VIDEO, encoding: 'utf8', env: { ...process.env, NODE_NO_WARNINGS: '1', SAME_NIGHT_VOICE: JSON.stringify(voice) },
}));
const synthetic = (pace) => ({ source: 'synthetic', pace, lines: {}, cues: {} });
// a "voz gravada" a um ritmo: as mesmas duracoes, mas com source "voice" (enche ate 2:58)
const WORDS = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', "const N = await import('./src/narration.ts'); console.log(JSON.stringify(N.LINES.map((l) => [l.n, N.wordsOf(l.n)])))"], { cwd: VIDEO, encoding: 'utf8', env: { ...process.env, NODE_NO_WARNINGS: '1' } }));
const recorded = (pace) => ({ source: 'voice', pace: null, lines: Object.fromEntries(WORDS.map(([n, w]) => [n, { dur: w / pace }])), cues: {} });
const PACES = [2.4, 2.3, 2.2, 2.1, 2.0, 1.95, 1.9, 1.87, 1.8, 1.75];
const R = Object.fromEntries(PACES.map((p) => [p, run(synthetic(p))]));
const RV = Object.fromEntries([2.3, 2.1, 2.0, 1.9].map((p) => [p, run(recorded(p))]));
const EPS = 1e-6;
const img = (r, key) => r.breaths.find((b) => b.key === key)?.image;
const fimg = (r, key) => r.frameImg[key]; // v16: medida no fotograma do corte
const GAME = ['8', '9', '10', '13', '14']; // S07, S08, S09 (v15), S12, S13 (v16, E7: o S21 saiu: o corte para o S22 e a meio da frase 20)
const S17B = '18'; // v16: o S17b (a pausa antes da 18)
const FRAME = 1 / 30;
const KEY_FLOOR = ['15', '20', '26', '28']; // S14, S20, S23b (v17: o mapa, antes do corte para o S27), S27 (os momentos-chave a que faltava o piso de 2.0 s no v13)

test('com a voz simulada (2.1 palavras/s) o filme fica <= 2:55', () => {
  assert.ok(R[2.1].total <= 175 + EPS, `2.1: ${R[2.1].total.toFixed(2)} s`);
  for (const p of PACES) if (R[p].fill.minTotal <= 175) assert.ok(R[p].total <= 175 + EPS, `${p}: ${R[p].total.toFixed(2)} s`);
});

test('com a voz gravada, os respiros enchem ate 2:58 e nunca passam (se o minimo couber)', () => {
  for (const r of Object.values(RV)) {
    if (r.fill.minTotal <= 178) assert.ok(r.total <= 178 + EPS, `${r.total.toFixed(2)} s`);
    const wanted = r.fill.stages.reduce((a, s) => a + s.want, 0);
    if (r.fill.minTotal <= 178 && r.fill.used + EPS < wanted) assert.ok(r.total >= 178 - 0.1, `devia encher ate 2:58 (${r.total.toFixed(2)} s)`);
  }
});

test('nenhum respiro fica abaixo do minimo E4 (a nao ser com os niveis elasticos antigos)', () => {
  for (const p of PACES) {
    const r = R[p];
    if (r.level >= 0) continue; // o filme nem no minimo cabia: atuam os niveis do v6-v12 (o fit-voice diz o que fazer)
    for (const b of r.breaths) assert.ok(b.final >= b.min - EPS, `${p}: antes da ${b.line} ${b.final.toFixed(3)} < ${b.min.toFixed(3)}`);
  }
});

test('a regra de leitura E4 passa em todos os ecras, em todos os ritmos', () => {
  for (const p of PACES) for (const x of R[p].reading) assert.ok(x.slack >= -1e-3, `${p}: ${x.id} folga ${x.slack.toFixed(3)} s`);
});

test('a ordem: uma etapa so recebe tempo quando as de antes estao cheias (os pisos antes dos ideais)', () => {
  const tol = 1e-3;
  for (const [name, r] of [...PACES.map((p) => [`${p} simulada`, R[p]]), ...Object.entries(RV).map(([p, x]) => [`${p} gravada`, x])]) {
    const st = r.fill.stages;
    for (let i = 0; i < st.length; i++) {
      if (st[i].given <= tol) continue;
      for (let j = 0; j < i; j++) assert.ok(st[j].given >= st[j].want - tol, `${name}: a etapa ${i + 1} (${st[i].why}) encheu antes da etapa ${j + 1} (${st[j].why}) estar cheia`);
    }
  }
  // a 1.a etapa e so dos momentos-chave e a 2.a so dos planos do jogo
  const st = R[2.1].fill.stages;
  assert.deepEqual(st[0].keys.filter((k) => ['15', '19', '20', '22', '26', '28'].includes(k)), st[0].keys);
  assert.deepEqual([...st[1].keys].sort(), [...GAME].sort());
  // v16: a etapa 2b e so do S17b (depois dos outros 6 planos do jogo); v15: a etapa 3 e so do S14 e do S27 (ate ao maximo das tomas)
  assert.deepEqual(st[2].keys, [S17B]);
  assert.deepEqual([...st[3].keys].sort(), ['15', '28']);
});

test('numa voz mais lenta encolhem pela ordem inversa: o piso dos momentos-chave e o ultimo; nenhuma imagem cresce', () => {
  // v16: + 1 fotograma, porque os pisos sao ao fotograma (passo 3b): a imagem calculada anda +-meio fotograma a volta do piso
  const tol = 0.01 + FRAME;
  for (let i = 1; i < PACES.length; i++) {
    const a = R[PACES[i - 1]], b = R[PACES[i]];
    for (const k of [...GAME, S17B, ...KEY_FLOOR]) assert.ok(img(b, k) <= img(a, k) + tol, `${PACES[i]}: a imagem do respiro antes da ${k} cresceu numa voz mais lenta (${img(a, k).toFixed(2)} -> ${img(b, k).toFixed(2)} s)`);
    // se o piso dos momentos-chave ja nao esta cheio, nenhuma outra etapa tem tempo
    const s1 = b.fill.stages[0];
    if (s1.given < s1.want - 1e-3) for (const s of b.fill.stages.slice(1)) assert.ok(s.given <= 1e-3, `${PACES[i]}: "${s.why}" tem tempo e o piso dos momentos-chave nao esta cheio`);
  }
});

test('v17 (E9): 27 frases, 1-5, 7-24 e 26-29 (a 6 e a 25 sairam, sem renumerar), 273 palavras ditas', () => {
  assert.equal(WORDS.length, 27);
  assert.deepEqual(WORDS.map(([n]) => n), [1, 2, 3, 4, 5, ...Array.from({ length: 18 }, (_, i) => i + 7), 26, 27, 28, 29]);
  assert.equal(WORDS.reduce((a, [, w]) => a + w, 0), 273);
});

test('v17 (E9): o S25 e a frase 25 sairam de todo o lado (planos, ecras de leitura, respiros, etapas); o mapa respira antes da 26', () => {
  const r = R[2.1];
  assert.ok(!r.reading.some((x) => x.id === 'S25'), 'ainda ha o ecra de leitura S25');
  assert.ok(!r.takes.some((t) => t.shot === 'S25'), 'ainda ha toma do S25');
  assert.ok(!r.fill.stages.some((st) => st.keys.includes('25')), 'ainda ha uma etapa com a pausa antes da 25');
  assert.ok(!r.breaths.some((b) => b.line === 25 || b.shot === 'S25'), 'ainda ha um respiro antes da 25 ou do S25');
  const map = r.breaths.find((b) => b.key === '26');
  assert.ok(map && map.tier === 'key' && map.shot === 'S23b', 'o respiro antes da 26 nao e o momento-chave do mapa (S23b)');
  // a etapa "os S14 e S27 ate ao maximo da toma" fica cheia a 2.1 (voz simulada e gravada)
  for (const x of [R[2.1], RV[2.1]]) { const s4 = x.fill.stages[3]; assert.ok(s4.given >= s4.want - 1e-3, `a etapa 4 (S14 e S27) so tem ${s4.given.toFixed(3)} de ${s4.want.toFixed(3)} s`); }
});

test('2.1 palavras/s, no fotograma do corte: S14, S20 e S27 com >= 2.0 s; os 5 planos do jogo (S07, S08, S09, S12, S13) com >= 1.5 s; o S17b com >= 1.4 s (alvo 1.5)', () => {
  const r = R[2.1];
  // v16: tudo medido no fotograma do corte (o 1.o fotograma do plano seguinte), como a E5-tabela
  for (const k of KEY_FLOOR) assert.ok(fimg(r, k) >= 2.0 - 1e-4, `simulada: antes da ${k} so ${fimg(r, k).toFixed(3)} s de imagem`);
  for (const k of GAME) assert.ok(fimg(r, k) >= 1.5 - 1e-4, `simulada: o plano do jogo antes da ${k} so tem ${fimg(r, k).toFixed(3)} s (pedido: >= 1.5 s)`);
  assert.ok(fimg(r, S17B) >= 1.4 - 1e-4, `simulada: o S17b so tem ${fimg(r, S17B).toFixed(3)} s (pedido: >= 1.4 s, alvo 1.5 s)`);
  // v16: com o que se poupa nos pisos ao fotograma, o S17b chega ao alvo de 1.5 s a 2.1 com a voz simulada
  assert.ok(fimg(r, S17B) >= 1.5 - 1e-4, `simulada: o S17b tem ${fimg(r, S17B).toFixed(3)} s (alvo 1.5 s)`);
  // a voz gravada (enche ate 2:58): os 7 planos do jogo >= 1.5 s no fotograma (ou o maximo da toma)
  const g = RV[2.1];
  for (const k of [...GAME, S17B]) {
    const b = g.breaths.find((x) => x.key === k);
    const capped = b.cap !== null && b.final >= b.cap - 1e-3;
    assert.ok(fimg(g, k) >= 1.5 - 1e-4 || capped, `gravada: o plano do jogo antes da ${k} so tem ${fimg(g, k).toFixed(3)} s`);
  }
  for (const k of KEY_FLOOR) assert.ok(fimg(g, k) >= 2.0 - 1e-4, `gravada: antes da ${k} so ${fimg(g, k).toFixed(3)} s`);
});

test('v16: o passo 3b (os pisos ao fotograma) nao muda o total do filme nem deixa tempo sem dono a 2.1 com a voz simulada', () => {
  const fx = R[2.1].fill.frameExact;
  assert.ok(fx.saved > 0, 'nao poupou nada');
  assert.ok(fx.left <= 1e-6, `ficaram ${fx.left.toFixed(3)} s sem dono`);
  assert.ok(Math.abs(R[2.1].total - 175 + FRAME) <= FRAME + 1e-6, `total ${R[2.1].total.toFixed(3)} s`);
});

test('a toma gravada chega: nenhum plano com respiro passa da toma (+ o recuo permitido) e BREATH_TAKE bate com overlays.json', () => {
  const clips = JSON.parse(readFileSync(join(VIDEO, 'src/data/overlays.json'), 'utf8')).clips;
  const FILE = { S07: 'S07', S08: 'S08', S09: 'S09', S12: 'S12', S13: 'S13', S14: 'S14', S17b: 'S17b', S27: 'S27' };
  for (const t of R[2.1].takes) {
    const c = clips[FILE[t.shot]];
    // v16: o S17b so pode usar o main depois do START_K (o post tem a 1.a chama)
    if (t.shot === 'S17b') assert.equal(t.take, c.main - t.startK, `S17b: BREATH_TAKE tem ${t.take} fotogramas e o main depois do k ${t.startK} tem ${c.main - t.startK}`);
    else assert.equal(t.take, c.main + c.post, `${t.shot}: BREATH_TAKE tem ${t.take} fotogramas e o clip ${c.main + c.post}`);
    assert.ok(t.recede <= c.pre, `${t.shot}: o recuo (${t.recede}) passa do handle de antes (${c.pre})`);
  }
  for (const r of [...Object.values(R), ...Object.values(RV)]) {
    if (r.level >= 0) continue;
    for (const t of r.takes) assert.ok(t.frames <= t.take + t.recede, `${t.shot}: ${t.frames} fotogramas > ${t.take} + ${t.recede}`);
  }
});

test('v16: o S17b nunca mostra a 1.a chama (o ultimo fotograma do plano <= T0+6.367 no sidecar), em todos os ritmos', () => {
  const sc = JSON.parse(readFileSync(join(VIDEO, 'public/cinema/S17b.json'), 'utf8'));
  const byK = new Map(sc.frames.map((f) => [f.k, f]));
  for (const r of [...Object.values(R), ...Object.values(RV)]) {
    const t = r.takes.find((x) => x.shot === 'S17b');
    const lastK = t.startK + t.frames - 1; // o ultimo fotograma do plano
    const f = byK.get(lastK);
    assert.ok(f, `S17b: nao ha o fotograma k ${lastK}`);
    assert.ok(f.game <= 6.367 + 1e-3, `S17b: o ultimo fotograma (k ${lastK}) esta em T0+${f.game.toFixed(3)}`);
    assert.equal(f.particles.flame.n, 0, `S17b: ha chama no k ${lastK}`);
  }
});

test('v16/v17 (E7): as 120 noites, o rotulo do "?" e as barras cumprem a regra de leitura E4 em todos os ritmos; o S21 ja nao tem respiro', () => {
  for (const r of [...Object.values(R), ...Object.values(RV)]) {
    for (const id of ['S22-nights', 'S22-label', 'S22']) {
      const x = r.reading.find((y) => y.id === id);
      assert.ok(x, `falta o ecra ${id}`);
      assert.ok(x.slack >= -1e-6, `${id}: falta ${(-x.slack).toFixed(3)} s de leitura`);
    }
  }
  assert.ok(!R[2.1].takes.some((t) => t.shot === 'S21'), 'o S21 ainda tem toma de respiro (BREATH_TAKE)');
  assert.ok(!R[2.1].fill.stages.some((st) => st.keys.includes('21') && st.image !== undefined), 'a pausa antes da 21 ainda esta numa etapa com piso do jogo');
});
