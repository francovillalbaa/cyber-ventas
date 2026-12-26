import Link from 'next/link';
import { createClientAction } from '@/modules/simple/actions';

export default function NewClientPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/clientes" className="text-xs text-muted-foreground hover:text-foreground">
            ← Volver a clientes
          </Link>
          <h1 className="text-xl font-semibold tracking-tight mt-0.5">Nuevo cliente</h1>
        </div>
      </div>

      <ClientForm />
    </div>
  );
}

function ClientForm() {
  return (
    <div className="bg-card border border-border rounded-xl p-6 max-w-md">
      <form action={createClientAction as any} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">
            Nombre y apellido *
          </label>
          <input
            name="full_name"
            required
            className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
            placeholder="Juan Pérez"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              DNI / CUIT
            </label>
            <input
              name="doc_number"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
              placeholder="12345678"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Teléfono
            </label>
            <input
              name="phone"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
              placeholder="351 1234567"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              WhatsApp
            </label>
            <input
              name="whatsapp"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
              placeholder="351 1234567"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Correo electrónico
            </label>
            <input
              name="email"
              type="email"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
              placeholder="cliente@email.com"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">
            Observaciones
          </label>
          <textarea
            name="notes"
            rows={3}
            className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
            placeholder="Notas sobre el cliente..."
          />
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Link
            href="/clientes"
            className="px-4 py-2 rounded-lg text-sm border border-border text-muted-foreground hover:bg-muted"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground"
          >
            Guardar cliente
          </button>
        </div>
      </form>
    </div>
  );
}
