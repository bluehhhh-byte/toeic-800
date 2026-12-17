import { isTaskDone, taskProgress, taskLabel, TASK_DEST } from '../lib/plan.js';

// 하루 과제 한 줄: 체크박스(푼 문제 수로 자동 완료) + 진행 상황 + 바로가기.
// onGo가 없으면(계획 화면의 지난·미래 날짜) 바로가기 버튼은 그리지 않는다.
export default function TaskRow({ task, state, date, onToggle, onGo }) {
  const done = isTaskDone(task, state, date);
  const progress = taskProgress(task, state, date);
  const autoDone = Boolean(progress) && progress.count >= progress.target;
  const showCount = progress && progress.target > 1;
  const label = taskLabel(task, state, date);
  return (
    <li className="task-row">
      <label>
        <input
          type="checkbox"
          checked={done}
          disabled={autoDone}
          onChange={(e) => onToggle?.(task.id, e.target.checked)}
        />
        <span className={done ? 'done' : ''}>
          {label}
          {showCount && <span className="muted tabular"> ({Math.min(progress.count, progress.target)}/{progress.target})</span>}
        </span>
      </label>
      {onGo && !done && TASK_DEST[task.id] && (
        <button type="button" className="chip-btn" onClick={() => onGo(TASK_DEST[task.id])} aria-label={`${label} 시작하기`}>
          시작
        </button>
      )}
    </li>
  );
}
