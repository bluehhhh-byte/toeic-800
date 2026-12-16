import { useMemo, useRef, useState } from 'react';
import { ITEMS } from '../data/index.js';
import { accuracy, recordAnswer, setTaskDone } from '../lib/actions.js';
import { haptic } from '../lib/haptics.js';
import Icon from '../components/Icon.jsx';
import QuizRunner from '../components/QuizRunner.jsx';
import SwipeCard from '../components/SwipeCard.jsx';
import Practice from '../components/Practice.jsx';
import Notebook from './Notebook.jsx';
import Listening from './Listening.jsx';
import Mock from './Mock.jsx';

// Part 5 단문 빈칸 문항만 문법 퀴즈에 쓴다.
const PART5 = ITEMS.filter((i) => i.part === '5');
const TYPES = [...new Set(PART5.map((q) => q.type))];
const COUNTS = [5, 10, 20];
const SUB_TABS = [
  { key: 'quiz', label: '문법' },
  { key: 'reading', label: '독해' },
  { key: 'listen', label: '듣기' },
  { key: 'mock', label: '모의고사' },
  { key: 'notebook', label: '오답노트' },
];

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildSwipeQuizItems(questions) {
  return questions.map((q) => {
    const showCorrect = Math.random() < 0.5;
    let choiceIdx = q.a;
    if (!showCorrect) {
      const wrongs = q.c.map((_, idx) => idx).filter((idx) => idx !== q.a);
      choiceIdx = wrongs[Math.floor(Math.random() * wrongs.length)];
    }
    return {
      question: q,
      shownWord: q.c[choiceIdx],
      isStatementCorrect: showCorrect,
    };
  });
}

function SwipeQuizRunner({ items, today, update, onExit }) {
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [forcedExit, setForcedExit] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const timerRef = useRef(null);

  const finished = index >= items.length;
  const current = !finished ? items[index] : null;
  const progressPct = Math.round((index / items.length) * 100);

  function evaluate(direction) {
    if (!current) return;
    const guessedCorrect = direction === 'right';
    const isRight = guessedCorrect === current.isStatementCorrect;
    if (isRight) {
      setScore((s) => s + 1);
      haptic('good');
    } else {
      haptic('again');
    }
    const q = current.question;
    update((s) => {
      let next = recordAnswer(s, q.id, isRight, today, { part: q.part, type: q.type, difficulty: q.difficulty });
      if (index + 1 >= items.length) next = setTaskDone(next, today, 'grammar', true);
      return next;
    });
    setLastResult({
      ok: isRight,
      answer: q.c[q.a],
      ex: q.ex,
    });
    setForcedExit(null);
    setIndex((n) => n + 1);
  }

  function trigger(dir) {
    if (!current || forcedExit) return;
    setForcedExit(dir);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => evaluate(dir), 200);
  }

  if (finished) {
    const pct = Math.round((score / items.length) * 100);
    return (
      <div className="card complete-card">
        <Icon name="mascot" size={74} />
        <h2>O/X 스와이프 퀴즈 완료!</h2>
        <div className="chip-row" style={{ justifyContent: 'center' }}>
          <span className="chip brand">{score} / {items.length} 정답 ({pct}%)</span>
          <span className="xp-chip">+{score * 15 + (items.length - score) * 5} XP</span>
        </div>
        <button type="button" className="primary full" onClick={onExit}>
          퀴즈 메뉴로 돌아가기
        </button>
      </div>
    );
  }

  const parts = current.question.q.split('______');

  return (
    <div>
      <div className="swipe-header" style={{ marginBottom: 10 }}>
        <div className="bar lg">
          <div className="bar-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <span className="swipe-count">{index + 1}/{items.length}</span>
      </div>

      <div className="swipe-stage" style={{ minHeight: 270, marginBottom: 12 }}>
        <SwipeCard
          key={`${index}-${current.question.id}`}
          onSwipe={evaluate}
          forcedExit={forcedExit}
          rightLabel="맞는 문장 O"
          leftLabel="틀린 문장 X"
        >
          <div className="row between">
            <span className="badge brand">{current.question.type}</span>
            <span className="chip ok tabular">정답 {score}</span>
          </div>
          <div className="card-face-body">
            <p className="question" style={{ margin: 0, textAlign: 'left' }}>
              {parts[0]}
              <span className="blank-slot">{current.shownWord}</span>
              {parts[1] ?? ''}
            </p>
            <p className="muted" style={{ margin: 0 }}>
              강조된 표현이 문법적으로 맞으면 오른쪽, 틀리면 왼쪽으로 스와이프!
            </p>
          </div>
          <div className="tap-hint">
            <span>← 틀린 문장 (X)</span>
            <span>·</span>
            <span>맞는 문장 (O) →</span>
          </div>
        </SwipeCard>
      </div>

      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="dock-left full" onClick={() => trigger('left')}>
          틀린 문장 (X)
        </button>
        <button type="button" className="dock-right full" onClick={() => trigger('right')}>
          맞는 문장 (O)
        </button>
      </div>

      {lastResult && (
        <div className={lastResult.ok ? 'feedback ok' : 'feedback ng'} style={{ marginTop: 12 }}>
          <div className="feedback-head">
            <span className="feedback-title">
              {lastResult.ok ? '직전 문제 정답!' : `직전 정답: ${lastResult.answer}`}
            </span>
            <span className="xp-chip">{lastResult.ok ? '+15 XP' : '+5 XP'}</span>
          </div>
          <p>{lastResult.ex}</p>
        </div>
      )}
    </div>
  );
}

export default function Quiz({ state, update, today, subTab = 'quiz', onSubTabChange }) {
  const [type, setType] = useState('all');
  const [count, setCount] = useState(10);
  const [mode, setMode] = useState('choice');
  const [session, setSession] = useState(null);

  const overall = accuracy(state.quizLog);
  const unsolvedCount = Object.values(state.notebook).filter((v) => !v.solved).length;
  const pool = useMemo(
    () => PART5.filter((q) => type === 'all' || q.type === type),
    [type],
  );

  function start() {
    haptic('tap');
    const picked = shuffle(pool).slice(0, Math.min(count, pool.length));
    setSession({
      key: Date.now(),
      mode,
      questions: picked,
      swipeItems: mode === 'swipe' ? buildSwipeQuizItems(picked) : null,
    });
  }

  return (
    <section>
      <div className="segment-bar" role="tablist" aria-label="퀴즈 및 복습 메뉴">
        {SUB_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={subTab === t.key}
            className={subTab === t.key ? 'segment-btn active' : 'segment-btn'}
            onClick={() => onSubTabChange?.(t.key)}
          >
            {t.key === 'notebook' && unsolvedCount > 0 ? `${t.label} (${unsolvedCount})` : t.label}
          </button>
        ))}
      </div>

      {subTab === 'notebook' && <Notebook state={state} update={update} today={today} />}
      {subTab === 'listen' && <Listening state={state} update={update} today={today} />}
      {subTab === 'reading' && (
        <Practice
          parts={['6', '7']}
          state={state}
          update={update}
          today={today}
          taskId="grammar"
          title="장문 빈칸 · 독해 (Part 6·7)"
          intro="지문을 읽고 빈칸이나 질문에 맞는 답을 고르세요. 지문형 문제는 세트 단위로 나옵니다."
        />
      )}
      {subTab === 'mock' && <Mock update={update} today={today} />}

      {subTab === 'quiz' && (
        <>
          <div className="row between" style={{ marginBottom: 8 }}>
            <h2 style={{ margin: 0 }}>Part 5 문법 퀴즈</h2>
            {overall.rate !== null && (
              <span className="chip brand tabular">정답률 {Math.round(overall.rate * 100)}%</span>
            )}
          </div>

          {!session && (
            <div className="card form">
              <div className="row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className={mode === 'choice' ? 'secondary full' : 'full'}
                  onClick={() => {
                    haptic('tap');
                    setMode('choice');
                  }}
                >
                  4지선다 퀴즈
                </button>
                <button
                  type="button"
                  className={mode === 'swipe' ? 'secondary full' : 'full'}
                  onClick={() => {
                    haptic('tap');
                    setMode('swipe');
                  }}
                >
                  O/X 스와이프
                </button>
              </div>

              <label>
                문법 유형
                <select value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="all">전체 유형 ({PART5.length}문제)</option>
                  {TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                문제 수
                <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
                  {COUNTS.map((c) => (
                    <option key={c} value={c}>
                      {c}문제
                    </option>
                  ))}
                </select>
              </label>

              <p className="muted" style={{ margin: 0 }}>
                {mode === 'choice'
                  ? `선택한 유형에 ${pool.length}문제가 있어요. 맞힐 때마다 +15 XP!`
                  : `문장이 맞으면 오른쪽, 틀리면 왼쪽으로 스와이프하세요! (${pool.length}문제)`}
              </p>
              <p className="muted" style={{ margin: 0, fontSize: '0.78rem' }}>
                원본 문제(original questions based on exam patterns, not official past papers): 실제 시험 유형을 참고해 직접 작성한 학습용 문제이며 공식 기출문제가 아닙니다.
              </p>

              <button type="button" className="primary full" onClick={start}>
                {mode === 'choice' ? '문법 퀴즈 시작' : 'O/X 스와이프 시작'}
              </button>
            </div>
          )}

          {session && session.mode === 'choice' && (
            <QuizRunner
              key={session.key}
              items={session.questions}
              today={today}
              update={update}
              taskId="grammar"
              onExit={() => setSession(null)}
            />
          )}

          {session && session.mode === 'swipe' && (
            <SwipeQuizRunner
              key={session.key}
              items={session.swipeItems}
              today={today}
              update={update}
              onExit={() => setSession(null)}
            />
          )}
        </>
      )}
    </section>
  );
}
