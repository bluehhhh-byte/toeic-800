import { useRef, useState } from 'react';
import { exportState, importState, defaultState } from '../lib/storage.js';
import { WORDS, ITEMS } from '../data/index.js';
import { saveSettings } from '../lib/actions.js';

export default function Settings({ state, update, today }) {
  const fileRef = useRef(null);
  const [status, setStatus] = useState({ type: '', text: '' });

  function download() {
    const blob = new Blob([exportState(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `toeic-800-backup-${today}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus({ type: 'ok', text: '백업 파일을 내려받았습니다.' });
  }

  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const next = importState(text);
      if (!window.confirm('현재 기록을 가져온 파일로 바꿉니다. 계속할까요?')) return;
      update(() => next);
      setStatus({ type: 'ok', text: '가져오기가 완료되었습니다.' });
    } catch (err) {
      setStatus({ type: 'error', text: `가져오기 실패: ${err.message}` });
    }
  }

  function reset() {
    if (!window.confirm('모든 학습 기록과 계획을 지웁니다. 먼저 백업을 받아 두셨나요?')) return;
    update(() => defaultState());
    setStatus({ type: 'ok', text: '초기화했습니다.' });
  }

  const cardCount = Object.keys(state.cards).length;
  const newPerDay = state.settings.newPerDay ?? 20;

  return (
    <section>
      <h2>설정·백업</h2>

      <div className="card">
        <h3>현재 저장된 데이터</h3>
        <ul>
          <li>학습한 단어 카드: {cardCount} / {WORDS.length}개</li>
          <li>모의고사 기록: {state.mockResults.length}회</li>
          <li>문법 풀이 기록: {state.quizLog.length}건</li>
          <li>오답노트: {Object.keys(state.notebook).length}문제</li>
          <li>학습한 날: {state.activeDays.length}일</li>
        </ul>
        <p className="muted">
          이 데이터는 브라우저 저장소(localStorage)에만 있습니다. 브라우저 데이터를 지우거나 다른 기기에서 쓰려면 백업 파일을 사용하세요.
        </p>
      </div>

      <div className="card form">
        <h3>학습 설정</h3>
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
        <p className="muted">콘텐츠 {ITEMS.length}문항 중 학습 목표에 맞춰 조절하세요. 복습 카드는 한도와 별도로 나옵니다.</p>
      </div>

      <div className="card">
        <h3>콘텐츠 출처</h3>
        <p className="muted">
          이 앱의 문제와 단어는 실제 시험의 출제 유형과 난이도를 참고해 직접 작성한 학습용 자료입니다.
          ETS나 공식 기출문제 원문을 옮기지 않았고, 공식 기출문제가 아닙니다.
        </p>
      </div>

      <div className="card">
        <h3>백업 내보내기 · 가져오기</h3>
        <div className="row wrap">
          <button className="primary" onClick={download}>
            백업 파일 내려받기 (JSON)
          </button>
          <button onClick={() => fileRef.current?.click()}>백업 파일 가져오기</button>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} hidden />
        </div>
      </div>

      <div className="card">
        <h3>초기화</h3>
        <button className="danger" onClick={reset}>
          모든 데이터 지우기
        </button>
      </div>

      {status.text && <p className={status.type === 'error' ? 'error' : 'ok-text'}>{status.text}</p>}
    </section>
  );
}
