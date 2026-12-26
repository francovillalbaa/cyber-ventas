'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { createClientAction } from '@/modules/clients/actions';

export function NewClientModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const res = await createClientAction({
      full_name: fd.get('full_name'),
      doc_type: fd.get('doc_type') || null,
      doc_number: fd.get('doc_number') || '',
      phone: fd.get('phone') || null,
      whatsapp: fd.get('whatsapp') || null,
      email: fd.get('email') || null,
      notes: fd.get('notes') || null
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? 'Error al guardar.');
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:opacity-95"
      >
        <Plus className="w-4 h-4" />
        Nuevo cliente
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="w-full max-w-md bg-card border border-border rounded-xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h2 className="text-base font-semibold">Registrar cliente</h2>
              <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-muted">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Nombre y apellido *</label>
                <input name="full_name" required className="w-full px-3 py-2 rounded-lg border border-border bg-background" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Tipo</label>
                  <select name="doc_type" className="w-full px-2 py-2 rounded-lg border border-border bg-background">
                    <option value="DNI">DNI</option>
                    <option value="CUIT">CUIT</option>
                    <option value="PASAPORTE">Pasaporte</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-muted-foreground mb-1">Número</label>
                  <input name="doc_number" className="w-full px-3 py-2 rounded-lg border border-border bg-background" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Teléfono</label>
                  <input name="phone" className="w-full px-3 py-2 rounded-lg border border-border bg-background" />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">WhatsApp</label>
                  <input name="whatsapp" className="w-full px-3 py-2 rounded-lg border border-border bg-background" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Correo electrónico</label>
                <input name="email" type="email" className="w-full px-3 py-2 rounded-lg border border-border bg-background" />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Observaciones</label>
                <textarea name="notes" rows={2} className="w-full px-3 py-2 rounded-lg border border-border bg-background" />
              </div>
              {error && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 rounded-lg text-xs border border-border">
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-medium bg-primary text-primary-foreground disabled:opacity-60">
                  {saving ? 'Guardando...' : 'Guardar cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
