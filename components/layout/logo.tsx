import Link from 'next/link';
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5" aria-label="GATE Warriors home">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-blue text-primary-foreground shadow-glow">
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 18 12 4l8 14" /><path d="M8 12h8" />
        </svg>
      </span>
      {!compact && <span className="font-display text-[15px] font-bold tracking-tight">GATE <span className="text-primary">Warriors</span></span>}
    </Link>
  );
}
