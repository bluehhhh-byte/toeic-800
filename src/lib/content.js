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
export const MIN_COUNTS = { words: 1500, part5: 300, part6: 30, part7: 20, lc1: 20, lc2: 25, lc3: 13, lc4: 10 };

const HANGUL = /[가-힣]/;
const wordKey = (en, pos) => `${en.trim().toLowerCase()}|${pos}`;
export const slugId = (en, pos) => `w:${en.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}:${pos}`;

function themeOf(file) {
  const m = /^([a-z]+)-\d+\.json$/.exec(file);
  return m ? m[1] : null;
}

// ---------- validation ----------

export function validateContent(raw) {
  const errors = [];
  const counts = {};
  const err = (msg) => errors.push(msg);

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
      if (![1, 2, 3].includes(level)) err(`${where}: 레벨은 1, 2, 3 중 하나여야 합니다 (${en})`);
      const key = wordKey(en, pos);
      if (wordKeys.has(key)) err(`${where}: 중복 단어 ${en} (${pos})`);
      wordKeys.add(key);
      wordCount += 1;
    });
  }
  counts.words = wordCount;

  // part 5
  const p5ids = new Set();
  let p5 = 0;
  for (const { file, data } of raw.part5 ?? []) {
    (data ?? []).forEach((it, i) => {
      checkQuestion(it, `${file}[${i}]`, '5', 4, err, p5ids);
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
      if (!Array.isArray(set.questions) || set.questions.length !== 4) return err(`${where}: 빈칸 문제는 4개여야 합니다`);
      const ns = new Set(set.questions.map((q) => q.n));
      for (const n of ns) if (!set.passage.includes(`[${n}]`)) err(`${where}: 지문에 빈칸 [${n}] 표시가 없습니다`);
      set.questions.forEach((q, j) => {
        checkQuestion(q, `${where}.questions[${j}]`, '6', 4, err, p6ids);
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
  for (const { file, data } of raw.part7 ?? []) {
    (data ?? []).forEach((set, i) => {
      const where = `${file}[${i}]`;
      if (!set.id || !Array.isArray(set.docs) || set.docs.length < 1) return err(`${where}: docs가 필요합니다`);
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
      (set.questions ?? []).forEach((q, j) => checkQuestion(q, `${where}.questions[${j}]`, '7', 4, err, p7ids));
      p7 += 1;
    });
  }
  counts.part7 = p7;
  counts.part7Single = p7single;
  counts.part7Multi = p7multi;

  // listening
  const lcIds = new Set();
  const lc = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const { file, data } of raw.listening ?? []) {
    const part = /part(\d)/.exec(file)?.[1];
    if (!part) { err(`listening: 파일 이름에 파트 번호가 없습니다 ${file}`); continue; }
    (data ?? []).forEach((it, i) => {
      const where = `${file}[${i}]`;
      if (part === '1') {
        checkQuestion(it, where, '1', 4, err, lcIds, { listenNoQ: true });
        if (!it.context) err(`${where}: 사진 설명(context)이 필요합니다`);
        lc[1] += 1;
      } else if (part === '2') {
        checkQuestion(it, where, '2', 3, err, lcIds, { listenNoQ: false });
        lc[2] += 1;
      } else if (part === '3' || part === '4') {
        if (!it.id || !Array.isArray(it.questions) || it.questions.length !== 3) err(`${where}: 질문은 3개여야 합니다`);
        const script = it.script;
        if (part === '3' && (!Array.isArray(script) || script.length < 4 || script.some((l) => !l.speaker || !l.text))) {
          err(`${where}: Part 3 대본은 화자(speaker)와 text가 있는 줄 배열이어야 합니다`);
        }
        if (part === '4' && (typeof script !== 'string' || script.length < 200)) err(`${where}: Part 4 담화 대본이 너무 짧습니다`);
        (it.questions ?? []).forEach((q, j) => checkQuestion(q, `${where}.questions[${j}]`, part, 4, err, lcIds));
        lc[Number(part)] += 1;
      } else err(`${where}: 알 수 없는 듣기 파트`);
    });
  }
  counts.lc1 = lc[1];
  counts.lc2 = lc[2];
  counts.lc3 = lc[3];
  counts.lc4 = lc[4];

  for (const [key, min] of Object.entries(MIN_COUNTS)) {
    if ((counts[key] ?? 0) < min) err(`수량 부족: ${key} ${counts[key] ?? 0}개 (최소 ${min}개)`);
  }
  if (counts.part7Single < 15) err('Part 7 단일 지문이 15개 미만입니다');
  if (counts.part7Multi < 5) err('Part 7 복수 지문이 5개 미만입니다');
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
  if (typeof it.ex !== 'string' || !HANGUL.test(it.ex)) err(`${where}: 한국어 해설(ex)이 없습니다`);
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
      groups.push({ id: gid, part: '7', setType: set.setType, title: set.title, context, itemIds: [] });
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
        groups.push({ id: gid, part: '3', script: it.script, listen, transcript, itemIds: [] });
        for (const q of it.questions) {
          const item = pushItem(q, { part: '3', groupId: gid, listen, transcript });
          groups[groups.length - 1].itemIds.push(item.id);
        }
      } else if (part === '4') {
        const gid = it.id;
        groups.push({ id: gid, part: '4', script: it.script, listen: [it.script], transcript: it.script, itemIds: [] });
        for (const q of it.questions) {
          const item = pushItem(q, { part: '4', groupId: gid, listen: [it.script], transcript: it.script });
          groups[groups.length - 1].itemIds.push(item.id);
        }
      }
    }
  }

  return { words: uniqueWords, items, groups, itemById: Object.fromEntries(items.map((i) => [i.id, i])) };
}
