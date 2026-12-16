import { useState } from 'react';
import { saveSettings, setTaskDone } from '../lib/actions.js';
import { diffDays } from '../lib/dates.js';
import { currentPlan } from '../lib/planState.js';
import { PHASES, completionOf } from '../lib/plan.js';
import { WORDS } from '../data/words.js';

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
    update((s) => saveSettings(s, {
      examDate,
      dailyHours: Number(hours),
      startDate: today,
    }));
    setEditing(false);
  }

  const toggle = (date, taskId, on) => update((s) => setTaskDone(s, date, taskId, on));

  return (
    <section>
      <h2>학습 계획</h2>
      <p className="muted">시험 날짜와 하루 공부 시간을 알려 주면, 주 단위 계획과 매일의 할 일을 만들어 드립니다.</p>

      {editing ? (
        <form className="card form" onSubmit={submit}>
          <label>
            시험 날짜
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
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button type="submit" className="primary">계획 만들기</button>
            {settings.examDate && (
              <button type="button" onClick={() => setEditing(false)}>취소</button>
            )}
          </div>
        </form>
      ) : (
        <div className="card">
          <div className="row between wrap">
            <div>
              <strong>시험일 {settings.examDate}</strong>
              <span className="muted"> · 하루 {settings.dailyHours}시간 · 계획 {plan?.ok ? plan.totalDays : 0}일</span>
            </div>
            <button onClick={() => setEditing(true)}>시험일·시간 변경</button>
          </div>
          {plan?.ok && (
            <p className="muted">
              하루 신규 단어 목표 {plan.newWords}개 (전체 {WORDS.length}개). 작업을 체크하면 기록됩니다.
            </p>
          )}
        </div>
      )}

      {plan && !plan.ok && <p className="error">{plan.error}</p>}

      {plan?.ok && (
        <>
          <div className="card">
            <h3>단계별 목표</h3>
            <ol>
              {PHASES.map((p) => (
                <li key={p.key}>
                  <strong>{p.title}</strong> — {p.goal}
                </li>
              ))}
            </ol>
          </div>

          {plan.weeks.map((week) => (
            <details key={week.week} className="week" open={week.days.some((d) => d.date === today) || week.week === 1}>
              <summary>
                <strong>{week.week}주차</strong> · {week.phaseTitle}
                <span className="muted"> — {week.goal}</span>
              </summary>
              <div className="days">
                {week.days.map((day) => {
                  const r = completionOf(day, state.done);
                  const isToday = day.date === today;
                  return (
                    <div key={day.date} className={isToday ? 'day today' : 'day'}>
                      <div className="row between">
                        <strong>
                          Day {day.dayIndex} · {day.date}
                          {isToday && ' (오늘)'}
                        </strong>
                        <span className="muted">{r.count}/{r.total}</span>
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
