import { useEffect, useState } from 'react';
import { recordAnswer, setTaskDone } from '../lib/actions.js';
import { haptic } from '../lib/haptics.js';
import { PART_LABEL } from '../lib/content.js';
import { speakAll, speechSupported } from '../lib/speech.js';
import Icon from './Icon.jsx';

const CHEERS = ['완벽해요!', '정답이에요!', '멋져요!', '감이 아주 좋아요!'];
const LETTERS = ['A', 'B', 'C', 'D'];
const DIFF_LABEL = { 1: '쉬움', 2: '보통', 3: '어려움' };

function renderPrompt(text) {
  const parts = text.split('______');
  if (parts.length === 1) return text;
  return parts.map((part, idx) => (
    <span key={idx}>
      {part}
      {idx < parts.length - 1 && <span className="blank-slot">빈칸</span>}
    </span>
  ));
}

// 문항을 차례로 풀게 하는 공통 컴포넌트(연습·듣기·오답노트 재풀이).
// items는 이미 정렬된 문항 배열이다. 지문형 문항은 같은 지문이 이어질 때 지문을 한 번만 보여 준다.
export default function QuizRunner({ items, today, update, taskId, ttsRate = 1, onExit }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [saved, setSaved] = useState(false);

  const finished = index >= items.length;

  useEffect(() => {
    if (!finished || saved || !taskId) return;
    haptic('celebrate');
    update((s) => setTaskDone(s, today, taskId, true));
    setSaved(true);
  }, [finished, saved, taskId, today, update]);

  if (items.length === 0) {
    return (
      <div className="card">
        <p className="muted" style={{ margin: 0 }}>풀 문제가 없습니다.</p>
      </div>
    );
  }

  if (finished) {
    const pct = Math.round((score / items.length) * 100);
    const earnedXp = score * 15 + (items.length - score) * 5;
    return (
      <div className="card complete-card">
        <Icon name="mascot" size={76} />
        <h2>풀이 완료!</h2>
        <div className="chip-row" style={{ justifyContent: 'center' }}>
          <span className="chip brand">{score} / {items.length} 정답 ({pct}%)</span>
          <span className="xp-chip">+{earnedXp} XP</span>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          {pct >= 80
            ? '대단해요! 800점 실력에 아주 가까워졌어요.'
            : '틀린 문제는 오답노트에 저장됐어요. 다시 보면 금방 익숙해져요!'}
        </p>
        <button type="button" className="primary full" onClick={onExit}>
          확인
        </button>
      </div>
    );
  }

  const item = items[index];
  const answered = picked !== null;
  const correct = picked === item.a;
  const showContext = item.groupId ? index === 0 || items[index - 1].groupId !== item.groupId : true;
  const progressPct = Math.round(((index + (answered ? 1 : 0)) / items.length) * 100);
  const stem = item.q || (item.n ? `지문의 [${item.n}]번 빈칸에 들어갈 가장 알맞은 것을 고르세요.` : '');

  function choose(i) {
    if (answered) return;
    const isRight = i === item.a;
    setPicked(i);
    if (isRight) {
      setScore((n) => n + 1);
      haptic('good');
    } else {
      haptic('again');
    }
    update((s) =>
      recordAnswer(s, item.id, isRight, today, { part: item.part, type: item.type, difficulty: item.difficulty }),
    );
  }

  function next() {
    haptic('tap');
    setPicked(null);
    setIndex((n) => n + 1);
  }

  return (
    <div className="card quiz">
      <div className="row between wrap" style={{ marginBottom: 8 }}>
        <span className="badge brand">
          {index + 1} / {items.length} · {PART_LABEL[item.part]} · {item.type}
        </span>
        <span className="chip ok tabular">정답 {score}</span>
      </div>

      <div className="bar" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="퀴즈 진행률">
        <div className="bar-fill" style={{ width: `${progressPct}%` }} />
      </div>

      {showContext && item.context && (
        <details className="context" open>
          <summary>{item.part === '1' ? '사진 설명' : '지문 보기'}</summary>
          <pre className="passage">{item.context}</pre>
        </details>
      )}

      {item.listen && (
        <div className="row wrap" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="tts-btn"
            onClick={() => {
              haptic('tap');
              speakAll(item.listen, ttsRate);
            }}
            disabled={!speechSupported()}
          >
            <Icon name="speaker" size={16} />
            음성 재생
          </button>
          {!speechSupported() && <span className="error">이 브라우저는 음성 재생을 지원하지 않습니다.</span>}
        </div>
      )}

      {item.hideChoices ? (
        <p className="question muted">
          {item.part === '1' ? '네 가지 설명 중 사진과 가장 맞는 것을 고르세요.' : '질문을 듣고 가장 알맞은 응답을 고르세요.'}
        </p>
      ) : (
        stem && <p className="question">{renderPrompt(stem)}</p>
      )}

      <div className="choices">
        {item.c.map((choice, i) => {
          let cls = 'choice';
          if (answered && i === item.a) cls += ' right';
          if (answered && i === picked && i !== item.a) cls += ' wrong';
          return (
            <button key={i} type="button" className={cls} onClick={() => choose(i)} disabled={answered}>
              <span className="num">{item.hideChoices ? LETTERS[i] : i + 1}</span>
              {!item.hideChoices && <span>{choice}</span>}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className={correct ? 'feedback ok' : 'feedback ng'} role="status">
          <div className="feedback-head">
            <span className="feedback-title">
              <Icon name={correct ? 'check' : 'quiz'} size={20} />
              {correct ? CHEERS[index % CHEERS.length] : `정답: ${LETTERS[item.a]}. ${item.c[item.a]}`}
            </span>
            <span className="xp-chip">{correct ? '+15 XP' : '+5 XP'}</span>
          </div>
          {item.ex && <p>{item.ex}</p>}
          {item.transcript && (
            <details>
              <summary>대본 보기</summary>
              <pre className="passage">{item.transcript}</pre>
            </details>
          )}
          {!correct && <p className="muted">오답노트에 자동 저장되었어요.</p>}
          <button
            type="button"
            className={correct ? 'primary full' : 'danger full'}
            style={{ marginTop: 8 }}
            onClick={next}
          >
            {index + 1 < items.length ? '다음 문제' : '결과 보기'}
          </button>
        </div>
      )}
    </div>
  );
}
