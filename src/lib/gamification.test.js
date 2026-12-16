import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifySwipe,
  computeXp,
  isTapGesture,
  levelForXp,
  swipeGradeForDirection,
} from './gamification.js';
import { defaultState } from './storage.js';
import { recordAnswer, recordCardGrade, setTaskDone } from './actions.js';

test('스와이프 제스처 분류: 임계값 이상 좌/우 판별 및 탭 판별', () => {
  assert.equal(classifySwipe(100), 'right');
  assert.equal(classifySwipe(-95), 'left');
  assert.equal(classifySwipe(40), null);
  assert.equal(classifySwipe(-40), null);

  assert.equal(isTapGesture(3, 4), true);
  assert.equal(isTapGesture(15, 0), false);

  assert.equal(swipeGradeForDirection('right'), 'good');
  assert.equal(swipeGradeForDirection('left'), 'again');
  assert.equal(swipeGradeForDirection(null), null);
});

test('XP 및 레벨 계산: 카드·퀴즈·할 일·연속 학습이 XP에 반영된다', () => {
  const today = '2026-05-01';
  let state = defaultState();
  assert.equal(computeXp(state, today), 0);
  assert.equal(levelForXp(0).level, 1);

  state = recordCardGrade(state, 'w1', 'good', today);
  state = recordAnswer(state, 'q1', true, today);
  state = setTaskDone(state, today, 'vocab', true);
  // card(10) + quiz right(15) + task(20) + streak 1 day(10) = 55
  assert.equal(computeXp(state, today), 55);

  const lvl2 = levelForXp(200);
  assert.equal(lvl2.level, 2);
  assert.ok(lvl2.progress > 0 && lvl2.progress < 1);
  assert.equal(levelForXp(5000).level, 6);
  assert.equal(levelForXp(5000).progress, 1);
});
