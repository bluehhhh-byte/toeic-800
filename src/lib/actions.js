// 상태를 바꾸는 순수 함수 모음. 모두 새 객체를 돌려주고 원본은 바꾸지 않는다.

import { review, newCard } from './srs.js';

function markActive(activeDays, today) {
  return activeDays.includes(today) ? activeDays : [...activeDays, today];
}

export function setTaskDone(state, date, taskId, on) {
  const current = state.done[date] ?? [];
  const next = on
    ? [...new Set([...current, taskId])]
    : current.filter((id) => id !== taskId);
  return {
    ...state,
    done: { ...state.done, [date]: next },
    activeDays: on ? markActive(state.activeDays, date) : state.activeDays,
  };
}

// 카드 평가. 처음 보는 단어를 처음 평가하면 오늘의 신규 단어 수(introduced)를 올린다.
export function recordCardGrade(state, wordId, grade, today) {
  const isNew = !state.cards[wordId];
  const prev = state.cards[wordId] ?? newCard();
  const introduced = isNew
    ? { ...state.introduced, [today]: (state.introduced[today] ?? 0) + 1 }
    : state.introduced;
  return {
    ...state,
    cards: { ...state.cards, [wordId]: review(prev, grade, today) },
    introduced,
    activeDays: markActive(state.activeDays, today),
  };
}

// 문제 풀이 기록. meta: { part, type, difficulty }. 틀리면 오답노트에 넣고,
// 맞으면 기존 오답이 있을 때만 '해결됨' 표시한다.
export function recordAnswer(state, qid, correct, today, meta = {}) {
  const quizLog = [...state.quizLog, { date: today, qid, correct, ...meta }];
  let notebook = state.notebook;
  if (!correct) {
    const prev = notebook[qid] ?? { count: 0, solved: false };
    notebook = {
      ...notebook,
      [qid]: { count: prev.count + 1, lastDate: today, solved: false, part: meta.part, type: meta.type },
    };
  } else if (notebook[qid]) {
    notebook = { ...notebook, [qid]: { ...notebook[qid], lastDate: today, solved: true } };
  }
  return {
    ...state,
    quizLog,
    notebook,
    activeDays: markActive(state.activeDays, today),
  };
}

// 모의고사 결과 저장. answers: [{ id, correct, part, type, difficulty }]
export function recordMock(state, today, result) {
  let next = state;
  for (const a of result.answers) {
    next = recordAnswer(next, a.id, a.correct, today, { part: a.part, type: a.type, difficulty: a.difficulty });
  }
  const { answers, ...summary } = result;
  return { ...next, mockResults: [...next.mockResults, { date: today, ...summary }] };
}

export function removeNotebookItem(state, qid) {
  const next = { ...state.notebook };
  delete next[qid];
  return { ...state, notebook: next };
}

export function saveSettings(state, patch) {
  return { ...state, settings: { ...state.settings, ...patch } };
}

// 정답률 계산: 최근 N일 기준(없으면 전체)
export function accuracy(quizLog, sinceDate = null) {
  const rows = sinceDate ? quizLog.filter((r) => r.date >= sinceDate) : quizLog;
  if (rows.length === 0) return { rate: null, total: 0, correct: 0 };
  const correct = rows.filter((r) => r.correct).length;
  return { rate: correct / rows.length, total: rows.length, correct };
}

// 기록을 key(예: part, type)별로 묶어 정답률을 낸다. 약점 분석에 쓴다.
export function breakdown(quizLog, key) {
  const out = {};
  for (const r of quizLog) {
    const k = r[key];
    if (k === undefined) continue;
    const row = (out[k] ??= { total: 0, correct: 0, rate: 0 });
    row.total += 1;
    if (r.correct) row.correct += 1;
  }
  for (const row of Object.values(out)) row.rate = row.correct / row.total;
  return out;
}
