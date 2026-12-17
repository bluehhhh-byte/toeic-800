// 브라우저 화면 점검: 휴대폰 크기에서 독해·듣기·모의고사가 문제를 '실제로 보이게' 그리고,
// 개선 감사 High 항목(다크 모드 대비, 키보드, 모의고사 이어하기, 보기 기호, 듣기 글자 모드,
// 백업·저장 실패 처리, 첫 실행 안내, 오늘 할 일, 되돌리기)이 실제 화면에서 동작하는지 확인한다.
// 사용: node scripts/check-screens.mjs <URL>
//   예) npm run preview 로 띄운 주소, 또는 https://bluehhhh-byte.github.io/toeic-800/
// 브라우저는 CHROME_PATH 환경변수, 없으면 설치된 Chrome(channel 'chrome')을 쓴다.
// 하나라도 어긋나면 종료 코드 1로 실패한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:4173/toeic-800/';
const STATE_KEY = 'toeic800-state-v1';
const MOBILE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, headless: true } : { channel: 'chrome', headless: true },
);

const failures = [];
const failedLabels = new Set();
const fail = (label, msg) => {
  failures.push(`${label}: ${msg}`);
  failedLabels.add(label);
};
const report = (label, extra = '') => console.log(`${failedLabels.has(label) ? 'FAIL' : 'ok  '} ${label}${extra ? ` · ${extra}` : ''}`);

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (offset = 0) => {
  const d = new Date(Date.now() + offset * 86400000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// 이미 학습한 적이 있는 사용자 상태(첫 실행 안내를 건너뛰게 한다). extra로 설정을 덮어쓴다.
function seededState(settings = {}) {
  return {
    version: 1,
    settings: { examDate: dayKey(60), startDate: dayKey(0), dailyHours: 1, onboarded: true, ...settings },
    cards: {},
    introduced: {},
    done: {},
    quizLog: [],
    notebook: {},
    mockResults: [],
    activeDays: [dayKey(-2), dayKey(-1)],
  };
}

// 새 브라우저 컨텍스트와 페이지. seed가 있으면 최초 방문 때만 상태를 심는다.
async function open({ desktop = false, dark = false, seed = null, noSeed = false, init = null } = {}) {
  const ctx = await browser.newContext({
    ...(desktop ? { viewport: { width: 1100, height: 900 } } : MOBILE),
    colorScheme: dark ? 'dark' : 'light',
    acceptDownloads: true,
  });
  if (!noSeed) {
    const state = JSON.stringify(seed ?? seededState());
    await ctx.addInitScript(([k, v]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, v);
    }, [STATE_KEY, state]);
  }
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('dialog', (d) => d.accept());
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  return { ctx, page, errors };
}

const goQuiz = async (page, sub) => {
  await page.getByRole('button', { name: /퀴즈/ }).first().click();
  await page.getByRole('tab', { name: sub }).click();
};

// 지금 화면의 문제를 점검한다: 문제 수·보기 개수·A~D 기호·첫 화면 가시성
async function inspect(page, label, { minChoices = 3, expectTotal } = {}) {
  await page.waitForTimeout(250);
  const info = await page.evaluate(() => {
    const text = document.querySelector('section')?.innerText ?? '';
    const choices = [...document.querySelectorAll('.choices .choice')];
    const nav = document.querySelector('.bottom-nav');
    const limit = (nav ? nav.getBoundingClientRect().top : innerHeight) + 1;
    const first = choices[0]?.getBoundingClientRect();
    const q = document.querySelector('.question');
    return {
      empty: /풀 문제가 없습니다/.test(text),
      badge: (text.match(/(\d+) \/ (\d+)/) ?? [])[0] ?? null,
      total: Number((text.match(/\d+ \/ (\d+)/) ?? [])[1] ?? 0),
      choices: choices.length,
      letters: choices.map((c) => c.querySelector('.num')?.innerText.trim()),
      question: (q?.innerText ?? '').trim().length,
      questionVisible: !!q && q.getBoundingClientRect().top >= 0 && q.getBoundingClientRect().bottom <= limit,
      firstVisible: !!first && first.top >= 0 && first.bottom <= limit,
    };
  });
  if (info.empty) fail(label, '"풀 문제가 없습니다." 가 표시됨');
  if (!info.badge || info.total < 1) fail(label, `문제 수 표시 없음(${info.badge})`);
  if (info.choices < minChoices) fail(label, `보기 버튼 ${info.choices}개 < ${minChoices}`);
  if (!info.question) fail(label, '질문 문장이 비어 있음');
  if (!info.questionVisible || !info.firstVisible) fail(label, '질문과 첫 번째 보기가 스크롤 없이 보이는 첫 화면 안에 없음(지문·번호판이 화면을 다 차지)');
  const want = ['A', 'B', 'C', 'D'].slice(0, info.choices);
  if (JSON.stringify(info.letters) !== JSON.stringify(want)) fail(label, `보기 기호가 A~D가 아님: ${info.letters.join(',')}`);
  if (expectTotal !== undefined && info.total !== expectTotal) fail(label, `문항 수 ${info.total} ≠ ${expectTotal}`);
  report(label, `${info.badge} · 보기 ${info.letters.join('')}`);
  return info;
}

// 대비(WCAG): 글자색과 가장 가까운 불투명 배경색의 명암비
const contrastOf = (page, selector) =>
  page.evaluate((sel) => {
    const parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const el = document.querySelector(sel);
    if (!el) return null;
    let bgEl = el; let bg = { r: 255, g: 255, b: 255, a: 1 };
    while (bgEl) { const c = parse(getComputedStyle(bgEl).backgroundColor); if (c.a > 0.9) { bg = c; break; } bgEl = bgEl.parentElement; }
    const fg = parse(getComputedStyle(el).color);
    const [l1, l2] = [lum(fg), lum(bg)];
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }, selector);

// ── 1. 독해·듣기 연습 (모바일) ────────────────────────────────────────────
{
  const { ctx, page, errors } = await open();
  for (const [part, setType] of [['6', null], ['7', 'all'], ['7', 'single'], ['7', 'multi']]) {
    const label = `독해 Part ${part}${setType ? ` ${setType}` : ''}`;
    await goQuiz(page, '독해');
    await page.locator('select').first().selectOption(part);
    if (setType) await page.locator('select').nth(1).selectOption(setType);
    await page.getByRole('button', { name: '시작' }).click();
    await inspect(page, label, { minChoices: 4 });
  }
  for (const part of ['1', '2', '3', '4']) {
    await goQuiz(page, '듣기');
    await page.locator('select').first().selectOption(part);
    await page.getByRole('button', { name: '시작' }).click();
    await inspect(page, `듣기 Part ${part}`, { minChoices: part === '2' ? 3 : 4 });
  }
  if (errors.length) fail('페이지', `JS 오류: ${errors.join(' | ')}`);
  await ctx.close();
}

// ── 2. 모의고사 시작 → 풀이 → 제출 → 결과 (두 형식) ───────────────────────
{
  const { ctx, page } = await open();
  for (const [mode, total] of [['short', 48], ['full', 200]]) {
    const label = `모의고사 ${mode}`;
    await goQuiz(page, '모의고사');
    await page.locator('select').first().selectOption(mode);
    await page.getByRole('button', { name: '모의고사 시작' }).click();
    await inspect(page, label, { minChoices: 3, expectTotal: total });
    const gridCount = await page.locator('.navgrid button').count();
    if (gridCount !== total) fail(label, `번호판 ${gridCount}개 ≠ ${total}`);
    await page.getByRole('button', { name: '다음' }).click();
    await page.getByRole('button', { name: '제출하기' }).click();
    await page.waitForTimeout(250);
    const result = await page.locator('section').first().innerText();
    const m = result.match(/전체\s+(\d+)\s+\/\s+(\d+)\s+정답/);
    if (!m || Number(m[2]) !== total) fail(label, `결과 화면 이상: ${m?.[0] ?? '결과 없음'}`);
    for (const p of ['Part 1', 'Part 2', 'Part 3', 'Part 4', 'Part 5', 'Part 6', 'Part 7']) {
      if (!result.includes(p)) fail(label, `결과에 ${p} 행 없음`);
    }
    report(`${label} 결과 화면`, m?.[0] ?? '-');
    await page.reload({ waitUntil: 'networkidle' });
  }
  await ctx.close();
}

// ── 3. H7 모의고사가 탭 이동·새로고침 뒤에도 이어진다 ──────────────────────
{
  const label = 'H7 모의고사 이어하기';
  const { ctx, page } = await open();
  await goQuiz(page, '모의고사');
  await page.getByRole('button', { name: '모의고사 시작' }).click();
  await page.locator('.choices .choice').first().click(); // 1번 문항에 답
  const answeredText = async () => (await page.locator('section').first().innerText()).match(/답한 문항 (\d+) \/ (\d+)/)?.slice(1).join('/') ?? null;
  if ((await answeredText()) !== '1/48') fail(label, `응시 직후 답한 문항 ${await answeredText()}`);
  await page.getByRole('button', { name: /대시보드/ }).first().click();
  await goQuiz(page, '모의고사');
  if ((await answeredText()) !== '1/48') fail(label, `탭 이동 뒤 응시가 사라짐(${await answeredText()})`);
  await page.reload({ waitUntil: 'networkidle' });
  await goQuiz(page, '모의고사');
  if ((await answeredText()) !== '1/48') fail(label, `새로고침 뒤 응시가 사라짐(${await answeredText()})`);
  const remain = (await page.locator('section').first().innerText()).match(/남은 시간 (\d+):(\d+)/);
  if (!remain || Number(remain[1]) > 30 || Number(remain[1]) < 28) fail(label, `남은 시간 이상: ${remain?.[0]}`);
  // 제출하면 저장된 응시가 지워져 다음에 설정 화면이 나온다
  await page.getByRole('button', { name: '제출하기' }).click();
  await page.getByRole('button', { name: '다시 보기' }).click();
  await page.reload({ waitUntil: 'networkidle' });
  await goQuiz(page, '모의고사');
  if (!(await page.getByRole('button', { name: '모의고사 시작' }).isVisible())) fail(label, '제출 뒤에도 응시가 남아 있음');
  report(label, '탭 이동·새로고침 후 1/48 유지');
  await ctx.close();
}

// ── 4. H1 다크 모드 지문 대비 ≥ 4.5 (라이트도 함께) ────────────────────────
for (const dark of [true, false]) {
  const label = `H1 지문 대비(${dark ? '다크' : '라이트'})`;
  const { ctx, page } = await open({ dark });
  const ratios = [];
  for (const part of ['6', '7']) {
    await goQuiz(page, '독해');
    await page.locator('select').first().selectOption(part);
    await page.getByRole('button', { name: '시작' }).click();
    await page.waitForSelector('.passage');
    ratios.push(await contrastOf(page, '.passage'));
    await page.getByRole('button', { name: /다음 문제|결과 보기/ }).count();
    await page.reload({ waitUntil: 'networkidle' });
  }
  // 듣기 글자 모드의 Part 1 설명/Part 3 대본도 같은 지문 상자를 쓴다
  await goQuiz(page, '듣기');
  await page.getByRole('button', { name: '시작' }).click();
  await page.getByRole('button', { name: '글자로 보기' }).click();
  await page.waitForSelector('.passage');
  ratios.push(await contrastOf(page, '.passage'));
  const low = ratios.filter((r) => r === null || r < 4.5);
  if (low.length) fail(label, `대비 4.5 미만: ${ratios.map((r) => r?.toFixed(2)).join(', ')}`);
  report(label, ratios.map((r) => r?.toFixed(1)).join(' / '));
  await ctx.close();
}

// ── 5. H4 키보드: 포커스된 버튼은 Enter/Space로 눌리고, 카드 단축키는 그대로 ─
{
  const label = 'H4 키보드';
  const { ctx, page } = await open({ desktop: true });
  await page.getByRole('button', { name: '단어장' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  if (!(await page.getByRole('button', { name: /스와이프로/ }).count())) fail(label, '포커스된 "단어장" 버튼이 Enter로 열리지 않음');
  await page.getByRole('button', { name: /스와이프로/ }).click();
  const before = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.getByRole('button', { name: /다크 모드|라이트 모드/ }).focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  if ((await page.evaluate(() => document.documentElement.dataset.theme)) === before) fail(label, '포커스된 테마 버튼이 Space로 눌리지 않음');
  // 카드 단축키: 본문에서 Space → 뜻이 보이고, → 키 → 진행
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  if (!(await page.locator('.word-ko').count())) fail(label, 'Space로 카드가 뒤집히지 않음');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(450);
  const prog = await page.locator('.swipe-count').innerText();
  if (!/^1\//.test(prog.trim())) fail(label, `→ 키로 카드가 넘어가지 않음(${prog})`);
  report(label, `진행 ${prog.trim()}`);
  await ctx.close();
}

// ── 6. H9 보기 기호 일치: 화면 보기는 A~D, 피드백도 같은 기호 ──────────────
{
  const label = 'H9 보기 기호·피드백';
  const { ctx, page } = await open();
  await goQuiz(page, '문법');
  await page.getByRole('button', { name: '문법 퀴즈 시작' }).click();
  let mismatches = 0;
  for (let i = 0; i < 6; i += 1) {
    const idx = i % 4;
    await page.locator('.choices .choice').nth(idx).click();
    const info = await page.evaluate(() => ({
      right: document.querySelector('.choice.right .num')?.innerText.trim(),
      feedback: document.querySelector('.feedback')?.innerText ?? '',
      letters: [...document.querySelectorAll('.choice .num')].map((n) => n.innerText.trim()).join(''),
    }));
    if (info.letters !== 'ABCD') mismatches += 1;
    // 오답이면 "정답: X." 의 X가 초록으로 표시된 보기 기호와 같아야 한다
    const m = info.feedback.match(/정답:\s*([A-D])\./);
    if (m && m[1] !== info.right) mismatches += 1;
    if (/정답:\s*\d/.test(info.feedback)) mismatches += 1;
    await page.getByRole('button', { name: /다음 문제|결과 보기/ }).click();
  }
  if (mismatches) fail(label, `보기 기호/피드백 불일치 ${mismatches}건`);
  report(label, '6문제 확인');
  await ctx.close();
}

// ── 7. H5 듣기 글자 모드(소리 없이 풀기) ───────────────────────────────────
{
  const label = 'H5 듣기 글자 모드';
  const { ctx, page } = await open();
  for (const part of ['1', '2']) {
    await goQuiz(page, '듣기');
    await page.locator('select').first().selectOption(part);
    await page.getByRole('button', { name: '시작' }).click();
    const hidden = await page.evaluate(() => [...document.querySelectorAll('.choices .choice')].every((c) => c.innerText.replace(/^[A-D]\s*/, '').trim() === ''));
    if (!hidden) fail(label, `Part ${part}: 기본(소리 모드)에서 보기 글자가 보임`);
    if (part === '1' && (await page.locator('.context').count())) fail(label, 'Part 1: 사진 설명문이 정답 확인 전에 노출됨');
    await page.getByRole('button', { name: '글자로 보기' }).click();
    const shown = await page.evaluate(() => [...document.querySelectorAll('.choices .choice')].every((c) => c.innerText.replace(/^[A-D]\s*/, '').trim().length > 3));
    if (!shown) fail(label, `Part ${part}: 글자로 보기를 눌러도 보기 글자가 안 보임`);
    if (part === '1' && !(await page.locator('.context').count())) fail(label, 'Part 1: 글자 모드에서 사진 설명문이 안 보임');
    await inspect(page, `${label} Part ${part}`, { minChoices: part === '2' ? 3 : 4 });
    await page.getByRole('button', { name: '소리로 풀기' }).click(); // 되돌려 두기
  }
  report(label);
  await ctx.close();
}

// ── 8. H8 저장 실패 알림·영속 저장 요청·백업 안내 ──────────────────────────
{
  const label = 'H8 저장·백업';
  // (a) 저장이 항상 실패하는 환경: 앱이 죽지 않고 알림 띠를 보여 준다
  const failing = await open({
    init: () => {
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === 'toeic800-state-v1') throw new DOMException('quota', 'QuotaExceededError');
        return orig.call(this, k, v);
      };
    },
  });
  await failing.page.waitForTimeout(300);
  if (!(await failing.page.locator('.banner.error').count())) fail(label, '저장 실패 알림이 없음');
  if (!(await failing.page.locator('.topbar').count())) fail(label, '저장 실패 때 앱이 죽음');
  await failing.ctx.close();
  // (b) persist() 요청
  const persist = await open({
    init: () => {
      window.__persistCalls = 0;
      Object.defineProperty(navigator, 'storage', { value: { persist: async () => { window.__persistCalls += 1; return true; } }, configurable: true });
    },
  });
  await persist.page.waitForTimeout(300);
  if (!(await persist.page.evaluate(() => window.__persistCalls))) fail(label, 'navigator.storage.persist() 요청이 없음');
  await persist.ctx.close();
  // (c) 백업 안내 → 설정에서 내려받기 → 안내가 사라짐
  const { ctx, page } = await open();
  await page.getByRole('button', { name: /대시보드/ }).first().click();
  if (!(await page.getByTestId('backup-nudge').count())) fail(label, '학습 이틀 이상·백업 없음인데 백업 안내가 없음');
  await page.getByRole('button', { name: '백업하러 가기' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /백업 파일 내려받기/ }).click()]);
  if (!/toeic-800-backup-.*\.json$/.test(download.suggestedFilename())) fail(label, `백업 파일 이름 이상: ${download.suggestedFilename()}`);
  await page.waitForTimeout(200);
  if (!/오늘 백업/.test(await page.getByTestId('backup-status').innerText())) fail(label, '백업 뒤 마지막 백업 표시가 갱신되지 않음');
  await page.getByRole('button', { name: /대시보드로/ }).click();
  if (await page.getByTestId('backup-nudge').count()) fail(label, '백업 뒤에도 안내가 남아 있음');
  report(label, '저장 실패 알림·persist·백업 안내');
  await ctx.close();
}

// ── 9. H10 첫 실행 안내 + 오늘 할 일 바로가기 / H3 완료 판정 ───────────────
{
  const label = 'H10 첫 실행 안내';
  const { ctx, page } = await open({ noSeed: true });
  if (!(await page.getByRole('dialog', { name: '첫 실행 안내' }).isVisible())) fail(label, '처음 방문인데 안내가 없음');
  await page.getByRole('button', { name: '800점' }).click();
  await page.getByRole('button', { name: '다음' }).click();
  await page.locator('input[type=date]').fill(dayKey(45));
  await page.getByRole('button', { name: '계획 만들고 다음' }).click();
  await page.getByRole('button', { name: '바로 학습 시작' }).click();
  if (await page.getByRole('dialog', { name: '첫 실행 안내' }).count()) fail(label, '안내를 마쳤는데 닫히지 않음');
  await page.getByRole('button', { name: /대시보드/ }).first().click();
  const start = page.getByRole('button', { name: /^오늘 시작:/ });
  if (!(await start.count())) fail(label, '시험일을 정했는데 대시보드에 "오늘 시작" 버튼이 없음');
  const readingRow = await page.locator('.task-row', { hasText: /Part 6|Part 7|독해/ }).count();
  if (!readingRow) fail(label, '오늘 할 일에 독해 과제가 없음');
  await page.reload({ waitUntil: 'networkidle' });
  if (await page.getByRole('dialog', { name: '첫 실행 안내' }).count()) fail(label, '새로고침 후 안내가 다시 나타남');
  report(label, '안내 → 계획 생성 → 오늘 시작 버튼');
  await ctx.close();

  const l2 = 'H3 오늘 할 일 완료 판정';
  const b = await open();
  await b.page.getByRole('button', { name: /대시보드/ }).first().click();
  await b.page.getByRole('button', { name: /^오늘 시작:/ }).click(); // 첫 과제(새 단어) → 단어 화면
  if (!(await b.page.locator('.swipe-screen').count())) fail(l2, '"오늘 시작"이 해당 학습 화면으로 가지 않음');
  // 독해 한 세트를 끝까지 풀기
  await goQuiz(b.page, '독해');
  await b.page.locator('select').first().selectOption('6');
  await b.page.locator('select').nth(1).selectOption('1'); // 세트 1개 = 4문제
  await b.page.getByRole('button', { name: '시작' }).click();
  for (let i = 0; i < 4; i += 1) {
    await b.page.locator('.choices .choice').first().click();
    await b.page.getByRole('button', { name: /다음 문제|결과 보기/ }).click();
  }
  await b.page.getByRole('button', { name: '오늘 할 일로 돌아가기' }).click(); // H10: 끝난 뒤 오늘 할 일로
  const rows = await b.page.evaluate(() => [...document.querySelectorAll('.task-row')].map((r) => ({ text: r.innerText.replace(/\s+/g, ' '), checked: r.querySelector('input').checked })));
  const grammar = rows.find((r) => r.text.includes('Part 5'));
  const reading = rows.find((r) => /독해|Part 6/.test(r.text));
  if (!grammar || grammar.checked) fail(l2, `독해를 풀었는데 Part 5 문법 과제가 완료됨: ${grammar?.text}`);
  if (!reading || !/\(4\/\d+\)|\(\d+\/\d+\)/.test(reading.text)) fail(l2, `독해 과제 진행 표시가 없음: ${reading?.text}`);
  report(l2, reading?.text ?? '-');
  await b.ctx.close();
}

// ── 10. H11 되돌리기 / 헷갈림 ──────────────────────────────────────────────
{
  const label = 'H11 단어 되돌리기';
  const { ctx, page } = await open();
  const count = async () => (await page.locator('.swipe-count').innerText()).trim();
  const start = await count();
  await page.getByRole('button', { name: /알았어요 \(오른쪽/ }).click();
  await page.waitForTimeout(450);
  if ((await count()) === start) fail(label, '알았어요를 눌러도 진행되지 않음');
  const undo = page.getByRole('button', { name: '방금 평가 되돌리기' });
  if (!(await undo.count())) fail(label, '되돌리기 버튼이 없음');
  else {
    await undo.click();
    await page.waitForTimeout(200);
    if ((await count()) !== start) fail(label, `되돌린 뒤 진행도가 복구되지 않음(${await count()} ≠ ${start})`);
  }
  report(label, `${start} → 평가 → 되돌리기`);
  await ctx.close();
}


// ── 10. 확장 콘텐츠: 표(시각 자료) 문제, 삼중 지문, 문장 삽입이 휴대폰 화면에서 보이는지 ──────
// 풀어 본 문제로 표시해 둔 상태를 심어, 확인하려는 세트가 먼저 나오게 한다(난수에 기대지 않는다).
{
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/content');
  const readAll = (dir) =>
    fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(fs.readFileSync(path.join(ROOT, dir, f), 'utf8')));
  const lcSets = readAll('listening').filter((x) => Array.isArray(x.questions));
  const p7 = readAll('part7');
  const idsOf = (sets) => sets.flatMap((x) => x.questions.map((q) => q.id));
  const seenState = (seenIds) => {
    const st = seededState();
    st.quizLog = seenIds.map((qid) => ({ date: dayKey(-1), qid, correct: true, part: '0' }));
    return st;
  };
  const startPart = async (page, tab, part, setType) => {
    await goQuiz(page, tab);
    await page.locator('select').first().selectOption(part);
    if (setType) await page.locator('select').nth(1).selectOption(setType);
    await page.getByRole('button', { name: '시작' }).click();
  };
  // (a) Part 3·4 표 문제
  const label = '확장 콘텐츠';
  const hasGraphic = (x) => typeof x.graphic === 'string';
  const seen34 = idsOf(lcSets.filter((x) => !hasGraphic(x)));
  const a = await open({ seed: seenState(seen34) });
  for (const part of ['3', '4']) {
    await startPart(a.page, '듣기', part);
    const info = await a.page.evaluate(() => ({
      summary: document.querySelector('.context summary')?.innerText.trim() ?? '',
      table: document.querySelector('.context .passage')?.innerText ?? '',
    }));
    if (info.summary !== '표 보기') fail(label, `Part ${part}: 표 문제인데 '표 보기'가 안 보임(${info.summary || '없음'})`);
    if (!info.table.includes('|')) fail(label, `Part ${part}: 표 내용이 비어 있음`);
    await inspect(a.page, `${label} Part ${part} 표 문제`, { minChoices: 4 });
  }
  if (a.errors.length) fail(label, `JS 오류: ${a.errors.join(' | ')}`);
  await a.ctx.close();
  // (b) 삼중 지문 복수 지문: 삼중 지문 세트만 안 푼 상태로 남긴다
  const triples = p7.filter((x) => x.setType === 'multi' && x.docs.length >= 3);
  const b = await open({ seed: seenState(idsOf(p7.filter((x) => !triples.includes(x)))) });
  await startPart(b.page, '독해', '7', 'multi');
  const docs = await b.page.evaluate(() => document.querySelector('.context .passage')?.innerText.split('【').length - 1);
  if (docs < 3) fail(label, `삼중 지문인데 지문 제목이 ${docs}개뿐`);
  await inspect(b.page, `${label} Part 7 삼중 지문`, { minChoices: 4 });
  if (b.errors.length) fail(label, `JS 오류: ${b.errors.join(' | ')}`);
  await b.ctx.close();
  // (c) 문장 삽입 단일 지문: [1]~[4] 표시가 지문에 그대로 보이고 보기가 [1]~[4]
  const inserts = p7.filter((x) => x.setType === 'single' && x.questions.some((q) => q.type === '문장 삽입'));
  const c = await open({ seed: seenState(idsOf(p7.filter((x) => !inserts.includes(x)))) });
  await startPart(c.page, '독해', '7', 'single');
  const marks = await c.page.evaluate(() => ['[1]', '[2]', '[3]', '[4]'].every((m) => (document.querySelector('.context .passage')?.innerText ?? '').includes(m)));
  if (!marks) fail(label, '문장 삽입 지문에 [1]~[4] 표시가 안 보임');
  report(label, `표 문제 ${lcSets.filter(hasGraphic).length}세트 · 삼중 지문 ${triples.length}세트 · 문장 삽입 단일 ${inserts.length}세트`);
  await c.ctx.close();
}

await browser.close();

if (failures.length) {
  console.error(`\n화면 점검 실패 ${failures.length}건:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('\n화면 점검 통과');
