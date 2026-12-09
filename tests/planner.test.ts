import { describe, expect, it } from 'vitest';
import { generatePlan, rescheduleOverdue, type PlannerInput } from '@/lib/planner';
import { detectWeakTopics, mockRecommendations } from '@/lib/analytics';
import { addDays } from '@/lib/dates';

const subjects = [
  { id: 's1', name: 'Maths', exam_weight: 8, sort_order: 1 },
  { id: 's2', name: 'OS', exam_weight: 9, sort_order: 2 },
  { id: 's3', name: 'DBMS', exam_weight: 8, sort_order: 3 },
];
const topics = [
  { id: 't1', subject_id: 's1', name: 'Linear Algebra', est_hours: 4, sort_order: 1 },
  { id: 't2', subject_id: 's1', name: 'Probability', est_hours: 5, sort_order: 2 },
  { id: 't3', subject_id: 's2', name: 'Scheduling', est_hours: 4, sort_order: 1 },
  { id: 't4', subject_id: 's2', name: 'Deadlocks', est_hours: 4, sort_order: 2 },
  { id: 't5', subject_id: 's3', name: 'Normalisation', est_hours: 4, sort_order: 1 },
];
const base: PlannerInput = {
  startDate: '2026-12-10', totalDays: 60, dailyHours: 4, holidays: [], prepLevel: 'intermediate',
  subjects, topics, completedSubjectIds: [], weakSubjectIds: [],
};

const minutesByDate = (tasks: { scheduled_date: string; est_minutes: number }[]) => {
  const m = new Map<string, number>();
  tasks.forEach((t) => m.set(t.scheduled_date, (m.get(t.scheduled_date) ?? 0) + t.est_minutes));
  return m;
};

describe('generatePlan', () => {
  it('covers every topic with learn and PYQ tasks and never exceeds daily capacity', () => {
    const r = generatePlan(base);
    expect(r.unscheduledTopics).toEqual([]);
    for (const t of topics) {
      expect(r.tasks.some((x) => x.topic_id === t.id && x.kind === 'learn')).toBe(true);
      expect(r.tasks.some((x) => x.topic_id === t.id && x.kind === 'pyq')).toBe(true);
    }
    for (const [, min] of minutesByDate(r.tasks)) expect(min).toBeLessThanOrEqual(r.dailyMinutes);
    expect(new Set(r.tasks.map((t) => t.scheduled_date)).size).toBe(60);
  });

  it('schedules a weekly mock every 7 study days', () => {
    const r = generatePlan(base);
    const mocks = r.tasks.filter((t) => t.kind === 'mock');
    expect(mocks.length).toBeGreaterThanOrEqual(8);
    expect(mocks[0].day_number).toBe(7);
  });

  it('skips holidays and keeps day numbers on the calendar', () => {
    const hol = [addDays(base.startDate, 2), addDays(base.startDate, 3)];
    const r = generatePlan({ ...base, holidays: hol });
    expect(r.studyDays).toBe(58);
    expect(r.tasks.some((t) => hol.includes(t.scheduled_date))).toBe(false);
    expect(r.tasks.some((t) => t.day_number === 3)).toBe(false);
  });

  it('personalises workload: fewer hours / beginner / weak subjects take longer', () => {
    const lastLearnDay = (p: PlannerInput) => Math.max(...generatePlan(p).tasks.filter((t) => t.kind === 'learn').map((t) => t.day_number));
    expect(lastLearnDay({ ...base, dailyHours: 2 })).toBeGreaterThan(lastLearnDay(base));
    expect(lastLearnDay({ ...base, prepLevel: 'beginner' })).toBeGreaterThan(lastLearnDay({ ...base, prepLevel: 'advanced' }));
    const weakFirst = generatePlan({ ...base, weakSubjectIds: ['s3'] }).tasks.find((t) => t.kind === 'learn');
    expect(weakFirst?.subject_id).toBe('s3');
  });

  it('turns completed subjects into revision only, and reports topics that do not fit', () => {
    const r = generatePlan({ ...base, completedSubjectIds: ['s1'] });
    expect(r.tasks.some((t) => t.subject_id === 's1' && t.kind === 'learn')).toBe(false);
    expect(r.tasks.some((t) => t.subject_id === 's1' && t.kind === 'revision')).toBe(true);

    const tight = generatePlan({ ...base, totalDays: 7, dailyHours: 1 });
    expect(tight.unscheduledTopics.length).toBeGreaterThan(0);
  });
});

describe('rescheduleOverdue', () => {
  it('moves overdue tasks to today onward without overloading, skipping holidays', () => {
    const today = '2026-12-12';
    const tasks = [
      { id: 'a', scheduled_date: '2026-12-10', est_minutes: 120, status: 'pending', day_number: 1 },
      { id: 'b', scheduled_date: '2026-12-11', est_minutes: 120, status: 'missed', day_number: 2 },
      { id: 'c', scheduled_date: '2026-12-11', est_minutes: 60, status: 'done', day_number: 2 },
      { id: 'd', scheduled_date: '2026-12-12', est_minutes: 200, status: 'pending', day_number: 3 },
    ];
    const ch = rescheduleOverdue(tasks, { today, dailyMinutes: 240, holidays: ['2026-12-13'], planStart: '2026-12-10' });
    expect(ch.map((c) => c.id)).toEqual(['a', 'b']);
    expect(ch.every((c) => c.scheduled_date >= today && c.scheduled_date !== '2026-12-13')).toBe(true);
    expect(ch[0].scheduled_date).toBe('2026-12-14'); // today has 200 min already
    expect(ch[0].rescheduled_from).toBe('2026-12-10');
    expect(ch[0].day_number).toBe(5);
  });
});

describe('weakness detection', () => {
  it('flags topics below the student average and ignores thin data', () => {
    const stats = [
      { topic_id: 'tA', subject_id: 's2', attempted: 20, correct: 17, accuracy: 85, avg_time: 60 },
      { topic_id: 'tB', subject_id: 's2', attempted: 12, correct: 5, accuracy: 41.7, avg_time: 90 },
      { topic_id: 'tC', subject_id: 's2', attempted: 2, correct: 0, accuracy: 0, avg_time: 30 },
    ];
    const weak = detectWeakTopics(stats, { topics: new Map([['tB', 'Deadlocks']]), subjects: new Map([['s2', 'OS']]) }, new Map([['tB', "Banker's algorithm"]]));
    expect(weak).toHaveLength(1);
    expect(weak[0].topicName).toBe('Deadlocks');
    expect(weak[0].recommendation).toContain("Banker's algorithm");
    expect(weak[0].recommendation).toMatch(/below your overall average/);
  });

  it('builds mock recommendations', () => {
    const recs = mockRecommendations([{ subject: 'OS', correct: 1, incorrect: 3, unattempted: 0, marks: -1, max: 8 }], 2);
    expect(recs.join(' ')).toMatch(/OS/);
    expect(recs.join(' ')).toMatch(/negative marking/);
  });
});
