import { z } from 'zod';

const year = new Date().getFullYear();

export const sourceSchema = z.object({
  kind: z.enum(['official_pyq', 'sample', 'editor_original', 'ai_generated']),
  exam_year: z.number().int().min(1991).max(year + 1).nullable(),
  paper: z.string().trim().max(20).nullable(),
  session_label: z.string().trim().max(40).nullable(),
  question_number: z.number().int().min(1).max(100).nullable(),
  source_name: z.string().trim().min(2, 'Source name is required').max(200),
  source_url: z.string().trim().url().max(500).nullable(),
  verification_status: z.enum(['verified', 'unverified', 'rejected']),
  notes: z.string().trim().max(1000).nullable().optional(),
}).superRefine((s, ctx) => {
  if (s.kind === 'official_pyq' && (!s.exam_year || !s.paper)) ctx.addIssue({ code: 'custom', message: 'Official PYQs need an exam year and paper', path: ['exam_year'] });
  if (s.kind === 'ai_generated' && s.verification_status === 'verified') ctx.addIssue({ code: 'custom', message: 'AI-generated questions cannot be marked verified', path: ['verification_status'] });
});

export const questionInputSchema = z.object({
  code: z.string().trim().regex(/^[A-Z0-9-]{3,30}$/, 'Code: 3–30 chars, A–Z 0–9 -').nullable().optional(),
  subject_id: z.string().uuid(),
  topic_id: z.string().uuid().nullable(),
  qtype: z.enum(['MCQ', 'MSQ', 'NAT']),
  statement_md: z.string().trim().min(5, 'Statement is too short').max(20000),
  image_url: z.string().trim().url().max(500).nullable().optional(),
  marks: z.union([z.literal(1), z.literal(2)]),
  negative_marks: z.number().min(0).max(1).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  status: z.enum(['draft', 'published', 'archived']),
  options: z.array(z.object({ label: z.string().regex(/^[A-H]$/), body_md: z.string().trim().min(1, 'Option text is empty').max(5000) })).max(8).default([]),
  correct_labels: z.array(z.string().regex(/^[A-H]$/)).default([]),
  nat_min: z.number().nullable().optional(),
  nat_max: z.number().nullable().optional(),
  source: sourceSchema,
  solution: z.object({
    answer_summary: z.string().trim().min(1, 'Answer summary is required').max(2000),
    steps_md: z.string().trim().min(5, 'Write the step-by-step solution').max(20000),
    concept_md: z.string().trim().max(10000).nullable().optional(),
    formulas_md: z.string().trim().max(10000).nullable().optional(),
    common_mistakes_md: z.string().trim().max(10000).nullable().optional(),
    alternative_md: z.string().trim().max(10000).nullable().optional(),
  }),
}).superRefine((q, ctx) => {
  if (q.qtype === 'NAT') {
    if (q.nat_min == null || q.nat_max == null || Number.isNaN(q.nat_min) || Number.isNaN(q.nat_max)) ctx.addIssue({ code: 'custom', message: 'NAT needs an answer range (min and max)', path: ['nat_min'] });
    else if (q.nat_min > q.nat_max) ctx.addIssue({ code: 'custom', message: 'NAT min must be ≤ max', path: ['nat_min'] });
    return;
  }
  if (q.options.length < 2) ctx.addIssue({ code: 'custom', message: 'At least two options are required', path: ['options'] });
  const labels = q.options.map((o) => o.label);
  if (new Set(labels).size !== labels.length) ctx.addIssue({ code: 'custom', message: 'Option labels must be unique', path: ['options'] });
  if (q.correct_labels.some((c) => !labels.includes(c))) ctx.addIssue({ code: 'custom', message: 'Correct answer refers to a missing option', path: ['correct_labels'] });
  if (q.qtype === 'MCQ' && q.correct_labels.length !== 1) ctx.addIssue({ code: 'custom', message: 'MCQ needs exactly one correct option', path: ['correct_labels'] });
  if (q.qtype === 'MSQ' && q.correct_labels.length < 1) ctx.addIssue({ code: 'custom', message: 'MSQ needs at least one correct option', path: ['correct_labels'] });
}).transform((q) => ({ ...q, negative_marks: q.qtype === 'MCQ' ? q.negative_marks ?? (q.marks === 1 ? 0.333 : 0.667) : 0 }));

export type QuestionInput = z.output<typeof questionInputSchema>;
