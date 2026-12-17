import { PART_LABEL, LEVEL_LABEL } from '../lib/content.js';
import { CHOICE_LETTERS } from '../lib/listen.js';
import ItemBody from './ItemBody.jsx';

const DIFF_LABEL = { 1: '쉬움', 2: '보통', 3: '어려움' };

// 모의고사용 문제 카드. 지문(context)은 showContext일 때만 그린다(같은 지문 반복 방지).
// reveal이 true이면 정답·해설(·듣기 대본)을 보여 준다.
export default function ItemPanel({ item, index, total, showContext, chosen, reveal, onChoose, ttsRate = 1, textMode = false, onToggleText }) {
  return (
    <div className="card quiz">
      <div className="row between wrap muted">
        <span>
          {index + 1} / {total}
        </span>
        <span>
          {PART_LABEL[item.part]} · {item.type} · {DIFF_LABEL[item.difficulty]}
        </span>
      </div>

      <ItemBody
        item={item}
        showContext={showContext}
        textMode={textMode}
        onToggleText={onToggleText}
        ttsRate={ttsRate}
        revealed={reveal}
        chosen={chosen}
        onChoose={onChoose}
      />

      {reveal && (
        <div className={chosen === item.a ? 'feedback ok' : 'feedback ng'}>
          <strong>{chosen === item.a ? '정답입니다!' : `오답입니다. 정답은 ${CHOICE_LETTERS[item.a]}. ${item.c[item.a]}`}</strong>
          {item.ex && <p>{item.ex}</p>}
          {item.transcript && (
            <details>
              <summary>대본 보기</summary>
              <pre className="passage">{item.transcript}</pre>
            </details>
          )}
          {item.level && <p className="muted">레벨: {LEVEL_LABEL[item.level]}</p>}
        </div>
      )}
    </div>
  );
}
