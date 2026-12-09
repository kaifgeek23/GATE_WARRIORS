'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, Loader2, Pencil, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { Markdown } from '@/components/markdown';
import { useToast } from '@/components/ui/toast';
import { deleteNote, saveNote } from './actions';

export interface NoteData { id?: string; title: string; body_md: string; subject_id: string | null; topic_id: string | null; tags: string[]; in_revision_list: boolean }

export function NoteEditor({ note, subjects, topics }: { note: NoteData; subjects: { id: string; name: string }[]; topics: { id: string; name: string; subject_id: string }[] }) {
  const [n, setN] = useState(note);
  const [tags, setTags] = useState(note.tags.join(', '));
  const [preview, setPreview] = useState(!!note.id);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const save = () => start(async () => {
    const r = await saveNote({ ...n, tags: tags.split(',').map((t) => t.trim()).filter(Boolean) });
    if (!r.ok) { toast({ title: r.error, tone: 'error' }); return; }
    toast({ title: r.message!, tone: 'success' });
    setPreview(true);
    if (!n.id) router.replace(`/notes?open=${r.data!.id}`);
  });
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Input value={n.title} onChange={(e) => setN({ ...n, title: e.target.value })} placeholder="Note title" className="font-display text-base font-semibold" aria-label="Title" maxLength={200} />
        <Button variant="ghost" size="icon" onClick={() => setPreview(!preview)} aria-label={preview ? 'Edit' : 'Preview'}>{preview ? <Pencil /> : <Eye />}</Button>
      </div>
      {preview ? <div className="min-h-[240px] rounded-md border p-4"><Markdown>{n.body_md || '_Empty note_'}</Markdown></div> :
        <Textarea value={n.body_md} onChange={(e) => setN({ ...n, body_md: e.target.value })} className="min-h-[280px] font-mono text-sm" placeholder="Markdown and $maths$ supported…" aria-label="Note body" />}
      <div className="grid gap-3 sm:grid-cols-3">
        <div><Label className="text-xs">Subject</Label><Select value={n.subject_id ?? ''} onChange={(e) => setN({ ...n, subject_id: e.target.value || null, topic_id: null })} className="mt-1"><option value="">—</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
        <div><Label className="text-xs">Topic</Label><Select value={n.topic_id ?? ''} onChange={(e) => setN({ ...n, topic_id: e.target.value || null })} className="mt-1"><option value="">—</option>{topics.filter((t) => !n.subject_id || t.subject_id === n.subject_id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div>
        <div><Label className="text-xs">Tags (comma separated)</Label><Input value={tags} onChange={(e) => setTags(e.target.value)} className="mt-1" placeholder="formula, revise" /></div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={n.in_revision_list} onChange={(e) => setN({ ...n, in_revision_list: e.target.checked })} className="accent-[hsl(var(--primary))]" /> In my revision list</label>
        <div className="flex-1" />
        {n.id && <form action={deleteNote.bind(null, n.id)} onSubmit={(e) => { if (!confirm('Delete this note?')) e.preventDefault(); }}><Button variant="ghost" className="text-danger"><Trash2 /> Delete</Button></form>}
        <Button onClick={save} disabled={pending || !n.title.trim()}>{pending ? <Loader2 className="animate-spin" /> : <Save />} Save</Button>
      </div>
    </div>
  );
}
