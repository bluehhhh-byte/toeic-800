// 연습 문제 선택과 모의고사 구성, 점수 계산을 담당하는 순수 함수 모음.

export const GROUP_PARTS = ['3', '4', '6', '7'];

export const MOCK_SPECS = {
  short: {
    label: '단축형 48문항 (약 30분)',
    minutes: 30,
    parts: [
      ['1', { items: 4 }],
      ['2', { items: 8 }],
      ['3', { sets: 2 }],
      ['4', { sets: 2 }],
      ['5', { items: 12 }],
      ['6', { sets: 1 }],
      ['7s', { items: 3 }],
      ['7m', { sets: 1 }],
    ],
  },
  full: {
    label: '전체형 200문항 (120분)',
    minutes: 120,
    parts: [
      ['1', { items: 6 }],
      ['2', { items: 25 }],
      ['3', { sets: 13 }],
      ['4', { sets: 10 }],
      ['5', { items: 30 }],
      ['6', { sets: 4 }],
      ['7s', { items: 29 }],
      ['7m', { sets: 5, docs: { 2: 2, 3: 3 } }],
    ],
  },
};

export function shuffle(list, rand = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// 문항별 풀이 이력: { [qid]: { last: 마지막 푼 날짜, wrong: 틀린 적 있고 아직 못 푼지 } }.
// quizLog는 날짜순으로 쌓이므로 마지막 기록이 현재 상태다.
export function buildSeen(quizLog = [], notebook = {}) {
  const seen = {};
  for (const r of quizLog) {
    const row = (seen[r.qid] ??= { last: r.date, wrong: false });
    if (r.date > row.last) row.last = r.date;
  }
  for (const [qid, info] of Object.entries(notebook)) {
    if (!info.solved) (seen[qid] ??= { last: info.lastDate ?? '', wrong: true }).wrong = true;
  }
  return seen;
}

// 안 푼 문제 → 틀리고 못 푼 문제 → 오래전에 푼 문제 순으로 정렬한다. 같은 순위 안에서는 섞는다.
// ids: 이 후보를 이루는 문항 id들(세트면 여러 개). 세트는 가장 앞선 순위의 문항을 따라간다.
export function orderByNovelty(list, idsOf, seen, rand = Math.random) {
  const rank = (entry) => {
    let best = [3, ''];
    for (const id of idsOf(entry)) {
      const s = seen?.[id];
      const r = !s ? [0, ''] : s.wrong ? [1, s.last ?? ''] : [2, s.last ?? ''];
      if (r[0] < best[0] || (r[0] === best[0] && r[1] < best[1])) best = r;
    }
    return best;
  };
  return shuffle(list, rand)
    .map((entry) => ({ entry, r: rank(entry) }))
    .sort((a, b) => a.r[0] - b.r[0] || (a.r[1] < b.r[1] ? -1 : a.r[1] > b.r[1] ? 1 : 0))
    .map((x) => x.entry);
}

const matchesPool = (i, { part, type, difficulty }) =>
  i.part === part &&
  (!type || type === 'all' || i.type === type) &&
  (!difficulty || difficulty === 'all' || i.difficulty === Number(difficulty));

// 연습용 선택. 지문형 파트(3,4,6,7)는 세트 단위로, 나머지는 문항 단위로 고른다.
// seen(buildSeen 결과)이 있으면 안 푼 문제부터 고른다.
export function pickPractice({ items, groups, itemById, part, type = 'all', difficulty = 'all', setType = 'all', count, rand = Math.random, seen = null }) {
  if (!GROUP_PARTS.includes(part)) {
    const pool = items.filter((i) => matchesPool(i, { part, type, difficulty }));
    return orderByNovelty(pool, (i) => [i.id], seen, rand).slice(0, count);
  }
  const pool = groups.filter((g) => g.part === part && (setType === 'all' || g.setType === setType));
  return orderByNovelty(pool, (g) => g.itemIds, seen, rand)
    .slice(0, count)
    .flatMap((g) => g.itemIds.map((id) => itemById[id]));
}

// 주어진 문항 수에 정확히 맞도록 세트를 고른다(Part 7 단일 지문 29문항 등).
// 세트 수가 적으므로 백트래킹으로 합이 target이 되는 조합을 찾는다.
function pickExactSets(groups, target, rand, seen = null) {
  const order = orderByNovelty(groups, (g) => g.itemIds, seen, rand);
  const chosen = [];
  const dfs = (i, remaining) => {
    if (remaining === 0) return true;
    if (i >= order.length) return false;
    const size = order[i].itemIds.length;
    if (size <= remaining) {
      chosen.push(order[i]);
      if (dfs(i + 1, remaining - size)) return true;
      chosen.pop();
    }
    return dfs(i + 1, remaining);
  };
  if (!dfs(0, target)) throw new Error(`세트를 조합해 ${target}문항을 채울 수 없습니다`);
  return chosen;
}

// 모의고사 구성. 실제 시험 순서(1→7)를 따르고, 7은 단일 지문 다음에 복수 지문을 둔다.
export function buildMock({ mode, items, groups, itemById, rand = Math.random, seen = null }) {
  const spec = MOCK_SPECS[mode];
  if (!spec) throw new Error(`알 수 없는 모의고사 형식: ${mode}`);
  const ordered = [];
  for (const [key, need] of spec.parts) {
    const part = key[0];
    const setType = key === '7s' ? 'single' : key === '7m' ? 'multi' : 'all';
    if (need.items !== undefined && GROUP_PARTS.includes(part)) {
      const sets = pickExactSets(groups.filter((g) => g.part === part && (setType === 'all' || g.setType === setType)), need.items, rand, seen);
      ordered.push(...sets.flatMap((g) => g.itemIds.map((id) => itemById[id])));
    } else if (need.items !== undefined) {
      ordered.push(...pickPractice({ items, groups, itemById, part, count: need.items, rand, seen }));
    } else if (need.docs) {
      // 복수 지문: 실제 시험처럼 이중 지문 2세트와 삼중 지문 3세트를 고른다(문서 수별로 따로 뽑는다).
      const pool = groups.filter((g) => g.part === part && g.setType === setType);
      for (const [docCount, sets] of Object.entries(need.docs)) {
        const ofKind = pool.filter((g) => g.docCount === Number(docCount));
        const picked = orderByNovelty(ofKind, (g) => g.itemIds, seen, rand).slice(0, sets);
        if (picked.length < sets) throw new Error(`문서 ${docCount}개짜리 복수 지문 세트가 ${sets}개 필요하지만 ${picked.length}개뿐입니다`);
        ordered.push(...picked.flatMap((g) => g.itemIds.map((id) => itemById[id])));
      }
    } else {
      ordered.push(...pickPractice({ items, groups, itemById, part, setType, count: need.sets, rand, seen }));
    }
  }
  return { spec, items: ordered };
}

// 파트별 정답 수. answers: { [itemId]: 선택한 보기 번호 }
export function scoreByPart(items, answers) {
  const byPart = {};
  for (const it of items) {
    const row = (byPart[it.part] ??= { total: 0, correct: 0 });
    row.total += 1;
    if (answers[it.id] === it.a) row.correct += 1;
  }
  return byPart;
}

// 참고용 환산 점수. 공식 환산표가 아니며 듣기·독해 각 495점에 정답 비율을 곱한 선형 근사다.
export function approximateScore(byPart) {
  const sum = (parts) => parts.reduce((acc, p) => {
    const r = byPart[p] ?? { total: 0, correct: 0 };
    return { total: acc.total + r.total, correct: acc.correct + r.correct };
  }, { total: 0, correct: 0 });
  const lc = sum(['1', '2', '3', '4']);
  const rc = sum(['5', '6', '7']);
  const scale = (r) => (r.total ? Math.round((r.correct / r.total) * 495) : 0);
  return { listening: scale(lc), reading: scale(rc), total: scale(lc) + scale(rc) };
}
