// Personalised study-plan generator. Pure functions: no DB access, fully unit-tested.
import { addDays, diffDays } from '@/lib/dates';
import type { PrepLevel, TaskKind } from '@/lib/types';

export interface PlannerSubject { id: string; name: string; exam_weight: number; sort_order: number; }
export interface PlannerTopic { id: string; subject_id: string; name: string; est_hours: number; sort_order: number; }

export interface PlannerInput {
  startDate: string;          // YYYY-MM-DD
  totalDays: number;          // calendar days, e.g. 60
  dailyHours: number;
  holidays: string[];         // YYYY-MM-DD, no study on these days
  prepLevel: PrepLevel;
  subjects: PlannerSubject[];
  topics: PlannerTopic[];
  completedSubjectIds: string[];
  weakSubjectIds: string[];
  completedTopicIds?: string[];
  mockEvery?: number;         // weekly mock every N study days (default 7)
}

export interface GeneratedTask {
  day_number: number;
  scheduled_date: string;
  subject_id: string | null;
  topic_id: string | null;
  kind: TaskKind;
  title: string;
  objective: string;
  est_minutes: number;
  target_count: number | null;
  sort_order: number;
}

export interface PlanResult {
  tasks: GeneratedTask[];
  studyDays: number;
  unscheduledTopics: string[];   // topics that did not fit — surfaced to the student
  dailyMinutes: number;
}

const LEVEL_FACTOR: Record<PrepLevel, number> = { beginner: 1.25, intermediate: 1.0, advanced: 0.75 };
const WEAK_FACTOR = 1.35;
const PYQ_SHARE = 0.3;          // share of a topic's time spent on PYQs
const MIN_PER_QUESTION = 4;     // planning assumption for PYQ targets

const clampCount = (n: number) => Math.max(5, Math.min(25, Math.round(n)));

export function generatePlan(input: PlannerInput): PlanResult {
  const dailyMinutes = Math.round(Math.max(0.5, Math.min(16, input.dailyHours)) * 60);
  const holidays = new Set(input.holidays);
  const mockEvery = input.mockEvery ?? 7;
  const completedSubjects = new Set(input.completedSubjectIds);
  const weakSubjects = new Set(input.weakSubjectIds);
  const completedTopics = new Set(input.completedTopicIds ?? []);
  const subjById = new Map(input.subjects.map((s) => [s.id, s]));

  // 1. calendar → study days
  const days: { day_number: number; date: string }[] = [];
  for (let i = 0; i < input.totalDays; i++) {
    const date = addDays(input.startDate, i);
    if (!holidays.has(date)) days.push({ day_number: i + 1, date });
  }

  // 2. topic queue: weak subjects pulled earlier, then syllabus order; completed subjects skipped (revision only)
  const subjectOrder = [...input.subjects]
    .filter((s) => !completedSubjects.has(s.id))
    .sort((a, b) => (a.sort_order - (weakSubjects.has(a.id) ? 2.5 : 0)) - (b.sort_order - (weakSubjects.has(b.id) ? 2.5 : 0)));
  const queue: { topic: PlannerTopic; learnLeft: number; pyqMinutes: number }[] = [];
  for (const s of subjectOrder) {
    const ts = input.topics.filter((t) => t.subject_id === s.id && !completedTopics.has(t.id)).sort((a, b) => a.sort_order - b.sort_order);
    for (const t of ts) {
      const total = t.est_hours * 60 * LEVEL_FACTOR[input.prepLevel] * (weakSubjects.has(s.id) ? WEAK_FACTOR : 1);
      queue.push({ topic: t, learnLeft: Math.round(total * (1 - PYQ_SHARE)), pyqMinutes: Math.round(total * PYQ_SHARE) });
    }
  }

  // reserve capacity for revision once there is something to revise
  const revisionShare = dailyMinutes >= 120 ? 0.15 : 0.1;
  const tasks: GeneratedTask[] = [];
  const learnedOn: { topic: PlannerTopic; idx: number }[] = []; // study-day index when topic finished
  const pendingPyq: { topic: PlannerTopic; minutes: number }[] = [];
  const revisionPool = input.topics.filter((t) => completedSubjects.has(t.subject_id) || completedTopics.has(t.id));
  let revisionCursor = 0;
  const finalStretch = Math.min(4, Math.floor(days.length / 10));

  days.forEach((day, idx) => {
    let order = 0;
    let cap = dailyMinutes;
    const add = (t: Omit<GeneratedTask, 'day_number' | 'scheduled_date' | 'sort_order'>) => {
      tasks.push({ ...t, day_number: day.day_number, scheduled_date: day.date, sort_order: order++ });
      cap -= t.est_minutes;
    };
    const isMockDay = (idx + 1) % mockEvery === 0;
    const inFinalStretch = idx >= days.length - finalStretch;

    if (isMockDay) {
      const mockMin = Math.min(180, Math.max(60, Math.round(dailyMinutes * 0.75)));
      add({ subject_id: null, topic_id: null, kind: 'mock', title: 'Weekly mock test', objective: 'Attempt the weekly GATE-style mock under exam conditions, then review every wrong answer.', est_minutes: mockMin, target_count: null });
    }

    if (inFinalStretch) {
      const subjectsSoFar = [...new Set(learnedOn.map((l) => l.topic.subject_id).concat(revisionPool.map((t) => t.subject_id)))];
      const s = subjectsSoFar.length ? subjById.get(subjectsSoFar[idx % subjectsSoFar.length]) : undefined;
      if (cap > 20) {
        add({ subject_id: s?.id ?? null, topic_id: null, kind: 'revision', title: s ? `Full revision: ${s.name}` : 'Full syllabus revision', objective: 'Go through formula sheets, flashcards and your own notes; re-attempt previously incorrect questions.', est_minutes: Math.round(cap * 0.6), target_count: null });
        add({ subject_id: s?.id ?? null, topic_id: null, kind: 'pyq', title: s ? `Mixed PYQ set: ${s.name}` : 'Mixed PYQ set', objective: 'Timed mixed set to build exam temperament.', est_minutes: Math.max(15, cap), target_count: clampCount(cap / MIN_PER_QUESTION) });
      }
      return;
    }

    // spaced revision: topics finished ~1 and ~6 study days ago
    const due = learnedOn.filter((l) => idx - l.idx === 1 || idx - l.idx === 6);
    const revBudget = Math.round(dailyMinutes * revisionShare);
    if (due.length && cap > revBudget) {
      for (const d of due.slice(0, 2)) {
        const m = Math.max(10, Math.round(revBudget / Math.min(due.length, 2)));
        add({ subject_id: d.topic.subject_id, topic_id: d.topic.id, kind: idx - d.idx === 1 ? 'quiz' : 'revision',
          title: idx - d.idx === 1 ? `Quick revision quiz: ${d.topic.name}` : `Revise: ${d.topic.name}`,
          objective: idx - d.idx === 1 ? 'Recall the key definitions and formulas, then take a short quiz.' : 'Second-pass revision with flashcards and previously incorrect questions.',
          est_minutes: m, target_count: idx - d.idx === 1 ? 5 : null });
      }
    } else if (!due.length && revisionPool.length && idx % 3 === 1 && cap > revBudget) {
      const t = revisionPool[revisionCursor++ % revisionPool.length];
      add({ subject_id: t.subject_id, topic_id: t.id, kind: 'revision', title: `Revise (completed subject): ${t.name}`, objective: 'Keep completed subjects fresh with flashcards and a few PYQs.', est_minutes: revBudget, target_count: null });
    }

    // learning + PYQ practice from the queue
    let guard = 0;
    while (cap >= 20 && guard++ < 20) {
      if (pendingPyq.length) {
        const p = pendingPyq[0];
        const m = Math.min(p.minutes, cap);
        add({ subject_id: p.topic.subject_id, topic_id: p.topic.id, kind: 'pyq', title: `Solve PYQs: ${p.topic.name}`,
          objective: 'Attempt topic-wise questions before opening any solution; review mistakes afterwards.',
          est_minutes: m, target_count: clampCount(m / MIN_PER_QUESTION) });
        p.minutes -= m;
        if (p.minutes < 15) pendingPyq.shift();
        continue;
      }
      const head = queue[0];
      if (!head) break;
      const m = Math.min(head.learnLeft, cap);
      const continuing = tasks.some((t) => t.topic_id === head.topic.id && t.kind === 'learn');
      add({ subject_id: head.topic.subject_id, topic_id: head.topic.id, kind: 'learn',
        title: `${continuing ? 'Continue' : 'Learn'}: ${head.topic.name}`,
        objective: continuing ? 'Finish the remaining concepts and work through the examples.' : 'Read the concept notes, note key formulas and properties.',
        est_minutes: m, target_count: null });
      head.learnLeft -= m;
      if (head.learnLeft < 15) {
        queue.shift();
        learnedOn.push({ topic: head.topic, idx });
        pendingPyq.push({ topic: head.topic, minutes: Math.max(20, head.pyqMinutes) });
      }
    }

    // nothing left to learn: mixed practice on what was learned / completed
    if (cap >= 20 && !queue.length && !pendingPyq.length) {
      const pool = learnedOn.map((l) => l.topic).concat(revisionPool);
      if (pool.length) {
        const t = pool[(idx * 7) % pool.length];
        add({ subject_id: t.subject_id, topic_id: null, kind: 'pyq', title: `Mixed practice: ${subjById.get(t.subject_id)?.name ?? 'all subjects'}`,
          objective: 'Subject-level mixed set; focus on accuracy over speed.', est_minutes: cap, target_count: clampCount(cap / MIN_PER_QUESTION) });
      }
    }
  });

  return {
    tasks,
    studyDays: days.length,
    unscheduledTopics: queue.map((q) => q.topic.name),
    dailyMinutes,
  };
}

export interface ReschedulableTask { id: string; scheduled_date: string; est_minutes: number; status: string; day_number: number; }

/**
 * Moves overdue pending/missed tasks onto upcoming days that still have spare capacity
 * (starting today), keeping their relative order. Returns only the tasks that changed.
 */
export function rescheduleOverdue(
  tasks: ReschedulableTask[],
  opts: { today: string; dailyMinutes: number; holidays: string[]; planStart: string; horizonDays?: number },
): { id: string; scheduled_date: string; day_number: number; rescheduled_from: string; status: 'pending' }[] {
  const holidays = new Set(opts.holidays);
  const overdue = tasks
    .filter((t) => (t.status === 'pending' || t.status === 'missed') && t.scheduled_date < opts.today)
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  if (!overdue.length) return [];

  const load = new Map<string, number>();
  for (const t of tasks) {
    if (t.status === 'pending' && t.scheduled_date >= opts.today) load.set(t.scheduled_date, (load.get(t.scheduled_date) ?? 0) + t.est_minutes);
  }
  const allowance = Math.round(opts.dailyMinutes * 1.25); // allow 25% overtime to absorb backlog
  const horizon = opts.horizonDays ?? 120;
  const changes: ReturnType<typeof rescheduleOverdue> = [];
  let cursor = opts.today;
  for (const t of overdue) {
    let placed = false;
    for (let i = 0; i < horizon && !placed; i++) {
      const date = addDays(cursor, i);
      if (holidays.has(date)) continue;
      const used = load.get(date) ?? 0;
      if (used + t.est_minutes <= allowance || used === 0) {
        load.set(date, used + t.est_minutes);
        changes.push({ id: t.id, scheduled_date: date, day_number: diffDays(date, opts.planStart) + 1, rescheduled_from: t.scheduled_date, status: 'pending' });
        cursor = date;
        placed = true;
      }
    }
  }
  return changes;
}
