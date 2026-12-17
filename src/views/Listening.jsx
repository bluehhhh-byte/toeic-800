import Practice from '../components/Practice.jsx';
import { speechSupported } from '../lib/speech.js';

export default function Listening({ state, update, today, onNext }) {
  return (
    <Practice
      parts={['1', '2', '3', '4']}
      state={state}
      update={update}
      today={today}
      onNext={onNext}
      title="듣기 연습 (Part 1~4)"
      intro={
        speechSupported()
          ? '브라우저 음성(영어)으로 문제를 읽어 줍니다. 재생 버튼을 누른 뒤 답을 고르세요. 정답 뒤에 대본을 볼 수 있습니다.'
          : '이 브라우저는 음성 합성을 지원하지 않습니다. 최신 Chrome, Edge, Safari에서 사용해 보세요.'
      }
    />
  );
}
