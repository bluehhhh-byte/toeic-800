// 문항을 어떻게 보여 줄지 정하는 순수 함수. 듣기(Part 1·2)는 보기 글자를 숨기지만,
// 소리를 켤 수 없는 사람을 위해 '글자로 보기' 모드를 둔다.

export const CHOICE_LETTERS = ['A', 'B', 'C', 'D'];

// 설정이 켜져 있거나 이 브라우저가 음성 합성을 지원하지 않으면 글자 모드로 본다.
export function effectiveTextMode(settings, speechSupported) {
  return Boolean(settings?.listenText) || !speechSupported;
}

// item: 문항, textMode: 글자 모드, revealed: 정답을 확인한 뒤인지.
export function itemView(item, { textMode = false, revealed = false, showContext = true } = {}) {
  const hideChoices = Boolean(item.hideChoices) && !textMode && !revealed;
  // Part 1의 사진 설명문은 정답을 알려 주므로 듣기 모드에서는 정답 확인 전까지 숨긴다.
  const contextVisible = Boolean(showContext && item.context) && (item.part !== '1' || textMode || revealed);
  const isListening = Array.isArray(item.listen) && item.listen.length > 0;
  // Part 3·4는 글자 모드에서 대본을 먼저 보여 준다. Part 1·2는 보기 글자와 질문으로 충분하다.
  const transcriptFirst = textMode && !revealed && ['3', '4'].includes(item.part) && Boolean(item.transcript);
  let stem = item.q || (item.n ? `지문의 [${item.n}]번 빈칸에 들어갈 가장 알맞은 것을 고르세요.` : '');
  if (!stem && item.part === '1') stem = '사진을 가장 잘 설명하는 문장을 고르세요.';
  let stemMuted = false;
  if (item.hideChoices && !textMode && !revealed) {
    stem = item.part === '1' ? '네 가지 설명 중 사진과 가장 맞는 것을 고르세요.' : '질문을 듣고 가장 알맞은 응답을 고르세요.';
    stemMuted = true;
  }
  return { hideChoices, contextVisible, isListening, transcriptFirst, stem, stemMuted };
}
