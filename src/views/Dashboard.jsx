import { addDays, diffDays, currentStreak } from '../lib/dates.js';
import { accuracy, breakdown, setTaskDone } from '../lib/actions.js';
import { dueCardIds, isLearned } from '../lib/srs.js';
import { currentPlan, allPlanDays } from '../lib/planState.js';
import { completionOf, nextTask, taskLabel, TASK_DEST } from '../lib/plan.js';
import { needsBackup, backupStatusText } from '../lib/backup.js';
import TaskRow from '../components/TaskRow.jsx';
import { computeXp, levelForXp } from '../lib/gamification.js';
import { haptic } from '../lib/haptics.js';
import { WORDS, ITEMS } from '../data/index.js';
import { PART_LABEL } from '../lib/content.js';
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
  const progress = todayPlan ? completionOf(todayPlan, state.done, state) : null;
  const upNext = nextTask(todayPlan, state);
  const dday = state.settings.examDate ? diffDays(today, state.settings.examDate) : null;
  const wordPct = WORDS.length ? Math.round((learned / WORDS.length) * 100) : 0;
  const pct = (n) => (n === null ? '-' : `${Math.round(n * 100)}%`);
  const pctNum = (n) => `${Math.round(n * 100)}%`;

  // 파트별·유형별 약점. 유형은 3문제 이상 푼 것 중 정답률이 낮은 순서로 보여 준다.
  const byPart = breakdown(state.quizLog, 'part');
  const byType = Object.entries(breakdown(state.quizLog, 'type'))
    .filter(([, r]) => r.total >= 3)
    .sort(([, a], [, b]) => a.rate - b.rate)
    .slice(0, 6);
  const lastMocks = [...state.mockResults].slice(-3).reverse();
  const itemCount = ITEMS.length;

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

      {needsBackup(state, today) && (
        <div className="card row between wrap" role="status" data-testid="backup-nudge">
          <div>
            <strong style={{ display: 'block', fontSize: '0.94rem' }}>기록 백업을 권해요</strong>
            <span className="muted">기록은 이 기기에만 저장돼요. {backupStatusText(state.settings, today)}</span>
          </div>
          <button type="button" className="primary" onClick={() => goTo('settings')}>
            백업하러 가기
          </button>
        </div>
      )}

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
          <>
            {upNext ? (
              <button type="button" className="primary full" style={{ marginBottom: 10 }} onClick={() => goTo(TASK_DEST[upNext.id])}>
                오늘 시작: {taskLabel(upNext, state, today)}
              </button>
            ) : (
              <p className="ok-text" style={{ margin: '0 0 10px' }}>오늘 할 일을 모두 마쳤어요!</p>
            )}
            <ul className="checklist">
              {todayPlan.tasks.map((t) => (
                <TaskRow key={t.id} task={t} state={state} date={today} onToggle={toggle} onGo={goTo} />
              ))}
            </ul>
          </>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            {plan && !plan.ok
              ? plan.error
              : '시험 날짜와 하루 공부 시간을 정하면 매일의 체크리스트가 자동으로 생겨요.'}
          </p>
        )}
      </div>

      <div className="card">
        <h3>파트별 정답률 <span className="muted" style={{ fontSize: '0.8rem' }}>(콘텐츠 {itemCount}문항)</span></h3>
        {Object.keys(PART_LABEL).every((p) => !byPart[p]) && <p className="muted">아직 기록이 없습니다.</p>}
        <ul className="checklist">
          {Object.keys(PART_LABEL)
            .filter((p) => byPart[p])
            .map((p) => (
              <li key={p}>
                <span>{PART_LABEL[p]}</span>
                <strong className="tabular">{pctNum(byPart[p].rate)} ({byPart[p].correct}/{byPart[p].total})</strong>
              </li>
            ))}
        </ul>
        {byType.length > 0 && (
          <>
            <h3 style={{ marginTop: 12 }}>약한 유형</h3>
            <ul className="checklist">
              {byType.map(([t, r]) => (
                <li key={t}>
                  <span>{t}</span>
                  <strong className="tabular">{pctNum(r.rate)} ({r.correct}/{r.total})</strong>
                </li>
              ))}
            </ul>
          </>
        )}
        {lastMocks.length > 0 && (
          <>
            <h3 style={{ marginTop: 12 }}>최근 모의고사</h3>
            <ul className="checklist">
              {lastMocks.map((m, i) => (
                <li key={i}>
                  <span>{m.date} · {m.mode === 'full' ? '전체형' : '단축형'}</span>
                  <strong className="tabular">정답 {m.correct}/{m.total} · 참고 {m.approx.total}점</strong>
                </li>
              ))}
            </ul>
          </>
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
            <span className="quick-tile-sub">Part 1~4 음성 문제</span>
          </button>
          <button type="button" className="quick-tile" onClick={() => goTo('mock')}>
            <Icon name="trophy" size={22} />
            <span className="quick-tile-title">모의고사</span>
            <span className="quick-tile-sub">단축형 48문항 · 전체형 200문항</span>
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
        문제와 단어는 실제 시험 유형을 참고해 직접 작성한 학습용 자료이며 공식 기출문제가 아닙니다. 데이터는 이 기기 브라우저에 저장됩니다.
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
