export type Role = 'student' | 'editor' | 'admin';
export type PrepLevel = 'beginner' | 'intermediate' | 'advanced';
export type QType = 'MCQ' | 'MSQ' | 'NAT';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type TaskKind = 'learn' | 'pyq' | 'revision' | 'mock' | 'quiz';
export type TaskStatus = 'pending' | 'done' | 'missed' | 'skipped';

export interface Profile {
  id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  role: Role;
  branch_code: string;
  target_year: number | null;
  exam_date: string | null;
  prep_level: PrepLevel;
  daily_hours: number;
  target_score: number | null;
  preferred_time: string | null;
  completed_subject_ids: string[];
  weak_subject_ids: string[];
  timezone: string;
  onboarded: boolean;
  is_suspended: boolean;
  notification_prefs: Record<string, boolean>;
  created_at: string;
}

export interface Subject { id: string; slug: string; name: string; description: string | null; icon: string | null; exam_weight: number; sort_order: number; }
export interface Topic { id: string; subject_id: string; module_id: string | null; slug: string; name: string; summary: string | null; est_hours: number; sort_order: number; }

export interface QuestionSource {
  id: string; kind: 'official_pyq' | 'sample' | 'editor_original' | 'ai_generated';
  exam_year: number | null; paper: string | null; session_label: string | null; question_number: number | null;
  source_name: string; source_url: string | null; verification_status: 'verified' | 'unverified' | 'rejected'; notes?: string | null;
}

export interface QuestionOption { id: string; label: string; body_md: string; sort_order: number; }

export interface Question {
  id: string; code: string | null; qtype: QType; statement_md: string; image_url: string | null;
  marks: number; negative_marks: number; difficulty: Difficulty;
  subject_id: string; topic_id: string | null;
  question_options?: QuestionOption[];
  question_sources?: QuestionSource;
  subjects?: { name: string; slug: string } | null;
  topics?: { name: string; slug: string } | null;
}

export interface SolutionPayload {
  question_id: string; qtype: QType; correct_labels: string[] | null; nat_min: number | null; nat_max: number | null;
  answer_summary: string | null; steps_md: string | null; concept_md: string | null; formulas_md: string | null;
  common_mistakes_md: string | null; alternative_md: string | null;
  related?: { id: string; code: string | null; statement: string }[];
}

export interface PlanTask {
  id: string; plan_id: string; day_number: number; scheduled_date: string;
  subject_id: string | null; topic_id: string | null; kind: TaskKind; title: string; objective: string | null;
  est_minutes: number; target_count: number | null; status: TaskStatus; completed_at: string | null;
  rescheduled_from: string | null; sort_order: number;
}

export const QUESTION_SELECT =
  'id, code, qtype, statement_md, image_url, marks, negative_marks, difficulty, subject_id, topic_id, question_options(id, label, body_md, sort_order), question_sources(*), subjects(name, slug), topics(name, slug)';
