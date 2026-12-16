import { useEffect, useState } from 'react';
import { recordAnswer, setTaskDone } from '../lib/actions.js';
import ItemPanel from './ItemPanel.jsx';

// 문제 묶음을 차례로 풀게 한다(연습·듣기·오답노트 재풀이 공용).
// props.items: 정렬된 문항 배열, props.taskId: 끝났을 때 체크할 작업 id(없으면 체크 안 함)
export default function QuizRunner({ items, today, update, taskId, ttsRate = 1, onExit }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [saved, setSaved] = useState(false);

  const finished = index >= items.length;

  useEffect(() => {
    if (!finished || saved || !taskId) return;
    update((s) => setTaskDone(s, today, taskId, true));
    setSaved(true);
  }, [finished, saved, taskId, today, update]);

  if (items.length === 0) {
    return <p className="muted">풀 문제가 없습니다.</p>;
  }

  if (finished) {
    const pct = Math.round((score / items.length) * 100);
    return (
      <div className="card">
        <h3>풀이 완료</h3>
        <p>
          {items.length}문제 중 <strong>{score}문제</strong> 정답 ({pct}%)
        </p>
        <div className="row">
          <button className="primary" onClick={onExit}>
            확인
          </button>
        </div>
      </div>
    );
  }

  const item = items[index];
  const answered = picked !== null;
  // 지문형 문항은 같은 지문이 이어질 때 한 번만 보여 주고, 사진 설명(Part 1)은 문항마다 보여 준다.
  const showContext = item.groupId ? index === 0 || items[index - 1].groupId !== item.groupId : true;

  function choose(i) {
    if (answered) return;
    const isRight = i === item.a;
    setPicked(i);
    if (isRight) setScore((n) => n + 1);
    update((s) =>
      recordAnswer(s, item.id, isRight, today, { part: item.part, type: item.type, difficulty: item.difficulty }),
    );
  }

  function next() {
    setPicked(null);
    setIndex((n) => n + 1);
  }

  return (
    <div>
      <ItemPanel
        item={item}
        index={index}
        total={items.length}
        showContext={showContext}
        chosen={picked}
        reveal={answered}
        onChoose={choose}
        ttsRate={ttsRate}
      />
      <div className="row between wrap">
        <span className="muted">정답 {score}</span>
        {answered && (
          <button className="primary" onClick={next}>
            {index + 1 < items.length ? '다음 문제' : '결과 보기'}
          </button>
        )}
      </div>
    </div>
  );
}
