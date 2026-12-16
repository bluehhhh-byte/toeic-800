import { addDays, diffDays, currentStreak } from '../lib/dates.js';
import { accuracy, breakdown, setTaskDone } from '../lib/actions.js';
import { dueCardIds, isLearned } from '../lib/srs.js';
import { currentPlan, allPlanDays } from '../lib/planState.js';
import { completionOf } from '../lib/plan.js';
import { WORDS, ITEMS } from '../data/index.js';
import { PART_LABEL } from '../lib/content.js';

const DIFF = { 1: '쉬움', 2: '보통', 3: '어려움' };
const pctNum = (n) => Math.round(n * 100) + '%';

export default function Dashboard({ state, update, today, goTo }) {
  const streak = currentStreak(state.activeDays, today);
  const all = accuracy(state.quizLog);
  const week = accuracy(state.quizLog, addDays(today, -6));
  const learned = Object.values(state.cards).filter(isLearned).length;
  const dueCount = dueCardIds(state.cards, today).length;
  const plan = currentPlan(state.settings, today);
  const todayPlan = allPlanDays(plan).find((d) => d.date === today);
  const progress = todayPlan ? completionOf(todayPlan, state.done) : null;
  const dday = state.settings.examDate ? diffDays(today, state.settings.examDate) : null;
  const pct = (n) => (n === null ? '-' : `${Math.round(n * 100)}%`);

  const toggle = (taskId, on) => update((s) => setTaskDone(s, today, taskId, on));

  // 파트별·유형별 약점. 유형은 3문제 이상 푼 것 중 정답률이 낮은 순서로 보여 준다.
  const byPart = breakdown(state.quizLog, 'part');
  const byDiff = breakdown(state.quizLog, 'difficulty');
  const byType = Object.entries(breakdown(state.quizLog, 'type'))
    .filter(([, r]) => r.total >= 3)
    .sort(([, a], [, b]) => a.rate - b.rate)
    .slice(0, 8);
  const lastMocks = [...state.mockResults].slice(-3).reverse();
  const itemCount = ITEMS.length;

  return (
    <section>
      <h2>대시보드</h2>

      <div className="stat-grid">
        <Stat label="연속 학습" value={`${streak}일`} hint="오늘 또는 어제까지 이어진 날" />
        <Stat label="전체 정답률" value={pct(all.rate)} hint={`${all.total}문제 풀이`} />
        <Stat label="최근 7일 정답률" value={pct(week.rate)} hint={`${week.total}문제 풀이`} />
        <Stat label="외운 단어" value={`${learned} / ${WORDS.length}`} hint="연속 2번 이상 맞힌 단어" />
        <Stat label="콘텐츠" value={`${itemCount}문항`} hint={`단어 ${WORDS.length}개 포함`} />
        <Stat label="오늘 복습할 카드" value={`${dueCount}장`} hint="예정일이 지난 카드" />
        <Stat
          label="시험까지"
          value={dday === null ? '미설정' : dday >= 0 ? `D-${dday}` : '지남'}
          hint={state.settings.examDate || '학습 계획에서 시험일을 정하세요'}
        />
      </div>

      <div className="card">
        <div className="row between">
          <h3>단어 진행률</h3>
          <span className="muted">{WORDS.length ? Math.round((learned / WORDS.length) * 100) : 0}%</span>
        </div>
        <div className="bar" aria-label="단어 진행률">
          <div className="bar-fill" style={{ width: `${Math.min(100, (learned / WORDS.length) * 100)}%` }} />
        </div>
      </div>

      <div className="card">
        <div className="row between">
          <h3>오늘 할 일 {progress ? `(${progress.count}/${progress.total})` : ''}</h3>
          {!plan && (
            <button className="link" onClick={() => goTo('plan')}>
              학습 계획 만들기
            </button>
          )}
        </div>
        {todayPlan ? (
          <ul className="checklist">
            {todayPlan.tasks.map((t) => {
              const checked = (state.done[today] ?? []).includes(t.id);
              return (
                <li key={t.id}>
                  <label>
                    <input type="checkbox" checked={checked} onChange={(e) => toggle(t.id, e.target.checked)} />
                    <span className={checked ? 'done' : ''}>{t.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">
            {plan && !plan.ok ? plan.error : '아직 학습 계획이 없습니다. 시험 날짜와 하루 공부 시간을 정하면 매일의 할 일이 만들어집니다.'}
          </p>
        )}
      </div>

      <div className="card">
        <h3>파트별 정답률</h3>
        {Object.keys(PART_LABEL).every((p) => !byPart[p]) && <p className="muted">아직 기록이 없습니다.</p>}
        <table className="words">
          <tbody>
            {Object.keys(PART_LABEL)
              .filter((p) => byPart[p])
              .map((p) => (
                <tr key={p}>
                  <td>{PART_LABEL[p]}</td>
                  <td>
                    {byPart[p].correct} / {byPart[p].total}
                  </td>
                  <td>{pctNum(byPart[p].rate)}</td>
                </tr>
              ))}
          </tbody>
        </table>
        {Object.keys(byDiff).length > 0 && (
          <p className="muted">
            난이도별: {Object.entries(byDiff).map(([d, r]) => DIFF[d] + ' ' + pctNum(r.rate) + '(' + r.total + '문제)').join(' · ')}
          </p>
        )}
      </div>

      <div className="card">
        <h3>약한 유형 (3문제 이상, 정답률 낮은 순)</h3>
        {byType.length === 0 && <p className="muted">유형별 기록이 3문제 이상 쌓이면 약한 유형이 나옵니다.</p>}
        <ul>
          {byType.map(([t, r]) => (
            <li key={t}>
              {t}: {pctNum(r.rate)} ({r.correct}/{r.total})
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h3>최근 모의고사</h3>
        {lastMocks.length === 0 && <p className="muted">아직 모의고사 기록이 없습니다.</p>}
        <ul>
          {lastMocks.map((m, i) => (
            <li key={i}>
              {m.date} · {m.mode === 'full' ? '전체형' : '단축형'} · 정답 {m.correct}/{m.total} · 참고 환산 {m.approx.total}점
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h3>빠른 이동</h3>
        <div className="row wrap">
          <button onClick={() => goTo('words')}>단어 암기 시작</button>
          <button onClick={() => goTo('quiz')}>문법 퀴즈 풀기</button>
          <button onClick={() => goTo('notebook')}>오답노트 보기</button>
          <button onClick={() => goTo('listen')}>듣기 연습</button>
          <button onClick={() => goTo('mock')}>모의고사</button>
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-hint muted">{hint}</div>
    </div>
  );
}
