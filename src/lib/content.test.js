import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRawContent } from './readContentFiles.mjs';
import { validateContent, buildContent, MIN_COUNTS } from './content.js';
import { buildMock, pickPractice, scoreByPart, approximateScore, GROUP_PARTS, shuffle } from './select.js';
import { swipeDirection } from './swipe.js';
import { formatRemaining, buildMockResult } from './mockRunner.js';
import { breakdown } from './actions.js';

const raw = readRawContent();
const { errors, counts } = validateContent(raw);
const content = buildContent(raw);
const seeded = (seed) => () => {
  // 결정적 난수(테스트 재현용)
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

test('콘텐츠 검증: 오류가 없고 모든 최소 수량을 넘는다', () => {
  assert.deepEqual(errors, []);
  for (const [key, min] of Object.entries(MIN_COUNTS)) {
    assert.ok((counts[key] ?? 0) >= min, `${key} ${counts[key]} < ${min}`);
  }
});

test('단어: 1500개 이상, 주제·레벨·품사가 모두 정해진 값', () => {
  assert.ok(content.words.length >= 1500, `단어 ${content.words.length}`);
  for (const w of content.words) {
    assert.ok([1, 2, 3].includes(w.level), w.id);
    assert.ok(w.theme, w.id);
  }
  assert.equal(new Set(content.words.map((w) => w.id)).size, content.words.length);
});

test('문항: 파트별 보기 수 (Part 2는 3개, 나머지는 4개)', () => {
  for (const it of content.items) {
    assert.equal(it.c.length, it.part === '2' ? 3 : 4, it.id);
    assert.ok(it.a >= 0 && it.a < it.c.length, it.id);
    assert.ok(it.type && [1, 2, 3].includes(it.difficulty), it.id);
  }
});

test('지문형 파트: 모든 문항이 세트(groupId)에 속한다', () => {
  for (const it of content.items.filter((i) => GROUP_PARTS.includes(i.part))) {
    assert.ok(it.groupId, it.id);
    assert.ok(content.groups.some((g) => g.id === it.groupId), it.id);
  }
});

test('모의고사 단축형은 48문항, 전체형은 200문항, 파트별 개수가 맞다', () => {
  const short = buildMock({ mode: 'short', items: content.items, groups: content.groups, itemById: content.itemById, rand: seeded(7) });
  assert.equal(short.items.length, 48);
  const full = buildMock({ mode: 'full', items: content.items, groups: content.groups, itemById: content.itemById, rand: seeded(11) });
  assert.equal(full.items.length, 200);
  const perPart = (items, part) => items.filter((i) => i.part === part).length;
  assert.equal(perPart(full.items, '1'), 6);
  assert.equal(perPart(full.items, '2'), 25);
  assert.equal(perPart(full.items, '3'), 39);
  assert.equal(perPart(full.items, '4'), 30);
  assert.equal(perPart(full.items, '5'), 30);
  assert.equal(perPart(full.items, '6'), 16);
  assert.equal(perPart(full.items, '7'), 54);
  // 실제 시험 순서: 파트 번호가 뒤로 갈수록 커지지 않는 구간이 없어야 한다
  const order = full.items.map((i) => Number(i.part));
  for (let i = 1; i < order.length; i += 1) assert.ok(order[i] >= order[i - 1], `순서 오류 at ${i}`);
});

test('연습 선택: 문항 단위 파트는 조건대로, 세트 파트는 세트 단위로 나온다', () => {
  const p5 = pickPractice({ items: content.items, groups: content.groups, itemById: content.itemById, part: '5', difficulty: '3', count: 10, rand: seeded(3) });
  assert.equal(p5.length, 10);
  assert.ok(p5.every((i) => i.part === '5' && i.difficulty === 3));
  const p6 = pickPractice({ items: content.items, groups: content.groups, itemById: content.itemById, part: '6', count: 2, rand: seeded(5) });
  assert.equal(p6.length, 8);
});

test('점수 계산: 파트별 정답과 참고용 환산', () => {
  const items = [
    { id: 'a', part: '1', a: 0 },
    { id: 'b', part: '1', a: 1 },
    { id: 'c', part: '5', a: 2 },
  ];
  const byPart = scoreByPart(items, { a: 0, b: 0, c: 2 });
  assert.deepEqual(byPart['1'], { total: 2, correct: 1 });
  assert.deepEqual(byPart['5'], { total: 1, correct: 1 });
  const approx = approximateScore(byPart);
  assert.equal(approx.listening, Math.round((1 / 2) * 495));
  assert.equal(approx.reading, 495);
});

test('스와이프 방향 판정', () => {
  assert.equal(swipeDirection(120, 10), 'good');
  assert.equal(swipeDirection(-120, 5), 'again');
  assert.equal(swipeDirection(5, -120), 'hard');
  assert.equal(swipeDirection(30, 30), null);
  assert.equal(swipeDirection(5, 120), null, '아래 방향은 무시');
});

test('시간 표시와 모의고사 결과 묶음', () => {
  assert.equal(formatRemaining(125000), '02:05');
  assert.equal(formatRemaining(-5), '00:00');
  const items = [{ id: 'x', part: '5', type: '시제', difficulty: 1, a: 0 }, { id: 'y', part: '5', type: '시제', difficulty: 1, a: 1 }];
  const r = buildMockResult({ mode: 'short', items, answers: { x: 0 }, startedAt: 0, now: 60000, byPart: scoreByPart(items, { x: 0 }), approx: approximateScore(scoreByPart(items, { x: 0 })) });
  assert.equal(r.correct, 1);
  assert.equal(r.total, 2);
  assert.equal(r.answers.length, 1);
  assert.equal(r.seconds, 60);
});

test('약점 분석: 유형별 정답률', () => {
  const b = breakdown([{ type: 'a', correct: true }, { type: 'a', correct: false }, { type: 'b', correct: true }], 'type');
  assert.equal(b.a.rate, 0.5);
  assert.equal(b.b.total, 1);
});

test('shuffle은 원본을 바꾸지 않는다', () => {
  const src = [1, 2, 3, 4];
  shuffle(src, seeded(1));
  assert.deepEqual(src, [1, 2, 3, 4]);
});
