// 모든 데이터는 localStorage에 한 덩어리로 저장한다. 백엔드는 없다.
// 내보내기/가져오기는 같은 JSON 형식을 사용한다.

export const STORAGE_KEY = 'toeic800-state-v1';
export const SCHEMA_VERSION = 1;

export function defaultState() {
  return {
    version: SCHEMA_VERSION,
    settings: {
      examDate: '',
      dailyHours: 1,
      startDate: '',
      ttsRate: 1,
      newPerDay: 20, // 하루 신규 단어 한도
      lastBackupAt: '', // 마지막 백업 날짜(YYYY-MM-DD)
      listenText: false, // 듣기를 글자로 보기(소리 없이 풀기)
      onboarded: false, // 첫 실행 안내를 마쳤는지
      targetScore: 800,
    },
    cards: {}, // wordId -> { ease, interval, reps, due }
    introduced: {}, // 'YYYY-MM-DD' -> 그날 처음 외우기 시작한 단어 수
    done: {}, // 'YYYY-MM-DD' -> [taskId, ...]
    quizLog: [], // { date, qid, correct, part, type, difficulty }
    notebook: {}, // qid -> { count, lastDate, solved, part, type }
    mockResults: [], // { date, mode, seconds, total, correct, byPart, approx }
    activeDays: [], // 학습한 날짜 목록
  };
}

// 저장된 값이 우리 형식인지 검사하고, 빠진 칸은 기본값으로 채운다.
export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('올바른 백업 파일이 아닙니다.');
  }
  if (raw.version !== undefined && raw.version !== SCHEMA_VERSION) {
    throw new Error(`지원하지 않는 버전입니다: ${raw.version}`);
  }
  const base = defaultState();
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const arr = (v) => (Array.isArray(v) ? v : []);
  return {
    version: SCHEMA_VERSION,
    settings: { ...base.settings, ...obj(raw.settings) },
    cards: obj(raw.cards),
    introduced: obj(raw.introduced),
    done: obj(raw.done),
    quizLog: arr(raw.quizLog),
    notebook: obj(raw.notebook),
    mockResults: arr(raw.mockResults),
    activeDays: arr(raw.activeDays),
  };
}

export function loadState(storage = globalThis.localStorage) {
  try {
    const text = storage?.getItem(STORAGE_KEY);
    if (!text) return defaultState();
    return normalizeState(JSON.parse(text));
  } catch {
    // 손상된 데이터는 원본 문자열을 백업 키에 남기고 새로 시작한다.
    try {
      const broken = storage?.getItem(STORAGE_KEY);
      if (broken) storage.setItem(`${STORAGE_KEY}-broken-${Date.now()}`, broken);
    } catch {
      // 백업 실패는 무시한다(저장 공간이 가득 찬 경우 등).
    }
    return defaultState();
  }
}

// 저장에 성공하면 true. 용량 초과나 사생활 보호 모드에서는 예외 대신 false를 돌려줘 앱이 죽지 않게 한다.
export function saveState(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportState(state) {
  return JSON.stringify({ app: 'toeic-800', ...state }, null, 2);
}

export function importState(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('올바른 백업 파일이 아닙니다.');
  }
  const { app, ...rest } = parsed;
  if (app !== undefined && app !== 'toeic-800') {
    throw new Error('이 앱에서 내보낸 파일이 아닙니다.');
  }
  return normalizeState(rest);
}
