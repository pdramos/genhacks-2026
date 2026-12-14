// GERADO por scripts/fit-voice.mjs (nao editar a mao: corre o script outra vez).
// A duracao de cada frase (segundos de VOZ, sem os silencios de antes e depois) e, se existir,
// o ficheiro de audio em public/voice/. Sem entrada para uma frase = palavras / ritmo de referencia.
//   source: "reference" (ainda nao ha voz: ritmo calmo de 2.1 palavras/s), "synthetic" (teste) ou "voice".
//   cues: momentos medidos a mao na gravacao (segundos depois do inicio da frase), por nome de CUE.
//   squeeze: (v10) true = o fit-voice correu com --squeeze (as pausas protegidas podem descer ate aos minimos do v9).
//   words: (v24) onde comeca cada expressao-momento em cada line-NN.wav (segundos desde o inicio do ficheiro; public/voice/words.json).
export type VoiceTiming = {
  source: "reference" | "synthetic" | "voice";
  pace: number | null;
  note: string;
  lines: Record<string, { dur: number; file?: string }>;
  cues: Record<string, number>;
  squeeze?: boolean;
  words?: Record<string, Record<string, number>>;
};

export const VOICE: VoiceTiming = {
  "source": "voice",
  "pace": null,
  "note": "Medido em public/voice/line-NN.wav (27 frases).",
  "lines": {
    "1": {
      "dur": 5.316,
      "file": "voice/line-01.wav"
    },
    "2": {
      "dur": 4.018,
      "file": "voice/line-02.wav"
    },
    "3": {
      "dur": 4.962,
      "file": "voice/line-03.wav"
    },
    "4": {
      "dur": 5.377,
      "file": "voice/line-04.wav"
    },
    "5": {
      "dur": 4.588,
      "file": "voice/line-05.wav"
    },
    "7": {
      "dur": 4.076,
      "file": "voice/line-07.wav"
    },
    "8": {
      "dur": 3.19,
      "file": "voice/line-08.wav"
    },
    "9": {
      "dur": 6.168,
      "file": "voice/line-09.wav"
    },
    "10": {
      "dur": 1.975,
      "file": "voice/line-10.wav"
    },
    "11": {
      "dur": 3.311,
      "file": "voice/line-11.wav"
    },
    "12": {
      "dur": 3.379,
      "file": "voice/line-12.wav"
    },
    "13": {
      "dur": 3.198,
      "file": "voice/line-13.wav"
    },
    "14": {
      "dur": 2.435,
      "file": "voice/line-14.wav"
    },
    "15": {
      "dur": 3.285,
      "file": "voice/line-15.wav"
    },
    "16": {
      "dur": 2.13,
      "file": "voice/line-16.wav"
    },
    "17": {
      "dur": 6.516,
      "file": "voice/line-17.wav"
    },
    "18": {
      "dur": 1.676,
      "file": "voice/line-18.wav"
    },
    "19": {
      "dur": 4.031,
      "file": "voice/line-19.wav"
    },
    "20": {
      "dur": 6.063,
      "file": "voice/line-20.wav"
    },
    "21": {
      "dur": 6.786,
      "file": "voice/line-21.wav"
    },
    "22": {
      "dur": 1.565,
      "file": "voice/line-22.wav"
    },
    "23": {
      "dur": 3.929,
      "file": "voice/line-23.wav"
    },
    "24": {
      "dur": 2.025,
      "file": "voice/line-24.wav"
    },
    "26": {
      "dur": 3.205,
      "file": "voice/line-26.wav"
    },
    "27": {
      "dur": 4.08,
      "file": "voice/line-27.wav"
    },
    "28": {
      "dur": 3.414,
      "file": "voice/line-28.wav"
    },
    "29": {
      "dur": 3.078,
      "file": "voice/line-29.wav"
    }
  },
  "cues": {},
  "words": {
    "3": {
      "game": 1.366
    },
    "4": {
      "And this": 2.452
    },
    "5": {
      "official map": 2.276
    },
    "8": {
      "question mark": 0.347
    },
    "9": {
      "the question marks": 1.508,
      "houses": 2.939,
      "because": 4.023
    },
    "13": {
      "your plan": 1.01
    },
    "14": {
      "Two stars": 0.042
    },
    "15": {
      "expert plan": 0.58,
      "houses": 2.52,
      "thirteen": 1.936
    },
    "16": {
      "try again": 0.287
    },
    "17": {
      "same cigarette": 0.875,
      "The expert": 2.232,
      "every question mark": 4.139,
      "this one too": 5.726
    },
    "19": {
      "plan saved": 1.58
    },
    "20": {
      "So we played": 2.755,
      "played": 3.121,
      "a hundred and twenty": 4.141,
      "twenty": 5.076
    },
    "21": {
      "saved the whole": 1.022,
      "sixty-eight": 2.318,
      "Doing nothing": 4.845,
      "ten": 6.378
    },
    "22": {
      "the real one": 0.853
    },
    "23": {
      "same direction": 1.004,
      "pushed": 2.473
    },
    "24": {
      "not": 0.28
    },
    "27": {
      "Each red ring": 0.04,
      "Even the fire station": 2.334
    },
    "29": {
      "Play the same night": 0.044
    }
  }
};
