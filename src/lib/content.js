// 콘텐츠 스키마 검증과 정규화. 브라우저(Vite)와 Node 테스트가 같은 코드를 쓴다.
// 입력 raw: { words: [{file, data}], part5: [...], part6: [...], part7: [...], listening: [...] }
// data는 JSON 파일을 읽은 값이다.

export const THEMES = [
  { key: 'office', label: '사무·업무' },
  { key: 'finance', label: '금융·경제' },
  { key: 'hr', label: '인사·채용' },
  { key: 'marketing', label: '마케팅·영업' },
  { key: 'travel', label: '여행·출장' },
  { key: 'manufacturing', label: '제조·물류' },
  { key: 'realestate', label: '부동산·시설' },
  { key: 'dining', label: '외식·식품' },
  { key: 'health', label: '건강·의료' },
  { key: 'technology', label: '기술·IT' },
  { key: 'common', label: '공통 어휘' },
];
export const THEME_KEYS = THEMES.map((t) => t.key);
export const POS_SET = ['n', 'v', 'adj', 'adv', 'prep'];
export const LEVEL_LABEL = { 1: '입문', 2: '중급', 3: '고급' };
export const PART_LABEL = {
  1: 'Part 1 사진 묘사',
  2: 'Part 2 질의응답',
  3: 'Part 3 짧은 대화',
  4: 'Part 4 짧은 담화',
  5: 'Part 5 단문 빈칸',
  6: 'Part 6 장문 빈칸',
  7: 'Part 7 독해',
};
export const MIN_COUNTS = {
  words: 1500, part5: 300, part6: 30,
  part7: 50, part7Questions: 150,
  lc1: 40, lc2: 100, lc3: 60, lc4: 60,
};
// Part 7 문제 유형 중 반드시 한 번 이상 나와야 하는 것들
export const P7_REQUIRED_TYPES = ['주제·목적', '세부 정보', '추론', '의도 파악', 'NOT 문제', '문장 삽입', '동의어', '지칭 확인', '복수 지문 연계'];
export const GRAPHIC_TYPE = '시각 자료';

const HANGUL = /[가-힣]/;
const wordKey = (en, pos) => `${en.trim().toLowerCase()}|${pos}`;
export const slugId = (en, pos) => `w:${en.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}:${pos}`;

// 예문에 표제어(또는 활용형)가 들어 있는지 느슨하게 검사한다. 하이픈·공백으로 나뉜 표제어는 어느 한 토막만 있어도 통과.
export function exampleMentions(example, headword) {
  const text = String(example).toLowerCase();
  const tokens = String(headword).toLowerCase().split(/[^a-z]+/).filter((t) => t.length >= 2);
  if (!tokens.length) return true;
  return tokens.some((t) => {
    if (t.length <= 3) return new RegExp(`\\b${t}`).test(text);
    return text.includes(t.slice(0, Math.max(4, t.length - 3)));
  });
}

function themeOf(file) {
  const m = /^([a-z]+)-\d+\.json$/.exec(file);
  return m ? m[1] : null;
}

// ---------- validation ----------

export function validateContent(raw) {
  const errors = [];
  const counts = {};
  const err = (msg) => errors.push(msg);
  const allIds = new Set(); // 파트가 달라도 문항·세트 id는 전체에서 유일해야 한다
  const answerTally = {}; // 파트별 정답 위치 분포
  const tally = (part, a, n) => {
    if (!Number.isInteger(a) || a < 0 || a >= n) return;
    (answerTally[part] ??= Array(n).fill(0))[a] += 1;
  };
  const checkQ = (it, where, part, n, ids, opts) => {
    const seenInPart = Boolean(it && typeof it.id === 'string' && ids.has(it.id));
    checkQuestion(it, where, part, n, err, ids, opts);
    if (it && typeof it.id === 'string') {
      if (!seenInPart && allIds.has(it.id)) err(`${where}: 다른 파트·세트와 id가 겹칩니다 ${it.id}`);
      allIds.add(it.id);
    }
    tally(part, it?.a, n);
  };
  const claimSetId = (id, where) => {
    if (typeof id !== 'string') return;
    if (allIds.has(id)) err(`${where}: 세트 id 중복 ${id}`);
    allIds.add(id);
  };

  // words
  const wordKeys = new Set();
  let wordCount = 0;
  for (const { file, data } of raw.words ?? []) {
    const theme = themeOf(file);
    if (!theme || !THEME_KEYS.includes(theme)) err(`words: 알 수 없는 주제 파일 ${file}`);
    if (!Array.isArray(data)) { err(`words: ${file}는 배열이어야 합니다`); continue; }
    data.forEach((row, i) => {
      const where = `${file}[${i}]`;
      if (!Array.isArray(row) || row.length !== 5) return err(`${where}: [영단어, 품사, 뜻, 예문, 레벨] 5칸이어야 합니다`);
      const [en, pos, ko, ex, level] = row;
      if (typeof en !== 'string' || !en.trim()) err(`${where}: 영단어가 비었습니다`);
      if (!POS_SET.includes(pos)) err(`${where}: 품사 ${pos} 는 허용되지 않습니다`);
      if (typeof ko !== 'string' || !HANGUL.test(ko)) err(`${where}: 뜻에 한글이 없습니다 (${en})`);
      if (typeof ex !== 'string' || ex.trim().length < 8) err(`${where}: 예문이 너무 짧습니다 (${en})`);
      else {
        if (!/^[A-Z0-9"']/.test(ex.trim()) || !/[.!?]["']?$/.test(ex.trim())) err(`${where}: 예문은 대문자로 시작하고 마침표/물음표/느낌표로 끝나야 합니다 (${en})`);
        if (!exampleMentions(ex, en)) err(`${where}: 예문에 단어 ${en}가 쓰이지 않았습니다`);
      }
      if (typeof en === 'string' && en !== en.trim()) err(`${where}: 영단어 앞뒤 공백 (${en})`);
      if (typeof ko === 'string' && ko !== ko.trim()) err(`${where}: 뜻 앞뒤 공백 (${en})`);
      if (![1, 2, 3].includes(level)) err(`${where}: 레벨은 1, 2, 3 중 하나여야 합니다 (${en})`);
      const key = wordKey(en, pos);
      if (wordKeys.has(key)) err(`${where}: 중복 단어 ${en} (${pos})`);
      wordKeys.add(key);
      wordCount += 1;
    });
  }
  counts.words = wordCount;
  // 레벨이 한쪽으로 몰리면(예: 글자 수로 일괄 배정) 학습 순서가 무의미해지므로 각 레벨이 15% 이상이어야 한다
  const levelCount = { 1: 0, 2: 0, 3: 0 };
  for (const { data } of raw.words ?? []) {
    for (const row of Array.isArray(data) ? data : []) if (levelCount[row?.[4]] !== undefined) levelCount[row[4]] += 1;
  }
  counts.wordLevels = `${levelCount[1]}/${levelCount[2]}/${levelCount[3]}`;
  if (wordCount >= 300) {
    for (const lv of [1, 2, 3]) {
      if (levelCount[lv] / wordCount < 0.15) err(`단어 레벨 ${lv}이 전체의 15% 미만입니다 (${levelCount[lv]}/${wordCount})`);
    }
  }

  // part 5
  const p5ids = new Set();
  let p5 = 0;
  for (const { file, data } of raw.part5 ?? []) {
    (data ?? []).forEach((it, i) => {
      checkQ(it, `${file}[${i}]`, '5', 4, p5ids);
      p5 += 1;
    });
  }
  counts.part5 = p5;

  // part 6
  const p6ids = new Set();
  let p6 = 0;
  for (const { file, data } of raw.part6 ?? []) {
    (data ?? []).forEach((set, i) => {
      const where = `${file}[${i}]`;
      if (!set.id || typeof set.passage !== 'string') return err(`${where}: id와 passage가 필요합니다`);
      claimSetId(set.id, where);
      if (!Array.isArray(set.questions) || set.questions.length !== 4) return err(`${where}: 빈칸 문제는 4개여야 합니다`);
      const ns = new Set(set.questions.map((q) => q.n));
      for (const n of ns) if (!set.passage.includes(`[${n}]`)) err(`${where}: 지문에 빈칸 [${n}] 표시가 없습니다`);
      if (ns.size !== set.questions.length) err(`${where}: 빈칸 번호(n)가 서로 달라야 합니다`);
      const marks = [...set.passage.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
      for (const mk of marks) if (!ns.has(mk)) err(`${where}: 지문의 [${mk}]에 해당하는 문제가 없습니다`);
      if (new Set(marks).size !== marks.length) err(`${where}: 지문에 같은 빈칸 번호가 두 번 이상 나옵니다`);
      const order = set.questions.map((q) => q.n);
      if (order.some((n, k) => k > 0 && n <= order[k - 1])) err(`${where}: 문제는 빈칸 번호 순서대로 정렬되어야 합니다`);
      for (const q of set.questions) {
        if (q.type === '문장 삽입') {
          if (!q.c?.every((c) => /[.!?]$/.test(String(c).trim()))) err(`${where}: 문장 삽입 보기는 완전한 문장(마침표로 끝남)이어야 합니다 (n=${q.n})`);
          // 문장 삽입 빈칸은 한 줄에 단독으로 있거나 문장 끝에 있어야 한다(뒤에 문장 조각이 이어지면 보기와 중복된다)
          const tail = set.passage.split(`[${q.n}]`)[1] ?? '';
          if (/^\s*[a-z]/.test(tail)) err(`${where}: 문장 삽입 빈칸 [${q.n}] 뒤에 문장 조각이 이어집니다`);
        }
      }
      set.questions.forEach((q, j) => {
        checkQ(q, `${where}.questions[${j}]`, '6', 4, p6ids);
        if (!Number.isInteger(q.n)) err(`${where}.questions[${j}]: n(빈칸 번호)이 필요합니다`);
      });
      p6 += 1;
    });
  }
  counts.part6 = p6;

  // part 7
  const p7ids = new Set();
  let p7 = 0;
  let p7single = 0;
  let p7multi = 0;
  let p7q = 0;
  let p7double = 0;
  let p7triple = 0;
  const p7types = new Set();
  for (const { file, data } of raw.part7 ?? []) {
    (data ?? []).forEach((set, i) => {
      const where = `${file}[${i}]`;
      if (!set.id || !Array.isArray(set.docs) || set.docs.length < 1) return err(`${where}: docs가 필요합니다`);
      claimSetId(set.id, where);
      set.docs.forEach((d, j) => {
        if (!d.title || !d.body) err(`${where}.docs[${j}]: title과 body가 필요합니다`);
      });
      const n = Array.isArray(set.questions) ? set.questions.length : 0;
      if (set.setType === 'single') {
        if (n < 2 || n > 4) err(`${where}: 단일 지문 문제는 2~4개여야 합니다 (현재 ${n})`);
        p7single += 1;
      } else if (set.setType === 'multi') {
        if (set.docs.length < 2) err(`${where}: 복수 지문은 문서가 2개 이상이어야 합니다`);
        if (n !== 5) err(`${where}: 복수 지문 문제는 5개여야 합니다 (현재 ${n})`);
        p7multi += 1;
      } else err(`${where}: setType은 single 또는 multi여야 합니다`);
      (set.questions ?? []).forEach((q, j) => {
        checkQ(q, `${where}.questions[${j}]`, '7', 4, p7ids, { needQ: true });
        p7types.add(q?.type);
        p7q += 1;
        if (q?.type === '복수 지문 연계' && set.setType !== 'multi') err(`${where}.questions[${j}]: 복수 지문 연계 유형은 복수 지문 세트에만 쓸 수 있습니다`);
        if (q?.type === '문장 삽입') {
          const bodies = set.docs.map((d) => String(d.body));
          const marked = bodies.filter((b) => [1, 2, 3, 4].every((k) => b.split(`[${k}]`).length === 2));
          if (marked.length !== 1) err(`${where}.questions[${j}]: 문장 삽입 문제는 한 지문에 [1]~[4]가 각각 한 번씩 있어야 합니다`);
          if (!Array.isArray(q.c) || q.c.join(',') !== '[1],[2],[3],[4]') err(`${where}.questions[${j}]: 문장 삽입 보기는 [1]~[4]여야 합니다`);
          if (!/"[^"]{10,}"/.test(String(q.q))) err(`${where}.questions[${j}]: 문장 삽입 문제에는 따옴표로 묶은 삽입 문장이 필요합니다`);
        }
      });
      if (set.setType === 'multi' && (set.questions ?? []).filter((q) => q?.type === '복수 지문 연계').length < 2) {
        err(`${where}: 복수 지문 세트에는 복수 지문 연계 문제가 2개 이상 필요합니다`);
      }
      if (set.setType === 'multi' && set.docs.length === 2) p7double += 1;
      if (set.setType === 'multi' && set.docs.length >= 3) p7triple += 1;
      p7 += 1;
    });
  }
  counts.part7 = p7;
  counts.part7Single = p7single;
  counts.part7Multi = p7multi;
  counts.part7Questions = p7q;
  counts.part7Double = p7double;
  counts.part7Triple = p7triple;
  for (const t of P7_REQUIRED_TYPES) if (!p7types.has(t)) err(`Part 7 유형 ${t} 문제가 없습니다`);

  // listening
  const lcIds = new Set();
  const lc = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const p2q = new Set();
  const p1ctx = new Set();
  let lc3three = 0;
  const lcGraphic = { 3: 0, 4: 0 };
  const lcIntent = { 3: 0, 4: 0 };
  const lc4kinds = new Set();
  for (const { file, data } of raw.listening ?? []) {
    const part = /part(\d)/.exec(file)?.[1];
    if (!part) { err(`listening: 파일 이름에 파트 번호가 없습니다 ${file}`); continue; }
    (data ?? []).forEach((it, i) => {
      const where = `${file}[${i}]`;
      if (part === '1') {
        checkQ(it, where, '1', 4, lcIds, { listenNoQ: true });
        if (!it.context) err(`${where}: 사진 설명(context)이 필요합니다`);
        else if (p1ctx.has(it.context)) err(`${where}: 같은 사진 설명이 중복됩니다`);
        else p1ctx.add(it.context);
        lc[1] += 1;
      } else if (part === '2') {
        checkQ(it, where, '2', 3, lcIds, { listenNoQ: false });
        if (typeof it.q === 'string') {
          const key = it.q.trim().toLowerCase();
          if (p2q.has(key)) err(`${where}: 같은 Part 2 질문이 중복됩니다`);
          p2q.add(key);
        }
        lc[2] += 1;
      } else if (part === '3' || part === '4') {
        if (!it.id || !Array.isArray(it.questions) || it.questions.length !== 3) err(`${where}: 질문은 3개여야 합니다`);
        claimSetId(it.id, where);
        const script = it.script;
        if (part === '3' && (!Array.isArray(script) || script.length < 4 || script.some((l) => !l.speaker || !l.text))) {
          err(`${where}: Part 3 대본은 화자(speaker)와 text가 있는 줄 배열이어야 합니다`);
        }
        if (part === '4' && (typeof script !== 'string' || script.length < 200)) err(`${where}: Part 4 담화 대본이 너무 짧습니다`);
        if (!DIFFICULTIES.includes(it.difficulty)) err(`${where}: 세트 difficulty는 1, 2, 3 중 하나여야 합니다`);
        if (part === '3' && Array.isArray(script) && new Set(script.map((l) => l.speaker)).size >= 3) lc3three += 1;
        if (part === '4') {
          if (typeof it.type !== 'string' || !it.type) err(`${where}: Part 4 세트 type(담화 종류)이 필요합니다`);
          else lc4kinds.add(it.type);
        }
        const hasGraphicQ = (it.questions ?? []).some((q) => q?.type === GRAPHIC_TYPE);
        if (it.graphic !== undefined) {
          if (typeof it.graphic !== 'string' || it.graphic.split('\n').length < 3 || !it.graphic.includes('|')) err(`${where}: graphic은 '|'로 칸을 나눈 3줄 이상의 표 문자열이어야 합니다`);
          else lcGraphic[part] += 1;
        }
        if (hasGraphicQ && !it.graphic) err(`${where}: 시각 자료 문제가 있으면 세트에 graphic 표가 있어야 합니다`);
        if (it.graphic && !hasGraphicQ) err(`${where}: graphic 표가 있으면 시각 자료 문제가 하나 이상 필요합니다`);
        for (const q of it.questions ?? []) {
          if (q?.type === '의도 파악') lcIntent[part] += 1;
          if (q?.type === GRAPHIC_TYPE && !/graphic/i.test(String(q.q))) err(`${where}: 시각 자료 문제의 질문에 'Look at the graphic'이 들어가야 합니다`);
        }
        (it.questions ?? []).forEach((q, j) => checkQ(q, `${where}.questions[${j}]`, part, 4, lcIds, { needQ: true }));
        lc[Number(part)] += 1;
      } else err(`${where}: 알 수 없는 듣기 파트`);
    });
  }
  counts.lc1 = lc[1];
  counts.lc2 = lc[2];
  counts.lc3 = lc[3];
  counts.lc4 = lc[4];
  counts.lc3ThreeSpeaker = lc3three;
  counts.lc3Graphic = lcGraphic[3];
  counts.lc4Graphic = lcGraphic[4];
  counts.lc3Intent = lcIntent[3];
  counts.lc4Intent = lcIntent[4];
  counts.lc4Kinds = lc4kinds.size;
  if (lc3three < 8) err(`Part 3 3인 대화가 8세트 미만입니다 (현재 ${lc3three})`);
  if (lcGraphic[3] < 8) err(`Part 3 시각 자료 세트가 8개 미만입니다 (현재 ${lcGraphic[3]})`);
  if (lcGraphic[4] < 8) err(`Part 4 시각 자료 세트가 8개 미만입니다 (현재 ${lcGraphic[4]})`);
  if (lcIntent[3] < 5) err(`Part 3 의도 파악 문제가 5개 미만입니다 (현재 ${lcIntent[3]})`);
  if (lcIntent[4] < 3) err(`Part 4 의도 파악 문제가 3개 미만입니다 (현재 ${lcIntent[4]})`);
  if (lc4kinds.size < 6) err(`Part 4 담화 종류가 6가지 미만입니다 (현재 ${lc4kinds.size})`);

  counts.answerSpread = {};
  for (const [part, tallies] of Object.entries(answerTally)) {
    const total = tallies.reduce((x, y) => x + y, 0);
    counts.answerSpread[part] = tallies.join('/');
    if (total >= 20) {
      const share = Math.max(...tallies) / total;
      const limit = tallies.length === 3 ? 0.5 : 0.4;
      if (share > limit) err(`Part ${part}: 정답 위치가 한쪽에 몰려 있습니다 (${tallies.join('/')})`);
    }
  }
  for (const [key, min] of Object.entries(MIN_COUNTS)) {
    if ((counts[key] ?? 0) < min) err(`수량 부족: ${key} ${counts[key] ?? 0}개 (최소 ${min}개)`);
  }
  if (counts.part7Single < 30) err('Part 7 단일 지문이 30개 미만입니다');
  if (counts.part7Double < 5) err('Part 7 이중 지문이 5개 미만입니다');
  if (counts.part7Triple < 8) err('Part 7 삼중 지문이 8개 미만입니다');
  return { errors, counts };
}

const DIFFICULTIES = [1, 2, 3];

function checkQuestion(it, where, part, choiceCount, err, idSet, opts = {}) {
  if (!it || typeof it !== 'object') return err(`${where}: 객체가 아닙니다`);
  if (!it.id || typeof it.id !== 'string') err(`${where}: id가 없습니다`);
  else if (idSet.has(it.id)) err(`${where}: id 중복 ${it.id}`);
  else idSet.add(it.id);
  if (!it.type || typeof it.type !== 'string') err(`${where}: type(유형)이 없습니다`);
  if (!DIFFICULTIES.includes(it.difficulty)) err(`${where}: difficulty는 1, 2, 3 중 하나여야 합니다`);
  if (!Array.isArray(it.c) || it.c.length !== choiceCount) err(`${where}: 보기는 ${choiceCount}개여야 합니다`);
  else if (new Set(it.c.map((c) => String(c).trim())).size !== choiceCount) err(`${where}: 보기에 중복이 있습니다`);
  if (!Number.isInteger(it.a) || it.a < 0 || it.a >= choiceCount) err(`${where}: 정답 번호(a)가 범위를 벗어났습니다`);
  if (typeof it.ex !== 'string' || !HANGUL.test(it.ex) || it.ex.trim().length < 10) err(`${where}: 한국어 해설(ex)이 없거나 너무 짧습니다`);
  if (Array.isArray(it.c)) {
    it.c.forEach((c, k) => {
      if (typeof c !== 'string' || !c.trim()) err(`${where}: 보기 ${k + 1}이 비었습니다`);
      else {
        if (c !== c.trim()) err(`${where}: 보기 ${k + 1} 앞뒤에 공백이 있습니다`);
        if (/^\(?[A-D][.)]\s/.test(c)) err(`${where}: 보기 ${k + 1}에 A) 같은 기호가 이미 붙어 있습니다`);
      }
    });
    if (new Set(it.c.map((c) => String(c).trim().toLowerCase())).size !== it.c.length) err(`${where}: 대소문자만 다른 중복 보기가 있습니다`);
  }
  if (opts.needQ && (typeof it.q !== 'string' || it.q.trim().length < 8)) err(`${where}: 질문 문장(q)이 비었습니다`);
  if (part === '5' && (typeof it.q !== 'string' || !it.q.includes('______'))) err(`${where}: 빈칸(______)이 없습니다`);
  if (['1', '2'].includes(part) && (typeof it.c?.[0] !== 'string' || it.c.some((c) => !c || typeof c !== 'string'))) {
    err(`${where}: 듣기 보기 문장이 비었습니다`);
  }
  if (part === '2' && (typeof it.q !== 'string' || it.q.length < 5)) err(`${where}: Part 2 질문 문장(q)이 필요합니다`);
}

// ---------- normalization ----------

// 검증을 통과한 raw를 앱이 쓰는 형태로 바꾼다.
export function buildContent(raw) {
  const words = [];
  for (const { file, data } of raw.words ?? []) {
    const theme = themeOf(file);
    for (const [en, pos, ko, ex, level] of data) {
      words.push({ id: slugId(en, pos), en, pos, ko, ex, level, theme });
    }
  }
  // 같은 id가 생기면 첫 항목만 남긴다(검증에서 이미 막지만 방어적으로 처리).
  const seen = new Set();
  const uniqueWords = words.filter((w) => (seen.has(w.id) ? false : (seen.add(w.id), true)));

  const items = [];
  const groups = [];

  const pushItem = (it, base) => {
    const item = {
      id: it.id,
      n: it.n ?? null,
      part: base.part,
      section: ['1', '2', '3', '4'].includes(base.part) ? 'LC' : 'RC',
      type: it.type,
      difficulty: it.difficulty,
      q: it.q ?? '',
      c: it.c,
      a: it.a,
      ex: it.ex,
      context: base.context ?? null,
      groupId: base.groupId ?? null,
      listen: base.listen ?? null,
      transcript: base.transcript ?? null,
      hideChoices: Boolean(base.hideChoices),
    };
    items.push(item);
    return item;
  };

  for (const { data } of raw.part5 ?? []) {
    for (const it of data) pushItem(it, { part: '5' });
  }

  for (const { data } of raw.part6 ?? []) {
    for (const set of data) {
      const gid = set.id;
      groups.push({ id: gid, part: '6', title: set.title, docType: set.docType, context: set.passage, itemIds: [] });
      for (const q of set.questions) {
        const item = pushItem(q, { part: '6', context: set.passage, groupId: gid });
        groups[groups.length - 1].itemIds.push(item.id);
      }
    }
  }

  for (const { data } of raw.part7 ?? []) {
    for (const set of data) {
      const gid = set.id;
      const context = set.docs.map((d) => `【${d.title}】\n${d.body}`).join('\n\n');
      groups.push({ id: gid, part: '7', setType: set.setType, docCount: set.docs.length, title: set.title, context, itemIds: [] });
      for (const q of set.questions) {
        const item = pushItem(q, { part: '7', context, groupId: gid });
        groups[groups.length - 1].itemIds.push(item.id);
      }
    }
  }

  for (const { file, data } of raw.listening ?? []) {
    const part = /part(\d)/.exec(file)?.[1];
    for (const it of data) {
      if (part === '1') {
        pushItem(it, { part: '1', context: it.context, listen: it.c, transcript: it.c.map((c, i) => `${'ABCD'[i]}. ${c}`).join('\n'), hideChoices: true });
      } else if (part === '2') {
        const listen = [it.q, ...it.c];
        pushItem(it, { part: '2', listen, transcript: listen.join('\n'), hideChoices: true });
      } else if (part === '3') {
        const gid = it.id;
        const listen = it.script.map((l) => l.text);
        const transcript = it.script.map((l) => `${l.speaker}: ${l.text}`).join('\n');
        groups.push({ id: gid, part: '3', script: it.script, listen, transcript, graphic: it.graphic ?? null, difficulty: it.difficulty, itemIds: [] });
        for (const q of it.questions) {
          const item = pushItem(q, { part: '3', groupId: gid, listen, transcript, context: it.graphic ?? null });
          groups[groups.length - 1].itemIds.push(item.id);
        }
      } else if (part === '4') {
        const gid = it.id;
        groups.push({ id: gid, part: '4', talk: it.type, script: it.script, listen: [it.script], transcript: it.script, graphic: it.graphic ?? null, difficulty: it.difficulty, itemIds: [] });
        for (const q of it.questions) {
          const item = pushItem(q, { part: '4', groupId: gid, listen: [it.script], transcript: it.script, context: it.graphic ?? null });
          groups[groups.length - 1].itemIds.push(item.id);
        }
      }
    }
  }

  return { words: uniqueWords, items, groups, itemById: Object.fromEntries(items.map((i) => [i.id, i])) };
}
