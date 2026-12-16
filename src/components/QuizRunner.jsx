import { useEffect, useState } from 'react';
import { recordAnswer, setTaskDone } from '../lib/actions.js';
import { haptic } from '../lib/haptics.js';
import Icon from './Icon.jsx';

const CHEERS = ['완벽해요!', '정답이에요!', '멋져요!', '감이 아주 좋아요!'];

function renderPrompt(text) {
  const parts = text.split('______');
  if (parts.length === 1) return text;
  return parts.map((part, idx) => (
    <span key={idx}>
      {part}
      {idx < parts.length - 1 && <span className="blank-slot">빈칸</span>}
    </span>
  ));
}

// 문제 묶음을 차례로 풀게 하는 공통 컴포넌트(문법 퀴즈·오답노트 재풀이에서 사용).
export default function QuizRunner({ questions, today, update, taskId, onExit }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [saved, setSaved] = useState(false);

  const finished = index >= questions.length;

  useEffect(() => {
    if (!finished || saved || !taskId) return;
    haptic('celebrate');
    update((s) => setTaskDone(s, today, taskId, true));
    setSaved(true);
  }, [finished, saved, taskId, today, update]);

  if (questions.length === 0) {
    return (
      <div className="card">
        <p className="muted" style={{ margin: 0 }}>풀 문제가 없습니다.</p>
      </div>
    );
  }

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    const earnedXp = score * 15 + (questions.length - score) * 5;
    return (
      <div className="card complete-card">
        <Icon name="mascot" size={76} />
        <h2>풀이 완료!</h2>
        <div className="chip-row" style={{ justifyContent: 'center' }}>
          <span className="chip brand">{score} / {questions.length} 정답 ({pct}%)</span>
          <span className="xp-chip">+{earnedXp} XP</span>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          {pct >= 80
            ? '대단해요! 800점 실력에 아주 가까워졌어요.'
            : '틀린 문제는 오답노트에 저장됐어요. 다시 보면 금방 익숙해져요!'}
        </p>
        <button type="button" className="primary full" onClick={onExit}>
          확인
        </button>
      </div>
    );
  }

  const question = questions[index];
  const answered = picked !== null;
  const correct = picked === question.a;
  const progressPct = Math.round(((index + (answered ? 1 : 0)) / questions.length) * 100);

  function choose(i) {
    if (answered) return;
    const isRight = i === question.a;
    setPicked(i);
    if (isRight) {
      setScore((n) => n + 1);
      haptic('good');
    } else {
      haptic('again');
    }
    update((s) => recordAnswer(s, question.id, isRight, today));
  }

  function next() {
    haptic('tap');
    setPicked(null);
    setIndex((n) => n + 1);
  }

  return (
    <div className="card quiz">
      <div className="row between" style={{ marginBottom: 8 }}>
        <span className="badge brand">
          {index + 1} / {questions.length} · {question.type}
        </span>
        <span className="chip ok tabular">정답 {score}</span>
      </div>

      <div className="bar" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="퀴즈 진행률">
        <div className="bar-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <p className="question">{renderPrompt(question.q)}</p>

      <div className="choices">
        {question.c.map((choice, i) => {
          let cls = 'choice';
          if (answered && i === question.a) cls += ' right';
          if (answered && i === picked && i !== question.a) cls += ' wrong';
          return (
            <button key={choice} type="button" className={cls} onClick={() => choose(i)} disabled={answered}>
              <span className="num">{i + 1}</span>
              <span>{choice}</span>
            </button>
          );
        })}
      </div>

      {answered && (
        <div className={correct ? 'feedback ok' : 'feedback ng'} role="status">
          <div className="feedback-head">
            <span className="feedback-title">
              <Icon name={correct ? 'check' : 'quiz'} size={20} />
              {correct ? CHEERS[index % CHEERS.length] : `정답: ${question.c[question.a]}`}
            </span>
            <span className="xp-chip">{correct ? '+15 XP' : '+5 XP'}</span>
          </div>
          <p>{question.ex}</p>
          {!correct && <p className="muted">오답노트에 자동 저장되었어요.</p>}
          <button
            type="button"
            className={correct ? 'primary full' : 'danger full'}
            style={{ marginTop: 8 }}
            onClick={next}
          >
            {index + 1 < questions.length ? '다음 문제' : '결과 보기'}
          </button>
        </div>
      )}
    </div>
  );
}
