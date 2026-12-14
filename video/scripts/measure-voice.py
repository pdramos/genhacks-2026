# Mede as frases limpas (line-NN.wav) para comparar duas versoes da limpeza (ex.: v22 contra v23).
# Uso: python -I scripts/measure-voice.py <pasta A> [<pasta B> ...]   (precisa de numpy; v23, 07/12)
# Mede (os mesmos metodos do diagnostico das gravacoes de 07/12):
#  - espectro medio da fala por 1/3 de oitava, normalizado ao nivel total 160-8000 Hz, MENOS a curva de fala de
#    referencia ANSI S3.5 (Tabela 3, esforco normal; niveis por Hz convertidos em niveis de banda);
#  - "s": o percentil 95 do nivel das tramas de 10 ms em que 4-10 kHz > 200-2000 Hz, menos o nivel da fala ativa;
#  - agudos das VOGAIS (5-7 kHz e 7-9 kHz), relativos a fala: se descerem, um filtro esta a abafar a voz, e nao so os "s";
#  - o estalo (sopro no microfone) da frase 11, entre o "s" e o "g" de "cigarette": 0.27-0.43 s da line-11.wav (com o corte
#    from=4.56 da toma p411), abaixo de 120 Hz e entre 120 e 400 Hz, menos o nivel da fala;
#  - loudness integrada (LUFS) e true peak (dBTP), pelo ebur128 do ffmpeg.
import subprocess, sys, os, re, math
import numpy as np
np.seterr(all='ignore')
SR = 48000
THIRD = [160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000]
# ANSI S3.5-1997 Tabela 3, esforco vocal normal, nivel espectral (dB por Hz) por banda de 1/3 de oitava
ANSI_SPEC = [32.41, 34.48, 34.75, 33.98, 34.59, 34.27, 32.06, 28.30, 25.01, 23.00, 20.15, 17.32, 13.18, 11.55, 9.33, 5.31, 2.59, 1.13]
ANSI_BAND = np.array([s + 10 * math.log10(0.2316 * f) for s, f in zip(ANSI_SPEC, THIRD)])


def load(p):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype='<f4').astype(np.float64)


def db(v): return 10 * np.log10(np.maximum(v, 1e-20))


def band(x, lo=None, hi=None, order=4):  # filtro de fase zero (modulo Butterworth), no dominio da frequencia
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); f[0] = 1e-3; H = np.ones_like(f)
    if lo: H = H / np.sqrt(1 + (lo / f) ** (2 * order))
    if hi: H = H / np.sqrt(1 + (f / hi) ** (2 * order))
    return np.fft.irfft(X * H, len(x))


def frames(x, win=960, hop=480):  # energia media em janelas de 20 ms, passo 10 ms
    c = np.concatenate(([0.], np.cumsum(x ** 2)))
    starts = np.arange(0, max(1, len(x) - win), hop)
    return (c[starts + win] - c[starts]) / win


def ebur(p):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = err[err.rfind('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+)', s).group(1)), float(re.search(r'Peak:\s+(-?[\d.]+)', s).group(1))


MASKS = {}  # as tramas de "s" e de vogal sao marcadas na 1.a pasta e reutilizadas nas outras (mesmos instantes)
LENGTHS = {}  # o numero de amostras de cada frase na 1.a pasta: as outras tem de ter o mesmo corte


def measure(p, n):
    x = load(p)
    if n not in LENGTHS:
        LENGTHS[n] = len(x)
    elif abs(len(x) - LENGTHS[n]) > SR // 1000:  # mais de 1 ms de diferenca: os instantes nao batem certo
        sys.exit(f'PARAR: {p} tem {len(x) / SR:.3f} s e a mesma frase na 1.a pasta tem {LENGTHS[n] / SR:.3f} s. '
                 'As pastas tem de ter os mesmos cortes (as tramas de "s" e de vogal sao marcadas na 1.a pasta).')
    e = frames(band(x, 80, 16000)); L = db(e)
    p10 = np.percentile(L, 10); active = L >= p10 + 20
    if ('act', n) in MASKS:  # a fala ativa tambem fica marcada pela 1.a pasta
        a0 = MASKS[('act', n)]; active = np.zeros(len(e), bool); active[:min(len(a0), len(e))] = a0[:len(e)]
    else:
        MASKS[('act', n)] = active.copy()
    act = float(db(e[active].mean()))
    # espectro medio das tramas ativas (Welch, 4096 pontos)
    w = np.hanning(4096); acc = np.zeros(2049); k = 0
    idx = np.where(active)[0]
    for i in idx[::2]:
        s = i * 480
        if s + 4096 <= len(x): acc += np.abs(np.fft.rfft(x[s:s + 4096] * w)) ** 2; k += 1
    f = np.fft.rfftfreq(4096, 1 / SR)
    third = np.array([db(acc[(f >= fc * 2 ** (-1 / 6)) & (f < fc * 2 ** (1 / 6))].sum() / max(k, 1)) for fc in THIRD])
    # "s": tramas de 10 ms
    eS = frames(band(x, 4000, 10000), 480, 480); eV = frames(band(x, 200, 2000), 480, 480); eT = frames(band(x, 80, 16000), 480, 480)
    m = min(len(eS), len(eV), len(eT)); LS, LV, LT = db(eS[:m]), db(eV[:m]), db(eT[:m])
    if ('sib', n) not in MASKS:
        act10 = LT >= p10 + 20
        MASKS[('sib', n)] = act10 & (LS > LV); MASKS[('vow', n)] = act10 & (LV > LS + 15)
    pad = lambda k: np.concatenate((MASKS[(k, n)], np.zeros(max(0, m - len(MASKS[(k, n)])), bool)))[:m]
    sib = pad('sib'); vow = pad('vow')
    sibp95 = float(np.percentile(LT[sib], 95) - act) if sib.sum() > 3 else None
    # agudos nas tramas de VOGAL, relativos a fala. (Uma so banda de 2-8 kHz escondia a perda: e dominada pelos 2-3 kHz.)
    vowhf = {}
    for lo_, hi_ in ((5000, 7000), (7000, 9000)):
        eH = frames(band(x, lo_, hi_), 480, 480)[:m]
        vowhf[lo_] = float(db(eH[vow].mean()) - act) if vow.sum() > 3 else None
    pop = None
    if n == 11:
        a, b = int(0.27 * SR), int(0.43 * SR)
        pop = tuple(float(db(np.mean(band(x, lo_, hi_)[a:b] ** 2)) - act) for lo_, hi_ in ((None, 120), (120, 400)))
    I, tp = ebur(p)
    return {'third': third, 'act': act, 'sib': sibp95, 'nsib': int(sib.sum()), 'vowhf': vowhf, 'pop': pop, 'I': I, 'tp': tp}


def rel(third_db):  # normalizado ao total 160-8000 Hz, menos a ANSI normalizada da mesma forma
    lin = 10 ** (third_db / 10); tot = db(lin.sum())
    alin = 10 ** (ANSI_BAND / 10); atot = db(alin.sum())
    return (third_db - tot) - (ANSI_BAND - atot)


folders = sys.argv[1:]
res = {}
for fo in folders:
    files = sorted(f for f in os.listdir(fo) if re.fullmatch(r'line-\d\d\.wav', f))
    res[fo] = {int(f[5:7]): measure(os.path.join(fo, f), int(f[5:7])) for f in files}

print('Espectro medio da fala (todas as frases), dB acima (+) ou abaixo (-) da fala de referencia ANSI:')
print('  bandas:  ' + ' '.join(f'{f:>6}' for f in THIRD))
for fo, r in res.items():
    pooled = db(np.mean([10 ** (v['third'] / 10) for v in r.values()], axis=0))
    d = rel(pooled)
    print(f'  {os.path.basename(fo.rstrip("/"))[:8]:8} ' + ' '.join(f'{v:6.1f}' for v in d))
    i = {f: THIRD.index(f) for f in THIRD}
    dip = np.mean([d[i[800]], d[i[1000]], d[i[1250]], d[i[1600]]]); pres = np.mean([d[i[f]] for f in (2000, 2500, 3150, 4000)])
    print(f'           resumo: 0.8-1.6 kHz {dip:+.1f} dB | 2-4 kHz {pres:+.1f} dB | 5 kHz {d[i[5000]]:+.1f} | 6.3 kHz {d[i[6300]]:+.1f} | 8 kHz {d[i[8000]]:+.1f} | 160-315 Hz {np.mean(d[:4]):+.1f}')
print('\n"s": percentil 95 das tramas de "s" acima (+) ou abaixo (-) do nivel da fala (dB), por frase:')
lines = sorted(set().union(*[set(r) for r in res.values()]))
print('  frase:   ' + ' '.join(f'{n:>6}' for n in lines) + '   mediana')
for fo, r in res.items():
    vals = [r[n]['sib'] if n in r and r[n]['sib'] is not None else float('nan') for n in lines]
    print(f'  {os.path.basename(fo.rstrip("/"))[:8]:8} ' + ' '.join(f'{v:6.1f}' for v in vals) + f'   {np.nanmedian(vals):6.1f}')
for lo_, hi_ in ((5000, 7000), (7000, 9000)):
    print(f'\nAgudos ({lo_ // 1000}-{hi_ // 1000} kHz) nas VOGAIS, relativos a fala (dB; deve ficar perto da 1.a pasta: se descer, a voz fica abafada):')
    for fo, r in res.items():
        vals = [r[n]['vowhf'][lo_] if n in r and r[n]['vowhf'][lo_] is not None else float('nan') for n in lines]
        print(f'  {os.path.basename(fo.rstrip("/"))[:8]:8} ' + ' '.join(f'{v:6.1f}' for v in vals) + f'   {np.nanmedian(vals):6.1f}')
print('\nEstalo da frase 11 (0.27-0.43 s, relativo a fala: abaixo de 120 Hz / 120-400 Hz), loudness e true peak:')
for fo, r in res.items():
    pop = r.get(11, {}).get('pop')
    Is = [v['I'] for v in r.values()]; tps = [v['tp'] for v in r.values()]
    print(f'  {os.path.basename(fo.rstrip("/"))[:8]:8} estalo {pop[0]:+.1f} / {pop[1]:+.1f} dB | LUFS {min(Is):.1f} a {max(Is):.1f} | true peak max {max(tps):.1f} dBTP' if pop is not None else
          f'  {os.path.basename(fo.rstrip("/"))[:8]:8} (sem frase 11) | LUFS {min(Is):.1f} a {max(Is):.1f} | true peak max {max(tps):.1f} dBTP')
