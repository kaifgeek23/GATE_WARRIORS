// Weakness detection & recommendations, derived only from recorded attempts.

export interface TopicStat {
  topic_id: string | null;
  subject_id: string;
  attempted: number;
  correct: number;
  accuracy: number;   // 0..100
  avg_time: number;   // seconds
}

export interface WeakTopic {
  topic_id: string;
  subject_id: string;
  topicName: string;
  subjectName: string;
  attempted: number;
  accuracy: number;
  gap: number;              // percentage points below overall accuracy
  severity: 'critical' | 'weak' | 'watch';
  recommendation: string;
  suggestedQuestions: number;
}

export const MIN_ATTEMPTS_FOR_SIGNAL = 3;

export function overallAccuracy(stats: TopicStat[]) {
  const att = stats.reduce((a, s) => a + s.attempted, 0);
  const cor = stats.reduce((a, s) => a + s.correct, 0);
  return att ? Math.round((1000 * cor) / att) / 10 : 0;
}

/**
 * A topic is flagged when it has enough attempts and its accuracy is below
 * the student's own overall accuracy (or below 50% absolutely).
 */
export function detectWeakTopics(
  stats: TopicStat[],
  names: { topics: Map<string, string>; subjects: Map<string, string> },
  focus?: Map<string, string>, // topic_id -> a concept worth revising (e.g. first concept title)
): WeakTopic[] {
  const overall = overallAccuracy(stats);
  const out: WeakTopic[] = [];
  for (const s of stats) {
    if (!s.topic_id || s.attempted < MIN_ATTEMPTS_FOR_SIGNAL) continue;
    const gap = Math.round((overall - s.accuracy) * 10) / 10;
    if (s.accuracy >= 50 && gap < 10) continue;
    const severity: WeakTopic['severity'] = s.accuracy < 40 ? 'critical' : s.accuracy < 60 || gap >= 20 ? 'weak' : 'watch';
    const topicName = names.topics.get(s.topic_id) ?? 'this topic';
    const suggested = severity === 'critical' ? 15 : severity === 'weak' ? 10 : 6;
    const conceptHint = focus?.get(s.topic_id);
    const below = gap > 0 ? `is ${gap} points below your overall average (${overall}%)` : `is ${s.accuracy}%`;
    out.push({
      topic_id: s.topic_id,
      subject_id: s.subject_id,
      topicName,
      subjectName: names.subjects.get(s.subject_id) ?? '',
      attempted: s.attempted,
      accuracy: s.accuracy,
      gap,
      severity,
      suggestedQuestions: suggested,
      recommendation: `Your accuracy in ${topicName} ${below}. ${conceptHint ? `Revise "${conceptHint}" and ` : 'Re-read the concept notes and '}attempt ${suggested} related questions.`,
    });
  }
  return out.sort((a, b) => a.accuracy - b.accuracy || b.attempted - a.attempted);
}

export function strongestSubjects(stats: TopicStat[], minAttempts = 5) {
  const bySubject = new Map<string, { a: number; c: number }>();
  for (const s of stats) {
    const cur = bySubject.get(s.subject_id) ?? { a: 0, c: 0 };
    cur.a += s.attempted; cur.c += s.correct;
    bySubject.set(s.subject_id, cur);
  }
  return [...bySubject.entries()]
    .filter(([, v]) => v.a >= minAttempts)
    .map(([subject_id, v]) => ({ subject_id, attempted: v.a, accuracy: Math.round((1000 * v.c) / v.a) / 10 }))
    .sort((a, b) => b.accuracy - a.accuracy);
}

/** Recommendations after a mock test, from its per-subject breakdown. */
export function mockRecommendations(rows: { subject: string; correct: number; incorrect: number; unattempted: number; marks: number; max: number }[], negativeLoss: number) {
  const recs: string[] = [];
  const sorted = [...rows].sort((a, b) => a.marks / (a.max || 1) - b.marks / (b.max || 1));
  for (const r of sorted.slice(0, 2)) {
    if (r.max > 0 && r.marks / r.max < 0.5) recs.push(`${r.subject}: you scored ${r.marks.toFixed(2)} of ${r.max}. Make it a priority in this week's plan and practise topic-wise questions.`);
  }
  if (negativeLoss >= 1) recs.push(`You lost ${negativeLoss.toFixed(2)} marks to negative marking. Skip MCQs where you cannot eliminate at least two options.`);
  const unatt = rows.reduce((a, r) => a + r.unattempted, 0);
  const total = rows.reduce((a, r) => a + r.correct + r.incorrect + r.unattempted, 0);
  if (total && unatt / total > 0.3) recs.push(`You left ${unatt} of ${total} questions unattempted. NAT and MSQ have no negative marking — always attempt them.`);
  if (!recs.length) recs.push('Solid attempt. Review every incorrect answer and add the key idea to your notes.');
  return recs;
}
