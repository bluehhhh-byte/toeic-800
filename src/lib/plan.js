// 시험일과 하루 공부 시간으로 주간/일간 학습 계획을 만든다.
// 계획은 설정에서 결정적으로 계산되므로 저장하지 않고 필요할 때 다시 만든다.

import { addDays, diffDays } from './dates.js';

export const PHASES = [
  { key: 'grammar', title: '1단계: 문법 기초', share: 0.35, goal: '품사·시제·수 일치 등 Part 5 핵심 문법을 익힌다.' },
  { key: 'vocab', title: '2단계: 어휘 집중', share: 0.35, goal: '비즈니스·생활 단어를 매일 조금씩 외운다.' },
  { key: 'practice', title: '3단계: 실전 문제', share: 0.2, goal: '섞어서 풀고, 틀린 문제는 오답노트로 되짚는다.' },
  { key: 'mock', title: '4단계: 복습과 모의 점검', share: 0.1, goal: '약한 부분을 다시 보고 시간을 재며 마무리한다.' },
];

// 시간 배분 비율 (합계 1). 독해(Part 6·7)는 독해 배점의 절반 이상을 차지하므로 따로 둔다.
const SPLIT = { vocab: 0.25, grammar: 0.25, listening: 0.2, reading: 0.2, review: 0.1 };
const MIN_PER_GRAMMAR_Q = 2; // 문제 하나당 대략 2분
const MIN_PER_READING_Q = 2.5; // 독해는 지문을 읽는 시간이 더 든다
const MIN_PER_LISTEN_Q = 1.5; // 듣기 한 문제(음성 재생 포함)
const MIN_PER_WORD = 0.5; // 단어 하나당 대략 0.5분(외우기·복습 포함 계산)

// 단어 총량을 기간 안에 여유 있게(80%) 끝내도록 하루 신규 단어 수를 정한다.
export function dailyNewWords(wordCount, totalDays) {
  if (totalDays <= 0) return 0;
  return Math.max(3, Math.ceil(wordCount / (totalDays * 0.8)));
}

// 플랜을 만든다.
// examDate: 'YYYY-MM-DD', dailyHours: 숫자(시간), startDate: 'YYYY-MM-DD'
export function buildPlan({ examDate, dailyHours, startDate, wordCount }) {
  const totalDays = diffDays(startDate, examDate) + 1;
  if (!examDate || totalDays < 1) {
    return { ok: false, error: '시험 날짜는 오늘 이후로 정해 주세요.' };
  }
  const hours = Math.min(6, Math.max(0.5, Number(dailyHours) || 1));
  const minutes = Math.round(hours * 60);
  const newWords = dailyNewWords(wordCount, totalDays);
  const budget = {
    grammarQ: Math.max(3, Math.round((minutes * SPLIT.grammar) / MIN_PER_GRAMMAR_Q)),
    readingQ: Math.max(3, Math.round((minutes * SPLIT.reading) / MIN_PER_READING_Q)),
    listenMin: Math.max(10, Math.round(minutes * SPLIT.listening)),
    reviewWords: Math.max(10, Math.round((minutes * SPLIT.review) / MIN_PER_WORD)),
  };
  budget.listenQ = Math.max(3, Math.round(budget.listenMin / MIN_PER_LISTEN_Q));
  const longMockOk = hours >= 2 && totalDays >= 21;

  const weeks = [];
  const weekCount = Math.ceil(totalDays / 7);
  for (let w = 0; w < weekCount; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const index = w * 7 + d;
      if (index >= totalDays) break;
      const date = addDays(startDate, index);
      const phase = phaseFor(index, totalDays);
      days.push({
        date,
        dayIndex: index + 1,
        phase: phase.key,
        tasks: dayTasks({
          phase: phase.key,
          newWords,
          ...budget,
          dayIndex: index + 1,
          totalDays,
          isSunday: d === 6 || index === totalDays - 1,
          longMockOk,
        }),
      });
    }
    const first = days[0];
    weeks.push({
      week: w + 1,
      phase: first.phase,
      phaseTitle: PHASES.find((p) => p.key === first.phase).title,
      goal: PHASES.find((p) => p.key === first.phase).goal,
      days,
    });
  }

  return { ok: true, totalDays, newWords, weeks, endDate: examDate };
}

function phaseFor(index, totalDays) {
  const ratio = (index + 1) / totalDays;
  let acc = 0;
  for (const phase of PHASES) {
    acc += phase.share;
    if (ratio <= acc + 1e-9) return phase;
  }
  return PHASES[PHASES.length - 1];
}

// 하루 과제를 만든다. 단계(phase)마다 문법·독해 비중이 다르고, 주말과 마지막 단계에는 모의고사가 들어간다.
// metric이 있는 과제는 푼 문제 수로 자동 완료되고(taskProgress), 없는 과제는 학습 세션을 끝내거나 직접 체크한다.
function dayTasks({ phase, newWords, grammarQ, readingQ, listenQ, listenMin, reviewWords, dayIndex, totalDays, isSunday, longMockOk }) {
  const grammarCount = phase === 'grammar' ? Math.round(grammarQ * 1.3) : phase === 'mock' ? Math.max(3, Math.round(grammarQ * 0.6)) : grammarQ;
  const readingCount = phase === 'grammar' ? Math.max(3, Math.round(readingQ * 0.7)) : readingQ;
  const readingParts = phase === 'grammar' ? ['6'] : phase === 'vocab' ? ['7'] : ['6', '7'];
  const readingName = phase === 'grammar' ? 'Part 6 장문 빈칸' : phase === 'vocab' ? 'Part 7 독해' : 'Part 6·7 독해';
  const words = phase === 'mock' ? Math.max(3, Math.round(newWords / 2)) : newWords;

  const tasks = [{ id: 'vocab', label: `새 단어 ${words}개 외우기`, kind: 'vocab', metric: { type: 'newWords', target: words } }];
  tasks.push({ id: 'review', label: `플래시카드 복습 (최대 ${reviewWords}개)`, kind: 'vocab' });
  tasks.push({
    id: 'grammar',
    label: `Part 5 문법 문제 ${grammarCount}개 풀기`,
    kind: 'grammar',
    metric: { type: 'answers', parts: ['5'], target: grammarCount },
  });
  tasks.push({
    id: 'reading',
    label: `${readingName} ${readingCount}문제 풀기`,
    kind: 'reading',
    metric: { type: 'answers', parts: readingParts, target: readingCount },
  });
  tasks.push({
    id: 'listening',
    label: `듣기 연습 ${listenMin}분 (${listenQ}문제)`,
    kind: 'listening',
    metric: { type: 'answers', parts: ['1', '2', '3', '4'], target: listenQ },
  });
  tasks.push({ id: 'notebook', label: '오답노트 확인하고 다시 풀기', kind: 'grammar', metric: { type: 'notebook' } });

  const mock = mockFor({ phase, dayIndex, totalDays, isSunday, longMockOk });
  if (mock) {
    tasks.push({
      id: 'mock',
      label: mock === 'full' ? '전체 모의고사 1회 (200문항·120분)' : '단축 모의고사 1회 (48문항·30분)',
      kind: 'mock',
      metric: { type: 'mock', mode: mock, target: 1 },
    });
  }
  if (isSunday) {
    tasks.push({ id: 'weekly', label: '주간 점검: 이번 주 정답률 확인하기', kind: 'review' });
  }
  return tasks;
}

// 모의고사가 들어가는 날: 실전 단계는 주 1회, 마지막 단계는 3일에 한 번, 시험 3일 전에는 전체형(시간이 충분할 때).
function mockFor({ phase, dayIndex, totalDays, isSunday, longMockOk }) {
  if (phase === 'practice' && isSunday) return 'short';
  if (phase !== 'mock') return null;
  if (dayIndex === totalDays - 3) return longMockOk ? 'full' : 'short';
  if (dayIndex % 3 === 0 && dayIndex < totalDays - 1) return 'short';
  return null;
}

// 과제의 진행 상황. 자동 판정이 불가능한 과제는 null.
export function taskProgress(task, state, date) {
  const m = task.metric;
  if (!m || !state) return null;
  if (m.type === 'answers') {
    const count = (state.quizLog ?? []).filter((r) => r.date === date && m.parts.includes(r.part)).length;
    return { count, target: m.target };
  }
  if (m.type === 'newWords') {
    const cap = state.settings?.newPerDay ?? 20; // 단어 화면의 하루 한도보다 많이 요구하지 않는다
    return { count: state.introduced?.[date] ?? 0, target: Math.min(m.target, cap) };
  }
  if (m.type === 'mock') {
    const count = (state.mockResults ?? []).filter((r) => r.date === date && (m.mode !== 'full' || r.mode === 'full')).length;
    return { count, target: m.target };
  }
  if (m.type === 'notebook') {
    const entries = Object.values(state.notebook ?? {});
    const retried = entries.some((e) => e.retryDate === date);
    const hasUnsolved = entries.some((e) => !e.solved);
    return { count: retried ? 1 : 0, target: hasUnsolved || retried ? 1 : 0 };
  }
  return null;
}

// 과제를 눌렀을 때 이동할 화면(App.goTo의 대상).
export const TASK_DEST = {
  vocab: 'words',
  review: 'words',
  grammar: 'quiz',
  reading: 'reading',
  listening: 'listen',
  notebook: 'notebook',
  mock: 'mock',
};

// 아직 끝나지 않은 첫 과제(오늘 시작 버튼이 데려갈 곳). 모두 끝났으면 null.
export function nextTask(day, state) {
  if (!day) return null;
  return day.tasks.find((t) => t.id !== 'weekly' && !isTaskDone(t, state, day.date)) ?? null;
}

// 화면에 보일 과제 이름. 신규 단어 수는 단어 화면의 하루 한도에 맞춘 실제 목표로 보여 준다.
export function taskLabel(task, state, date) {
  if (task.metric?.type === 'newWords') {
    const p = taskProgress(task, state, date);
    if (p) return `새 단어 ${p.target}개 외우기`;
  }
  return task.label;
}

// 직접 체크했거나 진행 상황이 목표에 도달했으면 완료.
export function isTaskDone(task, state, date) {
  if ((state?.done?.[date] ?? []).includes(task.id)) return true;
  const p = taskProgress(task, state, date);
  return Boolean(p) && p.count >= p.target;
}

// 체크된 작업 수 / 전체 작업 수
export function completionOf(day, doneMap, state = null) {
  const done = doneMap?.[day.date] ?? [];
  const total = day.tasks.length;
  const count = day.tasks.filter((t) => (state ? isTaskDone(t, state, day.date) : done.includes(t.id))).length;
  return { count, total, ratio: total ? count / total : 0 };
}
