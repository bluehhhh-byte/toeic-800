// 로컬 시간 기준 YYYY-MM-DD 날짜 문자열 유틸리티.

export function toKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey(now = new Date()) {
  return toKey(now);
}

export function addDays(key, days) {
  const date = parseKey(key);
  date.setDate(date.getDate() + days);
  return toKey(date);
}

// a부터 b까지 일 수 차이 (b - a)
export function diffDays(a, b) {
  const ms = parseKey(b).getTime() - parseKey(a).getTime();
  return Math.round(ms / 86400000);
}

// 연속 학습 일수: 오늘(또는 어제)부터 거슬러 올라가며 활동한 날을 센다.
export function currentStreak(activeDays, today = todayKey()) {
  const set = new Set(activeDays);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
