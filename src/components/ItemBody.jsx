import { itemView, CHOICE_LETTERS } from '../lib/listen.js';
import { speakAll, speechSupported } from '../lib/speech.js';
import { haptic } from '../lib/haptics.js';
import Icon from './Icon.jsx';

// 문항 본문(지문·음성·질문·보기)을 그리는 공통 컴포넌트. 연습(QuizRunner)과 모의고사(ItemPanel)가 함께 쓴다.
// 보기 번호는 항상 A~D로 표시해 정답 안내("정답: C")와 같은 기호를 쓴다.
export default function ItemBody({
  item,
  showContext = true,
  textMode = false,
  onToggleText,
  ttsRate = 1,
  revealed = false,
  chosen = null,
  onChoose,
  renderStem = (s) => s,
}) {
  const view = itemView(item, { textMode, revealed, showContext });
  const supported = speechSupported();

  return (
    <>
      {view.contextVisible && (
        <details className="context" open>
          <summary>{item.part === '1' ? '사진 설명' : item.part === '3' || item.part === '4' ? '표 보기' : '지문 보기'}</summary>
          <pre className="passage">{item.context}</pre>
        </details>
      )}

      {view.isListening && (
        <div className="row wrap" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="tts-btn"
            onClick={() => {
              haptic('tap');
              speakAll(item.listen, ttsRate);
            }}
            disabled={!supported}
          >
            <Icon name="speaker" size={16} />
            음성 재생
          </button>
          {onToggleText && supported && (
            <button type="button" className="chip-btn" onClick={onToggleText} aria-pressed={textMode}>
              {textMode ? '소리로 풀기' : '글자로 보기'}
            </button>
          )}
          {!supported && <span className="error">이 브라우저는 음성 재생을 지원하지 않아 글자로 보여 드려요.</span>}
        </div>
      )}

      {view.transcriptFirst && (
        <details className="context" open>
          <summary>대본</summary>
          <pre className="passage">{item.transcript}</pre>
        </details>
      )}

      {view.stem && <p className={view.stemMuted ? 'question muted' : 'question'}>{renderStem(view.stem)}</p>}

      <div className="choices">
        {item.c.map((choice, i) => {
          let cls = 'choice';
          if (revealed && i === item.a) cls += ' right';
          if (revealed && i === chosen && i !== item.a) cls += ' wrong';
          if (!revealed && i === chosen) cls += ' picked';
          return (
            <button
              key={i}
              type="button"
              className={cls}
              onClick={() => onChoose?.(i)}
              disabled={revealed}
              aria-label={view.hideChoices ? `보기 ${CHOICE_LETTERS[i]}` : undefined}
            >
              <span className="num">{CHOICE_LETTERS[i]}</span>
              {!view.hideChoices && <span>{choice}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}
