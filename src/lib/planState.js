// 저장된 설정으로부터 현재 학습 계획을 만든다. 설정이 없으면 null.

import { buildPlan } from './plan.js';
import { WORDS } from '../data/index.js';

export function currentPlan(settings, today) {
  if (!settings.examDate) return null;
  return buildPlan({
    examDate: settings.examDate,
    dailyHours: settings.dailyHours,
    startDate: settings.startDate || today,
    wordCount: WORDS.length,
  });
}

export function allPlanDays(plan) {
  return plan?.ok ? plan.weeks.flatMap((w) => w.days) : [];
}
