import { useState } from 'react';
import { WORDS } from '../data/words.js';
import { QUESTIONS } from '../data/questions.js';
import { saveSettings, setTaskDone } from '../lib/actions.js';
import { speak, speechSupported } from '../lib/speech.js';

// 듣기 재료: 단어 발음, 예문 받아쓰기, 문법 문장 읽기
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
    if (!speak(item.text, rate)) setMessage('이 브라우저는 음성 재생을 지원하지 않습니다.');
    else setMessage('');
  }

  function next() {
    setIndex(randomIndex(items.length, index));
    setRevealed(false);
  }

  function changeMode(m) {
    setMode(m);
    setIndex(0);
    setRevealed(false);
  }

  return (
    <section>
      <h2>듣기 연습</h2>
      <p className="muted">
        브라우저의 음성 합성(영어 음성)으로 읽어 줍니다. 먼저 들은 뒤 받아 적고, '정답 보기'로 확인하세요.
        음성이 없거나 소리가 안 나면 기기의 소리 설정과 브라우저 권한을 확인하세요.
      </p>

      {!supported && <p className="error">이 브라우저는 음성 합성을 지원하지 않습니다. 최신 Chrome, Edge, Safari를 사용해 보세요.</p>}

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
        <div className="muted">
          {index % items.length + 1} / {items.length}
        </div>
        <div className="row wrap">
          <button className="primary" onClick={play} disabled={!supported}>
            재생
          </button>
          <button onClick={play} disabled={!supported}>
            다시 듣기
          </button>
          <button onClick={() => setRevealed((v) => !v)}>{revealed ? '가리기' : '정답 보기'}</button>
          <button onClick={next}>다음</button>
        </div>
        {message && <p className="error">{message}</p>}
        {revealed && (
          <div className="feedback">
            <p className="reveal">{item.text}</p>
            <p className="muted">{item.hint}</p>
          </div>
        )}
      </div>

      <div className="card row between wrap">
        <span>{doneToday ? '오늘 듣기 연습을 기록했습니다.' : '오늘 듣기 연습을 마쳤다면 기록하세요.'}</span>
        <button
          onClick={() => update((s) => setTaskDone(s, today, 'listening', !doneToday))}
        >
          {doneToday ? '기록 취소' : '오늘 듣기 완료 기록'}
        </button>
      </div>
    </section>
  );
}
