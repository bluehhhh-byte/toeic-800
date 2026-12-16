// SM-2 기반 간격 반복(spaced repetition) 간단 구현.
// 평가 등급: 'again'(몰랐어요), 'hard'(헷갈렸어요), 'good'(알았어요)

import { addDays } from './dates.js';

const QUALITY = { again: 0, hard: 3, good: 5 };

export function newCard() {
  return { ease: 2.5, interval: 0, reps: 0, due: null };
}

// 카드를 한 번 평가한 결과를 새 카드 상태로 돌려준다(원본은 바꾸지 않는다).
export function review(card, grade, today) {
  const q = QUALITY[grade];
  if (q === undefined) throw new Error(`알 수 없는 등급: ${grade}`);
  const base = card ?? newCard();
  let { ease, interval, reps } = base;

  if (q < 3) {
    reps = 0;
    interval = 1;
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

// "외운 단어": 연속으로 두 번 이상 맞춘 카드.
export function isLearned(card) {
  return Boolean(card && card.reps >= 2);
}
