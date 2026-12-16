import { useEffect, useMemo, useState } from 'react';
import { WORDS } from '../data/words.js';
import { dueCardIds, isLearned } from '../lib/srs.js';
import { recordCardGrade, setTaskDone } from '../lib/actions.js';
import { currentPlan } from '../lib/planState.js';
import { speak, speechSupported } from '../lib/speech.js';

const WORD_BY_ID = Object.fromEntries(WORDS.map((w) => [w.id, w]));
const MAX_DUE = 40;
const DEFAULT_NEW = 10;

const GRADES = [
  { key: 'again', label: '몰랐어요', cls: 'bad' },
  { key: 'hard', label: '헷갈렸어요', cls: 'mid' },
  { key: 'good', label: '알았어요', cls: 'good' },
];

export default function Flashcards({ state, update, today }) {
  const [session, setSession] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [query, setQuery] = useState('');
  const [showList, setShowList] = useState(false);

  const dueIds = useMemo(() => dueCardIds(state.cards, today), [state.cards, today]);
  const plan = currentPlan(state.settings, today);
  const newQuota = plan?.ok ? plan.newWords : DEFAULT_NEW;
  const newIds = WORDS.filter((w) => !state.cards[w.id]).slice(0, newQuota).map((w) => w.id);
  const finished = session && session.index >= session.queue.length;

  // 세션이 끝나면 오늘 작업 체크를 한 번만 자동으로 표시한다.
  useEffect(() => {
    if (!session || !finished || session.saved) return;
    update((s) => {
      let next = s;
      if (session.newCount > 0) next = setTaskDone(next, today, 'vocab', true);
      if (session.dueCount > 0) next = setTaskDone(next, today, 'review', true);
      return next;
    });
    setSession((prev) => ({ ...prev, saved: true }));
  }, [finished, session, today, update]);

  function start() {
    const dueSlice = dueIds.slice(0, MAX_DUE);
    const queue = [...dueSlice, ...newIds];
    setRevealed(false);
    setSession({
      queue,
      index: 0,
      dueCount: dueSlice.length,
      newCount: newIds.length,
      requeued: [],
      saved: false,
      graded: 0,
    });
  }

  function grade(g) {
    const id = session.queue[session.index];
    update((s) => recordCardGrade(s, id, g, today));
    setRevealed(false);
    setSession((prev) => {
      const again = g === 'again' && !prev.requeued.includes(id);
      return {
        ...prev,
        queue: again ? [...prev.queue, id] : prev.queue,
        requeued: again ? [...prev.requeued, id] : prev.requeued,
        index: prev.index + 1,
        graded: prev.graded + 1,
      };
    });
  }

  const current = session && !finished ? WORD_BY_ID[session.queue[session.index]] : null;
  const filtered = WORDS.filter(
    (w) => !query || w.en.toLowerCase().includes(query.toLowerCase()) || w.ko.includes(query),
  );

  return (
    <section>
      <h2>단어 암기 (간격 반복)</h2>
      <p className="muted">
        '몰랐어요'는 내일 다시 나오고, '알았어요'를 여러 번 누를수록 복습 간격이 길어집니다.
        하루 목표 신규 단어는 학습 계획에 맞춰 정해집니다.
      </p>

      {!session && (
        <div className="card">
          <p>
            오늘 복습할 카드 <strong>{dueIds.length}장</strong> · 새로 외울 단어 <strong>{newIds.length}개</strong>
          </p>
          <button className="primary" onClick={start} disabled={dueIds.length + newIds.length === 0}>
            {dueIds.length + newIds.length === 0 ? '오늘 단어 학습을 모두 마쳤습니다' : '학습 시작'}
          </button>
        </div>
      )}

      {session && finished && (
        <div className="card">
          <h3>오늘 세션 완료</h3>
          <p>
            {session.graded}장을 복습했습니다. 새 단어 {session.newCount}개, 복습 {session.dueCount}장.
          </p>
          <button className="primary" onClick={() => setSession(null)}>
            확인
          </button>
        </div>
      )}

      {current && (
        <div className="card flashcard">
          <div className="muted">
            {session.index + 1} / {session.queue.length}
          </div>
          <div className="word">{current.en}</div>
          <div className="muted">{current.pos}</div>
          {speechSupported() && (
            <button onClick={() => speak(current.en, state.settings.ttsRate)}>단어 발음 듣기</button>
          )}

          {!revealed ? (
            <button className="primary" onClick={() => setRevealed(true)}>
              뜻 보기
            </button>
          ) : (
            <>
              <div className="meaning">{current.ko}</div>
              <blockquote className="example">
                {current.ex}
                {speechSupported() && (
                  <button className="link" onClick={() => speak(current.ex, state.settings.ttsRate)}>
                    예문 듣기
                  </button>
                )}
              </blockquote>
              <div className="row wrap">
                {GRADES.map((g) => (
                  <button key={g.key} className={`grade ${g.cls}`} onClick={() => grade(g.key)}>
                    {g.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <div className="card">
        <div className="row between wrap">
          <h3>전체 단어 목록</h3>
          <button onClick={() => setShowList((v) => !v)}>{showList ? '접기' : '펼치기'}</button>
        </div>
        {showList && (
          <>
            <input
              type="search"
              placeholder="영어 또는 뜻으로 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="단어 검색"
            />
            <table className="words">
              <thead>
                <tr>
                  <th>단어</th>
                  <th>품사</th>
                  <th>뜻</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((w) => {
                  const card = state.cards[w.id];
                  const status = !card ? '새 단어' : isLearned(card) ? '외움' : '학습 중';
                  return (
                    <tr key={w.id}>
                      <td>{w.en}</td>
                      <td>{w.pos}</td>
                      <td>{w.ko}</td>
                      <td>{status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </div>
    </section>
  );
}
