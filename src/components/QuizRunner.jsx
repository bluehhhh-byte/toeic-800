import { useEffect, useState } from 'react';
import { recordAnswer, setTaskDone } from '../lib/actions.js';

// 문제 묶음을 차례로 풀게 하는 공통 컴포넌트(문법 퀴즈·오답노트 재풀이에서 사용).
// props.questions: QUESTIONS 항목 배열, props.taskId: 끝났을 때 체크할 작업 id
export default function QuizRunner({ questions, today, update, taskId, onExit }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [saved, setSaved] = useState(false);

  const finished = index >= questions.length;

  useEffect(() => {
    if (!finished || saved || !taskId) return;
    update((s) => setTaskDone(s, today, taskId, true));
    setSaved(true);
  }, [finished, saved, taskId, today, update]);

  if (questions.length === 0) {
    return <p className="muted">풀 문제가 없습니다.</p>;
  }

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <div className="card">
        <h3>풀이 완료</h3>
        <p>
          {questions.length}문제 중 <strong>{score}문제</strong> 정답 ({pct}%)
        </p>
        <div className="row">
          <button className="primary" onClick={onExit}>
            확인
          </button>
        </div>
      </div>
    );
  }

  const question = questions[index];
  const answered = picked !== null;
  const correct = picked === question.a;

  function choose(i) {
    if (answered) return;
    const isRight = i === question.a;
    setPicked(i);
    if (isRight) setScore((n) => n + 1);
    update((s) => recordAnswer(s, question.id, isRight, today));
  }

  function next() {
    setPicked(null);
    setIndex((n) => n + 1);
  }

  return (
    <div className="card quiz">
      <div className="row between">
        <span className="muted">
          {index + 1} / {questions.length} · {question.type}
        </span>
        <span className="muted">정답 {score}</span>
      </div>
      <p className="question">{question.q}</p>
      <div className="choices">
        {question.c.map((choice, i) => {
          let cls = 'choice';
          if (answered && i === question.a) cls += ' right';
          if (answered && i === picked && i !== question.a) cls += ' wrong';
          return (
            <button key={choice} className={cls} onClick={() => choose(i)} disabled={answered}>
              <span className="num">{i + 1}</span> {choice}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className={correct ? 'feedback ok' : 'feedback ng'}>
          <strong>{correct ? '정답입니다!' : `오답입니다. 정답은 ${question.c[question.a]}`}</strong>
          <p>{question.ex}</p>
          {!correct && <p className="muted">이 문제는 오답노트에 저장되었습니다.</p>}
          <button className="primary" onClick={next}>
            {index + 1 < questions.length ? '다음 문제' : '결과 보기'}
          </button>
        </div>
      )}
    </div>
  );
}
