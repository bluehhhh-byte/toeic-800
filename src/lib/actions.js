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

export function recordCardGrade(state, wordId, grade, today) {
  const prev = state.cards[wordId] ?? newCard();
  return {
    ...state,
    cards: { ...state.cards, [wordId]: review(prev, grade, today) },
    activeDays: markActive(state.activeDays, today),
  };
}

// 문제 풀이 기록. 틀리면 오답노트에 넣고, 맞으면 기존 오답이 있을 때만 '해결됨' 표시한다.
export function recordAnswer(state, qid, correct, today) {
  const quizLog = [...state.quizLog, { date: today, qid, correct }];
  let notebook = state.notebook;
  if (!correct) {
    const prev = notebook[qid] ?? { count: 0, solved: false };
    notebook = { ...notebook, [qid]: { count: prev.count + 1, lastDate: today, solved: false } };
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
