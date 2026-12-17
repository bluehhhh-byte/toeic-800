import { useRef, useState } from 'react';
import { importState, defaultState } from '../lib/storage.js';
import { downloadBackup, canShareBackup, shareBackup } from '../lib/download.js';
import { backupStatusText } from '../lib/backup.js';
import { haptic } from '../lib/haptics.js';
import { WORDS, ITEMS } from '../data/index.js';
import { saveSettings } from '../lib/actions.js';

export default function Settings({ state, update, today, goTo }) {
  const fileRef = useRef(null);
  const [status, setStatus] = useState({ type: '', text: '' });

  function download() {
    haptic('good');
    downloadBackup(state, today, update);
    setStatus({ type: 'ok', text: '백업 파일을 내려받았습니다.' });
  }

  async function share() {
    haptic('good');
    const ok = await shareBackup(state, today, update);
    setStatus(ok ? { type: 'ok', text: '백업 파일을 공유했습니다.' } : { type: 'error', text: '공유하지 못했습니다. 내려받기를 써 주세요.' });
  }

  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const next = importState(text);
      if (!window.confirm('현재 기록을 가져온 파일로 바꿉니다. 계속할까요?')) return;
      haptic('good');
      update(() => next);
      setStatus({ type: 'ok', text: '가져오기가 완료되었습니다.' });
    } catch (err) {
      setStatus({ type: 'error', text: `가져오기 실패: ${err.message}` });
    }
  }

  function reset() {
    if (!window.confirm('모든 학습 기록과 계획을 지웁니다. 먼저 백업을 받아 두셨나요?')) return;
    haptic('again');
    update(() => defaultState());
    setStatus({ type: 'ok', text: '초기화했습니다.' });
  }

  const cardCount = Object.keys(state.cards).length;

  const newPerDay = state.settings.newPerDay ?? 20;

  return (
    <section>
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>설정·백업</h2>
        {goTo && (
          <button type="button" className="chip-btn" onClick={() => goTo('dash')}>
            대시보드로
          </button>
        )}
      </div>

      <div className="card">
        <h3>현재 저장된 데이터</h3>
        <ul className="settings-metrics">
          <li>
            <span className="muted">학습한 단어</span>
            <strong>
              {cardCount} / {WORDS.length}
            </strong>
          </li>
          <li>
            <span className="muted">문법 풀이 기록</span>
            <strong>{state.quizLog.length}건</strong>
          </li>
          <li>
            <span className="muted">오답노트</span>
            <strong>{Object.keys(state.notebook).length}문제</strong>
          </li>
          <li>
            <span className="muted">학습한 날</span>
            <strong>{state.activeDays.length}일</strong>
          </li>
        </ul>
        <p className="muted" style={{ margin: 0 }}>
          데이터는 이 기기 브라우저(localStorage)에 저장됩니다. 기기를 바꾸기 전에 JSON 백업을 받아 두세요.
        </p>
      </div>

      <div className="card form">
        <h3 style={{ margin: 0 }}>학습 설정</h3>
        <label>
          하루 신규 단어 한도 ({newPerDay}개)
          <input
            type="number"
            min="1"
            max="200"
            value={newPerDay}
            onChange={(e) => {
              const n = Math.min(200, Math.max(1, Number(e.target.value) || 1));
              update((s) => saveSettings(s, { newPerDay: n }));
            }}
          />
        </label>
        <p className="muted" style={{ margin: 0 }}>
          단어 {WORDS.length}개 · 문항 {ITEMS.length}개가 들어 있습니다. 복습 카드는 이 한도와 별도로 나옵니다.
        </p>
      </div>

      <div className="card">
        <h3 style={{ margin: 0 }}>콘텐츠 출처</h3>
        <p className="muted" style={{ margin: 0 }}>
          이 앱의 문제와 단어는 실제 시험 유형을 참고해 직접 작성한 학습용 자료입니다. ETS나 공식 기출문제 원문을 옮기지 않았고, 공식 기출문제가 아닙니다.
        </p>
      </div>

      <div className="card form">
        <h3 style={{ margin: 0 }}>백업 내보내기 · 가져오기</h3>
        <p className="muted" style={{ margin: 0 }} data-testid="backup-status">
          {backupStatusText(state.settings, today)}
        </p>
        <button type="button" className="primary full" onClick={download}>
          백업 파일 내려받기 (JSON)
        </button>
        {canShareBackup(state, today) && (
          <button type="button" className="secondary full" onClick={share}>
            공유로 저장하기 (메일·클라우드·파일 앱)
          </button>
        )}
        <button type="button" className="secondary full" onClick={() => fileRef.current?.click()}>
          백업 파일 가져오기
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} hidden />
      </div>

      <div className="card form">
        <h3 style={{ margin: 0 }}>초기화</h3>
        <p className="muted" style={{ margin: 0 }}>
          모든 단어 진행률, 퀴즈 기록, 학습 계획을 초기화합니다.
        </p>
        <button type="button" className="danger full" onClick={reset}>
          모든 데이터 지우기
        </button>
      </div>

      {status.text && <p className={status.type === 'error' ? 'error' : 'ok-text'}>{status.text}</p>}
    </section>
  );
}
