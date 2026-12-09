import Link from 'next/link';
import { AlertTriangle, CheckCircle2, GitBranch, Lightbulb, ListOrdered, Sigma, Link2 } from 'lucide-react';
import { Markdown } from '@/components/markdown';
import type { QType, SolutionPayload } from '@/lib/types';

export function correctAnswerText(s: Pick<SolutionPayload, 'qtype' | 'correct_labels' | 'nat_min' | 'nat_max'> & { qtype: QType }) {
  if (s.qtype === 'NAT') return s.nat_min === s.nat_max ? String(s.nat_min) : `${s.nat_min} to ${s.nat_max}`;
  return (s.correct_labels ?? []).join(', ');
}

function Section({ icon: Icon, title, children, tone }: { icon: any; title: string; children: React.ReactNode; tone?: string }) {
  return (
    <section>
      <h4 className={`mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${tone ?? 'text-muted-foreground'}`}><Icon className="h-3.5 w-3.5" />{title}</h4>
      {children}
    </section>
  );
}

export function SolutionPanel({ s }: { s: SolutionPayload }) {
  if (!s.steps_md && !s.answer_summary) {
    return <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Correct answer: <strong>{correctAnswerText(s)}</strong>. A detailed solution has not been written for this question yet.</div>;
  }
  return (
    <div className="space-y-5 rounded-lg border border-primary/30 bg-accent/30 p-5 animate-fade-up">
      <Section icon={CheckCircle2} title="Correct answer" tone="text-success">
        <p className="font-display text-lg font-semibold">{correctAnswerText(s)}</p>
        {s.answer_summary && <Markdown className="text-muted-foreground">{s.answer_summary}</Markdown>}
      </Section>
      {s.steps_md && <Section icon={ListOrdered} title="Step-by-step solution"><Markdown>{s.steps_md}</Markdown></Section>}
      {s.concept_md && <Section icon={Lightbulb} title="Underlying concept"><Markdown>{s.concept_md}</Markdown></Section>}
      {s.formulas_md && <Section icon={Sigma} title="Relevant formulas"><Markdown>{s.formulas_md}</Markdown></Section>}
      {s.common_mistakes_md && <Section icon={AlertTriangle} title="Common mistakes" tone="text-warning"><Markdown>{s.common_mistakes_md}</Markdown></Section>}
      {s.alternative_md && <Section icon={GitBranch} title="Alternative approach"><Markdown>{s.alternative_md}</Markdown></Section>}
      {!!s.related?.length && (
        <Section icon={Link2} title="Related practice questions">
          <ul className="space-y-1.5">
            {s.related.map((r) => (
              <li key={r.id}><Link href={`/practice/q/${r.id}`} className="block rounded-md border bg-card px-3 py-2 text-sm hover:border-primary">
                <span className="mr-2 font-mono text-xs text-muted-foreground">{r.code}</span>{r.statement.replace(/[$\\]/g, '').slice(0, 110)}…</Link></li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
