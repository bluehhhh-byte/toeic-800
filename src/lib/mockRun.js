// 진행 중인 모의고사를 저장해 두어, 다른 탭에 다녀오거나 새로고침해도 이어서 응시할 수 있게 한다.
// 마감 시각(deadline)을 저장하므로 백그라운드에 있던 시간도 정확히 반영된다.

export const MOCK_RUN_KEY = 'toeic800-mock-run-v1';

export function saveRun(run, storage = globalThis.localStorage) {
  try {
    storage?.setItem(MOCK_RUN_KEY, JSON.stringify({
      mode: run.mode,
      itemIds: run.items.map((i) => i.id),
      startedAt: run.startedAt,
      deadline: run.deadline,
      answers: run.answers,
      index: run.index,
    }));
    return true;
  } catch {
    return false;
  }
}

// 저장된 응시를 불러온다. 문항이 하나라도 사라졌거나 형식이 맞지 않으면 버리고 null.
export function loadRun(itemById, storage = globalThis.localStorage) {
  try {
    const text = storage?.getItem(MOCK_RUN_KEY);
    if (!text) return null;
    const raw = JSON.parse(text);
    const items = Array.isArray(raw.itemIds) ? raw.itemIds.map((id) => itemById[id]) : [];
    if (!items.length || items.some((i) => !i)) throw new Error('stale');
    if (!Number.isFinite(raw.startedAt) || !Number.isFinite(raw.deadline)) throw new Error('bad time');
    const answers = raw.answers && typeof raw.answers === 'object' && !Array.isArray(raw.answers) ? raw.answers : {};
    const index = Math.min(items.length - 1, Math.max(0, Number(raw.index) || 0));
    return { mode: raw.mode, items, startedAt: raw.startedAt, deadline: raw.deadline, answers, index };
  } catch {
    clearRun(storage);
    return null;
  }
}

export function clearRun(storage = globalThis.localStorage) {
  try {
    storage?.removeItem(MOCK_RUN_KEY);
  } catch {
    // 저장소를 쓸 수 없으면 무시한다.
  }
}
