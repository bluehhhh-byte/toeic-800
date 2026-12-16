// 시험일과 하루 공부 시간으로 주간/일간 학습 계획을 만든다.
// 계획은 설정에서 결정적으로 계산되므로 저장하지 않고 필요할 때 다시 만든다.

import { addDays, diffDays } from './dates.js';

export const PHASES = [
  { key: 'grammar', title: '1단계: 문법 기초', share: 0.35, goal: '품사·시제·수 일치 등 Part 5 핵심 문법을 익힌다.' },
  { key: 'vocab', title: '2단계: 어휘 집중', share: 0.35, goal: '비즈니스·생활 단어를 매일 조금씩 외운다.' },
  { key: 'practice', title: '3단계: 실전 문제', share: 0.2, goal: '섞어서 풀고, 틀린 문제는 오답노트로 되짚는다.' },
  { key: 'mock', title: '4단계: 복습과 모의 점검', share: 0.1, goal: '약한 부분을 다시 보고 시간을 재며 마무리한다.' },
];

// 시간 배분 비율 (합계 1)
const SPLIT = { vocab: 0.3, grammar: 0.4, listening: 0.15, review: 0.15 };
const MIN_PER_GRAMMAR_Q = 2; // 문제 하나당 대략 2분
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
  const grammarQ = Math.max(3, Math.round((minutes * SPLIT.grammar) / MIN_PER_GRAMMAR_Q));
  const listenMin = Math.max(10, Math.round(minutes * SPLIT.listening));
  const reviewWords = Math.max(10, Math.round((minutes * SPLIT.review) / MIN_PER_WORD));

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
        tasks: dayTasks({ phase: phase.key, newWords, grammarQ, listenMin, reviewWords, isSunday: d === 6 || index === totalDays - 1 }),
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

function dayTasks({ phase, newWords, grammarQ, listenMin, reviewWords, isSunday }) {
  const tasks = [{ id: 'vocab', label: `새 단어 ${newWords}개 외우기`, kind: 'vocab' }];
  tasks.push({ id: 'review', label: `플래시카드 복습 (최대 ${reviewWords}개)`, kind: 'vocab' });
  tasks.push({ id: 'grammar', label: `Part 5 문법 문제 ${grammarQ}개 풀기`, kind: 'grammar' });
  tasks.push({ id: 'notebook', label: '오답노트 확인하고 다시 풀기', kind: 'grammar' });
  tasks.push({ id: 'listening', label: `듣기 연습 ${listenMin}분`, kind: 'listening' });
  if (isSunday) {
    tasks.push({ id: 'weekly', label: '주간 점검: 이번 주 정답률 확인하기', kind: 'review' });
  }
  return tasks;
}

// 체크된 작업 수 / 전체 작업 수
export function completionOf(day, doneMap) {
  const done = doneMap?.[day.date] ?? [];
  const total = day.tasks.length;
  const count = day.tasks.filter((t) => done.includes(t.id)).length;
  return { count, total, ratio: total ? count / total : 0 };
}
