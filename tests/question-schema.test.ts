import { describe, expect, it } from 'vitest';
import { questionInputSchema } from '@/lib/question-schema';

const base = {
  code: 'GW-OS-0999', subject_id: '6f1c2c1e-6d7e-4c5b-a1b2-1234567890ab', topic_id: null, qtype: 'MCQ', statement_md: 'Which is true?',
  marks: 1, difficulty: 'easy', status: 'draft',
  options: [{ label: 'A', body_md: 'x' }, { label: 'B', body_md: 'y' }], correct_labels: ['A'],
  source: { kind: 'editor_original', exam_year: null, paper: null, session_label: null, question_number: null, source_name: 'Editorial', source_url: null, verification_status: 'unverified' },
  solution: { answer_summary: 'A', steps_md: 'Because x.' },
};

describe('question import validation', () => {
  it('accepts a valid MCQ and defaults negative marks to 1/3', () => {
    const q = questionInputSchema.parse(base);
    expect(q.negative_marks).toBe(0.333);
  });
  it('forces zero negative marks for MSQ/NAT', () => {
    const q = questionInputSchema.parse({ ...base, qtype: 'NAT', options: [], correct_labels: [], nat_min: 1, nat_max: 2, negative_marks: 0.5 });
    expect(q.negative_marks).toBe(0);
  });
  it('rejects an official PYQ without year and paper', () => {
    expect(() => questionInputSchema.parse({ ...base, source: { ...base.source, kind: 'official_pyq' } })).toThrow(/exam year and paper/);
  });
  it('rejects AI-generated questions marked verified', () => {
    expect(() => questionInputSchema.parse({ ...base, source: { ...base.source, kind: 'ai_generated', verification_status: 'verified' } })).toThrow(/cannot be marked verified/);
  });
  it('rejects MCQ with two answers, answers pointing at missing options, and NAT without range', () => {
    expect(() => questionInputSchema.parse({ ...base, options: [...base.options, { label: 'C', body_md: 'z' }], correct_labels: ['A', 'C'] })).toThrow(/exactly one/);
    expect(() => questionInputSchema.parse({ ...base, correct_labels: ['D'] })).toThrow(/missing option/);
    expect(() => questionInputSchema.parse({ ...base, qtype: 'NAT', options: [], correct_labels: [] })).toThrow(/answer range/);
  });
});
