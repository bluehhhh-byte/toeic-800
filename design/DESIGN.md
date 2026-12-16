# TOEIC 800 입문 학습앱 — Visual & Mobile UX Design Guide

## 1. Visual Direction: Duolingo-Inspired Mobile Study App
- **Core Concept**: Friendly, motivating, gamified mobile-only TOEIC 800 beginner trainer combining **Duolingo's playful tactile UI** with **Tinder-style swipe vocabulary learning** as the primary home experience.
- **Mobile-Only Native Shell**:
  - Single-column layout capped at `480px` (`--container-max: 480px`) centered cleanly on desktop screens.
  - Sticky top HUD with Mascot emblem, **Streak Flame**, **XP Counter**, and Light/Dark mode toggle (`padding-top: env(safe-area-inset-top)`).
  - Fixed 4-tab **Bottom Navigation Bar** (`스와이프`, `계획`, `퀴즈`, `대시보드`) with `padding-bottom: env(safe-area-inset-bottom)` and `44px+` touch targets.
  - Zero hover-dependent interactions; haptic pulses via `navigator.vibrate` on flip, swipe, and correct answers.
  - Full **PWA** support (`manifest.json`, PNG app icons + `apple-touch-icon`, `sw.js` offline cache, `viewport-fit=cover`, standalone display, GitHub Pages `/toeic-800/` safe).

## 2. Design Tokens (`design/tokens.css`)
- **Color Palette**:
  - **Feather Green Primary (`--color-brand`)**: `#58CC02` with 3D press ledge `#46A302` (`box-shadow: 0 4px 0 #46A302`).
  - **Macaw Sky Blue (`--color-secondary`)**: `#1CB0F6` (ledge `#1899D6`) for active tabs, flip/audio actions, and info accents.
  - **Streak Orange (`--color-warn`)**: `#FF9600` for daily streak flames and "헷갈림" feedback.
  - **XP Gold (`--color-xp`)**: `#FFC800` for XP counters, level badges, and milestone sparks.
  - **Cardinal Red (`--color-ng`)**: `#FF4B4B` (ledge `#EA2B2B`) for left-swipe ("다시 학습") and wrong-answer feedback.
  - **Clean White Cards**: `#FFFFFF` with `2px solid #E5E7EB` borders and chunky bottom shelf shadow (`0 3px 0 #E2E6EB`).
  - **Dark Mode**: Deep night slate `#131F24` canvas, `#1B2B34` cards, `#2C414E` borders, high-contrast bright accents, supporting both `prefers-color-scheme: dark` and manual `[data-theme]` toggle.
- **Typography**: `Nunito` (rounded geometric English/numerals) + `Jua` (playful Korean display accents) + `Pretendard` (crisp readable Korean UI & explanations).
- **Icons & Mascot**: Friendly green study mascot (`design/mascot.svg`, `design/logo.svg`, `design/logo-mark.svg`) and unified 24×24 SVG icons in `design/icons/`.

---

## 3. Screen Layouts

### Home / Swipe Vocabulary (`스와이프` — Default Landing Screen)
- **Full-Viewport Zero-Scroll Layout**: Fits cleanly between the sticky top HUD and fixed bottom tab bar (`100dvh`, `overscroll-behavior: none`).
- **Top Session Bar**: Big glossy Duolingo-style green progress bar (`16px` tall), remaining card count pill, and quick button to browse the searchable word bank (`단어장`).
- **Tinder-Style Swipeable Card Stack**:
  - 3-card depth stack (`touch-action: none` to block pull-to-refresh and zoom bounce).
  - Pointer-event drag with live proportional rotation (`dx * 0.045deg`) and color-tinted overlays + stamp badges:
    - **Drag Right** → Bright green glow + `알았어요! (+15 XP)` stamp → SRS `good`.
    - **Drag Left** → Coral-red glow + `다시 학습` stamp → SRS `again` (re-queued in session).
  - **Tap to Flip**: Reveals Korean meaning, part-of-speech pill, example sentence, and TTS pronunciation button.
- **Bottom Tactile Action Dock**: Chunky 3D-press fallback buttons (`다시 학습` / `헷갈림` / `뜻 보기` / `알았어요`) plus full keyboard arrow (`←`, `→`, `↓`, `Space`) support.

### Plan (`계획`)
- **Compact Goal Summary**: Clean white card showing exam date, daily study hours, total days, and daily new word goal as rounded chips, with quick edit toggle.
- **3-Phase Roadmap**: Stacked mobile phase cards with numbered green badges (기초 → 유형 집중 → 실전 마무리).
- **Weekly Accordions**: Expandable week cards with big per-day progress bars; **오늘 (Today)** is highlighted with a green left accent bar, `오늘` pill, and large `46px` tap-target checkboxes.

### Quiz (`퀴즈` — with Notebook & Listening Sub-tabs)
- **Sub-Screen Switcher**: Clean segmented pill bar at top for `문법 퀴즈`, `오답노트`, and `듣기 연습` so all study tools stay 1 tap away inside the 4-tab bottom navigation.
- **Two Modes**:
  1. **4지선다 (Part 5)**: Big glossy progress bar, highlighted blank slot (`______`), 4 chunky 3D-press option buttons, celebratory green pop-in feedback banner (`정답이에요! +15 XP`) or gentle coral explanation banner, plus swipe-to-advance!
  2. **O/X 스와이프**: Tinder-style quick grammar swipe (Swipe Right = 맞는 문장, Swipe Left = 틀린 문장) backed by the Part 5 question pool.

### Dashboard (`대시보드`)
- **Mascot Hero Banner**: Bright green Duolingo card with friendly mascot SVG, encouraging level/status message, `D-Day` pill, and big glossy **단어 진행률** progress bar.
- **Gamified KPI Grid**: 2-column mobile grid for Streak, XP/Level, Accuracy, 7-Day Accuracy, Learned Words, and Due Cards.
- **Today's Checklist & Quick Actions**: Tactile daily checklist plus one-tap jump tiles and settings/backup entry (`설정·백업`).
