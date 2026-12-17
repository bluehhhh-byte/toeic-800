import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WORDS } from '../data/index.js';
import { THEMES, LEVEL_LABEL } from '../lib/content.js';
import { dueCardIds, isLearned } from '../lib/srs.js';
import { recordCardGrade, setTaskDone, undoCardGrade } from '../lib/actions.js';
import { buildInitialSession, emptySession, applyGrade, DEFAULT_NEW_PER_DAY } from '../lib/flashSession.js';
import { hotkeyAction } from '../lib/keys.js';
import { speak, speechSupported } from '../lib/speech.js';
import { swipeGradeForDirection } from '../lib/gamification.js';
import { haptic } from '../lib/haptics.js';
import Icon from '../components/Icon.jsx';
import SwipeCard from '../components/SwipeCard.jsx';

const WORD_BY_ID = Object.fromEntries(WORDS.map((w) => [w.id, w]));
const THEME_LABEL = Object.fromEntries(THEMES.map((t) => [t.key, t.label]));
// 주제·레벨 필터로 고른 단어 묶음
function filterWords(filter) {
  return WORDS.filter(
    (w) => (filter.theme === 'all' || w.theme === filter.theme) && (filter.level === 'all' || w.level === Number(filter.level)),
  );
}

export default function Flashcards({ state, update, today, onBrowseChange, onNext }) {
  const [filter, setFilter] = useState({ theme: 'all', level: 'all' });
  const pool = useMemo(() => filterWords(filter), [filter]);
  const [session, setSession] = useState(() => buildInitialSession(state, today, filterWords({ theme: 'all', level: 'all' })));
  const [flipped, setFlipped] = useState(false);
  const [forcedExit, setForcedExit] = useState(null);
  const [xpToast, setXpToast] = useState(null);
  const [browsing, setBrowsing] = useState(false);
  const [undo, setUndo] = useState(null); // { prevSession, id, prevCard }
  const [query, setQuery] = useState('');
  const exitTimerRef = useRef(null);

  useEffect(() => {
    onBrowseChange?.(browsing);
    return () => onBrowseChange?.(false);
  }, [browsing, onBrowseChange]);

  useEffect(() => () => window.clearTimeout(exitTimerRef.current), []);

  const poolIds = useMemo(() => new Set(pool.map((w) => w.id)), [pool]);
  const dueCountNow = useMemo(
    () => dueCardIds(state.cards, today).filter((id) => poolIds.has(id)).length,
    [state.cards, today, poolIds],
  );
  const newPerDay = state.settings.newPerDay ?? DEFAULT_NEW_PER_DAY;
  const newLeft = Math.max(0, newPerDay - (state.introduced?.[today] ?? 0));
  const finished = session.queue.length > 0 && session.index >= session.queue.length;
  const emptyToday = session.queue.length === 0;
  const currentId = !finished && !emptyToday ? session.queue[session.index] : null;
  const current = currentId ? WORD_BY_ID[currentId] : null;

  // 세션이 끝나면 오늘 작업 체크를 한 번만 자동으로 표시한다.
  useEffect(() => {
    if (!finished || session.saved) return;
    haptic('celebrate');
    update((s) => {
      let next = s;
      if (session.newCount > 0) next = setTaskDone(next, today, 'vocab', true);
      if (session.dueCount > 0) next = setTaskDone(next, today, 'review', true);
      return next;
    });
    setSession((prev) => ({ ...prev, saved: true }));
  }, [finished, session.dueCount, session.newCount, session.saved, today, update]);

  function changeFilter(patch) {
    haptic('tap');
    const nextFilter = { ...filter, ...patch };
    setFilter(nextFilter);
    setSession(buildInitialSession(state, today, filterWords(nextFilter)));
    setUndo(null);
    setFlipped(false);
    setForcedExit(null);
  }

  const commitGrade = useCallback(
    (g) => {
      if (!currentId) return;
      setUndo({ prevSession: session, id: currentId, prevCard: state.cards[currentId] ?? null });
      update((s) => recordCardGrade(s, currentId, g, today));
      if (g === 'good') {
        haptic('good');
        setXpToast({ key: Date.now(), text: '+15 XP 알았어요!' });
      } else if (g === 'hard') {
        haptic('tap');
        setXpToast({ key: Date.now(), text: '+10 XP 복습 예정' });
      } else {
        haptic('again');
      }
      setFlipped(false);
      setForcedExit(null);
      setSession((prev) => applyGrade(prev, g));
    },
    [currentId, session, state.cards, today, update],
  );

  // 방금 한 평가를 되돌린다(실수로 스와이프했을 때).
  function undoLast() {
    if (!undo) return;
    haptic('tap');
    window.clearTimeout(exitTimerRef.current);
    update((s) => undoCardGrade(s, undo.id, undo.prevCard, today));
    setSession(undo.prevSession);
    setUndo(null);
    setFlipped(false);
    setForcedExit(null);
  }

  const handleSwipe = useCallback(
    (direction) => {
      const grade = swipeGradeForDirection(direction);
      if (grade) commitGrade(grade);
    },
    [commitGrade],
  );

  const triggerAnimatedGrade = useCallback(
    (g) => {
      if (!currentId || forcedExit) return;
      const dir = g === 'good' ? 'right' : 'left';
      setForcedExit(dir);
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = window.setTimeout(() => {
        commitGrade(g);
      }, 210);
    },
    [commitGrade, currentId, forcedExit],
  );

  const toggleFlip = useCallback(() => {
    if (!currentId) return;
    haptic('tap');
    setFlipped((v) => !v);
  }, [currentId]);

  // 키보드: ← 다시 학습, → 알았어요, ↓ 헷갈림, Space/Enter 뒤집기.
  // 버튼·링크에 포커스가 있으면 Enter/Space는 그 요소가 처리한다(lib/keys.js).
  useEffect(() => {
    if (browsing || !currentId) return undefined;
    function onKeyDown(e) {
      const action = hotkeyAction(e.key, e.target);
      if (!action) return;
      e.preventDefault();
      if (action === 'flip') toggleFlip();
      else triggerAnimatedGrade(action);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [browsing, currentId, toggleFlip, triggerAnimatedGrade]);

  function startExtraPractice() {
    haptic('tap');
    const fresh = buildInitialSession(state, today, pool);
    if (fresh.queue.length > 0) {
      setSession(fresh);
      setFlipped(false);
      setUndo(null);
      return;
    }
    // 오늘 할당량을 다 채웠으면 선택한 범위에서 10장을 복습용으로 뽑는다.
    const extra = [...pool].sort(() => Math.random() - 0.5).slice(0, 10).map((w) => w.id);
    setSession(emptySession(extra, 0, 0, true));
    setFlipped(false);
    setUndo(null);
  }

  const filtered = useMemo(
    () =>
      pool.filter(
        (w) => !query || w.en.toLowerCase().includes(query.toLowerCase()) || w.ko.includes(query),
      ),
    [pool, query],
  );

  if (browsing) {
    return (
      <section>
        <div className="row between" style={{ marginBottom: 12 }}>
          <h2>단어장 ({pool.length})</h2>
          <button type="button" className="chip-btn" onClick={() => setBrowsing(false)}>
            스와이프로 돌아가기
          </button>
        </div>
        <div className="card">
          <input
            type="search"
            placeholder="영어 단어 또는 한국어 뜻 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="단어 검색"
          />
          <div className="table-wrap">
            <table className="words">
              <thead>
                <tr>
                  <th>단어</th>
                  <th>뜻</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 300).map((w) => {
                  const card = state.cards[w.id];
                  const status = !card ? '새 단어' : isLearned(card) ? '외움' : '학습 중';
                  const badgeCls = !card ? 'badge neutral' : isLearned(card) ? 'badge ok' : 'badge brand';
                  return (
                    <tr key={w.id}>
                      <td>
                        <strong>{w.en}</strong>
                        <div className="muted" style={{ fontSize: '0.75rem' }}>
                          {w.pos} · {LEVEL_LABEL[w.level]} · {THEME_LABEL[w.theme]}
                        </div>
                      </td>
                      <td>{w.ko}</td>
                      <td>
                        <span className={badgeCls}>{status}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length > 300 && <p className="muted">검색어를 좁히면 더 많은 단어가 보입니다. (상위 300개 표시)</p>}
        </div>
      </section>
    );
  }

  const total = session.queue.length;
  const doneNow = Math.min(session.index, total);
  const progressPct = total > 0 ? Math.round((doneNow / total) * 100) : 100;

  return (
    <section className="swipe-screen" aria-label="단어 스와이프 학습">
      {xpToast && (
        <div key={xpToast.key} className="xp-toast" aria-live="polite">
          {xpToast.text}
        </div>
      )}

      <div className="filter-row">
        <select
          aria-label="주제 필터"
          value={filter.theme}
          onChange={(e) => changeFilter({ theme: e.target.value })}
        >
          <option value="all">전체 주제</option>
          {THEMES.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
        <select
          aria-label="레벨 필터"
          value={filter.level}
          onChange={(e) => changeFilter({ level: e.target.value })}
        >
          <option value="all">전체 레벨</option>
          {[1, 2, 3].map((l) => (
            <option key={l} value={l}>
              {LEVEL_LABEL[l]}
            </option>
          ))}
        </select>
        <span className="muted tabular">신규 {newLeft}개 남음</span>
      </div>

      <div className="swipe-header">
        <div className="bar lg" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="단어 세션 진행률">
          <div className="bar-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <span className="swipe-count">
          {doneNow}/{total}
        </span>
        {undo && (
          <button type="button" className="chip-btn" onClick={undoLast} aria-label="방금 평가 되돌리기">
            ↩ 되돌리기
          </button>
        )}
        <button type="button" className="chip-btn" onClick={() => setBrowsing(true)}>
          단어장
        </button>
      </div>

      {current && (
        <>
          <div className="swipe-stage">
            {session.index + 2 < session.queue.length && <div className="stack-card depth-2" aria-hidden="true" />}
            {session.index + 1 < session.queue.length && <div className="stack-card depth-1" aria-hidden="true" />}

            <SwipeCard
              key={`${session.index}-${current.id}`}
              onSwipe={handleSwipe}
              onTap={toggleFlip}
              forcedExit={forcedExit}
              rightLabel="알았어요!"
              leftLabel="다시 학습"
            >
              <div className="row between">
                <span className="pos-pill">{current.pos}</span>
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  {THEME_LABEL[current.theme]} · {LEVEL_LABEL[current.level]}
                </span>
                {speechSupported() && (
                  <button
                    type="button"
                    className="tts-btn"
                    onClick={() => {
                      haptic('tap');
                      speak(current.en, state.settings.ttsRate);
                    }}
                    aria-label="단어 발음 듣기"
                  >
                    <Icon name="speaker" size={16} />
                    발음
                  </button>
                )}
              </div>

              <div key={flipped ? 'back' : 'front'} className="card-face-body card-face-flip">
                <div className="word-en">{current.en}</div>
                {flipped ? (
                  <>
                    <div className="word-ko">{current.ko}</div>
                    <blockquote className="word-example">
                      <div>{current.ex}</div>
                      {speechSupported() && (
                        <button
                          type="button"
                          className="link"
                          style={{ paddingLeft: 0, marginTop: 4 }}
                          onClick={() => {
                            haptic('tap');
                            speak(current.ex, state.settings.ttsRate);
                          }}
                        >
                          <Icon name="speaker" size={15} />
                          예문 듣기
                        </button>
                      )}
                    </blockquote>
                  </>
                ) : (
                  <p className="muted" style={{ margin: 0 }}>
                    카드를 탭하면 한국어 뜻과 예문이 보여요
                  </p>
                )}
              </div>

              <div className="tap-hint">
                <span>← 다시 학습</span>
                <span>·</span>
                <span>탭해서 {flipped ? '단어만 보기' : '뜻 보기'}</span>
                <span>·</span>
                <span>알았어요 →</span>
              </div>
            </SwipeCard>
          </div>

          <div className="swipe-dock" role="group" aria-label="카드 평가 버튼">
            <button
              type="button"
              className="dock-left"
              onClick={() => triggerAnimatedGrade('again')}
              aria-label="다시 학습 (왼쪽 화살표)"
            >
              다시 학습
            </button>
            <button
              type="button"
              className="dock-mid"
              onClick={() => triggerAnimatedGrade('hard')}
              aria-label="헷갈렸어요 (아래 화살표)"
            >
              헷갈림
            </button>
            <button
              type="button"
              className="dock-right"
              onClick={() => triggerAnimatedGrade('good')}
              aria-label="알았어요 (오른쪽 화살표)"
            >
              알았어요
            </button>
          </div>
        </>
      )}

      {(finished || emptyToday) && (
        <div className="card complete-card" style={{ marginTop: 'auto', marginBottom: 'auto' }}>
          <Icon name="mascot" size={76} />
          <h2>{emptyToday ? '오늘 복습 완료!' : '오늘 단어 세션 클리어!'}</h2>
          <p className="muted" style={{ margin: 0 }}>
            {emptyToday
              ? `남은 복습 카드가 없어요. 신규 한도(${newPerDay}개)를 다 채웠다면 내일 다시 시작해요. (대기 복습 ${dueCountNow}장)`
              : `총 ${session.graded}장 완료 · 알았어요 ${session.knownCount}장 (+${session.knownCount * 15} XP)`}
          </p>
          {onNext && (
            <button type="button" className="primary full" onClick={onNext}>
              오늘 할 일로 돌아가기
            </button>
          )}
          <button type="button" className={onNext ? 'full' : 'primary full'} onClick={startExtraPractice}>
            10장 더 스와이프 연습하기
          </button>
        </div>
      )}
    </section>
  );
}
