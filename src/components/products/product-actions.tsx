'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { NewProductModal } from '@/components/products/new-product-modal';

interface ProductActionsProps {
  categories: Array<{ id: string; name: string }>;
  isAdmin: boolean;
}

export function ProductActions({ categories, isAdmin }: ProductActionsProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Productos y catálogo</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          {isAdmin
            ? 'Vista ADMINISTRADOR: incluye proveedor y costo final.'
            : 'Vista VENDEDOR: precios finales en ARS con IVA incluido.'}
        </p>
      </div>
      <div className="flex gap-2">
        {isAdmin && (
          <>
            <button
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:opacity-95"
            >
              <PlusIcon className="w-4 h-4" />
              Nuevo producto
            </button>
            <Link
              href="/proveedores"
              className="px-3.5 py-2 rounded-lg text-sm font-medium border border-border bg-card hover:bg-muted"
            >
              Importar Excel / CSV
            </Link>
          </>
        )}
        {!isAdmin && (
          <Link
            href="/proveedores"
            className="px-3.5 py-2 rounded-lg text-sm font-medium border border-border bg-card hover:bg-muted"
          >
            Proveedores
          </Link>
        )}
      </div>

      {open && (
        <NewProductModal categories={categories} onSuccess={() => {
          setOpen(false);
          router.refresh();
        }} />
      )}
    </div>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}
