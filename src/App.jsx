import { useCallback, useEffect, useState } from 'react';
import { loadState, saveState } from './lib/storage.js';
import { currentStreak, todayKey } from './lib/dates.js';
import { computeXp } from './lib/gamification.js';
import { haptic } from './lib/haptics.js';
import Icon from './components/Icon.jsx';
import Dashboard from './views/Dashboard.jsx';
import PlanView from './views/PlanView.jsx';
import Flashcards from './views/Flashcards.jsx';
import Quiz from './views/Quiz.jsx';
import Settings from './views/Settings.jsx';

const THEME_KEY = 'toeic800-theme';

const NAV_TABS = [
  { key: 'words', label: '스와이프', icon: 'flashcards' },
  { key: 'plan', label: '계획', icon: 'plan' },
  { key: 'quiz', label: '퀴즈', icon: 'quiz' },
  { key: 'dash', label: '대시보드', icon: 'dashboard' },
];

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage read errors.
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [tab, setTab] = useState('words');
  const [quizSub, setQuizSub] = useState('quiz');
  const [swipeScrollMode, setSwipeScrollMode] = useState(false);
  const [today, setToday] = useState(() => todayKey());
  const [theme, setTheme] = useState(getInitialTheme);

  // 자정을 넘기면 '오늘' 기준 값(일일 작업, 연속 학습 등)을 갱신한다.
  useEffect(() => {
    const timer = setInterval(() => setToday(todayKey()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage write errors.
    }
  }, [theme]);

  // 상태 변경은 항상 함수형으로 한다: update(prev => next)
  const update = useCallback((fn) => setState((prev) => fn(prev)), []);

  const goTo = useCallback((target) => {
    haptic('tap');
    if (['notebook', 'listen', 'mock', 'reading'].includes(target)) {
      setQuizSub(target);
      setTab('quiz');
      return;
    }
    if (target === 'quiz') {
      setQuizSub('quiz');
      setTab('quiz');
      return;
    }
    setTab(target);
  }, []);

  const streak = currentStreak(state.activeDays, today);
  const xp = computeXp(state, today);
  const isNoScroll = tab === 'words' && !swipeScrollMode;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          type="button"
          className="brand-btn"
          onClick={() => goTo('words')}
          aria-label="TOEIC 800 홈으로 이동"
        >
          <Icon name="logoMark" size={38} />
          <span className="brand-title">
            TOEIC 800
            <span className="brand-sub">입문 스와이프</span>
          </span>
        </button>

        <div className="hud-group">
          <span className="hud-pill streak" aria-label={`연속 학습 ${streak}일`}>
            <Icon name="streak" size={16} />
            {streak}일
          </span>
          <span className="hud-pill xp" aria-label={`누적 경험치 ${xp} XP`}>
            <Icon name="xp" size={16} />
            {xp}
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              haptic('tap');
              setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
            }}
            aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          </button>
        </div>
      </header>

      <main className={isNoScroll ? 'content no-scroll' : 'content'}>
        <div key={`${tab}-${quizSub}`} className="screen-anim">
          {tab === 'words' && (
            <Flashcards
              state={state}
              update={update}
              today={today}
              onBrowseChange={setSwipeScrollMode}
            />
          )}
          {tab === 'plan' && <PlanView state={state} update={update} today={today} />}
          {tab === 'quiz' && (
            <Quiz
              state={state}
              update={update}
              today={today}
              subTab={quizSub}
              onSubTabChange={(sub) => {
                haptic('tap');
                setQuizSub(sub);
              }}
            />
          )}
          {tab === 'dash' && <Dashboard state={state} update={update} today={today} goTo={goTo} />}
          {tab === 'settings' && (
            <Settings state={state} update={update} today={today} goTo={goTo} />
          )}
        </div>
      </main>

      <nav className="bottom-nav" aria-label="하단 메뉴">
        {NAV_TABS.map((t) => {
          const active = tab === t.key || (tab === 'settings' && t.key === 'dash');
          return (
            <button
              key={t.key}
              type="button"
              className={active ? 'nav-item active' : 'nav-item'}
              onClick={() => goTo(t.key)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon name={t.icon} size={22} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
