import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRawContent } from './readContentFiles.mjs';
import { validateContent, buildContent, MIN_COUNTS, exampleMentions } from './content.js';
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

// ---------- 검증기 자체 테스트: 일부러 망가뜨린 콘텐츠를 잡아내는지 ----------
const broken = (mutate) => {
  const copy = structuredClone(raw);
  mutate(copy);
  return validateContent(copy).errors;
};
const hasError = (errs, text) => errs.some((e) => e.includes(text));

test('검증기: 정답 번호 범위, 보기 중복, 빈 보기를 잡아낸다', () => {
  assert.ok(hasError(broken((r) => { r.part5[0].data[0].a = 9; }), '정답 번호(a)가 범위를 벗어났습니다'));
  assert.ok(hasError(broken((r) => { r.part5[0].data[0].c[1] = r.part5[0].data[0].c[0]; }), '보기에 중복이 있습니다'));
  assert.ok(hasError(broken((r) => { r.part5[0].data[0].c[2] = '  '; }), '비었습니다'));
  assert.ok(hasError(broken((r) => { r.part5[0].data[0].c[3] = r.part5[0].data[0].c[0].toUpperCase(); }), '대소문자만 다른'));
  assert.ok(hasError(broken((r) => { r.part5[0].data[0].c[0] = 'A) ' + r.part5[0].data[0].c[0]; }), 'A) 같은 기호'));
  assert.ok(hasError(broken((r) => { r.listening.find((f) => f.file.includes('part2')).data[0].c.push('extra'); }), '보기는 3개여야 합니다'));
});

test('검증기: id 중복(같은 파트·파트 사이)과 빈 필드를 잡아낸다', () => {
  assert.ok(hasError(broken((r) => { r.part5[0].data[1].id = r.part5[0].data[0].id; }), 'id 중복'));
  assert.ok(hasError(broken((r) => { r.part5[0].data[1].id = r.part6[0].data[0].questions[0].id; }), '겹칩니다'));
  assert.ok(hasError(broken((r) => { r.part5[0].data[0].ex = ''; }), '한국어 해설'));
  assert.ok(hasError(broken((r) => { r.part5[0].data[0].type = ''; }), 'type'));
  assert.ok(hasError(broken((r) => { r.part7[0].data[0].questions[0].q = ''; }), '질문 문장'));
  assert.ok(hasError(broken((r) => { r.words[0].data[0][2] = 'repair'; }), '한글'));
  assert.ok(hasError(broken((r) => { r.words[0].data[0][3] = 'Fix it now'; }), '마침표'));
  assert.ok(hasError(broken((r) => { r.words[0].data[0][3] = 'The mechanic will fix the car tomorrow.'; }), '쓰이지 않았습니다'));
});

test('검증기: Part 6 빈칸 표시와 문장 삽입 형식을 검사한다', () => {
  const insertionIdx = raw.part6[0].data.findIndex((s) => s.questions.some((q) => q.type === '문장 삽입'));
  assert.ok(insertionIdx >= 0);
  const withTail = (r) => {
    const set = r.part6[0].data[insertionIdx];
    const q = set.questions.find((x) => x.type === '문장 삽입');
    set.passage = set.passage.replace(`[${q.n}]`, `[${q.n}] any questions, contact us.`);
  };
  assert.ok(hasError(broken(withTail), '문장 조각이 이어집니다'));
  assert.ok(hasError(broken((r) => { r.part6[0].data[0].passage += ' Extra [999] marker.'; }), '해당하는 문제가 없습니다'));
  assert.ok(hasError(broken((r) => { r.part6[0].data[0].questions.reverse(); }), '순서대로'));
});

test('검증기: 정답 위치가 한쪽에 몰리면 실패, 단어 레벨이 한쪽에 몰려도 실패', () => {
  assert.ok(hasError(broken((r) => { for (const f of r.part5) for (const q of f.data) { const right = q.c[q.a]; q.c = [right, ...q.c.filter((_, i) => i !== q.a)]; q.a = 0; } }), '정답 위치가 한쪽에'));
  assert.ok(hasError(broken((r) => { for (const f of r.words) for (const row of f.data) row[4] = 3; }), '레벨 1이 전체의 15% 미만'));
});

test('정답 위치는 파트마다 고르게 퍼져 있다', () => {
  for (const [part, spread] of Object.entries(counts.answerSpread)) {
    const nums = spread.split('/').map(Number);
    const total = nums.reduce((a, b) => a + b, 0);
    assert.ok(Math.max(...nums) / total <= (nums.length === 3 ? 0.5 : 0.4), `Part ${part}: ${spread}`);
  }
});

test('예문 표제어 검사 helper', () => {
  assert.ok(exampleMentions('The mechanic will repair the car.', 'repair'));
  assert.ok(exampleMentions('Staff well-being is a company priority.', 'well-being'));
  assert.ok(exampleMentions('She was dismissed for fraud.', 'dismiss'));
  assert.ok(!exampleMentions('The car is fast.', 'repair'));
});
