import mascotSvg from '../../design/mascot.svg?raw';
import logoMarkSvg from '../../design/logo-mark.svg?raw';
import dashboardSvg from '../../design/icons/dashboard.svg?raw';
import planSvg from '../../design/icons/plan.svg?raw';
import flashcardsSvg from '../../design/icons/flashcards.svg?raw';
import quizSvg from '../../design/icons/quiz.svg?raw';
import notebookSvg from '../../design/icons/notebook.svg?raw';
import listeningSvg from '../../design/icons/listening.svg?raw';
import settingsSvg from '../../design/icons/settings.svg?raw';
import streakSvg from '../../design/icons/streak.svg?raw';
import speakerSvg from '../../design/icons/speaker.svg?raw';
import trophySvg from '../../design/icons/trophy.svg?raw';
import sunSvg from '../../design/icons/sun.svg?raw';
import moonSvg from '../../design/icons/moon.svg?raw';
import xpSvg from '../../design/icons/xp.svg?raw';
import checkSvg from '../../design/icons/check.svg?raw';

const ICONS = {
  mascot: mascotSvg,
  logoMark: logoMarkSvg,
  dashboard: dashboardSvg,
  plan: planSvg,
  flashcards: flashcardsSvg,
  quiz: quizSvg,
  notebook: notebookSvg,
  listening: listeningSvg,
  settings: settingsSvg,
  streak: streakSvg,
  speaker: speakerSvg,
  trophy: trophySvg,
  sun: sunSvg,
  moon: moonSvg,
  xp: xpSvg,
  check: checkSvg,
};

export default function Icon({ name, size = 20, className = '' }) {
  const markup = ICONS[name];
  if (!markup) return null;
  return (
    <span
      className={`icon ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
