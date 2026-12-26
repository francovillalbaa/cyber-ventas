import { cn } from '@/lib/utils';

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  PENDING: { label: 'Pendiente', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  IN_FOLLOWUP: { label: 'En seguimiento', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  IN_NEGOTIATION: { label: 'En negociación', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  WON: { label: 'Vendido', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOST: { label: 'Perdido', className: 'bg-red-50 text-red-700 border-red-200' },
  EXPIRED: { label: 'Vencido', className: 'bg-slate-100 text-slate-600 border-slate-200' },
  OVERDUE: { label: 'Atrasado', className: 'bg-red-50 text-red-700 border-red-200' },
  DONE: { label: 'Realizado', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  RESCHEDULED: { label: 'Reprogramado', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  IN_STOCK: { label: 'En stock', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOW_STOCK: { label: 'Stock bajo', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  OUT_OF_STOCK: { label: 'Sin stock', className: 'bg-red-50 text-red-700 border-red-200' },
  ON_REQUEST: { label: 'A pedido', className: 'bg-slate-100 text-slate-700 border-slate-200' }
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const entry = STATUS_MAP[status] ?? {
    label: status,
    className: 'bg-slate-100 text-slate-600 border-slate-200'
  };
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap',
        entry.className,
        className
      )}
    >
      {entry.label}
    </span>
  );
}
