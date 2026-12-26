'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { createProductAdminAction } from '@/modules/products/actions';

interface CategoryOption {
  id: string;
  name: string;
}

interface NewProductModalProps {
  categories: CategoryOption[];
  onSuccess?: () => void;
}

export function NewProductModal({ categories, onSuccess }: NewProductModalProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    sku: '',
    ean: '',
    name: '',
    brand: '',
    model: '',
    category_id: '',
    supplier_id: '',
    cost_currency: 'USD' as 'USD' | 'ARS',
    net_cost: '',
    tax_rate: '21',
    internal_tax_amount: '0',
    cost_tax_included: 'false',
    availability: 'IN_STOCK' as 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'ON_REQUEST'
  });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const res = await createProductAdminAction({
      sku: form.sku,
      ean: form.ean || null,
      name: form.name,
      brand: form.brand || null,
      model: form.model || null,
      category_id: form.category_id || null,
      supplier_id: form.supplier_id || null,
      cost_currency: form.cost_currency,
      net_cost: Number(form.net_cost) || 0,
      tax_rate: Number(form.tax_rate) || 0,
      internal_tax_amount: Number(form.internal_tax_amount) || 0,
      cost_tax_included: form.cost_tax_included === 'true',
      availability: form.availability
    });

    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? 'Error al guardar.');
      return;
    }
    setOpen(false);
    setForm({
      sku: '',
      ean: '',
      name: '',
      brand: '',
      model: '',
      category_id: '',
      supplier_id: '',
      cost_currency: 'USD',
      net_cost: '',
      tax_rate: '21',
      internal_tax_amount: '0',
      cost_tax_included: 'false',
      availability: 'IN_STOCK'
    });
    onSuccess?.();
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:opacity-95"
      >
        <Plus className="w-4 h-4" />
        Nuevo producto
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="w-full max-w-lg bg-card border border-border rounded-xl p-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-2.5 mb-4">
              <h2 className="text-base font-semibold">Nuevo producto</h2>
              <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-muted">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">SKU *</label>
                  <input
                    name="sku"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="ABC-123"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">EAN (código de barras)</label>
                  <input
                    name="ean"
                    value={form.ean}
                    onChange={(e) => setForm({ ...form, ean: e.target.value })}
                    placeholder="7890123456789"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-muted-foreground mb-1">Nombre *</label>
                <input
                  name="name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Memoria RAM 16GB DDR4"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Marca</label>
                  <input
                    name="brand"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="Corsair"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Modelo</label>
                  <input
                    name="model"
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    placeholder="CMK16GX4M2B3200C16"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Categoría</label>
                  <select
                    name="category_id"
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                  >
                    <option value="">Sin categoría</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Disponibilidad</label>
                  <select
                    name="availability"
                    value={form.availability}
                    onChange={(e) => setForm({ ...form, availability: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                  >
                    <option value="IN_STOCK">En stock</option>
                    <option value="LOW_STOCK">Stock bajo</option>
                    <option value="OUT_OF_STOCK">Sin stock</option>
                    <option value="ON_REQUEST">Por pedido</option>
                  </select>
                </div>
              </div>

              <div className="bg-background border border-border rounded-lg p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground">Costo</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">Moneda del costo</label>
                    <select
                      name="cost_currency"
                      value={form.cost_currency}
                      onChange={(e) => setForm({ ...form, cost_currency: e.target.value as any })}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                    >
                      <option value="USD">USD</option>
                      <option value="ARS">ARS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">Costo neto</label>
                    <input
                      type="number"
                      step="0.01"
                      name="net_cost"
                      value={form.net_cost}
                      onChange={(e) => setForm({ ...form, net_cost: e.target.value })}
                      placeholder="0"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">Alícuota IVA (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      name="tax_rate"
                      value={form.tax_rate}
                      onChange={(e) => setForm({ ...form, tax_rate: e.target.value })}
                      placeholder="21"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">Impuesto interno</label>
                    <input
                      type="number"
                      step="0.01"
                      name="internal_tax_amount"
                      value={form.internal_tax_amount}
                      onChange={(e) => setForm({ ...form, internal_tax_amount: e.target.value })}
                      placeholder="0"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1 flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={form.cost_tax_included === 'true'}
                      onChange={(e) =>
                        setForm({ ...form, cost_tax_included: e.target.checked ? 'true' : 'false' })
                      }
                      className="rounded border-border text-primary focus:ring-primary"
                    />
                    El costo ya incluye impuestos
                  </label>
                </div>
              </div>

              {error && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 rounded-lg text-xs border border-border"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-primary text-primary-foreground disabled:opacity-60"
                >
                  {saving ? 'Guardando...' : 'Guardar producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
