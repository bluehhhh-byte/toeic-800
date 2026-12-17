import { useState } from 'react';
import { ITEMS, GROUPS, ITEM_BY_ID } from '../data/index.js';
import { pickPractice } from '../lib/select.js';
import { diffDays } from '../lib/dates.js';
import { saveSettings } from '../lib/actions.js';
import { haptic } from '../lib/haptics.js';
import Icon from './Icon.jsx';
import QuizRunner from './QuizRunner.jsx';

const TARGETS = [600, 700, 800, 900];
const HOURS = [0.5, 1, 1.5, 2, 3];

// 첫 실행 안내: 사용법 → 목표·시험일·하루 시간 → (선택) 10문제 진단. 언제든 건너뛸 수 있다.
export default function Onboarding({ state, update, today, onDone }) {
  const [step, setStep] = useState(0);
  const [target, setTarget] = useState(state.settings.targetScore ?? 800);
  const [examDate, setExamDate] = useState('');
  const [hours, setHours] = useState(1);
  const [error, setError] = useState('');
  const [diagItems, setDiagItems] = useState(null);

  function finish(extra = {}) {
    haptic('good');
    update((s) => saveSettings(s, { onboarded: true, targetScore: target, ...extra }));
    onDone?.();
  }

  function savePlanAndNext() {
    if (examDate && diffDays(today, examDate) < 1) {
      setError('시험 날짜는 내일 이후로 정해 주세요.');
      return;
    }
    setError('');
    if (examDate) {
      update((s) => saveSettings(s, { targetScore: target, examDate, dailyHours: hours, startDate: today }));
    }
    setStep(2);
  }

  function startDiagnostic() {
    const base = { items: ITEMS, groups: GROUPS, itemById: ITEM_BY_ID };
    const items = [
      ...pickPractice({ ...base, part: '5', count: 7 }),
      ...pickPractice({ ...base, part: '2', count: 3 }),
    ];
    setDiagItems(items);
  }

  return (
    <div className="onboarding" role="dialog" aria-modal="true" aria-label="첫 실행 안내">
      <div className="card onboarding-card">
        <div className="row between">
          <span className="chip brand">{step + 1} / 3</span>
          <button type="button" className="link" onClick={() => finish()}>
            건너뛰기
          </button>
        </div>

        {step === 0 && (
          <>
            <Icon name="mascot" size={76} className="hero-mascot" />
            <h2>TOEIC 800, 가볍게 시작해요</h2>
            <ul className="onboarding-tips">
              <li><strong>단어 카드</strong> 오른쪽으로 밀면 '알았어요', 왼쪽은 '다시 학습'. 카드를 탭하면 뜻이 보여요.</li>
              <li><strong>퀴즈</strong> 문법(Part 5)·독해(Part 6·7)·듣기·모의고사를 풀고, 틀린 문제는 오답노트에 자동 저장돼요.</li>
              <li><strong>오늘 할 일</strong> 시험일을 정하면 매일 해야 할 공부가 자동으로 정해져요.</li>
            </ul>
            <p className="muted" style={{ margin: 0 }}>목표 점수를 골라 주세요</p>
            <div className="chip-row" role="group" aria-label="목표 점수">
              {TARGETS.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={t === target ? 'chip-btn selected' : 'chip-btn'}
                  aria-pressed={t === target}
                  onClick={() => setTarget(t)}
                >
                  {t}점
                </button>
              ))}
            </div>
            <button type="button" className="primary full" onClick={() => setStep(1)}>
              다음
            </button>
          </>
        )}

        {step === 1 && (
          <>
            <h2>시험일과 공부 시간</h2>
            <p className="muted" style={{ margin: 0 }}>정하면 오늘부터 시험일까지의 학습 계획이 만들어져요. 나중에 계획 탭에서도 정할 수 있어요.</p>
            <label>
              시험 날짜
              <input type="date" value={examDate} min={today} onChange={(e) => setExamDate(e.target.value)} />
            </label>
            <label>
              하루 공부 시간
              <select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {h}시간
                  </option>
                ))}
              </select>
            </label>
            {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
            <button type="button" className="primary full" onClick={savePlanAndNext}>
              {examDate ? '계획 만들고 다음' : '나중에 정할게요'}
            </button>
          </>
        )}

        {step === 2 && !diagItems && (
          <>
            <h2>지금 실력을 확인해 볼까요?</h2>
            <p className="muted" style={{ margin: 0 }}>
              문법 7문제와 듣기 3문제(음성 재생)를 풀어 보면 약한 유형을 대시보드에서 바로 볼 수 있어요. 약 5분 걸려요.
            </p>
            <button type="button" className="primary full" onClick={startDiagnostic}>
              10문제 풀어 보기
            </button>
            <button type="button" className="full" onClick={() => finish()}>
              바로 학습 시작
            </button>
          </>
        )}

        {step === 2 && diagItems && (
          <QuizRunner
            items={diagItems}
            today={today}
            update={update}
            settings={state.settings}
            onExit={() => finish()}
          />
        )}
      </div>
    </div>
  );
}
