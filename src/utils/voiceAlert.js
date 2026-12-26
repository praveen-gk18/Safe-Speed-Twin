// Browser native Web Speech API wrapper supporting English (en-IN) and Tamil (ta-IN)
// with graceful fallback to English speech when a Tamil voice pack is unavailable.

export const VOICE_SCRIPTS = {
  en: {
    DANGER:
      'Caution. High-risk curve ahead. Recommended safe speed: 35 kilometers per hour.',
    CAUTION: 'Advisory. Reduce speed to 50 kilometers per hour.',
    SAFE: 'Road clear ahead. Safe speed: 70 kilometers per hour.',
  },
  ta: {
    DANGER:
      'கவனம். முன்னால் ஆபத்தான வளைவு உள்ளது. பாதுகாப்பான வேகம் மணிக்கு 35 கிலோமீட்டர்.',
    CAUTION: 'கவனம். வேகத்தை மணிக்கு 50 கிலோமீட்டராக குறைக்கவும்.',
    SAFE: 'சாலை தெளிவாக உள்ளது. பாதுகாப்பான வேகம் மணிக்கு 70 கிலோமீட்டர்.',
  },
};

export function getAlertText(level, language = 'en') {
  const pack = VOICE_SCRIPTS[language] || VOICE_SCRIPTS.en;
  return pack[level] || pack.CAUTION;
}

export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function findBestVoice(voices, language) {
  if (!voices || voices.length === 0) return { voice: null, fallback: language === 'ta' };

  if (language === 'ta') {
    const exactTa = voices.find((v) => v.lang.toLowerCase() === 'ta-in');
    if (exactTa) return { voice: exactTa, fallback: false };
    const anyTa = voices.find((v) => v.lang.toLowerCase().startsWith('ta'));
    if (anyTa) return { voice: anyTa, fallback: false };

    // No Tamil voice installed — fall back to English (en-IN preferred)
    const enIn = voices.find((v) => v.lang.toLowerCase() === 'en-in');
    const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    return { voice: enIn || anyEn || voices[0], fallback: true };
  }

  const enIn = voices.find((v) => v.lang.toLowerCase() === 'en-in');
  if (enIn) return { voice: enIn, fallback: false };
  const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  return { voice: anyEn || voices[0], fallback: false };
}

export function hasTamilVoicePack() {
  if (!isSpeechSupported()) return false;
  const voices = window.speechSynthesis.getVoices();
  return voices.some((v) => v.lang.toLowerCase().startsWith('ta'));
}

let fallbackTimerId = null;

export function stopVoiceAlert() {
  if (fallbackTimerId) {
    clearTimeout(fallbackTimerId);
    fallbackTimerId = null;
  }
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakVoiceAlert({
  level,
  language = 'en',
  onStart,
  onEnd,
}) {
  const displayText = getAlertText(level, language);

  if (!isSpeechSupported()) {
    onStart?.({ text: displayText, usedFallback: false, supported: false });
    fallbackTimerId = setTimeout(() => {
      onEnd?.();
      fallbackTimerId = null;
    }, 1800);
    return { usedFallback: false, supported: false, text: displayText };
  }

  stopVoiceAlert();

  const voices = window.speechSynthesis.getVoices();
  const { voice, fallback } = findBestVoice(voices, language);
  const usedFallback = language === 'ta' && fallback;
  const spokenText = usedFallback ? getAlertText(level, 'en') : displayText;

  const utterance = new SpeechSynthesisUtterance(spokenText);
  utterance.lang = usedFallback ? 'en-IN' : language === 'ta' ? 'ta-IN' : 'en-IN';
  utterance.rate = language === 'ta' ? 0.94 : 1.02;
  utterance.pitch = 1.0;
  if (voice) {
    utterance.voice = voice;
  }

  let finished = false;
  const finalize = () => {
    if (finished) return;
    finished = true;
    if (fallbackTimerId) {
      clearTimeout(fallbackTimerId);
      fallbackTimerId = null;
    }
    onEnd?.();
  };

  utterance.onstart = () => {
    onStart?.({
      text: displayText,
      spokenText,
      usedFallback,
      supported: true,
      voiceName: voice?.name || 'System Default',
    });
  };
  utterance.onend = finalize;
  utterance.onerror = finalize;

  // Ensure visual equalizer activates even if browser omits onstart
  onStart?.({
    text: displayText,
    spokenText,
    usedFallback,
    supported: true,
    voiceName: voice?.name || 'System Default',
  });

  // Safety timeout in case headless or restricted environments hang speechSynthesis
  fallbackTimerId = setTimeout(finalize, 5500);

  try {
    window.speechSynthesis.speak(utterance);
  } catch {
    finalize();
  }

  return { usedFallback, supported: true, text: displayText, spokenText };
}
