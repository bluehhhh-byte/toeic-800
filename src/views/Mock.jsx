import { useEffect, useState } from 'react';
import { ITEMS, GROUPS, ITEM_BY_ID } from '../data/index.js';
import { buildMock, scoreByPart, approximateScore, MOCK_SPECS } from '../lib/select.js';
import { recordMock } from '../lib/actions.js';
import { formatRemaining, buildMockResult } from '../lib/mockRunner.js';
import { PART_LABEL } from '../lib/content.js';
import { saveRun, loadRun, clearRun } from '../lib/mockRun.js';
import { buildSeen } from '../lib/select.js';
import { effectiveTextMode } from '../lib/listen.js';
import { speechSupported } from '../lib/speech.js';
import { saveSettings } from '../lib/actions.js';
import ItemPanel from '../components/ItemPanel.jsx';

// 실제 시험 순서(Part 1→7)로 문제를 풀고 제한 시간 안에 제출하는 모의고사 모드.
export default function Mock({ state, update, today }) {
  // 진행 중이던 응시가 저장돼 있으면 그대로 이어서 보여 준다(탭 이동·새로고침 후에도 유지).
  const [saved] = useState(() => loadRun(ITEM_BY_ID));
  const [mode, setMode] = useState(saved?.mode ?? 'short');
  const [phase, setPhase] = useState(saved ? 'run' : 'setup'); // setup | run | done
  const [test, setTest] = useState(saved ? { items: saved.items, startedAt: saved.startedAt, deadline: saved.deadline } : null); // { items, startedAt, deadline }
  const [index, setIndex] = useState(saved?.index ?? 0);
  const [answers, setAnswers] = useState(saved?.answers ?? {});
  const [now, setNow] = useState(() => Date.now());
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const settings = state?.settings ?? {};
  const textMode = effectiveTextMode(settings, speechSupported());

  // 응시 중에는 답과 위치가 바뀔 때마다 저장한다.
  useEffect(() => {
    if (phase === 'run' && test) saveRun({ mode, items: test.items, startedAt: test.startedAt, deadline: test.deadline, answers, index });
  }, [phase, test, mode, answers, index]);

  useEffect(() => {
    if (phase !== 'run') return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const timeUp = phase === 'run' && now >= test.deadline;
  useEffect(() => {
    if (timeUp) submit();
    // submit는 최신 answers를 읽어야 하므로 timeUp 변화에만 반응한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUp]);

  function start() {
    try {
      const { items } = buildMock({ mode, items: ITEMS, groups: GROUPS, itemById: ITEM_BY_ID, seen: buildSeen(state?.quizLog, state?.notebook) });
      const startedAt = Date.now();
      setTest({ items, startedAt, deadline: startedAt + MOCK_SPECS[mode].minutes * 60 * 1000 });
      setAnswers({});
      setIndex(0);
      setNow(startedAt);
      setResult(null);
      setError('');
      setPhase('run');
    } catch (e) {
      setError(e.message);
    }
  }

  function cancelRun() {
    clearRun();
    setTest(null);
    setAnswers({});
    setIndex(0);
    setPhase('setup');
  }

  function submit() {
    if (!test) return;
    const byPart = scoreByPart(test.items, answers);
    const approx = approximateScore(byPart);
    const summary = buildMockResult({ mode, items: test.items, answers, startedAt: test.startedAt, now: Date.now(), byPart, approx });
    clearRun();
    update((s) => recordMock(s, today, summary));
    setResult(summary);
    setPhase('done');
  }

  if (phase === 'setup') {
    return (
      <section>
        <h2>모의고사</h2>
        <p className="muted">
          실제 시험과 같은 파트 순서로 나옵니다. 문제마다 정답을 바로 보여 주지 않고, 제출한 뒤에 파트별 결과와 해설을 확인합니다.
          응시 중에 다른 탭에 다녀오거나 새로고침해도 남은 시간이 그대로 흐르며 이어서 응시할 수 있습니다.
        </p>
        <div className="card form">
          <label>
            형식
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              {Object.entries(MOCK_SPECS).map(([key, spec]) => (
                <option key={key} value={key}>
                  {spec.label}
                </option>
              ))}
            </select>
          </label>
          <p className="muted">
            파트 구성: 1(사진) · 2(질의응답) · 3(짧은 대화) · 4(짧은 담화) · 5(단문 빈칸) · 6(장문 빈칸) · 7(단일·복수 지문 독해).
            듣기 문항은 '음성 재생' 버튼을 눌러 들어야 합니다.
          </p>
          {error && <p className="error">{error}</p>}
          <div>
            <button className="primary" onClick={start}>
              모의고사 시작
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (phase === 'run') {
    const item = test.items[index];
    const showContext = item.groupId ? index === 0 || test.items[index - 1].groupId !== item.groupId : true;
    const answered = Object.keys(answers).length;
    return (
      <section>
        <div className="card mockbar row between wrap">
          <strong>남은 시간 {formatRemaining(test.deadline - now)}</strong>
          <span className="muted">
            답한 문항 {answered} / {test.items.length}
          </span>
          <span className="row" style={{ gap: 6 }}>
            <button type="button" className="link danger" onClick={() => window.confirm('응시를 취소하면 이 시험 기록이 사라집니다. 취소할까요?') && cancelRun()}>
              응시 취소
            </button>
            <button className="danger" onClick={() => window.confirm('제출하면 결과를 보게 됩니다. 제출할까요?') && submit()}>
              제출하기
            </button>
          </span>
        </div>

        <ItemPanel
          item={item}
          index={index}
          total={test.items.length}
          showContext={showContext}
          chosen={answers[item.id] ?? null}
          reveal={false}
          onChoose={(i) => setAnswers((a) => ({ ...a, [item.id]: i }))}
          ttsRate={settings.ttsRate ?? 1}
          textMode={textMode}
          onToggleText={() => update((s) => saveSettings(s, { listenText: !settings.listenText }))}
        />

        <div className="row between wrap">
          <button onClick={() => setIndex((n) => Math.max(0, n - 1))} disabled={index === 0}>
            이전
          </button>
          <button onClick={() => setIndex((n) => Math.min(test.items.length - 1, n + 1))} disabled={index === test.items.length - 1}>
            다음
          </button>
        </div>

        {/* 문항 번호판은 접어 둔다. 펼쳐 두면 휴대폰에서 번호 버튼이 화면을 다 채워 문제가 보이지 않는다. */}
        <details className="card navdetails">
          <summary>
            문항 이동 ({index + 1}번 / {test.items.length}문항)
          </summary>
          <div className="row wrap navgrid">
            {test.items.map((it, i) => (
              <button
                key={it.id}
                className={`${i === index ? 'primary ' : ''}${answers[it.id] !== undefined ? 'answered' : ''}`}
                onClick={() => setIndex(i)}
                aria-label={`${i + 1}번 문항`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </details>
      </section>
    );
  }

  // done
  return (
    <section>
      <h2>모의고사 결과</h2>
      <div className="card">
        <p>
          전체 <strong>{result.correct}</strong> / {result.total} 정답 · 소요 {formatRemaining(result.seconds * 1000)}
        </p>
        <p className="muted">
          참고용 환산 점수 {result.approx.total}점 (듣기 {result.approx.listening} · 독해 {result.approx.reading}).
          공식 환산표가 아닌 선형 근사이며 실제 점수와 다를 수 있습니다.
        </p>
      </div>
      <div className="card">
        <h3>파트별 결과</h3>
        <table className="words">
          <thead>
            <tr>
              <th>파트</th>
              <th>정답</th>
              <th>정답률</th>
            </tr>
          </thead>
          <tbody>
            {Object.keys(PART_LABEL).map((p) => {
              const row = result.byPart[p];
              if (!row) return null;
              return (
                <tr key={p}>
                  <td>{PART_LABEL[p]}</td>
                  <td>
                    {row.correct} / {row.total}
                  </td>
                  <td>{Math.round((row.correct / row.total) * 100)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="muted">틀린 문제는 오답노트에 저장되었습니다.</p>
      </div>
      <button className="primary" onClick={() => setPhase('setup')}>
        다시 보기
      </button>
    </section>
  );
}
