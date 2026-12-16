import { addDays, diffDays, currentStreak } from '../lib/dates.js';
import { accuracy, setTaskDone } from '../lib/actions.js';
import { dueCardIds, isLearned } from '../lib/srs.js';
import { currentPlan, allPlanDays } from '../lib/planState.js';
import { completionOf } from '../lib/plan.js';
import { computeXp, levelForXp } from '../lib/gamification.js';
import { haptic } from '../lib/haptics.js';
import { WORDS } from '../data/words.js';
import Icon from '../components/Icon.jsx';

export default function Dashboard({ state, update, today, goTo }) {
  const streak = currentStreak(state.activeDays, today);
  const xp = computeXp(state, today);
  const lvl = levelForXp(xp);
  const all = accuracy(state.quizLog);
  const week = accuracy(state.quizLog, addDays(today, -6));
  const learned = Object.values(state.cards).filter(isLearned).length;
  const dueCount = dueCardIds(state.cards, today).length;
  const plan = currentPlan(state.settings, today);
  const todayPlan = allPlanDays(plan).find((d) => d.date === today);
  const progress = todayPlan ? completionOf(todayPlan, state.done) : null;
  const dday = state.settings.examDate ? diffDays(today, state.settings.examDate) : null;
  const wordPct = WORDS.length ? Math.round((learned / WORDS.length) * 100) : 0;
  const pct = (n) => (n === null ? '-' : `${Math.round(n * 100)}%`);

  const toggle = (taskId, on) => {
    haptic(on ? 'good' : 'tap');
    update((s) => setTaskDone(s, today, taskId, on));
  };

  return (
    <section>
      <div className="hero-card">
        <div className="hero-top">
          <Icon name="mascot" size={58} className="hero-mascot" />
          <div>
            <h2 className="hero-title">Lv.{lvl.level} {lvl.title}</h2>
            <p className="hero-sub">
              {streak > 0
                ? `${streak}일 연속 출석 중! 오늘도 가볍게 이어가요.`
                : '단어 5장만 스와이프해도 오늘의 연속 학습이 시작돼요!'}
            </p>
          </div>
        </div>

        <div className="hero-pills">
          <span className="hero-pill">
            <Icon name="xp" size={14} /> {xp} XP
          </span>
          <span className="hero-pill">
            <Icon name="streak" size={14} /> {streak}일 연속
          </span>
          <span className="hero-pill">
            {dday === null ? '시험일 미설정' : dday >= 0 ? `시험 D-${dday}` : '시험일 지남'}
          </span>
        </div>

        <div className="hero-progress">
          <div className="row between" style={{ fontSize: '0.8rem', fontWeight: 800, marginBottom: 6 }}>
            <span>단어 마스터 진행률 ({learned}/{WORDS.length})</span>
            <span className="tabular">{wordPct}%</span>
          </div>
          <div className="bar lg" role="progressbar" aria-valuenow={wordPct} aria-valuemin={0} aria-valuemax={100} aria-label="단어 진행률">
            <div className="bar-fill" style={{ width: `${Math.min(100, wordPct)}%` }} />
          </div>
        </div>
      </div>

      <div className="stat-grid">
        <Stat icon="streak" tone="warn" label="연속 학습" value={`${streak}일`} hint="매일 1분이라도 계속!" />
        <Stat icon="xp" tone="xp" label="누적 XP" value={`${xp}`} hint={lvl.nextXp ? `다음 레벨까지 ${lvl.nextXp - xp} XP` : '최고 레벨 달성!'} />
        <Stat icon="quiz" tone="brand" label="전체 정답률" value={pct(all.rate)} hint={`${all.total}문제 풀이`} />
        <Stat icon="check" tone="ok" label="최근 7일" value={pct(week.rate)} hint={`${week.total}문제 풀이`} />
        <Stat icon="flashcards" tone="ok" label="외운 단어" value={`${learned}개`} hint={`전체 ${WORDS.length}단어 중`} />
        <Stat icon="plan" tone="brand" label="오늘 복습" value={`${dueCount}장`} hint="예정된 간격 반복" />
      </div>

      <div className="card">
        <div className="row between" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>
            오늘 할 일 {progress ? `(${progress.count}/${progress.total})` : ''}
          </h3>
          {!plan && (
            <button type="button" className="link" onClick={() => goTo('plan')}>
              계획 만들기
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
          <p className="muted" style={{ margin: 0 }}>
            {plan && !plan.ok
              ? plan.error
              : '시험 날짜와 하루 공부 시간을 정하면 매일의 체크리스트가 자동으로 생겨요.'}
          </p>
        )}
      </div>

      <div className="card">
        <h3>빠른 학습 이동</h3>
        <div className="quick-grid">
          <button type="button" className="quick-tile" onClick={() => goTo('words')}>
            <Icon name="flashcards" size={22} />
            <span className="quick-tile-title">단어 스와이프</span>
            <span className="quick-tile-sub">오늘 복습 {dueCount}장</span>
          </button>
          <button type="button" className="quick-tile" onClick={() => goTo('quiz')}>
            <Icon name="quiz" size={22} />
            <span className="quick-tile-title">문법 퀴즈</span>
            <span className="quick-tile-sub">Part 5 · O/X 스와이프</span>
          </button>
          <button type="button" className="quick-tile" onClick={() => goTo('notebook')}>
            <Icon name="notebook" size={22} />
            <span className="quick-tile-title">오답노트</span>
            <span className="quick-tile-sub">틀린 문제 집중 재풀이</span>
          </button>
          <button type="button" className="quick-tile" onClick={() => goTo('listen')}>
            <Icon name="listening" size={22} />
            <span className="quick-tile-title">듣기 연습</span>
            <span className="quick-tile-sub">영어 발음 & 받아쓰기</span>
          </button>
        </div>
      </div>

      <div className="card row between">
        <div>
          <strong style={{ display: 'block', fontSize: '0.94rem' }}>데이터 백업 · 설정</strong>
          <span className="muted">브라우저 저장 데이터 내보내기 / 복원</span>
        </div>
        <button type="button" onClick={() => goTo('settings')}>
          <Icon name="settings" size={18} />
          열기
        </button>
      </div>

      <p className="footer-note">
        모든 문제와 단어는 학습용으로 직접 작성했으며, 데이터는 이 기기 브라우저에 저장됩니다.
      </p>
    </section>
  );
}

function Stat({ icon, tone, label, value, hint }) {
  return (
    <div className="stat">
      <div className="stat-head">
        <span className="stat-label">{label}</span>
        <span className={`stat-icon ${tone}`}>
          <Icon name={icon} size={16} />
        </span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-hint">{hint}</div>
    </div>
  );
}
