'use client';
import { useActionState } from 'react';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { FormAlert } from '@/components/auth-form-bits';
import { addTopic, createMockTest, saveConcept } from './actions';

export function MockForm({ subjects }: { subjects: { id: string; name: string }[] }) {
  const [state, action] = useActionState(createMockTest, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormAlert error={state?.error} message={state?.message} /></div>
      <div><Label htmlFor="title">Title</Label><Input id="title" name="title" required className="mt-1" placeholder="Weekly Mock #5" /></div>
      <div><Label htmlFor="duration_min">Duration (minutes)</Label><Input id="duration_min" name="duration_min" type="number" min={5} max={300} defaultValue={60} className="mt-1" /></div>
      <div className="sm:col-span-2"><Label htmlFor="description">Description</Label><Input id="description" name="description" className="mt-1" /></div>
      <div><Label htmlFor="available_from">Opens (optional)</Label><Input id="available_from" name="available_from" type="datetime-local" className="mt-1" /></div>
      <div><Label htmlFor="available_until">Ranking closes (optional)</Label><Input id="available_until" name="available_until" type="datetime-local" className="mt-1" /></div>
      <div className="sm:col-span-2"><Label htmlFor="codes">Question codes (in order, comma or newline separated)</Label><Textarea id="codes" name="question_codes" className="mt-1 font-mono text-sm" placeholder="GW-OS-0001, GW-DB-0002" /></div>
      <div><Label htmlFor="auto_count">…or add N random published questions</Label><Input id="auto_count" name="auto_count" type="number" min={0} max={100} defaultValue={0} className="mt-1" /></div>
      <div><Label htmlFor="subject_ids">from subjects (optional)</Label><Select id="subject_ids" name="subject_ids" multiple className="mt-1 h-24 py-1">{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_weekly" defaultChecked className="accent-[hsl(var(--primary))]" /> Weekly test (weekly challenge)</label>
      <div><Label htmlFor="status">Status</Label><Select id="status" name="status" defaultValue="draft" className="mt-1"><option value="draft">Draft</option><option value="published">Publish now (notifies students)</option></Select></div>
      <div className="sm:col-span-2"><SubmitButton pendingText="Creating…">Create mock test</SubmitButton></div>
    </form>
  );
}

export function ConceptForm({ id, topicId, initial }: { id: string | null; topicId: string; initial?: any }) {
  const [state, action] = useActionState(saveConcept.bind(null, id), undefined);
  return (
    <form action={action} className="space-y-2">
      <FormAlert error={state?.error} message={state?.message} />
      <input type="hidden" name="topic_id" value={topicId} />
      <div className="grid gap-2 sm:grid-cols-4">
        <Input name="title" defaultValue={initial?.title} placeholder="Title" required className="sm:col-span-2" aria-label="Title" />
        <Select name="kind" defaultValue={initial?.kind ?? 'explanation'} aria-label="Kind">{['explanation', 'definition', 'property', 'example', 'formula', 'observation', 'summary'].map((k) => <option key={k}>{k}</option>)}</Select>
        <div className="flex gap-2"><Input name="sort_order" type="number" defaultValue={initial?.sort_order ?? 10} aria-label="Order" className="w-20" /><Select name="status" defaultValue={initial?.status ?? 'published'} aria-label="Status"><option value="published">published</option><option value="draft">draft</option></Select></div>
      </div>
      <Textarea name="body_md" defaultValue={initial?.body_md} placeholder="Markdown + $maths$" className="min-h-[120px] font-mono text-sm" required aria-label="Body" />
      <SubmitButton size="sm" pendingText="Saving…">{id ? 'Update concept' : 'Add concept'}</SubmitButton>
    </form>
  );
}

export function TopicForm({ subjects }: { subjects: { id: string; name: string }[] }) {
  const [state, action] = useActionState(addTopic, undefined);
  return (
    <form action={action} className="grid gap-2 sm:grid-cols-5">
      <div className="sm:col-span-5"><FormAlert error={state?.error} message={state?.message} /></div>
      <Select name="subject_id" aria-label="Subject">{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
      <Input name="name" placeholder="Topic name" required aria-label="Name" />
      <Input name="slug" placeholder="topic-slug" required pattern="[a-z0-9-]+" aria-label="Slug" />
      <Input name="est_hours" type="number" step="0.5" defaultValue={3} aria-label="Estimated hours" />
      <SubmitButton size="sm">Add topic</SubmitButton>
    </form>
  );
}
