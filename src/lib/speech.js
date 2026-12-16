// 브라우저 내장 음성합성(Web Speech API). 지원하지 않는 브라우저에서는 false를 돌려준다.

export function speechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

function utter(text, rate) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = rate;
  return u;
}

export function speak(text, rate = 1) {
  return speakAll([text], rate);
}

// 여러 줄을 차례로 읽는다(Part 1 보기 4개, Part 2 질문+응답 등).
export function speakAll(texts, rate = 1) {
  if (!speechSupported()) return false;
  window.speechSynthesis.cancel();
  for (const t of texts) window.speechSynthesis.speak(utter(t, rate));
  return true;
}
