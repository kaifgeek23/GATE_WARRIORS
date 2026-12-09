import type { TaskKind, TaskStatus } from '@/lib/types';

export interface TaskView {
  id: string; kind: TaskKind; title: string; objective: string | null; est_minutes: number; target_count: number | null;
  status: TaskStatus; scheduled_date: string; rescheduled_from: string | null;
  topic_id: string | null; topic_slug?: string | null; subject_slug?: string | null; subject_name?: string | null;
}

/** Where a plan task's "Start" button leads. Plain function: usable on server and client. */
export function taskHref(t: TaskView) {
  switch (t.kind) {
    case 'learn': return t.subject_slug && t.topic_slug ? `/subjects/${t.subject_slug}/${t.topic_slug}` : '/subjects';
    case 'pyq': return t.topic_id ? `/practice?mode=topic&topic=${t.topic_id}&count=${t.target_count ?? 10}#modes` : `/practice?mode=custom&count=${t.target_count ?? 10}#modes`;
    case 'revision': return t.subject_slug && t.topic_slug ? `/subjects/${t.subject_slug}/${t.topic_slug}?tab=revision` : '/activities/revision';
    case 'quiz': return t.topic_id ? `/activities/daily-quiz?topic=${t.topic_id}` : '/activities/daily-quiz';
    case 'mock': return '/mock-tests';
  }
}
