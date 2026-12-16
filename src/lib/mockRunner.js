// 모의고사 응시 상태를 계산하는 순수 함수. 타이머 표시와 결과 묶음을 만든다.

export function formatRemaining(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// 응시 결과를 저장 형식으로 바꾼다. 답하지 않은 문항은 오답으로 세지만 오답노트에는 넣지 않는다.
export function buildMockResult({ mode, items, answers, startedAt, now, byPart, approx }) {
  const correct = items.filter((it) => answers[it.id] === it.a).length;
  const answerRows = items
    .filter((it) => answers[it.id] !== undefined)
    .map((it) => ({ id: it.id, correct: answers[it.id] === it.a, part: it.part, type: it.type, difficulty: it.difficulty }));
  return {
    mode,
    seconds: Math.round((now - startedAt) / 1000),
    total: items.length,
    correct,
    byPart,
    approx,
    answers: answerRows,
  };
}
