import { useState } from 'react';
import { WORDS } from '../data/words.js';
import { QUESTIONS } from '../data/questions.js';
import { saveSettings, setTaskDone } from '../lib/actions.js';
import { speak, speechSupported } from '../lib/speech.js';
import { haptic } from '../lib/haptics.js';
import Icon from '../components/Icon.jsx';

const MODES = {
  word: { label: '단어 발음', items: WORDS.map((w) => ({ text: w.en, hint: `${w.ko} (${w.pos})` })) },
  sentence: { label: '예문 받아쓰기', items: WORDS.map((w) => ({ text: w.ex, hint: w.ko })) },
  question: {
    label: '문장 읽기 (Part 5)',
    items: QUESTIONS.map((q) => ({ text: q.q.replace('______', q.c[q.a]), hint: q.ex })),
  },
};

function randomIndex(n, avoid) {
  if (n <= 1) return 0;
  let i = Math.floor(Math.random() * n);
  while (i === avoid) i = Math.floor(Math.random() * n);
  return i;
}

export default function Listening({ state, update, today }) {
  const [mode, setMode] = useState('sentence');
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState('');

  const items = MODES[mode].items;
  const item = items[index % items.length];
  const supported = speechSupported();
  const rate = state.settings.ttsRate || 1;
  const doneToday = (state.done[today] ?? []).includes('listening');

  function play() {
    haptic('tap');
    if (!speak(item.text, rate)) setMessage('이 브라우저는 음성 재생을 지원하지 않습니다.');
    else setMessage('');
  }

  function next() {
    haptic('tap');
    setIndex(randomIndex(items.length, index));
    setRevealed(false);
  }

  function changeMode(m) {
    setMode(m);
    setIndex(0);
    setRevealed(false);
  }

  return (
    <div>
      <h2>듣기 연습</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        영어 음성을 먼저 듣고 받아 적은 뒤, '정답 보기'로 확인해 보세요.
      </p>

      {!supported && (
        <p className="error">이 브라우저는 음성 합성을 지원하지 않습니다. 최신 Chrome, Edge, Safari를 사용해 보세요.</p>
      )}

      <div className="card form">
        <label>
          연습 종류
          <select value={mode} onChange={(e) => changeMode(e.target.value)}>
            {Object.entries(MODES).map(([key, m]) => (
              <option key={key} value={key}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          재생 속도 {rate.toFixed(1)}배
          <input
            type="range"
            min="0.5"
            max="1.5"
            step="0.1"
            value={rate}
            onChange={(e) => update((s) => saveSettings(s, { ttsRate: Number(e.target.value) }))}
          />
        </label>
      </div>

      <div className="card listen">
        <div className="row between">
          <span className="badge brand">{MODES[mode].label}</span>
          <span className="muted tabular">
            {(index % items.length) + 1} / {items.length}
          </span>
        </div>

        <button type="button" className="secondary full" onClick={play} disabled={!supported}>
          <Icon name="speaker" size={20} />
          음성 재생 / 다시 듣기
        </button>

        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="full" onClick={() => setRevealed((v) => !v)}>
            {revealed ? '정답 가리기' : '정답 보기'}
          </button>
          <button type="button" className="primary full" onClick={next}>
            다음 문장
          </button>
        </div>

        {message && <p className="error" style={{ margin: 0 }}>{message}</p>}
        {revealed && (
          <div className="feedback" style={{ marginTop: 4 }}>
            <p className="reveal">{item.text}</p>
            <p className="muted">{item.hint}</p>
          </div>
        )}
      </div>

      <div className="card">
        <p className="muted" style={{ margin: '0 0 10px' }}>
          {doneToday ? '오늘 듣기 미션을 완료했어요!' : '오늘 듣기 연습을 마쳤다면 완료를 눌러 XP를 받으세요.'}
        </p>
        <button
          type="button"
          className={doneToday ? 'full' : 'soft full'}
          onClick={() => {
            haptic(doneToday ? 'tap' : 'good');
            update((s) => setTaskDone(s, today, 'listening', !doneToday));
          }}
        >
          {doneToday ? '듣기 완료 취소' : '오늘 듣기 완료 기록 (+20 XP)'}
        </button>
      </div>
    </div>
  );
}
