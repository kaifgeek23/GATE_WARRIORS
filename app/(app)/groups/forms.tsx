'use client';
import { useActionState, useState, useTransition } from 'react';
import { Send } from 'lucide-react';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SubmitButton } from '@/components/ui/submit-button';
import { FormAlert } from '@/components/auth-form-bits';
import { useToast } from '@/components/ui/toast';
import { createGroup, joinGroup, postToGroup, updateTarget } from './actions';

export function CreateGroupForm() {
  const [state, action] = useActionState(createGroup, undefined);
  return (
    <form action={action} className="space-y-3">
      <FormAlert error={state?.error} />
      <div><Label htmlFor="gname">Group name</Label><Input id="gname" name="name" required minLength={3} maxLength={60} className="mt-1.5" /></div>
      <div><Label htmlFor="gdesc">Description</Label><Textarea id="gdesc" name="description" maxLength={500} className="mt-1.5" /></div>
      <div><Label htmlFor="gt">Weekly target (questions per member)</Label><Input id="gt" name="target" type="number" min={0} max={5000} defaultValue={50} className="mt-1.5" /></div>
      <SubmitButton pendingText="Creating…">Create group</SubmitButton>
    </form>
  );
}

export function JoinGroupForm() {
  const [state, action] = useActionState(joinGroup, undefined);
  return (
    <form action={action} className="space-y-3">
      <FormAlert error={state?.error} />
      <div><Label htmlFor="code">Invite code</Label><Input id="code" name="code" placeholder="e.g. 3fa9c01b2d4e" className="mt-1.5 font-mono" /></div>
      <SubmitButton variant="secondary" pendingText="Joining…">Join</SubmitButton>
    </form>
  );
}

export function PostComposer({ groupId, notes }: { groupId: string; notes: { id: string; title: string }[] }) {
  const [kind, setKind] = useState<'discussion' | 'note' | 'achievement' | 'question'>('discussion');
  const [body, setBody] = useState('');
  const [noteId, setNoteId] = useState('');
  const [qlink, setQlink] = useState('');
  const [pending, start] = useTransition();
  const toast = useToast();
  const qid = qlink.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/)?.[0] ?? null;
  return (
    <form className="space-y-2" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await postToGroup(groupId, { body, kind, noteId: kind === 'note' ? noteId || null : null, questionId: kind === 'question' ? qid : null });
        toast(r.ok ? { title: r.message!, tone: 'success' } : { title: r.error, tone: 'error' });
        if (r.ok) { setBody(''); setQlink(''); }
      });
    }}>
      <div className="flex flex-wrap gap-2">
        <Select value={kind} onChange={(e) => setKind(e.target.value as any)} className="w-auto" aria-label="Post type">
          <option value="discussion">Discussion</option><option value="question">Discuss a question</option><option value="note">Share a note</option><option value="achievement">Share an achievement</option>
        </Select>
        {kind === 'note' && <Select value={noteId} onChange={(e) => setNoteId(e.target.value)} className="w-auto flex-1" aria-label="Note" required><option value="">Choose one of your notes…</option>{notes.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}</Select>}
        {kind === 'question' && <Input value={qlink} onChange={(e) => setQlink(e.target.value)} placeholder="Paste the question link" className="flex-1" aria-label="Question link" />}
      </div>
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={kind === 'question' ? 'What is confusing about it?' : 'Write something to the group…'} maxLength={5000} required />
      <div className="flex justify-end"><Button disabled={pending || !body.trim() || (kind === 'note' && !noteId) || (kind === 'question' && !qid)}><Send /> Post</Button></div>
    </form>
  );
}

export function TargetEditor({ groupId, value }: { groupId: string; value: number }) {
  const [v, setV] = useState(value);
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await updateTarget(groupId, v); toast(r.ok ? { title: r.message!, tone: 'success' } : { title: r.error, tone: 'error' }); }); }}>
      <div><Label htmlFor="tgt" className="text-xs">Weekly target / member</Label><Input id="tgt" type="number" min={0} max={5000} value={v} onChange={(e) => setV(Number(e.target.value))} className="mt-1 h-8 w-28" /></div>
      <Button size="sm" variant="secondary" disabled={pending}>Set</Button>
    </form>
  );
}
