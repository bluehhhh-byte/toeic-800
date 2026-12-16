import { isLearned } from './srs.js';
import { currentStreak } from './dates.js';

export const SWIPE_THRESHOLD_PX = 85;
export const TAP_MOVE_LIMIT_PX = 10;

const LEVELS = [
  { minXp: 0, level: 1, title: '토익 새싹' },
  { minXp: 150, level: 2, title: '단어 탐험가' },
  { minXp: 400, level: 3, title: '문법 도전자' },
  { minXp: 800, level: 4, title: '600 돌파러' },
  { minXp: 1400, level: 5, title: '700 실력자' },
  { minXp: 2200, level: 6, title: '800 마스터' },
];

export function computeXp(state, today) {
  const cards = Object.values(state.cards ?? {});
  const cardXp = cards.length * 10 + cards.filter(isLearned).length * 15;
  const quizXp = (state.quizLog ?? []).reduce((sum, r) => sum + (r.correct ? 15 : 5), 0);
  const doneCount = Object.values(state.done ?? {}).reduce((sum, list) => sum + (list?.length ?? 0), 0);
  const taskXp = doneCount * 20;
  const streak = currentStreak(state.activeDays ?? [], today);
  return cardXp + quizXp + taskXp + streak * 10;
}

export function levelForXp(xp) {
  let current = LEVELS[0];
  let next = LEVELS[1] ?? null;
  for (let i = 0; i < LEVELS.length; i += 1) {
    if (xp >= LEVELS[i].minXp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    }
  }
  const progress = next
    ? Math.min(1, Math.max(0, (xp - current.minXp) / (next.minXp - current.minXp)))
    : 1;
  return { ...current, nextXp: next ? next.minXp : null, progress };
}

export function classifySwipe(dx, threshold = SWIPE_THRESHOLD_PX) {
  if (dx >= threshold) return 'right';
  if (dx <= -threshold) return 'left';
  return null;
}

export function isTapGesture(dx, dy, limit = TAP_MOVE_LIMIT_PX) {
  return Math.hypot(dx, dy) <= limit;
}

export function swipeGradeForDirection(direction) {
  if (direction === 'right') return 'good';
  if (direction === 'left') return 'again';
  return null;
}
