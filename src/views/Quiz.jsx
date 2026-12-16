import Practice from '../components/Practice.jsx';
import { accuracy } from '../lib/actions.js';

export default function Quiz({ state, update, today }) {
  const overall = accuracy(state.quizLog);
  const rateText = overall.rate === null ? '아직 기록이 없습니다' : `${Math.round(overall.rate * 100)}% (${overall.total}문제)`;
  return (
    <Practice
      parts={['5', '6', '7']}
      state={state}
      update={update}
      today={today}
      taskId="grammar"
      title="독해·문법 연습 (Part 5·6·7)"
      intro={`빈칸 문장(Part 5), 장문 빈칸(Part 6), 독해(Part 7)를 파트별로 풀 수 있습니다. 전체 정답률 ${rateText}`}
    />
  );
}
