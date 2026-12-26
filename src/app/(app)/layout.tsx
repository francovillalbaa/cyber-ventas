import { AppShell } from '@/components/layout/app-shell';
import { createServerSupabase } from '@/lib/supabase/server';
import { requireSession } from '@/modules/auth/session';

export const dynamic = 'force-dynamic';

export default async function ProtectedAppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const supabase = await createServerSupabase();

  const { count } = await supabase
    .from('followups')
    .select('id', { count: 'exact', head: true })
    .in('status', ['PENDING', 'OVERDUE']);

  return (
    <AppShell
      user={{
        fullName: session.fullName,
        email: session.email,
        role: session.role
      }}
      pendingFollowupsCount={count ?? 0}
    >
      {children}
    </AppShell>
  );
}
