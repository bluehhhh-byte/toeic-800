import { useState } from 'react';
import { ITEM_BY_ID } from '../data/index.js';
import { removeNotebookItem } from '../lib/actions.js';
import { PART_LABEL } from '../lib/content.js';
import QuizRunner from '../components/QuizRunner.jsx';

import { CHOICE_LETTERS as LETTERS } from '../lib/listen.js';

export default function Notebook({ state, update, today, onNext }) {
  const [session, setSession] = useState(null);
  const [openId, setOpenId] = useState(null);

  // 오답 항목을 최근에 틀린 순서로 정렬한다. 내용이 사라진 문항은 건너뛴다.
  const entries = Object.entries(state.notebook)
    .filter(([id]) => ITEM_BY_ID[id])
    .sort(([, a], [, b]) => (b.lastDate || '').localeCompare(a.lastDate || ''));
  const unsolved = entries.filter(([, v]) => !v.solved).map(([id]) => ITEM_BY_ID[id]);

  function startRetry() {
    setSession({ key: Date.now(), items: unsolved });
  }

  if (session) {
    return (
      <section>
        <h2>오답 다시 풀기</h2>
        <QuizRunner
          key={session.key}
          items={session.items}
          today={today}
          update={update}
          settings={state.settings}
          onNext={onNext}
          onExit={() => setSession(null)}
        />
      </section>
    );
  }

  return (
    <section>
      <h2>오답노트</h2>
      <p className="muted">
        틀린 문제가 자동으로 저장됩니다. 다시 맞히면 '해결됨'으로 바뀝니다. 해결하지 못한 문제만 모아서 다시 풀 수 있습니다.
      </p>

      <div className="card row between wrap">
        <span>
          전체 {entries.length}문제 · 미해결 <strong>{unsolved.length}</strong>문제
        </span>
        <button className="primary" onClick={startRetry} disabled={unsolved.length === 0}>
          미해결 문제 다시 풀기
        </button>
      </div>

      {entries.length === 0 && <p className="muted">아직 틀린 문제가 없습니다. 연습 메뉴에서 문제를 풀어 보세요.</p>}

      {entries.map(([id, info]) => {
        const q = ITEM_BY_ID[id];
        const open = openId === id;
        return (
          <div key={id} className="card notebook-item">
            <div className="row between wrap">
              <span className={info.solved ? 'badge ok' : 'badge ng'}>{info.solved ? '해결됨' : '미해결'}</span>
              <span className="muted">
                {PART_LABEL[q.part]} · {q.type} · 틀린 횟수 {info.count}회 · 최근 {info.lastDate}
              </span>
            </div>
            {q.q && <p className="question">{q.q}</p>}
            <div className="row wrap">
              <button onClick={() => setOpenId(open ? null : id)}>{open ? '정답·해설 접기' : '정답·해설 보기'}</button>
              <button className="link danger" onClick={() => update((s) => removeNotebookItem(s, id))}>
                목록에서 삭제
              </button>
            </div>
            {open && (
              <div className="feedback">
                <p>
                  <strong>정답: </strong>
                  {LETTERS[q.a]}. {q.c[q.a]}
                </p>
                <p>{q.ex}</p>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
