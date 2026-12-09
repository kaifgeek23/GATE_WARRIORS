'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Markdown } from '@/components/markdown';
import { FormAlert } from '@/components/auth-form-bits';
import { useToast } from '@/components/ui/toast';
import { deleteQuestion, saveQuestion } from '../../actions';

const LABELS = 'ABCDEFGH';
const n = (v: string) => (v === '' ? null : Number(v));

export function QuestionForm({ id, initial, subjects, topics }: { id: string | null; initial: any; subjects: { id: string; name: string }[]; topics: { id: string; name: string; subject_id: string }[] }) {
  const [f, setF] = useState(() => ({
    code: initial?.code ?? '', subject_id: initial?.subject_id ?? subjects[0]?.id ?? '', topic_id: initial?.topic_id ?? '', qtype: initial?.qtype ?? 'MCQ',
    statement_md: initial?.statement_md ?? '', image_url: initial?.image_url ?? '', marks: String(initial?.marks ?? 1), negative_marks: initial?.negative_marks != null ? String(initial.negative_marks) : '',
    difficulty: initial?.difficulty ?? 'medium', status: initial?.status ?? 'draft',
    nat_min: initial?.answer?.nat_min != null ? String(initial.answer.nat_min) : '', nat_max: initial?.answer?.nat_max != null ? String(initial.answer.nat_max) : '',
  }));
  const [options, setOptions] = useState<string[]>(initial?.options?.map((o: any) => o.body_md) ?? ['', '', '', '']);
  const [correct, setCorrect] = useState<string[]>(initial?.answer?.correct_labels ?? []);
  const [src, setSrc] = useState(() => ({
    kind: initial?.source?.kind ?? 'editor_original', exam_year: initial?.source?.exam_year ? String(initial.source.exam_year) : '', paper: initial?.source?.paper ?? '',
    session_label: initial?.source?.session_label ?? '', question_number: initial?.source?.question_number ? String(initial.source.question_number) : '',
    source_name: initial?.source?.source_name ?? '', source_url: initial?.source?.source_url ?? '', verification_status: initial?.source?.verification_status ?? 'unverified', notes: initial?.source?.notes ?? '',
  }));
  const [sol, setSol] = useState(() => ({ answer_summary: initial?.solution?.answer_summary ?? '', steps_md: initial?.solution?.steps_md ?? '', concept_md: initial?.solution?.concept_md ?? '', formulas_md: initial?.solution?.formulas_md ?? '', common_mistakes_md: initial?.solution?.common_mistakes_md ?? '', alternative_md: initial?.solution?.alternative_md ?? '' }));
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = () => start(async () => {
    setError(undefined);
    const payload = {
      code: f.code.trim() || null, subject_id: f.subject_id, topic_id: f.topic_id || null, qtype: f.qtype, statement_md: f.statement_md, image_url: f.image_url.trim() || null,
      marks: Number(f.marks), negative_marks: f.negative_marks === '' ? undefined : Number(f.negative_marks), difficulty: f.difficulty, status: f.status,
      options: f.qtype === 'NAT' ? [] : options.map((body, i) => ({ label: LABELS[i], body_md: body })), correct_labels: f.qtype === 'NAT' ? [] : correct,
      nat_min: f.qtype === 'NAT' ? n(f.nat_min) : null, nat_max: f.qtype === 'NAT' ? n(f.nat_max) : null,
      source: { ...src, exam_year: n(src.exam_year), question_number: n(src.question_number), paper: src.paper || null, session_label: src.session_label || null, source_url: src.source_url || null, notes: src.notes || null },
      solution: Object.fromEntries(Object.entries(sol).map(([k, v]) => [k, v.trim() || (k === 'answer_summary' || k === 'steps_md' ? v : null)])),
    };
    const r = await saveQuestion(id, payload);
    if (!r.ok) { setError(r.error); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    toast({ title: r.message!, tone: 'success' });
    if (!id) router.replace(`/admin/questions/${r.data!.id}`); else router.refresh();
  });

  return (
    <div className="space-y-4">
      <FormAlert error={error} />
      <Card><CardHeader><CardTitle>Provenance</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div><Label>Source kind</Label><Select value={src.kind} onChange={(e) => setSrc({ ...src, kind: e.target.value })} className="mt-1"><option value="official_pyq">Official GATE PYQ</option><option value="editor_original">Editor original</option><option value="sample">Sample</option><option value="ai_generated">AI-generated</option></Select></div>
          <div><Label>Verification</Label><Select value={src.verification_status} onChange={(e) => setSrc({ ...src, verification_status: e.target.value })} className="mt-1"><option value="unverified">Unverified</option><option value="verified">Verified</option><option value="rejected">Rejected</option></Select></div>
          <div><Label>Source name</Label><Input value={src.source_name} onChange={(e) => setSrc({ ...src, source_name: e.target.value })} placeholder="e.g. Official GATE 2023 CS paper (IISc)" className="mt-1" /></div>
          <div><Label>Exam year</Label><Input value={src.exam_year} onChange={(e) => setSrc({ ...src, exam_year: e.target.value })} type="number" className="mt-1" /></div>
          <div><Label>Paper</Label><Input value={src.paper} onChange={(e) => setSrc({ ...src, paper: e.target.value })} placeholder="CS / CS-1 / CS-2" className="mt-1" /></div>
          <div className="grid grid-cols-2 gap-2"><div><Label>Session</Label><Input value={src.session_label} onChange={(e) => setSrc({ ...src, session_label: e.target.value })} className="mt-1" /></div><div><Label>Q. no.</Label><Input value={src.question_number} onChange={(e) => setSrc({ ...src, question_number: e.target.value })} type="number" className="mt-1" /></div></div>
          <div className="sm:col-span-2"><Label>Source URL</Label><Input value={src.source_url} onChange={(e) => setSrc({ ...src, source_url: e.target.value })} className="mt-1" /></div>
          <div><Label>Notes</Label><Input value={src.notes} onChange={(e) => setSrc({ ...src, notes: e.target.value })} className="mt-1" /></div>
          {src.kind === 'official_pyq' && src.verification_status !== 'verified' && <p className="text-xs text-warning sm:col-span-3">Students will see this as “unverified”. Verify it against the official paper before marking it verified.</p>}
        </CardContent></Card>

      <Card><CardHeader className="flex-row items-center justify-between"><CardTitle>Question</CardTitle><Button variant="ghost" size="sm" onClick={() => setPreview(!preview)}><Eye /> {preview ? 'Edit' : 'Preview'}</Button></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <div><Label>Code</Label><Input value={f.code} onChange={set('code')} placeholder="GW-OS-0100" className="mt-1 font-mono" /></div>
            <div><Label>Subject</Label><Select value={f.subject_id} onChange={(e) => setF({ ...f, subject_id: e.target.value, topic_id: '' })} className="mt-1">{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
            <div><Label>Topic</Label><Select value={f.topic_id} onChange={set('topic_id')} className="mt-1"><option value="">—</option>{topics.filter((t) => t.subject_id === f.subject_id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div>
            <div><Label>Status</Label><Select value={f.status} onChange={set('status')} className="mt-1"><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></Select></div>
            <div><Label>Type</Label><Select value={f.qtype} onChange={(e) => { setF({ ...f, qtype: e.target.value }); setCorrect([]); }} className="mt-1"><option>MCQ</option><option>MSQ</option><option>NAT</option></Select></div>
            <div><Label>Marks</Label><Select value={f.marks} onChange={set('marks')} className="mt-1"><option value="1">1</option><option value="2">2</option></Select></div>
            <div><Label>Negative marks</Label><Input value={f.qtype === 'MCQ' ? f.negative_marks : '0'} onChange={set('negative_marks')} disabled={f.qtype !== 'MCQ'} placeholder={f.marks === '1' ? '0.333' : '0.667'} className="mt-1" /></div>
            <div><Label>Difficulty</Label><Select value={f.difficulty} onChange={set('difficulty')} className="mt-1"><option>easy</option><option>medium</option><option>hard</option></Select></div>
          </div>
          {preview ? <div className="rounded-md border p-4"><Markdown>{f.statement_md}</Markdown></div> :
            <div><Label>Statement (Markdown + $maths$)</Label><Textarea value={f.statement_md} onChange={set('statement_md')} className="mt-1 min-h-[140px] font-mono text-sm" /></div>}
          <div><Label>Image / diagram URL (optional)</Label><Input value={f.image_url} onChange={set('image_url')} className="mt-1" /></div>
          {f.qtype === 'NAT' ? (
            <div className="grid max-w-md grid-cols-2 gap-3"><div><Label>Answer min</Label><Input value={f.nat_min} onChange={set('nat_min')} type="number" step="any" className="mt-1" /></div><div><Label>Answer max</Label><Input value={f.nat_max} onChange={set('nat_max')} type="number" step="any" className="mt-1" /></div></div>
          ) : (
            <div className="space-y-2">
              <Label>Options — tick the correct {f.qtype === 'MCQ' ? 'one' : 'ones'}</Label>
              {options.map((o, i) => (
                <div key={i} className="flex items-start gap-2">
                  <label className="mt-2 flex items-center gap-1.5 font-mono text-sm font-bold"><input type={f.qtype === 'MCQ' ? 'radio' : 'checkbox'} name="correct" checked={correct.includes(LABELS[i])} onChange={() => setCorrect(f.qtype === 'MCQ' ? [LABELS[i]] : correct.includes(LABELS[i]) ? correct.filter((c) => c !== LABELS[i]) : [...correct, LABELS[i]].sort())} className="accent-[hsl(var(--primary))]" />{LABELS[i]}</label>
                  <Input value={o} onChange={(e) => setOptions(options.map((x, k) => (k === i ? e.target.value : x)))} />
                  {options.length > 2 && <Button variant="ghost" size="icon" onClick={() => { setOptions(options.filter((_, k) => k !== i)); setCorrect([]); }} aria-label="Remove option"><X /></Button>}
                </div>))}
              {options.length < 8 && <Button variant="outline" size="sm" onClick={() => setOptions([...options, ''])}><Plus /> Option</Button>}
            </div>
          )}
        </CardContent></Card>

      <Card><CardHeader><CardTitle>Detailed solution</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {([['answer_summary', 'Answer summary *'], ['steps_md', 'Step-by-step solution *'], ['concept_md', 'Underlying concept'], ['formulas_md', 'Relevant formulas'], ['common_mistakes_md', 'Common mistakes'], ['alternative_md', 'Alternative approach']] as const).map(([k, label]) => (
            <div key={k} className={k === 'steps_md' ? 'md:col-span-2' : ''}><Label>{label}</Label><Textarea value={(sol as any)[k]} onChange={(e) => setSol({ ...sol, [k]: e.target.value })} className={`mt-1 font-mono text-sm ${k === 'steps_md' ? 'min-h-[160px]' : ''}`} /></div>
          ))}
        </CardContent></Card>

      <div className="flex justify-between">
        {id ? <form action={deleteQuestion.bind(null, id)} onSubmit={(e) => { if (!confirm('Archive this question? It will disappear for students; attempts stay.')) e.preventDefault(); }}><Button variant="ghost" className="text-danger"><Trash2 /> Archive</Button></form> : <span />}
        <Button onClick={submit} disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Save />} Save question</Button>
      </div>
    </div>
  );
}
