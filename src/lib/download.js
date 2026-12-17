import { exportState } from './storage.js';
import { saveSettings } from './actions.js';

// 백업 파일을 내려받고 마지막 백업 날짜를 기록한다. 파일 공유를 지원하는 기기(휴대폰 등)에서는
// 공유 시트로도 보낼 수 있게 shareBackup을 따로 둔다.
export function backupFile(state, today) {
  const text = exportState(state);
  return new File([text], `toeic-800-backup-${today}.json`, { type: 'application/json' });
}

export function downloadBackup(state, today, update) {
  const file = backupFile(state, today);
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  update?.((s) => saveSettings(s, { lastBackupAt: today }));
}

export function canShareBackup(state, today) {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [backupFile(state, today)] });
  } catch {
    return false;
  }
}

// 공유 시트로 백업 파일 보내기(iOS 홈 화면 앱처럼 다운로드가 불안정한 곳에서 안전). 성공하면 true.
export async function shareBackup(state, today, update) {
  try {
    await navigator.share({ files: [backupFile(state, today)], title: 'TOEIC 800 백업' });
    update?.((s) => saveSettings(s, { lastBackupAt: today }));
    return true;
  } catch {
    return false; // 사용자가 취소했거나 지원하지 않음
  }
}
