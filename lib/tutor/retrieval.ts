import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface Source { id: string; label: string; kind: 'concept' | 'official_pyq' | 'practice_question'; title: string; href: string; text: string }

/** Lexical retrieval (Postgres full-text search) over published concepts and questions. */
export async function retrieve(supabase: SupabaseClient, query: string, limit = 6): Promise<Source[]> {
  const terms = query.toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').split(/\s+/).filter((w) => w.length > 2).slice(0, 12);
  if (!terms.length) return [];
  const orQuery = terms.join(' or ');
  const [{ data: concepts }, { data: questions }] = await Promise.all([
    supabase.from('concepts').select('id, title, body_md, topics(name, slug, subjects(slug))').eq('status', 'published').textSearch('search', orQuery, { type: 'websearch' }).limit(limit),
    supabase.from('questions').select('id, code, statement_md, qtype, topics(name), question_sources!inner(kind, exam_year, paper, verification_status)').eq('status', 'published').textSearch('search', orQuery, { type: 'websearch' }).limit(4),
  ]);
  const score = (t: string) => terms.reduce((a, w) => a + (t.toLowerCase().includes(w) ? 1 : 0), 0);
  const out: Source[] = [];
  (concepts ?? []).sort((a: any, b: any) => score(b.title + b.body_md) - score(a.title + a.body_md)).slice(0, 4).forEach((c: any) => out.push({
    id: c.id, label: '', kind: 'concept', title: `${c.topics?.name ?? 'Concept'} — ${c.title}`,
    href: `/subjects/${c.topics?.subjects?.slug}/${c.topics?.slug}#c-${c.id}`, text: c.body_md.slice(0, 1500),
  }));
  (questions ?? []).slice(0, 3).forEach((q: any) => {
    const s = q.question_sources;
    const official = s.kind === 'official_pyq' && s.verification_status === 'verified';
    out.push({
      id: q.id, label: '', kind: official ? 'official_pyq' : 'practice_question',
      title: official ? `Verified official PYQ — GATE ${s.exam_year} ${s.paper} (${q.code})` : `Platform practice question ${q.code} (NOT an official PYQ)`,
      href: `/practice/q/${q.id}`, text: q.statement_md.slice(0, 900),
    });
  });
  return out.map((s, i) => ({ ...s, label: `S${i + 1}` }));
}
