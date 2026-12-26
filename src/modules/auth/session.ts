import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';

export type UserRole = 'ADMIN' | 'SELLER';

export interface CurrentSession {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}

export async function getCurrentSession(): Promise<CurrentSession | null> {
  const supabase = await createServerSupabase();
  const {
    data: { user },
    error: authError
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, is_active')
    .eq('id', user.id)
    .single();

  if (profileError || !profile || !profile.is_active) return null;

  return {
    userId: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role as UserRole,
    isActive: profile.is_active
  };
}

export async function requireSession(): Promise<CurrentSession> {
  const session = await getCurrentSession();
  if (!session) redirect('/login');
  return session;
}

export async function requireAdmin(): Promise<CurrentSession> {
  const session = await requireSession();
  if (session.role !== 'ADMIN') redirect('/dashboard');
  return session;
}
