// 화면이 비어 보이는 문제를 막는 테스트: 실제 콘텐츠로 독해·듣기 연습과 모의고사 두 형식을 구성해 본다.
// 어느 파트든 비어 있거나 규격보다 적으면 실패한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRawContent } from './readContentFiles.mjs';
import { buildContent } from './content.js';
import { buildMock, pickPractice, MOCK_SPECS, GROUP_PARTS } from './select.js';

const content = buildContent(readRawContent());
const base = { items: content.items, groups: content.groups, itemById: content.itemById };

// 연습 화면(독해 6·7, 듣기 1~4)이 "시작"을 눌렀을 때 고르는 조합과 같다.
const PRACTICE_CASES = [
  { label: '독해 Part 6', part: '6' },
  { label: '독해 Part 7 전체', part: '7', setType: 'all' },
  { label: '독해 Part 7 단일 지문', part: '7', setType: 'single' },
  { label: '독해 Part 7 복수 지문', part: '7', setType: 'multi' },
  { label: '듣기 Part 1', part: '1' },
  { label: '듣기 Part 2', part: '2' },
  { label: '듣기 Part 3', part: '3' },
  { label: '듣기 Part 4', part: '4' },
];

test('연습 화면: 독해·듣기 모든 조합이 문제를 1개 이상 만들고 각 문항이 온전하다', () => {
  for (const c of PRACTICE_CASES) {
    const defaultCount = GROUP_PARTS.includes(c.part) ? 2 : 10; // 화면의 기본 선택값
    const picked = pickPractice({ ...base, part: c.part, setType: c.setType ?? 'all', count: defaultCount });
    assert.ok(picked.length > 0, `${c.label}: 선택된 문제가 0개`);
    for (const it of picked) {
      assert.ok(it, `${c.label}: 빈 문항`);
      assert.equal(it.part, c.part, `${c.label}: 다른 파트 문항 ${it.id}`);
      const want = c.part === '2' ? 3 : 4;
      assert.equal(it.c.length, want, `${c.label}: ${it.id} 보기 수`);
      assert.ok(Number.isInteger(it.a) && it.a >= 0 && it.a < it.c.length, `${c.label}: ${it.id} 정답 번호`);
      if (['6', '7'].includes(c.part)) assert.ok(it.context && it.groupId, `${c.label}: ${it.id} 지문/그룹 없음`);
    }
  }
});

test('모든 지문 세트가 비어 있지 않고 itemIds가 실제 문항을 가리킨다', () => {
  for (const g of content.groups) {
    assert.ok(g.itemIds.length > 0, `${g.id}: 문항 없음`);
    for (const id of g.itemIds) assert.ok(content.itemById[id], `${g.id}: ${id} 없음`);
  }
});

test('모의고사: 두 형식 모두 규격 문항 수와 파트별 문항 수를 채운다(난수 여러 번)', () => {
  for (const [mode, spec] of Object.entries(MOCK_SPECS)) {
    for (let n = 0; n < 40; n += 1) {
      const { items } = buildMock({ mode, ...base });
      const total = items.length;
      const expected = mode === 'short' ? 48 : 200;
      assert.equal(total, expected, `${mode}: 총 ${total}문항`);
      assert.ok(items.every(Boolean), `${mode}: 빈 문항 포함`);
      assert.equal(new Set(items.map((i) => i.id)).size, total, `${mode}: 문항 중복`);
      // 실제 시험 순서(파트 번호가 줄어들지 않음)
      for (let i = 1; i < items.length; i += 1) assert.ok(items[i].part >= items[i - 1].part, `${mode}: 파트 순서`);
      const byPart = {};
      for (const it of items) byPart[it.part] = (byPart[it.part] ?? 0) + 1;
      for (const [key, need] of spec.parts) {
        const part = key[0];
        if (key === '7s' || key === '7m') continue; // 7은 아래에서 합계로 본다
        const min = need.items ?? 1; // 세트 단위 파트는 세트당 2문항 이상
        assert.ok((byPart[part] ?? 0) >= min, `${mode}: Part ${part} ${byPart[part] ?? 0}문항 < ${min}`);
        if (need.items !== undefined) assert.equal(byPart[part], need.items, `${mode}: Part ${part} 문항 수`);
      }
      const p7 = (byPart['7'] ?? 0);
      const need7 = spec.parts.filter(([k]) => k[0] === '7');
      assert.ok(p7 >= need7[0][1].items + need7[1][1].sets, `${mode}: Part 7 ${p7}문항`);
    }
  }
});
