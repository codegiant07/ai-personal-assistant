let preferredVoice = null;

function getVoice() {
  if (preferredVoice) return preferredVoice;

  const voices = window.speechSynthesis.getVoices();
  preferredVoice =
    voices.find((v) => v.name.includes("Samantha")) ||
    voices.find((v) => v.name.includes("Google") && v.name.includes("Female")) ||
    voices.find((v) => v.name.includes("Female")) ||
    voices.find((v) => v.lang.startsWith("en") && v.name.includes("Woman")) ||
    voices.find((v) => v.lang.startsWith("en")) ||
    voices[0] ||
    null;

  return preferredVoice;
}

if (window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => {
    preferredVoice = null;
    getVoice();
  };
}

const CHAR_TO_VISEME = {
  a: "viseme_aa", e: "viseme_E", i: "viseme_I", o: "viseme_O", u: "viseme_U",
  p: "viseme_PP", b: "viseme_PP", m: "viseme_PP",
  f: "viseme_FF", v: "viseme_FF",
  t: "viseme_DD", d: "viseme_DD", l: "viseme_DD",
  k: "viseme_kk", g: "viseme_kk", q: "viseme_kk",
  s: "viseme_SS", z: "viseme_SS", x: "viseme_SS",
  c: "viseme_SS", j: "viseme_CH",
  n: "viseme_nn",
  r: "viseme_RR", w: "viseme_RR",
  h: "viseme_TH",
  y: "viseme_I",
};

let visemeInterval = null;
let visemeIndex = 0;
let visemeSequence = [];

function buildVisemeSequence(text) {
  const seq = [];
  for (const ch of text.toLowerCase()) {
    const v = CHAR_TO_VISEME[ch];
    if (v) {
      seq.push(v);
    } else if (ch === " " || ch === "." || ch === ",") {
      seq.push("viseme_sil");
    }
  }
  return seq;
}

export function speak(text, onStart, onEnd, onViseme) {
  if (!window.speechSynthesis) {
    console.error("SpeechSynthesis not supported");
    onEnd?.();
    return null;
  }

  window.speechSynthesis.cancel();
  stopVisemeAnimation();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.0;
  utterance.pitch = 1.15;
  utterance.volume = 1.0;

  const voice = getVoice();
  if (voice) utterance.voice = voice;

  visemeSequence = buildVisemeSequence(text);
  visemeIndex = 0;

  utterance.onstart = () => {
    onStart?.();
    startVisemeAnimation(onViseme);
  };

  utterance.onend = () => {
    stopVisemeAnimation();
    onViseme?.("viseme_sil");
    onEnd?.();
  };

  utterance.onerror = () => {
    stopVisemeAnimation();
    onViseme?.("viseme_sil");
    onEnd?.();
  };

  window.speechSynthesis.speak(utterance);
  return utterance;
}

function startVisemeAnimation(onViseme) {
  if (!visemeSequence.length) return;

  const msPerViseme = 80;

  visemeInterval = setInterval(() => {
    if (visemeIndex < visemeSequence.length) {
      onViseme?.(visemeSequence[visemeIndex]);
      visemeIndex++;
    } else {
      visemeIndex = 0;
    }
  }, msPerViseme);
}

function stopVisemeAnimation() {
  if (visemeInterval) {
    clearInterval(visemeInterval);
    visemeInterval = null;
  }
  visemeIndex = 0;
  visemeSequence = [];
}

export function stopSpeaking() {
  window.speechSynthesis?.cancel();
  stopVisemeAnimation();
}
