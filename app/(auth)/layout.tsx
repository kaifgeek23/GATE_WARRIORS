import { Logo } from '@/components/layout/logo';
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden border-r bg-sidebar lg:block">
        <div className="grid-bg absolute inset-0 opacity-60" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Logo />
          <div>
            <p className="font-display text-3xl font-semibold leading-tight">“Consistency beats intensity.<br />Show up, solve, review, repeat.”</p>
            <p className="mt-4 max-w-sm text-sm text-muted-foreground">Daily plans, practice with step-by-step solutions, weekly mocks and analytics — all in one place.</p>
          </div>
          <p className="text-xs text-muted-foreground">GATE Warriors · GATE CS &amp; IT</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-5 py-10"><div className="w-full max-w-md">{children}</div></div>
    </div>
  );
}
