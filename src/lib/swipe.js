// 카드 스와이프 방향 판정. 임계값(px)을 넘고 더 큰 축으로 움직였을 때만 평가로 본다.
// 오른쪽 = 알았어요(good), 왼쪽 = 몰랐어요(again), 위 = 헷갈렸어요(hard). 아래는 무시한다.
export const SWIPE_MIN = 90;

export function swipeDirection(dx, dy, min = SWIPE_MIN) {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax >= ay && dx >= min) return 'good';
  if (ax >= ay && dx <= -min) return 'again';
  if (ay > ax && dy <= -min) return 'hard';
  return null;
}
