import { useCallback, useEffect, useState } from 'react';
import { loadState, saveState } from './lib/storage.js';
import { todayKey } from './lib/dates.js';
import Dashboard from './views/Dashboard.jsx';
import PlanView from './views/PlanView.jsx';
import Flashcards from './views/Flashcards.jsx';
import Quiz from './views/Quiz.jsx';
import Notebook from './views/Notebook.jsx';
import Listening from './views/Listening.jsx';
import Mock from './views/Mock.jsx';
import Settings from './views/Settings.jsx';

const TABS = [
  { key: 'dash', label: '대시보드', View: Dashboard },
  { key: 'plan', label: '학습 계획', View: PlanView },
  { key: 'words', label: '단어 암기', View: Flashcards },
  { key: 'quiz', label: '문법 퀴즈', View: Quiz },
  { key: 'notebook', label: '오답노트', View: Notebook },
  { key: 'listen', label: '듣기 연습', View: Listening },
  { key: 'mock', label: '모의고사', View: Mock },
  { key: 'settings', label: '설정·백업', View: Settings },
];

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [tab, setTab] = useState('dash');
  const [today, setToday] = useState(() => todayKey());

  // 자정을 넘기면 '오늘' 기준 값(일일 작업, 연속 학습 등)을 갱신한다.
  useEffect(() => {
    const timer = setInterval(() => setToday(todayKey()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    saveState(state);
  }, [state]);

  // 상태 변경은 항상 함수형으로 한다: update(prev => next)
  const update = useCallback((fn) => setState((prev) => fn(prev)), []);

  const Active = TABS.find((t) => t.key === tab).View;

  return (
    <div className="app">
      <header className="topbar">
        <h1>TOEIC 800 입문 학습앱</h1>
        <p className="muted">데이터는 이 브라우저에만 저장됩니다. 설정·백업에서 내보내기를 해 두세요.</p>
      </header>
      <nav className="tabs" aria-label="메뉴">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={t.key === tab ? 'tab active' : 'tab'}
            onClick={() => setTab(t.key)}
            aria-current={t.key === tab ? 'page' : undefined}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <main className="content">
        <Active state={state} update={update} today={today} goTo={setTab} />
      </main>
      <footer className="footer muted">
        문제와 단어는 실제 시험 유형을 참고해 직접 작성한 학습용 자료이며, 공식 기출문제가 아닙니다. (original questions based on exam patterns, not official past papers)
      </footer>
    </div>
  );
}
