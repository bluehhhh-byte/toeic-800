// 개선 감사(docs/improvement-audit.md)의 High 항목 11개에 대한 회귀 테스트.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readRawContent } from './readContentFiles.mjs';
import { buildContent } from './content.js';
import { newCard, review, isLearned } from './srs.js';
import { buildPlan, taskProgress, isTaskDone, completionOf, nextTask, TASK_DEST } from './plan.js';
import { defaultState, saveState } from './storage.js';
import { recordAnswer, recordCardGrade, undoCardGrade, recordMock } from './actions.js';
import { buildSeen, orderByNovelty, pickPractice, buildMock } from './select.js';
import { saveRun, loadRun, clearRun } from './mockRun.js';
import { needsBackup, daysSinceBackup, backupStatusText, rawBackupText } from './backup.js';
import { hotkeyAction } from './keys.js';
import { itemView, effectiveTextMode, CHOICE_LETTERS } from './listen.js';
import { buildInitialSession, applyGrade, MAX_REASKS, emptySession } from './flashSession.js';
import ErrorBoundary, { CrashScreen } from '../components/ErrorBoundary.js';

const content = buildContent(readRawContent());
const base = { items: content.items, groups: content.groups, itemById: content.itemById };
const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const planDays = (hours = 1, exam = '2027-03-16') =>
  buildPlan({ examDate: exam, dailyHours: hours, startDate: '2026-12-17', wordCount: 1534 }).weeks.flatMap((w) => w.days);

// ── H2 ───────────────────────────────────────────────────────────────
test('H2 계획: 모든 단계의 매일 과제에 독해(Part 6·7)가 있고 단계마다 내용이 다르다', () => {
  const days = planDays();
  for (const d of days) {
    assert.ok(d.tasks.some((t) => t.id === 'reading'), `${d.date} 독해 과제 없음`);
    assert.equal(new Set(d.tasks.map((t) => t.id)).size, d.tasks.length, '과제 id 중복');
  }
  const first = (phase) => days.find((d) => d.phase === phase).tasks.find((t) => t.id === 'reading');
  assert.deepEqual(first('grammar').metric.parts, ['6']);
  assert.deepEqual(first('vocab').metric.parts, ['7']);
  assert.deepEqual(first('practice').metric.parts, ['6', '7']);
  assert.notEqual(first('grammar').label, first('vocab').label);
});

test('H2 계획: 실전 단계는 주 1회, 마지막 단계는 정기적으로 모의고사가 들어간다', () => {
  const days = planDays(2);
  const mockDays = days.filter((d) => d.tasks.some((t) => t.id === 'mock'));
  assert.ok(mockDays.some((d) => d.phase === 'practice'), '실전 단계 모의고사 없음');
  assert.ok(mockDays.filter((d) => d.phase === 'mock').length >= 2, '마지막 단계 모의고사 부족');
  assert.ok(mockDays.some((d) => d.tasks.find((t) => t.id === 'mock').metric.mode === 'full'), '2시간이면 전체 모의고사 1회');
  assert.ok(!planDays(1).some((d) => d.tasks.some((t) => t.metric?.mode === 'full')), '1시간이면 전체형 없음');
});

// ── H3 ───────────────────────────────────────────────────────────────
test('H3 과제 완료: 독해를 풀어도 Part 5 문법 과제는 완료되지 않고, 목표 문제 수에 도달해야 완료', () => {
  const day = planDays()[40]; // vocab 단계
  const grammar = day.tasks.find((t) => t.id === 'grammar');
  const reading = day.tasks.find((t) => t.id === 'reading');
  let s = defaultState();
  for (let i = 0; i < reading.metric.target; i += 1) {
    s = recordAnswer(s, `p7-${i}`, true, day.date, { part: '7', type: '세부 정보', difficulty: 2 });
  }
  assert.equal(isTaskDone(reading, s, day.date), true);
  assert.equal(isTaskDone(grammar, s, day.date), false, '독해가 문법 과제를 완료시키면 안 된다');
  assert.equal(taskProgress(grammar, s, day.date).count, 0);
  // 문법은 목표 수 미만이면 미완료
  s = recordAnswer(s, 'p5-1', true, day.date, { part: '5', type: '시제', difficulty: 1 });
  assert.equal(isTaskDone(grammar, s, day.date), false);
  assert.equal(taskProgress(grammar, s, day.date).count, 1);
});

test('H3 과제 완료: 오답노트·모의고사·신규 단어는 실제 활동으로 판정한다', () => {
  const day = planDays(2)[84]; // 마지막 단계
  const notebook = day.tasks.find((t) => t.id === 'notebook');
  let s = defaultState();
  // 오답노트가 비어 있으면 할 일이 없으므로 완료
  assert.equal(isTaskDone(notebook, s, day.date), true);
  s = recordAnswer(s, 'q1', false, day.date, { part: '5' }); // 새로 틀림(재풀이 아님)
  assert.equal(isTaskDone(notebook, s, day.date), false, '방금 틀린 것은 재풀이가 아니다');
  s = recordAnswer(s, 'q1', true, day.date, { part: '5' }); // 오답노트 문제를 다시 맞힘
  assert.equal(isTaskDone(notebook, s, day.date), true);

  const vocab = day.tasks.find((t) => t.id === 'vocab');
  s = { ...s, settings: { ...s.settings, newPerDay: 5 } };
  assert.equal(taskProgress(vocab, s, day.date).target, 5, '단어 화면 하루 한도보다 많이 요구하지 않는다');

  const mockTask = planDays(2).find((d) => d.tasks.some((t) => t.id === 'mock'));
  const m = mockTask.tasks.find((t) => t.id === 'mock');
  assert.equal(isTaskDone(m, s, mockTask.date), false);
  s = recordMock(s, mockTask.date, { mode: 'full', total: 1, correct: 1, byPart: {}, approx: { total: 0 }, answers: [] });
  assert.equal(isTaskDone(m, s, mockTask.date), true);
});

test('H3 완료율·다음 과제: 상태를 넘기면 자동 판정을 쓰고, 다음 할 일은 안 끝난 첫 과제', () => {
  const day = planDays()[0];
  const s = defaultState();
  assert.equal(completionOf(day, s.done, s).count, 1, '오답노트가 비어 있으면 할 일이 없어 완료로 센다');
  assert.equal(nextTask(day, s).id, 'vocab');
  assert.equal(TASK_DEST[nextTask(day, s).id], 'words');
  const done = { ...s, done: { [day.date]: day.tasks.map((t) => t.id) } };
  assert.equal(nextTask(day, done), null);
  assert.equal(completionOf(day, done.done, done).count, day.tasks.length);
});

// ── H4 ───────────────────────────────────────────────────────────────
test('H4 키보드: 버튼·링크에 포커스가 있으면 Enter/Space를 가로채지 않는다', () => {
  const el = (tagName, extra = {}) => ({ tagName, closest: (sel) => (extra.interactive ? {} : null), ...extra });
  assert.equal(hotkeyAction('Enter', el('BUTTON', { interactive: true })), null);
  assert.equal(hotkeyAction(' ', el('SPAN', { interactive: true })), null); // 버튼 안의 span
  assert.equal(hotkeyAction('Enter', el('A', { interactive: true })), null);
  assert.equal(hotkeyAction('Enter', el('BODY')), 'flip');
  assert.equal(hotkeyAction(' ', el('DIV')), 'flip');
  assert.equal(hotkeyAction('ArrowRight', el('BODY')), 'good');
  assert.equal(hotkeyAction('ArrowLeft', el('BUTTON', { interactive: true })), 'again');
  assert.equal(hotkeyAction('ArrowDown', el('BODY')), 'hard');
  assert.equal(hotkeyAction('ArrowRight', el('INPUT')), null);
  assert.equal(hotkeyAction('Enter', el('SELECT')), null);
});

// ── H5 ───────────────────────────────────────────────────────────────
test('H5 듣기: 소리 모드에서는 보기·Part 1 설명을 숨기고, 글자 모드/정답 확인 뒤에는 보여 준다', () => {
  const p1 = content.items.find((i) => i.part === '1');
  const p2 = content.items.find((i) => i.part === '2');
  const p3 = content.items.find((i) => i.part === '3');
  assert.equal(itemView(p1, {}).hideChoices, true);
  assert.equal(itemView(p1, {}).contextVisible, false, 'Part 1 설명문은 정답을 알려 주므로 숨긴다');
  assert.equal(itemView(p1, { textMode: true }).hideChoices, false);
  assert.equal(itemView(p1, { textMode: true }).contextVisible, true);
  assert.equal(itemView(p1, { revealed: true }).hideChoices, false);
  assert.equal(itemView(p2, {}).stemMuted, true);
  assert.equal(itemView(p2, { textMode: true }).stem, p2.q);
  assert.equal(itemView(p3, {}).transcriptFirst, false);
  assert.equal(itemView(p3, { textMode: true }).transcriptFirst, true);
  assert.equal(itemView(p3, { textMode: true, revealed: true }).transcriptFirst, false);
  // 음성 합성을 지원하지 않으면 자동으로 글자 모드
  assert.equal(effectiveTextMode({ listenText: false }, false), true);
  assert.equal(effectiveTextMode({ listenText: false }, true), false);
  assert.equal(effectiveTextMode({ listenText: true }, true), true);
});

// ── H6 ───────────────────────────────────────────────────────────────
test('H6 선택: 안 푼 문제 → 틀린 문제 → 오래전에 푼 문제 순서', () => {
  const list = ['a', 'b', 'c', 'd'];
  const seen = {
    b: { last: '2026-12-01', wrong: false },
    c: { last: '2026-12-10', wrong: true },
    d: { last: '2026-12-15', wrong: false },
  };
  for (let i = 0; i < 20; i += 1) {
    assert.deepEqual(orderByNovelty(list, (x) => [x], seen), ['a', 'c', 'b', 'd']);
  }
  const hist = buildSeen([{ qid: 'x', date: '2026-12-02', correct: true }, { qid: 'x', date: '2026-12-09', correct: true }], { y: { solved: false, lastDate: '2026-12-03' } });
  assert.equal(hist.x.last, '2026-12-09');
  assert.equal(hist.y.wrong, true);
});

test('H6 선택: 이미 푼 문제를 제외하고 새 문제로 연습·모의고사를 채운다', () => {
  const p5 = content.items.filter((i) => i.part === '5');
  const solved = p5.slice(0, 280).map((i) => ({ qid: i.id, date: '2026-12-10', correct: true }));
  const seen = buildSeen(solved, {});
  const picked = pickPractice({ ...base, part: '5', count: 20, seen });
  assert.equal(picked.length, 20);
  assert.ok(picked.every((i) => !seen[i.id]), '안 푼 문제가 남아 있으면 푼 문제를 고르지 않는다');

  // 첫 모의고사를 푼 기록이 있으면 두 번째 모의고사는 같은 세트를 최대한 피한다
  const first = buildMock({ mode: 'full', ...base }).items;
  const log = first.map((i) => ({ qid: i.id, date: '2026-12-10', correct: true }));
  const second = buildMock({ mode: 'full', ...base, seen: buildSeen(log, {}) }).items;
  const firstIds = new Set(first.map((i) => i.id));
  const overlapRandom = buildMock({ mode: 'full', ...base }).items.filter((i) => firstIds.has(i.id)).length;
  const overlapSeen = second.filter((i) => firstIds.has(i.id)).length;
  assert.ok(overlapSeen < overlapRandom || overlapSeen < 60, `겹침 ${overlapSeen} (무작위 ${overlapRandom})`);
  assert.equal(second.length, 200);
});

// ── H7 ───────────────────────────────────────────────────────────────
test('H7 모의고사 이어하기: 저장·복원·삭제와 손상된 데이터 처리', () => {
  const st = memoryStorage();
  const items = buildMock({ mode: 'short', ...base }).items;
  const run = { mode: 'short', items, startedAt: 1000, deadline: 1000 + 30 * 60 * 1000, answers: { [items[0].id]: 2 }, index: 5 };
  assert.equal(loadRun(base.itemById, st), null);
  assert.equal(saveRun(run, st), true);
  const back = loadRun(base.itemById, st);
  assert.equal(back.items.length, 48);
  assert.deepEqual(back.items.map((i) => i.id), items.map((i) => i.id));
  assert.equal(back.answers[items[0].id], 2);
  assert.equal(back.index, 5);
  assert.equal(back.deadline, run.deadline);
  clearRun(st);
  assert.equal(loadRun(base.itemById, st), null);
  // 사라진 문항이 있으면 버린다
  st.setItem('toeic800-mock-run-v1', JSON.stringify({ mode: 'short', itemIds: ['nope'], startedAt: 1, deadline: 2, answers: {}, index: 0 }));
  assert.equal(loadRun(base.itemById, st), null);
  assert.equal(st.getItem('toeic800-mock-run-v1'), null, '손상된 데이터는 지운다');
  st.setItem('toeic800-mock-run-v1', '{broken');
  assert.equal(loadRun(base.itemById, st), null);
});

// ── H8 ───────────────────────────────────────────────────────────────
test('H8 저장: 쓰기 실패해도 예외 없이 false, 성공하면 true', () => {
  const failing = { setItem() { throw new Error('QuotaExceededError'); }, getItem: () => null };
  assert.equal(saveState(defaultState(), failing), false);
  assert.equal(saveState(defaultState(), memoryStorage()), true);
});

test('H8 백업 안내: 이틀 이상 공부했고 백업이 없거나 7일 지났을 때만', () => {
  const s = { ...defaultState(), activeDays: ['2026-12-10'] };
  assert.equal(needsBackup(s, '2026-12-17'), false, '처음엔 묻지 않는다');
  const two = { ...s, activeDays: ['2026-12-10', '2026-12-11'] };
  assert.equal(needsBackup(two, '2026-12-17'), true);
  const recent = { ...two, settings: { ...two.settings, lastBackupAt: '2026-12-15' } };
  assert.equal(needsBackup(recent, '2026-12-17'), false);
  assert.equal(daysSinceBackup(recent.settings, '2026-12-17'), 2);
  assert.equal(needsBackup(recent, '2026-12-23'), true);
  assert.match(backupStatusText(recent.settings, '2026-12-17'), /2일 전/);
  assert.match(backupStatusText({}, '2026-12-17'), /없습니다/);
  assert.equal(rawBackupText(memoryStorage()), null);
});

test('H8 에러 바운더리: 예외를 잡아 복구 화면(백업 내려받기 포함)을 그린다', () => {
  assert.deepEqual(ErrorBoundary.getDerivedStateFromError(new Error('boom')).error.message, 'boom');
  const html = renderToStaticMarkup(createElement(CrashScreen, { error: new Error('boom'), onDownload() {}, onReload() {} }));
  assert.match(html, /백업 파일 내려받기/);
  assert.match(html, /boom/);
  assert.match(html, /role="alert"/);
});

// ── H9 ───────────────────────────────────────────────────────────────
test('H9 보기 기호: 항상 A~D(4지선다)이고 Part 2는 3개', () => {
  assert.deepEqual(CHOICE_LETTERS, ['A', 'B', 'C', 'D']);
  for (const it of content.items) assert.ok(it.c.length <= CHOICE_LETTERS.length, it.id);
});

// ── H11 ──────────────────────────────────────────────────────────────
test('H11 SRS: 헷갈림은 통과가 아니다(횟수 유지, 간격은 조금만), 다시 학습은 처음부터', () => {
  let c = review(newCard(), 'good', '2026-12-16');
  c = review(c, 'good', '2026-12-17'); // reps 2, interval 3
  const hard = review(c, 'hard', '2026-12-20');
  assert.equal(hard.reps, 2, '헷갈림은 횟수를 올리지 않는다');
  assert.equal(hard.interval, 4); // 3 × 1.2 → 4
  assert.ok(hard.ease < c.ease);
  const goodNext = review(c, 'good', '2026-12-20');
  assert.ok(goodNext.interval > hard.interval, '알았어요가 헷갈림보다 간격이 길다');
  const firstHard = review(newCard(), 'hard', '2026-12-16');
  assert.equal(firstHard.reps, 0);
  assert.equal(firstHard.interval, 1);
  assert.equal(isLearned(firstHard), false);
});

test('H11 세션: 다시 학습한 카드는 몇 장 뒤에 최대 2번 다시 나오고, 헷갈림·알았어요는 다시 안 나온다', () => {
  let s = emptySession(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  s = applyGrade(s, 'again'); // a를 4장 뒤에 다시
  assert.equal(s.queue.filter((x) => x === 'a').length, 2);
  assert.equal(s.index, 1);
  assert.equal(s.queue[5], 'a'); // index 0 + 1 + 4
  s = applyGrade(s, 'hard');
  s = applyGrade(s, 'good');
  assert.equal(s.knownCount, 1);
  assert.equal(s.queue.length, 8);
  // 같은 카드가 계속 틀리면 MAX_REASKS번까지만
  let t = emptySession(['x']);
  for (let i = 0; i < 6 && t.index < t.queue.length; i += 1) t = applyGrade(t, 'again');
  assert.equal(t.queue.filter((q) => q === 'x').length, 1 + MAX_REASKS);
  assert.equal(t.index, t.queue.length, '결국 세션이 끝난다');
});

test('H11 세션 구성: 복습 카드 + 오늘 남은 신규 한도, 되돌리기는 카드와 신규 수를 복구', () => {
  const pool = [{ id: 'w1' }, { id: 'w2' }, { id: 'w3' }, { id: 'w4' }];
  let st = defaultState();
  st = { ...st, settings: { ...st.settings, newPerDay: 2 } };
  const sess = buildInitialSession(st, '2026-12-17', pool);
  assert.deepEqual(sess.queue, ['w1', 'w2']);
  // 첫 평가 → 되돌리기
  const prev = st.cards.w1 ?? null;
  let after = recordCardGrade(st, 'w1', 'good', '2026-12-17');
  assert.equal(after.introduced['2026-12-17'], 1);
  const undone = undoCardGrade(after, 'w1', prev, '2026-12-17');
  assert.equal(undone.cards.w1, undefined);
  assert.equal(undone.introduced['2026-12-17'], 0);
  // 두 번째 평가 → 되돌리기는 이전 카드 상태로
  after = recordCardGrade(after, 'w1', 'again', '2026-12-18');
  const prevCard = recordCardGrade(st, 'w1', 'good', '2026-12-17').cards.w1;
  assert.deepEqual(undoCardGrade(after, 'w1', prevCard, '2026-12-18').cards.w1, prevCard);
});
