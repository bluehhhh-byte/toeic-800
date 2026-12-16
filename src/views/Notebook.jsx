import { useState } from 'react';
import { QUESTIONS } from '../data/questions.js';
import { removeNotebookItem } from '../lib/actions.js';
import { haptic } from '../lib/haptics.js';
import QuizRunner from '../components/QuizRunner.jsx';

const BY_ID = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));

export default function Notebook({ state, update, today }) {
  const [session, setSession] = useState(null);
  const [openId, setOpenId] = useState(null);

  const entries = Object.entries(state.notebook)
    .filter(([id]) => BY_ID[id])
    .sort(([, a], [, b]) => (b.lastDate || '').localeCompare(a.lastDate || ''));
  const unsolved = entries.filter(([, v]) => !v.solved).map(([id]) => BY_ID[id]);

  function startRetry() {
    haptic('tap');
    setSession({ key: Date.now(), questions: unsolved });
  }

  if (session) {
    return (
      <div>
        <h2>오답 다시 풀기</h2>
        <QuizRunner
          key={session.key}
          questions={session.questions}
          today={today}
          update={update}
          taskId="notebook"
          onExit={() => setSession(null)}
        />
      </div>
    );
  }

  return (
    <div>
      <h2>오답노트</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        틀린 문제가 자동으로 모여요. 다시 맞히면 '해결됨'으로 바뀝니다.
      </p>

      <div className="card">
        <div className="row between wrap" style={{ marginBottom: 10 }}>
          <span>
            전체 <strong>{entries.length}</strong>문제 · 미해결 <strong>{unsolved.length}</strong>문제
          </span>
        </div>
        <button type="button" className="primary full" onClick={startRetry} disabled={unsolved.length === 0}>
          {unsolved.length === 0 ? '미해결 오답이 없어요' : `미해결 ${unsolved.length}문제 다시 풀기`}
        </button>
      </div>

      {entries.length === 0 && (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            아직 틀린 문제가 없어요. 문법 퀴즈를 풀면 오답이 여기에 차곡차곡 기록됩니다.
          </p>
        </div>
      )}

      {entries.map(([id, info]) => {
        const q = BY_ID[id];
        const open = openId === id;
        return (
          <div key={id} className="card notebook-item">
            <div className="row between wrap">
              <span className={info.solved ? 'badge ok' : 'badge ng'}>{info.solved ? '해결됨' : '미해결'}</span>
              <span className="muted">
                {q.type} · {info.count}회 · {info.lastDate}
              </span>
            </div>
            <p className="question" style={{ margin: '6px 0' }}>{q.q}</p>
            <div className="row wrap">
              <button
                type="button"
                className="chip-btn"
                onClick={() => {
                  haptic('tap');
                  setOpenId(open ? null : id);
                }}
              >
                {open ? '해설 접기' : '정답·해설 보기'}
              </button>
              <button
                type="button"
                className="link danger"
                onClick={() => update((s) => removeNotebookItem(s, id))}
              >
                삭제
              </button>
            </div>
            {open && (
              <div className="feedback" style={{ marginTop: 6 }}>
                <p>
                  <strong>정답: </strong>
                  {q.c[q.a]}
                </p>
                <p>{q.ex}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
