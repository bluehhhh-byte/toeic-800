// 단어 스와이프 세션(오늘 볼 카드 큐)을 만드는 순수 함수. 화면 컴포넌트에서 분리해 테스트한다.

import { dueCardIds } from './srs.js';

export const MAX_DUE = 40;
export const DEFAULT_NEW_PER_DAY = 20;
export const MAX_REASKS = 2; // '다시 학습'한 카드를 같은 세션에서 다시 보여 주는 최대 횟수
export const REASK_GAP = 4; // 몇 장 뒤에 다시 보여 줄지

// 세션 큐: 복습 카드(예정일 지남) + 오늘 남은 신규 단어. 신규는 하루 한도에서 오늘 이미 시작한 수를 뺀다.
export function buildInitialSession(state, today, pool) {
  const poolIds = new Set(pool.map((w) => w.id));
  const dueIds = dueCardIds(state.cards, today).filter((id) => poolIds.has(id)).slice(0, MAX_DUE);
  const newPerDay = state.settings.newPerDay ?? DEFAULT_NEW_PER_DAY;
  const newLeft = Math.max(0, newPerDay - (state.introduced?.[today] ?? 0));
  const newIds = pool.filter((w) => !state.cards[w.id]).slice(0, newLeft).map((w) => w.id);
  return emptySession([...dueIds, ...newIds], dueIds.length, newIds.length);
}

export function emptySession(queue, dueCount = 0, newCount = 0, saved = false) {
  return { queue, index: 0, dueCount, newCount, reasks: {}, saved, graded: 0, knownCount: 0 };
}

// 현재 카드를 평가한 뒤의 세션. again이면 몇 장 뒤에 다시 보여 주고(최대 MAX_REASKS번),
// 다시 학습 단계에서 맞히면 그냥 지나간다.
export function applyGrade(session, grade) {
  const id = session.queue[session.index];
  const asked = session.reasks[id] ?? 0;
  let queue = session.queue;
  let reasks = session.reasks;
  if (grade === 'again' && asked < MAX_REASKS) {
    const at = Math.min(session.index + 1 + REASK_GAP, queue.length);
    queue = [...queue.slice(0, at), id, ...queue.slice(at)];
    reasks = { ...reasks, [id]: asked + 1 };
  }
  return {
    ...session,
    queue,
    reasks,
    index: session.index + 1,
    graded: session.graded + 1,
    knownCount: session.knownCount + (grade === 'good' ? 1 : 0),
  };
}
