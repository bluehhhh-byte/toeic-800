// 브라우저 화면 점검: 휴대폰 크기에서 독해·듣기·모의고사 화면이 문제를 '실제로 보이게' 그리는지 확인한다.
// 사용: node scripts/check-screens.mjs <URL> [--desktop]
//   예) npm run preview 로 띄운 주소, 또는 https://bluehhhh-byte.github.io/toeic-800/
// 브라우저는 CHROME_PATH 환경변수, 없으면 설치된 Chrome(channel 'chrome')을 쓴다.
// 문제가 0개이거나, 보기 버튼이 첫 화면(스크롤 없이)에 보이지 않거나, 모의고사 문항 수가 규격보다 적으면 실패(종료 코드 1)한다.
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:4173/toeic-800/';
const desktop = process.argv.includes('--desktop');
const viewport = desktop ? { width: 1100, height: 900 } : { width: 390, height: 844 };

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, headless: true } : { channel: 'chrome', headless: true },
);
const ctx = await browser.newContext({ viewport, ...(desktop ? {} : { isMobile: true, hasTouch: true }) });
const page = await ctx.newPage();
page.on('dialog', (d) => d.accept());
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));

const failures = [];
const failedLabels = new Set();
const fail = (label, msg) => {
  failures.push(`${label}: ${msg}`);
  failedLabels.add(label);
};

async function open(sub) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /퀴즈/ }).first().click();
  await page.getByRole('tab', { name: sub }).click();
}

// 지금 화면의 문제를 점검한다. 보기 버튼이 스크롤 없이 보이는지까지 본다.
async function inspect(label, { minChoices = 3, expectTotal } = {}) {
  await page.waitForTimeout(250);
  const info = await page.evaluate(() => {
    const text = document.querySelector('section')?.innerText ?? '';
    const choices = [...document.querySelectorAll('.choices .choice')];
    const nav = document.querySelector('.bottom-nav');
    const limit = (nav ? nav.getBoundingClientRect().top : innerHeight) + 1;
    const last = choices.at(-1)?.getBoundingClientRect();
    const first = choices[0]?.getBoundingClientRect();
    const q = document.querySelector('.question');
    return {
      empty: /풀 문제가 없습니다/.test(text),
      badge: (text.match(/(\d+) \/ (\d+)/) ?? [])[0] ?? null,
      total: Number((text.match(/\d+ \/ (\d+)/) ?? [])[1] ?? 0),
      choices: choices.length,
      question: (q?.innerText ?? '').trim().length,
      questionVisible: !!q && q.getBoundingClientRect().top >= 0 && q.getBoundingClientRect().bottom <= limit,
      firstVisible: !!first && first.top >= 0 && first.bottom <= limit,
      lastVisible: !!last && last.top >= 0 && last.bottom <= limit,
    };
  });
  if (info.empty) fail(label, '"풀 문제가 없습니다." 가 표시됨');
  if (!info.badge || info.total < 1) fail(label, `문제 수 표시 없음(${info.badge})`);
  if (info.choices < minChoices) fail(label, `보기 버튼 ${info.choices}개 < ${minChoices}`);
  if (!info.question) fail(label, '질문 문장이 비어 있음');
  if (!info.questionVisible || !info.firstVisible) fail(label, '질문과 첫 번째 보기가 스크롤 없이 보이는 첫 화면 안에 없음(지문·번호판이 화면을 다 차지)');
  if (expectTotal !== undefined && info.total !== expectTotal) fail(label, `문항 수 ${info.total} ≠ ${expectTotal}`);
  console.log(`${failedLabels.has(label) ? 'FAIL' : 'ok  '} ${label} · ${info.badge} · 보기 ${info.choices}개 · 보기 전부 첫화면 ${info.lastVisible}`);
}

// 독해: Part 6, Part 7 전체/단일/복수
for (const [part, setType] of [['6', null], ['7', 'all'], ['7', 'single'], ['7', 'multi']]) {
  const label = `독해 Part ${part}${setType ? ` ${setType}` : ''}`;
  await open('독해');
  await page.locator('select').first().selectOption(part);
  if (setType) await page.locator('select').nth(1).selectOption(setType);
  await page.getByRole('button', { name: '시작' }).click();
  await inspect(label, { minChoices: 4 });
}

// 듣기 Part 1~4 (Part 2는 보기 3개)
for (const part of ['1', '2', '3', '4']) {
  await open('듣기');
  await page.locator('select').first().selectOption(part);
  await page.getByRole('button', { name: '시작' }).click();
  await inspect(`듣기 Part ${part}`, { minChoices: part === '2' ? 3 : 4 });
}

// 모의고사: 두 형식 모두 시작 → 풀이 화면 → 제출 → 결과 화면
for (const [mode, total] of [['short', 48], ['full', 200]]) {
  const label = `모의고사 ${mode}`;
  await open('모의고사');
  await page.locator('select').first().selectOption(mode);
  await page.getByRole('button', { name: '모의고사 시작' }).click();
  await inspect(label, { minChoices: 3, expectTotal: total });
  const gridCount = await page.locator('.navgrid button').count();
  if (gridCount !== total) fail(label, `번호판 ${gridCount}개 ≠ ${total}`);
  await page.locator('.choices .choice').first().click(); // 답 하나 고르기
  await page.getByRole('button', { name: '다음' }).click();
  await page.getByRole('button', { name: '제출하기' }).click();
  await page.waitForTimeout(250);
  const result = await page.locator('section').first().innerText();
  const m = result.match(/전체\s+(\d+)\s+\/\s+(\d+)\s+정답/);
  if (!m || Number(m[2]) !== total) fail(label, `결과 화면 이상: ${m?.[0] ?? '결과 없음'}`);
  for (const p of ['Part 1', 'Part 2', 'Part 3', 'Part 4', 'Part 5', 'Part 6', 'Part 7']) {
    if (!result.includes(p)) fail(label, `결과에 ${p} 행 없음`);
  }
  console.log(`${failedLabels.has(label) ? 'FAIL' : 'ok  '} ${label} 결과 화면 · ${m?.[0] ?? '-'}`);
}

if (pageErrors.length) fail('페이지', `JS 오류: ${pageErrors.join(' | ')}`);
await browser.close();

if (failures.length) {
  console.error(`\n화면 점검 실패 ${failures.length}건:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('\n화면 점검 통과');
