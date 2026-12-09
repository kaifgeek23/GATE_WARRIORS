'use client';
import { useActionState, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { Input, Label, Select } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { FormAlert } from '@/components/auth-form-bits';
import { Avatar } from '@/components/ui/avatar';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import type { Profile } from '@/lib/types';
import { changePassword, saveNotificationPrefs, saveProfile, setAvatarUrl } from './actions';

export function ProfileForm({ profile, subjects }: { profile: Profile; subjects: { id: string; name: string }[] }) {
  const [state, action] = useActionState(saveProfile, undefined);
  const year = new Date().getFullYear();
  return (
    <form action={action} className="space-y-4">
      <FormAlert error={state?.error} message={state?.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="full_name">Full name</Label><Input id="full_name" name="full_name" defaultValue={profile.full_name} className="mt-1.5" required /></div>
        <div><Label htmlFor="username">Username</Label><Input id="username" name="username" defaultValue={profile.username ?? ''} className="mt-1.5" required /></div>
        <div><Label htmlFor="target_year">Target GATE year</Label><Select id="target_year" name="target_year" defaultValue={profile.target_year ?? year + 1} className="mt-1.5">{Array.from({ length: 6 }, (_, i) => year + i).map((y) => <option key={y}>{y}</option>)}</Select></div>
        <div><Label htmlFor="exam_date">Exam date</Label><Input id="exam_date" name="exam_date" type="date" defaultValue={profile.exam_date ?? ''} className="mt-1.5" /></div>
        <div><Label htmlFor="prep_level">Preparation level</Label><Select id="prep_level" name="prep_level" defaultValue={profile.prep_level} className="mt-1.5"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></Select></div>
        <div><Label htmlFor="daily_hours">Daily study hours</Label><Input id="daily_hours" name="daily_hours" type="number" step={0.5} min={0.5} max={16} defaultValue={profile.daily_hours} className="mt-1.5" /></div>
        <div><Label htmlFor="target_score">Target score (optional)</Label><Input id="target_score" name="target_score" type="number" min={0} max={100} defaultValue={profile.target_score ?? ''} className="mt-1.5" /></div>
        <div><Label htmlFor="preferred_time">Preferred study time</Label><Select id="preferred_time" name="preferred_time" defaultValue={profile.preferred_time ?? 'morning'} className="mt-1.5">
          <option value="early_morning">Early morning</option><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option><option value="night">Night</option></Select></div>
        <div><Label htmlFor="timezone">Timezone</Label><Input id="timezone" name="timezone" defaultValue={profile.timezone} className="mt-1.5" /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset><legend className="text-sm font-medium">Completed subjects</legend><div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">{subjects.map((s) => <label key={s.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="completed_subject_ids" value={s.id} defaultChecked={profile.completed_subject_ids.includes(s.id)} className="accent-[hsl(var(--primary))]" />{s.name}</label>)}</div></fieldset>
        <fieldset><legend className="text-sm font-medium">Weak subjects</legend><div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">{subjects.map((s) => <label key={s.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="weak_subject_ids" value={s.id} defaultChecked={profile.weak_subject_ids.includes(s.id)} className="accent-[hsl(var(--primary))]" />{s.name}</label>)}</div></fieldset>
      </div>
      <SubmitButton pendingText="Saving…">Save profile</SubmitButton>
    </form>
  );
}

const LABELS: Record<string, string> = { daily_reminder: 'Daily study reminder', pending_tasks: 'Pending / overdue task reminders', revision: 'Revision reminders (flashcards due)', mock_announcements: 'Mock test announcements', weekly_summary: 'Weekly performance summary', streak: 'Study streak alerts' };
export function NotificationForm({ prefs }: { prefs: Record<string, boolean> }) {
  const [state, action] = useActionState(saveNotificationPrefs, undefined);
  return (
    <form action={action} className="space-y-3">
      <FormAlert error={state?.error} message={state?.message} />
      {Object.keys(LABELS).map((k) => (
        <label key={k} className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">{LABELS[k]}<input type="checkbox" name={k} defaultChecked={prefs[k] ?? true} className="h-4 w-4 accent-[hsl(var(--primary))]" /></label>
      ))}
      <SubmitButton variant="secondary" pendingText="Saving…">Save preferences</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="space-y-3">
      <FormAlert error={state?.error} message={state?.message} />
      <div><Label htmlFor="password">New password</Label><Input id="password" name="password" type="password" autoComplete="new-password" className="mt-1.5" /></div>
      <SubmitButton variant="secondary" pendingText="Updating…">Update password</SubmitButton>
    </form>
  );
}

/** Uploads to Supabase Storage bucket "avatars" under the user's own folder (enforced by storage policies). */
export function AvatarUpload({ userId, name, url }: { userId: string; name: string; url: string | null }) {
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState(url);
  const toast = useToast();
  const onFile = async (f?: File) => {
    if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) return toast({ title: 'Use PNG, JPEG or WebP', tone: 'error' });
    if (f.size > 1024 * 1024) return toast({ title: 'Image must be under 1 MB', tone: 'error' });
    setBusy(true);
    try {
      const supabase = createClient();
      const path = `${userId}/avatar-${Date.now()}.${f.type.split('/')[1]}`;
      const { error } = await supabase.storage.from('avatars').upload(path, f, { contentType: f.type, upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      await setAvatarUrl(data.publicUrl);
      setCurrent(data.publicUrl);
      toast({ title: 'Avatar updated', tone: 'success' });
    } catch (e) { toast({ title: e instanceof Error ? e.message : 'Upload failed — is the avatars bucket set up?', tone: 'error' }); }
    finally { setBusy(false); }
  };
  return (
    <div className="flex items-center gap-4">
      <Avatar name={name} url={current} size={64} />
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload photo
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {current && <button className="text-xs text-muted-foreground hover:text-danger" onClick={async () => { await setAvatarUrl(null); setCurrent(null); }}>Remove</button>}
    </div>
  );
}
