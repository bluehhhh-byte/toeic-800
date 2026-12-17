import { useEffect, useRef, useState } from 'react';
import { recordAnswer, saveSettings } from '../lib/actions.js';
import { haptic } from '../lib/haptics.js';
import { PART_LABEL } from '../lib/content.js';
import { CHOICE_LETTERS, effectiveTextMode } from '../lib/listen.js';
import { speechSupported } from '../lib/speech.js';
import Icon from './Icon.jsx';
import ItemBody from './ItemBody.jsx';

const CHEERS = ['완벽해요!', '정답이에요!', '멋져요!', '감이 아주 좋아요!'];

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
// 오늘 할 일 완료는 푼 문제 수로 계산하므로(lib/plan.js) 여기서 따로 체크하지 않는다.
export default function QuizRunner({ items, today, update, settings = {}, onExit, onNext }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);

  const feedbackRef = useRef(null);
  const finished = index >= items.length;
  const textMode = effectiveTextMode(settings, speechSupported());

  // 답을 고르면 해설과 '다음 문제' 버튼이 하단 메뉴에 가리지 않도록 화면 안으로 가져온다.
  useEffect(() => {
    if (picked !== null) feedbackRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [picked]);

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
        {onNext && (
          <button type="button" className="primary full" onClick={onNext}>
            오늘 할 일로 돌아가기
          </button>
        )}
        <button type="button" className={onNext ? 'full' : 'primary full'} onClick={onExit}>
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

      <ItemBody
        key={item.id}
        item={item}
        showContext={showContext}
        textMode={textMode}
        onToggleText={() => update((s) => saveSettings(s, { listenText: !settings.listenText }))}
        ttsRate={settings.ttsRate ?? 1}
        revealed={answered}
        chosen={picked}
        onChoose={choose}
        renderStem={renderPrompt}
      />

      {answered && (
        <div className={correct ? 'feedback ok' : 'feedback ng'} role="status" ref={feedbackRef}>
          <div className="feedback-head">
            <span className="feedback-title">
              <Icon name={correct ? 'check' : 'quiz'} size={20} />
              {correct ? CHEERS[index % CHEERS.length] : `정답: ${CHOICE_LETTERS[item.a]}. ${item.c[item.a]}`}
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
