'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, X, LogOut } from 'lucide-react';

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-border bg-background sticky top-0 z-20">
      <div className="flex items-center justify-between px-4 py-3">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs">
            CL
          </div>
          <span className="font-semibold text-sm tracking-tight">CYBERLINK</span>
        </Link>

        <div className="hidden md:flex items-center gap-6">
          <NavLink href="/dashboard" label="Dashboard" pathname={pathname} />
          <NavLink href="/clientes" label="Clientes" pathname={pathname} />
          <NavLink href="/presupuestos" label="Presupuestos" pathname={pathname} />
          <NavLink href="/productos" label="Productos" pathname={pathname} />
          <NavLink href="/seguimientos" label="Seguimientos" pathname={pathname} />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              router.push('/login');
            }}
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Cerrar sesión
          </button>
          <button
            className="md:hidden p-1"
            onClick={() => setOpen((o) => !o)}
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden border-t border-border bg-background">
          <div className="px-4 py-3 space-y-2">
            <NavLinkMobile href="/dashboard" label="Dashboard" pathname={pathname} onClick={() => setOpen(false)} />
            <NavLinkMobile href="/clientes" label="Clientes" pathname={pathname} onClick={() => setOpen(false)} />
            <NavLinkMobile href="/presupuestos" label="Presupuestos" pathname={pathname} onClick={() => setOpen(false)} />
            <NavLinkMobile href="/productos" label="Productos" pathname={pathname} onClick={() => setOpen(false)} />
            <NavLinkMobile href="/seguimientos" label="Seguimientos" pathname={pathname} onClick={() => setOpen(false)} />
            <button
              onClick={() => {
                router.push('/login');
                setOpen(false);
              }}
              className="w-full text-left text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <LogOut className="w-4 h-4 mr-2" /> Cerrar sesión
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function NavLink({ href, label, pathname }: { href: string; label: string; pathname: string }) {
  const isActive = pathname === href;
  return (
    <Link
      href={href}
      className={`text-xs font-medium transition ${
        isActive ? 'text-primary' : 'text-muted-foreground hover:text-primary'
      }`}
    >
      {label}
    </Link>
  );
}

function NavLinkMobile({ href, label, pathname, onClick }: { href: string; label: string; pathname: string; onClick: () => void }) {
  const isActive = pathname === href;
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`block px-3 py-2 text-sm font-medium transition ${
        isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-primary'
      }`}
    >
      {label}
    </Link>
  );
}
