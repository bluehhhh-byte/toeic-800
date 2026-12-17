// 듣기·Part 7 콘텐츠 확장(H6) 검증: 수량·구성·모의고사 규격·검증기 규칙
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRawContent } from './readContentFiles.mjs';
import { buildContent, validateContent, MIN_COUNTS, P7_REQUIRED_TYPES } from './content.js';
import { buildMock, MOCK_SPECS } from './select.js';

const raw = readRawContent();
const content = buildContent(raw);
const base = { items: content.items, groups: content.groups, itemById: content.itemById };
const { errors, counts } = validateContent(raw);
const clone = (o) => JSON.parse(JSON.stringify(o));
const byPart = (part) => content.items.filter((i) => i.part === part);

test('확장 콘텐츠: 검증기를 통과하고 목표 수량을 넘긴다', () => {
  assert.deepEqual(errors, []);
  assert.ok(counts.part7 >= 50, `Part 7 세트 ${counts.part7}`);
  assert.ok(counts.part7Questions >= 150, `Part 7 문항 ${counts.part7Questions}`);
  assert.ok(counts.lc1 >= 40 && counts.lc2 >= 100 && counts.lc3 >= 60 && counts.lc4 >= 60, JSON.stringify(counts));
  assert.equal(byPart('7').length, counts.part7Questions);
  assert.equal(byPart('1').length, counts.lc1);
  assert.equal(byPart('2').length, counts.lc2);
  assert.equal(byPart('3').length, counts.lc3 * 3);
  assert.equal(byPart('4').length, counts.lc4 * 3);
});

test('확장 콘텐츠: 최소 수량 기준이 목표와 같다', () => {
  assert.equal(MIN_COUNTS.part7, 50);
  assert.equal(MIN_COUNTS.part7Questions, 150);
  assert.deepEqual([MIN_COUNTS.lc1, MIN_COUNTS.lc2, MIN_COUNTS.lc3, MIN_COUNTS.lc4], [40, 100, 60, 60]);
});

test('Part 7: 모든 유형이 있고, 이중·삼중 지문과 단일 지문 수가 충분하다', () => {
  const types = new Set(byPart('7').map((i) => i.type));
  for (const t of P7_REQUIRED_TYPES) assert.ok(types.has(t), `유형 ${t} 없음`);
  const p7 = content.groups.filter((g) => g.part === '7');
  assert.ok(p7.filter((g) => g.setType === 'single').length >= 30);
  assert.ok(p7.filter((g) => g.docCount === 2).length >= 5);
  assert.ok(p7.filter((g) => g.docCount >= 3).length >= 8);
  for (const g of p7.filter((x) => x.setType === 'multi')) {
    const cross = g.itemIds.filter((id) => content.itemById[id].type === '복수 지문 연계').length;
    assert.ok(cross >= 2, `${g.id}: 복수 지문 연계 ${cross}개`);
  }
});

test('Part 3·4: 3인 대화, 시각 자료(표), 의도 파악이 충분하고 표는 문항 context로 전달된다', () => {
  assert.ok(counts.lc3ThreeSpeaker >= 8);
  assert.ok(counts.lc3Graphic >= 8 && counts.lc4Graphic >= 8);
  for (const g of content.groups.filter((x) => (x.part === '3' || x.part === '4') && x.graphic)) {
    for (const id of g.itemIds) assert.equal(content.itemById[id].context, g.graphic, `${id}: 표가 context로 가지 않음`);
    assert.ok(g.itemIds.some((id) => content.itemById[id].type === '시각 자료'), `${g.id}: 시각 자료 문제 없음`);
  }
  for (const g of content.groups.filter((x) => (x.part === '3' || x.part === '4') && !x.graphic)) {
    for (const id of g.itemIds) assert.equal(content.itemById[id].context, null);
  }
});

test('모든 신규 문항: 한국어 해설·유형·난이도가 있고 정답 위치가 고르게 퍼져 있다', () => {
  for (const it of content.items) {
    assert.ok(/[가-힣]/.test(it.ex) && it.ex.length >= 10, `${it.id}: 해설`);
    assert.ok(it.type && [1, 2, 3].includes(it.difficulty), `${it.id}: 유형·난이도`);
  }
  for (const part of ['1', '2', '3', '4', '7']) {
    const items = byPart(part);
    const n = part === '2' ? 3 : 4;
    const tally = Array(n).fill(0);
    for (const it of items) tally[it.a] += 1;
    const share = Math.max(...tally) / items.length;
    assert.ok(share <= (n === 3 ? 0.4 : 0.32), `Part ${part}: ${tally.join('/')}`);
  }
});

test('모의고사 전체형: 실제 문항 수(6/25/39/30/30/16/54)와 이중 2·삼중 3 구성, 중복 없음', () => {
  const real = { 1: 6, 2: 25, 3: 39, 4: 30, 5: 30, 6: 16, 7: 54 };
  for (let n = 0; n < 60; n += 1) {
    const { items } = buildMock({ mode: 'full', ...base });
    const tally = {};
    for (const it of items) tally[it.part] = (tally[it.part] ?? 0) + 1;
    assert.deepEqual(tally, real);
    assert.equal(new Set(items.map((i) => i.id)).size, 200);
    const multi = new Set(items.filter((i) => i.part === '7').map((i) => i.groupId));
    const sets = [...multi].map((id) => content.groups.find((g) => g.id === id));
    const m = sets.filter((g) => g.setType === 'multi');
    assert.equal(m.length, 5);
    assert.equal(m.filter((g) => g.docCount === 2).length, 2);
    assert.equal(m.filter((g) => g.docCount === 3).length, 3);
    assert.equal(sets.filter((g) => g.setType === 'single').reduce((s, g) => s + g.itemIds.length, 0), 29);
  }
});

test('모의고사 전체형: 안 푼 문제가 충분하면 푼 문제를 다시 내지 않는다', () => {
  const first = buildMock({ mode: 'full', ...base }).items;
  const seen = Object.fromEntries(first.map((i) => [i.id, { last: '2026-01-01', wrong: false }]));
  const second = buildMock({ mode: 'full', ...base, seen }).items;
  const overlap = second.filter((i) => seen[i.id]).length;
  assert.equal(overlap, 0, `겹친 문항 ${overlap}개`);
});

test('검증기: 규칙을 어기면 실패한다', () => {
  const fresh = () => clone(raw);
  const fails = (mutate, pattern) => {
    const r = fresh();
    mutate(r);
    const e = validateContent(r).errors.join('\n');
    assert.match(e, pattern);
  };
  const lc = (r, part, file) => r.listening.find((f) => f.file.includes(file ?? `part${part}`));
  fails((r) => { lc(r, 2, 'part2-2').data.push({ ...lc(r, 2, 'part2-2').data[0], id: 'lc2-999' }); }, /Part 2 질문이 중복/);
  fails((r) => { const s = lc(r, 3, 'part3-2').data.find((x) => x.graphic); delete s.graphic; }, /graphic 표가 있어야/);
  fails((r) => { const s = lc(r, 4, 'part4-2').data.find((x) => !x.graphic); s.graphic = 'a | b\nc | d\ne | f'; }, /시각 자료 문제가 하나 이상/);
  fails((r) => { const s = lc(r, 3, 'part3-2').data.find((x) => x.graphic); s.graphic = '표가 아님'; }, /graphic은/);
  fails((r) => {
    const set = r.part7.flatMap((f) => f.data).find((s) => s.questions.some((q) => q.type === '문장 삽입') && s.docs.length === 1);
    set.docs[0].body = set.docs[0].body.replace('[2]', '');
  }, /\[1\]~\[4\]가 각각 한 번씩/);
  fails((r) => {
    const set = r.part7.flatMap((f) => f.data).find((s) => s.setType === 'single');
    set.questions[0].type = '복수 지문 연계';
  }, /복수 지문 세트에만/);
  fails((r) => {
    const set = r.part7.flatMap((f) => f.data).find((s) => s.setType === 'multi');
    for (const q of set.questions) if (q.type === '복수 지문 연계') q.type = '세부 정보';
  }, /복수 지문 연계 문제가 2개 이상/);
  fails((r) => { r.listening = r.listening.filter((f) => !f.file.includes('part3-2')); }, /수량 부족: lc3|3인 대화/);
  fails((r) => { for (const f of r.part7) f.data = f.data.filter((s) => s.docs.length < 3); }, /삼중 지문|수량 부족/);
});
