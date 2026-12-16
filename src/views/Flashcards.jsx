import { useEffect, useMemo, useRef, useState } from 'react';
import { WORDS } from '../data/index.js';
import { THEMES, LEVEL_LABEL } from '../lib/content.js';
import { dueCardIds, isLearned } from '../lib/srs.js';
import { recordCardGrade, setTaskDone } from '../lib/actions.js';
import { speak, speechSupported } from '../lib/speech.js';
import { swipeDirection } from '../lib/swipe.js';

const WORD_BY_ID = Object.fromEntries(WORDS.map((w) => [w.id, w]));
const THEME_LABEL = Object.fromEntries(THEMES.map((t) => [t.key, t.label]));
const MAX_DUE = 40;
const DEFAULT_NEW_PER_DAY = 20;

const GRADES = [
  { key: 'again', label: '몰랐어요', cls: 'bad' },
  { key: 'hard', label: '헷갈렸어요', cls: 'mid' },
  { key: 'good', label: '알았어요', cls: 'good' },
];

export default function Flashcards({ state, update, today }) {
  const [theme, setTheme] = useState('all');
  const [level, setLevel] = useState('all');
  const [session, setSession] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [query, setQuery] = useState('');
  const [showList, setShowList] = useState(false);
  const [drag, setDrag] = useState({ dx: 0, dy: 0 });
  const dragRef = useRef(null);

  const pool = useMemo(
    () => WORDS.filter((w) => (theme === 'all' || w.theme === theme) && (level === 'all' || w.level === Number(level))),
    [theme, level],
  );
  const poolIds = useMemo(() => new Set(pool.map((w) => w.id)), [pool]);
  const dueIds = useMemo(
    () => dueCardIds(state.cards, today).filter((id) => poolIds.has(id)),
    [state.cards, today, poolIds],
  );
  const newPerDay = state.settings.newPerDay ?? DEFAULT_NEW_PER_DAY;
  const introducedToday = state.introduced?.[today] ?? 0;
  const newLimit = Math.max(0, newPerDay - introducedToday);
  const newIds = pool.filter((w) => !state.cards[w.id]).slice(0, newLimit).map((w) => w.id);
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
    setRevealed(false);
    setSession({
      queue: [...dueSlice, ...newIds],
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
    setDrag({ dx: 0, dy: 0 });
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

  // 스와이프: 뜻을 본 뒤에만 동작한다. 오른쪽 알았어요 / 왼쪽 몰랐어요 / 위 헷갈렸어요.
  function onPointerDown(e) {
    if (!revealed || e.target.closest('button')) return;
    dragRef.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    const d = dragRef.current;
    if (!d) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    setDrag({ dx: d.dx, dy: d.dy });
  }

  function onPointerEnd() {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag({ dx: 0, dy: 0 });
    const dir = d && swipeDirection(d.dx, d.dy);
    if (dir) grade(dir);
  }

  const current = session && !finished ? WORD_BY_ID[session.queue[session.index]] : null;
  const filtered = pool.filter(
    (w) => !query || w.en.toLowerCase().includes(query.toLowerCase()) || w.ko.includes(query),
  );
  const hint = drag.dx > 40 ? '알았어요 →' : drag.dx < -40 ? '← 몰랐어요' : drag.dy < -40 ? '↑ 헷갈렸어요' : '';

  return (
    <section>
      <h2>단어 암기 (간격 반복)</h2>
      <p className="muted">
        뜻을 확인한 뒤 카드를 오른쪽으로 밀면 '알았어요', 왼쪽은 '몰랐어요', 위는 '헷갈렸어요'입니다. 버튼으로도 똑같이 평가할 수 있습니다.
        '몰랐어요'는 내일 다시 나오고, '알았어요'를 여러 번 누를수록 복습 간격이 길어집니다.
      </p>

      <div className="card form">
        <label>
          주제
          <select value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="all">전체</option>
            {THEMES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          레벨
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="all">전체</option>
            {[1, 2, 3].map((l) => (
              <option key={l} value={l}>
                {LEVEL_LABEL[l]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!session && (
        <div className="card">
          <p>
            단어 {pool.length}개 중 · 오늘 복습할 카드 <strong>{dueIds.length}장</strong> · 새로 외울 단어{' '}
            <strong>{newIds.length}개</strong>
          </p>
          <p className="muted">
            하루 신규 단어 한도 {newPerDay}개 중 오늘 {introducedToday}개를 시작했습니다. 한도는 설정에서 바꿀 수 있습니다.
          </p>
          <button className="primary" onClick={start} disabled={dueIds.length + newIds.length === 0}>
            {dueIds.length + newIds.length === 0 ? '조건에 맞는 학습을 모두 마쳤습니다' : '학습 시작'}
          </button>
        </div>
      )}

      {session && finished && (
        <div className="card">
          <h3>오늘 세션 완료</h3>
          <p>
            {session.graded}장을 학습했습니다. 새 단어 {session.newCount}개, 복습 {session.dueCount}장.
          </p>
          <button className="primary" onClick={() => setSession(null)}>
            확인
          </button>
        </div>
      )}

      {current && (
        <div
          className="card flashcard swipe"
          style={{
            transform: `translate(${drag.dx}px, ${drag.dy}px) rotate(${drag.dx / 25}deg)`,
            touchAction: revealed ? 'none' : 'auto',
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div className="muted">
            {session.index + 1} / {session.queue.length} · {THEME_LABEL[current.theme]} · {LEVEL_LABEL[current.level]}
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
              <div className="swipe-hint muted" aria-live="polite">{hint}</div>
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
          <h3>단어 목록 ({pool.length}개)</h3>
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
                  <th>레벨</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 300).map((w) => {
                  const card = state.cards[w.id];
                  const status = !card ? '새 단어' : isLearned(card) ? '외움' : '학습 중';
                  return (
                    <tr key={w.id}>
                      <td>{w.en}</td>
                      <td>{w.pos}</td>
                      <td>{w.ko}</td>
                      <td>{LEVEL_LABEL[w.level]}</td>
                      <td>{status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length > 300 && <p className="muted">검색어를 좁히면 더 많은 단어가 보입니다. (상위 300개 표시)</p>}
          </>
        )}
      </div>
    </section>
  );
}
