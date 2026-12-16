import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from './storage.js';
import { recordAnswer, setTaskDone, accuracy, recordCardGrade } from './actions.js';

test('틀린 문제는 오답노트에 들어가고, 다시 맞히면 해결됨', () => {
  let s = defaultState();
  s = recordAnswer(s, 'q001', false, '2026-12-16');
  assert.equal(s.notebook.q001.count, 1);
  assert.equal(s.notebook.q001.solved, false);
  s = recordAnswer(s, 'q001', true, '2026-12-17');
  assert.equal(s.notebook.q001.solved, true);
  assert.equal(s.quizLog.length, 2);
  assert.deepEqual(s.activeDays, ['2026-12-16', '2026-12-17']);
});

test('맞힌 문제는 오답노트에 새로 넣지 않는다', () => {
  const s = recordAnswer(defaultState(), 'q002', true, '2026-12-16');
  assert.equal(s.notebook.q002, undefined);
});

test('정답률: 전체와 기간 지정', () => {
  let s = defaultState();
  s = recordAnswer(s, 'q001', true, '2026-12-01');
  s = recordAnswer(s, 'q002', false, '2026-12-15');
  s = recordAnswer(s, 'q003', true, '2026-12-16');
  assert.equal(accuracy(s.quizLog).rate, 2 / 3);
  assert.equal(accuracy(s.quizLog, '2026-12-10').total, 2);
  assert.equal(accuracy([]).rate, null);
});

test('작업 체크 토글과 활동 기록', () => {
  let s = setTaskDone(defaultState(), '2026-12-16', 'grammar', true);
  assert.deepEqual(s.done['2026-12-16'], ['grammar']);
  assert.deepEqual(s.activeDays, ['2026-12-16']);
  s = setTaskDone(s, '2026-12-16', 'grammar', false);
  assert.deepEqual(s.done['2026-12-16'], []);
});

test('카드 평가 시 카드 상태가 바뀌고 활동일이 기록된다', () => {
  const s = recordCardGrade(defaultState(), 'w001', 'good', '2026-12-16');
  assert.equal(s.cards.w001.reps, 1);
  assert.equal(s.cards.w001.due, '2026-12-17');
});
