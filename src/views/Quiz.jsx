import { useMemo, useState } from 'react';
import { QUESTIONS } from '../data/questions.js';
import { accuracy } from '../lib/actions.js';
import QuizRunner from '../components/QuizRunner.jsx';

const TYPES = [...new Set(QUESTIONS.map((q) => q.type))];
const COUNTS = [5, 10, 20];

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function Quiz({ state, update, today }) {
  const [type, setType] = useState('all');
  const [count, setCount] = useState(10);
  const [session, setSession] = useState(null);

  const overall = accuracy(state.quizLog);
  const pool = useMemo(
    () => QUESTIONS.filter((q) => type === 'all' || q.type === type),
    [type],
  );

  function start() {
    setSession({ key: Date.now(), questions: shuffle(pool).slice(0, Math.min(count, pool.length)) });
  }

  return (
    <section>
      <h2>Part 5 문법 퀴즈</h2>
      <p className="muted">
        빈칸에 알맞은 보기를 고르세요. 문장 속 힌트(시간 표현, 품사 위치, 전치사 짝)에 주목하면 풀이 시간이 줄어듭니다.
        전체 정답률 {overall.rate === null ? '아직 기록이 없습니다' : `${Math.round(overall.rate * 100)}% (${overall.total}문제)`}
      </p>

      {!session && (
        <div className="card form">
          <label>
            유형
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">전체</option>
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
          <p className="muted">선택한 유형에 {pool.length}문제가 있습니다.</p>
          <div>
            <button className="primary" onClick={start}>
              퀴즈 시작
            </button>
          </div>
        </div>
      )}

      {session && (
        <QuizRunner
          key={session.key}
          questions={session.questions}
          today={today}
          update={update}
          taskId="grammar"
          onExit={() => setSession(null)}
        />
      )}
    </section>
  );
}
