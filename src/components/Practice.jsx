import { useMemo, useState } from 'react';
import { ITEMS, GROUPS, ITEM_BY_ID } from '../data/index.js';
import { PART_LABEL } from '../lib/content.js';
import { pickPractice, buildSeen, GROUP_PARTS } from '../lib/select.js';
import QuizRunner from './QuizRunner.jsx';

const DIFFS = [
  ['all', '전체'],
  ['1', '쉬움'],
  ['2', '보통'],
  ['3', '어려움'],
];

// 파트를 골라 연습한다. parts 예: ['5','6','7'] 또는 ['1','2','3','4'].
export default function Practice({ parts, state, update, today, title, intro, onNext }) {
  const [part, setPart] = useState(parts[0]);
  const [type, setTypeFilter] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [setType, setSetType] = useState('all');
  const [count, setCount] = useState(null);
  const [session, setSession] = useState(null);

  const isGroup = GROUP_PARTS.includes(part);
  const types = useMemo(() => [...new Set(ITEMS.filter((i) => i.part === part).map((i) => i.type))], [part]);
  const available = isGroup
    ? GROUPS.filter((g) => g.part === part && (part !== '7' || setType === 'all' || g.setType === setType)).length
    : ITEMS.filter((i) => i.part === part && (type === 'all' || i.type === type) && (difficulty === 'all' || i.difficulty === Number(difficulty))).length;
  const countOptions = isGroup ? [1, 2, 3, 5] : [5, 10, 20];
  const effectiveCount = count ?? countOptions[1];

  function start() {
    const items = pickPractice({ items: ITEMS, groups: GROUPS, itemById: ITEM_BY_ID, part, type, difficulty, setType, count: effectiveCount, seen: buildSeen(state.quizLog, state.notebook) });
    setSession({ key: Date.now(), items });
  }

  return (
    <section>
      {/* 풀이 중에는 제목·안내를 숨겨 휴대폰 첫 화면에 지문과 질문, 보기가 들어오게 한다. */}
      {!session && (
        <>
          <h2>{title}</h2>
          <p className="muted">{intro}</p>
        </>
      )}

      {!session && (
        <div className="card form">
          <label>
            파트
            <select value={part} onChange={(e) => { setPart(e.target.value); setTypeFilter('all'); setCount(null); }}>
              {parts.map((p) => (
                <option key={p} value={p}>
                  {PART_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
          {part === '7' && (
            <label>
              지문 종류
              <select value={setType} onChange={(e) => setSetType(e.target.value)}>
                <option value="all">전체</option>
                <option value="single">단일 지문</option>
                <option value="multi">복수 지문</option>
              </select>
            </label>
          )}
          {!isGroup && (
            <>
              <label>
                유형
                <select value={type} onChange={(e) => setTypeFilter(e.target.value)}>
                  <option value="all">전체</option>
                  {types.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                난이도
                <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  {DIFFS.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label>
            {isGroup ? '지문(세트) 수' : '문제 수'}
            <select value={effectiveCount} onChange={(e) => setCount(Number(e.target.value))}>
              {countOptions.map((c) => (
                <option key={c} value={c}>
                  {c}{isGroup ? '세트' : '문제'}
                </option>
              ))}
            </select>
          </label>
          <p className="muted">
            조건에 맞는 {isGroup ? '세트' : '문제'} {available}개가 있습니다. 안 푼 문제부터 나오고, 지문형 파트는 세트 단위로 나옵니다.
          </p>
          <div>
            <button className="primary" onClick={start} disabled={available === 0}>
              시작
            </button>
          </div>
        </div>
      )}

      {session && (
        <QuizRunner
          key={session.key}
          items={session.items}
          today={today}
          update={update}
          settings={state.settings}
          onNext={onNext}
          onExit={() => setSession(null)}
        />
      )}
    </section>
  );
}
