import { PART_LABEL, LEVEL_LABEL } from '../lib/content.js';
import { speakAll, speechSupported } from '../lib/speech.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const DIFF_LABEL = { 1: '쉬움', 2: '보통', 3: '어려움' };

// 문제 한 개를 보여준다. 지문(context)은 showContext일 때만 그린다(같은 지문 반복 방지).
// reveal이 true이면 정답·해설(·듣기 대본)을 보여준다.
export default function ItemPanel({ item, index, total, showContext, chosen, reveal, onChoose, ttsRate = 1 }) {
  const supported = speechSupported();
  const stem = item.q || (item.n ? `지문의 [${item.n}]번 빈칸에 들어갈 가장 알맞은 것을 고르세요.` : '');
  const hidden = item.hideChoices;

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

      {showContext && item.context && (
        <details className="context" open>
          <summary>{item.part === '1' ? '사진 설명' : '지문 보기'}</summary>
          <pre className="passage">{item.context}</pre>
        </details>
      )}

      {item.listen && (
        <div className="row wrap">
          <button onClick={() => speakAll(item.listen, ttsRate)} disabled={!supported}>
            ▶ 음성 재생
          </button>
          {!supported && <span className="error">이 브라우저는 음성 재생을 지원하지 않습니다.</span>}
        </div>
      )}

      {hidden ? (
        <p className="question muted">{item.part === '1' ? '네 가지 설명 중 사진과 가장 맞는 것을 고르세요.' : '질문을 듣고 가장 알맞은 응답을 고르세요.'}</p>
      ) : (
        <p className="question">{stem}</p>
      )}

      <div className="choices">
        {item.c.map((choice, i) => {
          let cls = 'choice';
          if (reveal && i === item.a) cls += ' right';
          if (reveal && i === chosen && i !== item.a) cls += ' wrong';
          return (
            <button key={i} className={cls} onClick={() => onChoose(i)} disabled={reveal}>
              <span className="num">{LETTERS[i]}</span>
              {hidden ? '' : choice}
            </button>
          );
        })}
      </div>

      {reveal && (
        <div className={chosen === item.a ? 'feedback ok' : 'feedback ng'}>
          <strong>{chosen === item.a ? '정답입니다!' : `오답입니다. 정답은 ${LETTERS[item.a]}. ${item.c[item.a]}`}</strong>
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
