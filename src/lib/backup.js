// 백업 안내 로직(순수 함수). 기록은 이 브라우저에만 있으므로, 학습이 쌓였는데 백업이 오래됐으면 알려 준다.

import { diffDays } from './dates.js';

export const BACKUP_NUDGE_DAYS = 7; // 마지막 백업 뒤 이만큼 지나면 안내
export const BACKUP_MIN_ACTIVE_DAYS = 2; // 이틀 이상 공부한 뒤부터 안내(처음 방문자에게는 묻지 않는다)

// 마지막 백업 이후 일 수. 백업한 적이 없으면 null.
export function daysSinceBackup(settings, today) {
  const at = settings?.lastBackupAt;
  if (!at) return null;
  return Math.max(0, diffDays(at, today));
}

export function needsBackup(state, today) {
  if ((state.activeDays?.length ?? 0) < BACKUP_MIN_ACTIVE_DAYS) return false;
  const since = daysSinceBackup(state.settings, today);
  return since === null || since >= BACKUP_NUDGE_DAYS;
}

export function backupStatusText(settings, today) {
  const since = daysSinceBackup(settings, today);
  if (since === null) return '아직 백업한 적이 없습니다.';
  return since === 0 ? '오늘 백업했습니다.' : `마지막 백업: ${since}일 전`;
}

// 앱이 죽었을 때 쓰는 비상 백업: 파싱 없이 저장된 원본 문자열을 그대로 돌려준다.
export function rawBackupText(storage = globalThis.localStorage, key = 'toeic800-state-v1') {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
