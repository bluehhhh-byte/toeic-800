// SM-2 기반 간격 반복(spaced repetition) 간단 구현.
// 평가 등급: 'again'(몰랐어요), 'hard'(헷갈렸어요), 'good'(알았어요)

import { addDays } from './dates.js';

const QUALITY = { again: 0, hard: 3, good: 5 };

export function newCard() {
  return { ease: 2.5, interval: 0, reps: 0, due: null };
}

// 카드를 한 번 평가한 결과를 새 카드 상태로 돌려준다(원본은 바꾸지 않는다).
// again: 처음부터 다시(내일 복습). hard: 통과로 치지 않는다 — 횟수(reps)는 그대로 두고 간격만 조금 늘린다.
// good: 횟수와 간격을 늘린다.
export function review(card, grade, today) {
  const q = QUALITY[grade];
  if (q === undefined) throw new Error(`알 수 없는 등급: ${grade}`);
  const base = card ?? newCard();
  let { ease, interval, reps } = base;

  if (grade === 'again') {
    reps = 0;
    interval = 1;
  } else if (grade === 'hard') {
    interval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
  } else {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 3;
    else interval = Math.max(1, Math.round(interval * ease));
  }

  ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  return { ease: Number(ease.toFixed(3)), interval, reps, due: addDays(today, interval) };
}

// 오늘 복습해야 하는 카드 id 목록(예정일이 지났거나 오늘인 카드).
export function dueCardIds(cards, today) {
  return Object.entries(cards)
    .filter(([, card]) => card.due && card.due <= today)
    .sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : 0))
    .map(([id]) => id);
}

// "외운 단어": 간격이 2주 이상으로 늘어난 카드(연속 3번 이상 맞힌 뒤). 이틀 연속 맞힌 정도로는 세지 않는다.
export const LEARNED_INTERVAL_DAYS = 14;
export function isLearned(card) {
  return Boolean(card && card.reps >= 3 && card.interval >= LEARNED_INTERVAL_DAYS);
}
