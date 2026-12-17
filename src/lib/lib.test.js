import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, diffDays, currentStreak } from './dates.js';
import { newCard, review, dueCardIds, isLearned } from './srs.js';
import { buildPlan, dailyNewWords, completionOf } from './plan.js';
import { normalizeState, exportState, importState, defaultState } from './storage.js';

test('날짜 계산', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(diffDays('2026-12-16', '2027-01-16'), 31);
  assert.equal(currentStreak(['2026-12-14', '2026-12-15', '2026-12-16'], '2026-12-16'), 3);
  assert.equal(currentStreak(['2026-12-14', '2026-12-15'], '2026-12-16'), 2);
  assert.equal(currentStreak(['2026-12-13'], '2026-12-16'), 0);
});

test('SRS: 알았어요를 연속으로 누르면 간격이 늘고, 몰랐어요면 초기화된다', () => {
  let card = newCard();
  card = review(card, 'good', '2026-12-16');
  assert.equal(card.interval, 1);
  assert.equal(card.due, '2026-12-17');
  card = review(card, 'good', '2026-12-17');
  assert.equal(card.interval, 3);
  assert.equal(card.reps, 2);
  // 이틀 연속 맞힌 것만으로는 '외운 단어'가 아니다(간격이 2주 이상이 되어야 한다)
  assert.equal(isLearned(card), false);
  card = review(card, 'good', '2026-12-20');
  card = review(card, 'good', '2026-12-28');
  assert.ok(card.interval >= 14);
  assert.equal(isLearned(card), true);
  card = review(card, 'again', '2027-01-20');
  assert.equal(card.reps, 0);
  assert.equal(card.interval, 1);
  assert.equal(isLearned(card), false);
  assert.ok(card.ease >= 1.3);
});

test('SRS: 예정일이 지난 카드만 복습 목록에 나온다', () => {
  const cards = {
    w001: { ease: 2.5, interval: 1, reps: 1, due: '2026-12-15' },
    w002: { ease: 2.5, interval: 3, reps: 2, due: '2026-12-20' },
    w003: { ease: 2.5, interval: 1, reps: 1, due: '2026-12-16' },
  };
  assert.deepEqual(dueCardIds(cards, '2026-12-16'), ['w001', 'w003']);
});

test('계획: 시험 날짜가 과거면 에러', () => {
  const plan = buildPlan({ examDate: '2026-12-01', dailyHours: 1, startDate: '2026-12-16', wordCount: 300 });
  assert.equal(plan.ok, false);
});

test('계획: 주 단위로 나누고 마지막 날이 시험일이다', () => {
  const plan = buildPlan({ examDate: '2027-01-31', dailyHours: 2, startDate: '2026-12-16', wordCount: 300 });
  assert.equal(plan.ok, true);
  assert.equal(plan.totalDays, 47);
  const days = plan.weeks.flatMap((w) => w.days);
  assert.equal(days.length, 47);
  assert.equal(days[days.length - 1].date, '2027-01-31');
  assert.equal(plan.weeks[0].phase, 'grammar');
  assert.equal(plan.weeks[plan.weeks.length - 1].phase, 'mock');
  assert.ok(days[0].tasks.some((t) => t.id === 'vocab'));
});

test('계획: 하루 신규 단어 수는 기간 안에 80%로 끝나도록 계산', () => {
  assert.equal(dailyNewWords(300, 30), 13);
  assert.equal(dailyNewWords(300, 300), 3);
});

test('완료 비율 계산', () => {
  const plan = buildPlan({ examDate: '2026-12-20', dailyHours: 1, startDate: '2026-12-16', wordCount: 300 });
  const day = plan.weeks[0].days[0];
  const r = completionOf(day, { [day.date]: ['vocab'] });
  assert.equal(r.count, 1);
  assert.equal(r.total, day.tasks.length);
});

test('저장/내보내기/가져오기 왕복', () => {
  const state = defaultState();
  state.introduced = { '2027-01-01': 3 };
  state.settings.examDate = '2027-01-31';
  state.cards.w001 = { ease: 2.5, interval: 1, reps: 1, due: '2026-12-17' };
  const text = exportState(state);
  const back = importState(text);
  assert.equal(back.settings.examDate, '2027-01-31');
  assert.deepEqual(back.cards.w001, state.cards.w001);
  assert.deepEqual(back.introduced, state.introduced);
  assert.equal(back.settings.newPerDay, 20);
});

test('가져오기: 다른 앱 파일과 잘못된 JSON은 거부', () => {
  assert.throws(() => importState('{"app":"other"}'));
  assert.throws(() => importState('[1,2]'));
  assert.throws(() => importState('not json'));
  assert.throws(() => normalizeState({ version: 99 }));
});
