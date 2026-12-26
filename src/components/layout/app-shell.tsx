'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  BarChart3,
  Clock,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Shield,
  Store,
  Users,
  X
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/modules/auth/session';

interface AppShellProps {
  user: {
    fullName: string;
    email: string;
    role: UserRole;
  };
  pendingFollowupsCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, adminOnly: false },
  { href: '/presupuestos', label: 'Presupuestos', icon: FileText, adminOnly: false },
  { href: '/clientes', label: 'Clientes', icon: Users, adminOnly: false },
  { href: '/productos', label: 'Productos', icon: Package, adminOnly: false },
  { href: '/proveedores', label: 'Proveedores', icon: Store, adminOnly: true },
  { href: '/seguimientos', label: 'Seguimientos', icon: Clock, adminOnly: false, hasBadge: true },
  { href: '/estadisticas', label: 'Estadísticas', icon: BarChart3, adminOnly: false },
  { href: '/administracion', label: 'Administración', icon: Shield, adminOnly: true },
  { href: '/configuracion', label: 'Configuración', icon: Settings, adminOnly: true }
];

export function AppShell({ user, pendingFollowupsCount, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || user.role === 'ADMIN');

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const sidebarContent = (
    <>
      <div className="h-14 px-4 flex items-center justify-between border-b border-border">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs shrink-0">
            CL
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-sm leading-tight truncate">CYBERLINK</div>
            <div className="text-xs text-muted-foreground truncate">Gestión Comercial</div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="md:hidden p-1 rounded hover:bg-card"
          aria-label="Cerrar menú"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="p-2.5 space-y-0.5 flex-1 overflow-y-auto">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
                active
                  ? 'bg-primary text-primary-foreground font-medium'
                  : 'text-muted-foreground hover:text-foreground hover:bg-card'
              )}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                {item.label}
              </span>
              {item.hasBadge && pendingFollowupsCount > 0 && (
                <span
                  className={cn(
                    'text-xs px-1.5 py-0.5 rounded-full tabular-nums',
                    active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                  )}
                >
                  {pendingFollowupsCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-border space-y-2">
        <div className="px-1">
          <div className="text-xs font-medium truncate">{user.fullName}</div>
          <div className="text-xs text-muted-foreground">
            {user.role === 'ADMIN' ? 'Administrador' : 'Vendedor'}
          </div>
        </div>
        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-card border border-border transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Cerrar sesión
        </button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden md:flex md:flex-col w-60 shrink-0 bg-sidebar border-r border-border sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <aside className="w-64 bg-sidebar border-r border-border flex flex-col h-full shadow-xl">
            {sidebarContent}
          </aside>
          <div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-4 bg-card border-b border-border flex items-center justify-between gap-2 md:hidden sticky top-0 z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded-lg hover:bg-muted"
            aria-label="Abrir menú"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-semibold text-sm">CYBERLINK</span>
          <div className="w-8" />
        </header>
        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
