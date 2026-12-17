// 단어 카드 화면의 키보드 단축키 판정. 버튼·링크 등에 포커스가 있을 때는 Enter/Space를
// 그 요소가 처리하도록 단축키가 가로채지 않는다(키보드·스위치 사용자가 버튼을 누를 수 있어야 한다).

const TEXT_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);
const INTERACTIVE = 'button, a, summary, [role="button"], [role="tab"], [role="link"], [contenteditable="true"]';

export function isTextEntry(target) {
  return Boolean(target) && (TEXT_TAGS.has(target.tagName) || target.isContentEditable === true);
}

export function isInteractive(target) {
  if (!target) return false;
  if (isTextEntry(target)) return true;
  return typeof target.closest === 'function' ? Boolean(target.closest(INTERACTIVE)) : false;
}

// 'good' | 'again' | 'hard' | 'flip' | null
export function hotkeyAction(key, target) {
  if (isTextEntry(target)) return null;
  if (key === 'ArrowRight') return 'good';
  if (key === 'ArrowLeft') return 'again';
  if (key === 'ArrowDown') return 'hard';
  if ((key === ' ' || key === 'Enter') && !isInteractive(target)) return 'flip';
  return null;
}
