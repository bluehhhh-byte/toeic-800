import { useState } from 'react';
import { saveSettings, setTaskDone } from '../lib/actions.js';
import { diffDays } from '../lib/dates.js';
import { currentPlan } from '../lib/planState.js';
import { PHASES, completionOf } from '../lib/plan.js';
import { haptic } from '../lib/haptics.js';
import { WORDS } from '../data/index.js';

const HOUR_OPTIONS = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6];

export default function PlanView({ state, update, today }) {
  const { settings } = state;
  const [editing, setEditing] = useState(!settings.examDate);
  const [examDate, setExamDate] = useState(settings.examDate || '');
  const [hours, setHours] = useState(settings.dailyHours || 1);
  const [error, setError] = useState('');

  const plan = currentPlan(settings, today);

  function submit(e) {
    e.preventDefault();
    if (!examDate) {
      setError('시험 날짜를 선택해 주세요.');
      return;
    }
    if (diffDays(today, examDate) < 1) {
      setError('시험 날짜는 내일 이후로 정해 주세요.');
      return;
    }
    setError('');
    haptic('good');
    update((s) =>
      saveSettings(s, {
        examDate,
        dailyHours: Number(hours),
        startDate: today,
      }),
    );
    setEditing(false);
  }

  const toggle = (date, taskId, on) => {
    haptic(on ? 'good' : 'tap');
    update((s) => setTaskDone(s, date, taskId, on));
  };

  return (
    <section>
      <h2>학습 계획</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        시험일과 하루 공부 시간을 정하면 주 단위 로드맵과 매일의 미션이 만들어져요.
      </p>

      {editing ? (
        <form className="card form" onSubmit={submit}>
          <label>
            목표 시험 날짜
            <input type="date" value={examDate} min={today} onChange={(e) => setExamDate(e.target.value)} required />
          </label>
          <label>
            하루 공부 시간
            <select value={hours} onChange={(e) => setHours(e.target.value)}>
              {HOUR_OPTIONS.map((h) => (
                <option key={h} value={h}>
                  {h}시간
                </option>
              ))}
            </select>
          </label>
          {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
          <div className="row">
            <button type="submit" className="primary full">
              맞춤 계획 만들기
            </button>
            {settings.examDate && (
              <button type="button" onClick={() => setEditing(false)}>
                취소
              </button>
            )}
          </div>
        </form>
      ) : (
        <div className="card">
          <div className="row between wrap">
            <strong>시험일 {settings.examDate}</strong>
            <button type="button" className="chip-btn" onClick={() => setEditing(true)}>
              일정 변경
            </button>
          </div>
          <div className="chip-row">
            <span className="chip brand">하루 {settings.dailyHours}시간</span>
            <span className="chip">총 {plan?.ok ? plan.totalDays : 0}일 계획</span>
            {plan?.ok && (
              <span className="chip ok">하루 새 단어 {plan.newWords}개 (전체 {WORDS.length})</span>
            )}
          </div>
        </div>
      )}

      {plan && !plan.ok && <p className="error">{plan.error}</p>}

      {plan?.ok && (
        <>
          <div className="card">
            <h3>3단계 800점 로드맵</h3>
            <ol className="phase-list">
              {PHASES.map((p, idx) => (
                <li key={p.key} className="phase-step">
                  <span className="phase-num">{idx + 1}</span>
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.92rem' }}>{p.title}</strong>
                    <span className="muted">{p.goal}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {plan.weeks.map((week) => (
            <details
              key={week.week}
              className="week"
              open={week.days.some((d) => d.date === today) || week.week === 1}
            >
              <summary>
                <span>
                  {week.week}주차 · {week.phaseTitle}
                </span>
              </summary>
              <p className="muted" style={{ margin: '6px 0 0' }}>{week.goal}</p>
              <div className="days">
                {week.days.map((day) => {
                  const r = completionOf(day, state.done);
                  const isToday = day.date === today;
                  const pct = r.total ? Math.round((r.count / r.total) * 100) : 0;
                  return (
                    <div key={day.date} className={isToday ? 'day today' : 'day'}>
                      <div className="row between" style={{ marginBottom: 6 }}>
                        <strong>
                          Day {day.dayIndex} · {day.date}
                        </strong>
                        <span className={isToday ? 'badge ok' : 'badge neutral'}>
                          {isToday ? `오늘 ${r.count}/${r.total}` : `${r.count}/${r.total}`}
                        </span>
                      </div>
                      <div className="bar" style={{ height: 10, marginBottom: 10 }}>
                        <div className="bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <ul className="checklist">
                        {day.tasks.map((t) => {
                          const checked = (state.done[day.date] ?? []).includes(t.id);
                          return (
                            <li key={t.id}>
                              <label>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => toggle(day.date, t.id, e.target.checked)}
                                />
                                <span className={checked ? 'done' : ''}>{t.label}</span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </details>
          ))}
        </>
      )}
    </section>
  );
}
