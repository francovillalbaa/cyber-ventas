'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { D, formatARS, roundMoney } from '@/lib/money';
import { checkPcCompatibility, PC_SLOT_LABELS, type PcSlot, type ProductSpecs } from '@/modules/products/compatibility';
import { createQuoteAction } from '@/modules/quotes/actions';
import { createClientAction } from '@/modules/clients/actions';

export interface BuilderClientOption {
  id: string;
  full_name: string;
  doc_number: string | null;
}

export interface BuilderProductOption {
  id: string;
  sku: string;
  name: string;
  brand: string | null;
  sale_list_price: number;
  sale_cash_price: number;
  specs: ProductSpecs;
  pc_slot: PcSlot | null;
}

export interface BuilderProfileOption {
  id: string;
  name: string;
  is_default: boolean;
  cash_discount_pct: number;
  max_seller_discount_pct: number;
}

interface DraftItem {
  product: BuilderProductOption;
  quantity: number;
  pcSlot: PcSlot;
}

export function QuoteBuilder({
  clients,
  products,
  profiles,
  initialClientId,
  isAdmin
}: {
  clients: BuilderClientOption[];
  products: BuilderProductOption[];
  profiles: BuilderProfileOption[];
  initialClientId?: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const defaultProfile = profiles.find((p) => p.is_default) ?? profiles[0];

  const [mode, setMode] = useState<'STANDARD' | 'PC_BUILD'>('STANDARD');
  const [clientId, setClientId] = useState(initialClientId || clients[0]?.id || '');
  const [profileId, setProfileId] = useState(defaultProfile?.id || '');
  const [search, setSearch] = useState('');
  const [discountPct, setDiscountPct] = useState(0);
  const [notes, setNotes] = useState('Validez del presupuesto: 7 días corridos. Precios en ARS con IVA incluido.');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showCreateClient, setShowCreateClient] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);
  const [newClientError, setNewClientError] = useState<string | null>(null);
  const [newClientForm, setNewClientForm] = useState({
    full_name: '',
    doc_type: 'DNI' as 'DNI' | 'CUIT' | 'PASAPORTE',
    doc_number: '',
    phone: '',
    whatsapp: '',
    email: '',
    notes: ''
  });
  const [clientOptions, setClientOptions] = useState<BuilderClientOption[]>(clients);

  const activeProfile = profiles.find((p) => p.id === profileId) ?? defaultProfile;
  const maxDiscount = isAdmin ? 100 : Number(activeProfile?.max_seller_discount_pct ?? 0);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products.slice(0, 8);
    return products
      .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .slice(0, 8);
  }, [products, search]);

  const { subtotalList, subtotalCash, totalList, totalCash } = useMemo(() => {
    let subL = D(0);
    let subC = D(0);
    for (const it of items) {
      subL = subL.plus(roundMoney(D(it.product.sale_list_price).mul(it.quantity)));
      subC = subC.plus(roundMoney(D(it.product.sale_cash_price).mul(it.quantity)));
    }
    const factor = D(1).minus(D(discountPct || 0).div(100));
    return {
      subtotalList: roundMoney(subL).toNumber(),
      subtotalCash: roundMoney(subC).toNumber(),
      totalList: roundMoney(subL.mul(factor)).toNumber(),
      totalCash: roundMoney(subC.mul(factor)).toNumber()
    };
  }, [items, discountPct]);

  const compatWarnings = useMemo(() => {
    if (mode !== 'PC_BUILD') return [];
    return checkPcCompatibility(
      items.map((it) => ({ name: it.product.name, pcSlot: it.pcSlot, specs: it.product.specs }))
    );
  }, [items, mode]);

  function addItem(product: BuilderProductOption) {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        return prev.map((it, i) => (i === idx ? { ...it, quantity: it.quantity + 1 } : it));
      }
      return [...prev, { product, quantity: 1, pcSlot: product.pc_slot ?? 'OTHER' }];
    });
  }

  async function handleSave() {
    setError(null);
    if (!clientId) {
      setError('Seleccioná un cliente.');
      return;
    }
    if (items.length === 0) {
      setError('Agregá al menos un producto al presupuesto.');
      return;
    }
    setSaving(true);
    const res = await createQuoteAction({
      clientId,
      quoteType: mode,
      pricingProfileId: profileId || null,
      paymentMode: 'BOTH',
      discountType: discountPct > 0 ? 'PERCENT' : 'NONE',
      discountValue: discountPct,
      notes,
      items: items.map((it) => ({
        productId: it.product.id,
        quantity: it.quantity,
        pcSlot: mode === 'PC_BUILD' ? it.pcSlot : null,
        lineDiscountPct: 0
      }))
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.push(`/presupuestos/${res.quoteId}`);
  }

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    setNewClientError(null);
    setCreatingClient(true);
    try {
      const res = await createClientAction({
        full_name: newClientForm.full_name,
        doc_type: newClientForm.doc_type,
        doc_number: newClientForm.doc_number || null,
        phone: newClientForm.phone || null,
        whatsapp: newClientForm.whatsapp || null,
        email: newClientForm.email || null,
        notes: newClientForm.notes || null
      });
      if (!res.ok) {
        setNewClientError(res.error ?? null);
        return;
      }
      const newClient: BuilderClientOption = {
        id: res.data!.id,
        full_name: newClientForm.full_name,
        doc_number: newClientForm.doc_number || null
      };
      setClientOptions((prev) => [...prev, newClient]);
      setClientId(res.data!.id);
      setShowCreateClient(false);
      setNewClientForm({
        full_name: '',
        doc_type: 'DNI',
        doc_number: '',
        phone: '',
        whatsapp: '',
        email: '',
        notes: ''
      });
    } catch {
      setNewClientError('No se pudo crear el cliente.');
    } finally {
      setCreatingClient(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Nuevo presupuesto</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Los importes se recalculan y validan en el servidor antes de guardar
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-border p-0.5 bg-card">
          <button
            type="button"
            onClick={() => setMode('STANDARD')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
              mode === 'STANDARD' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
            }`}
          >
            Convencional
          </button>
          <button
            type="button"
            onClick={() => setMode('PC_BUILD')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
              mode === 'PC_BUILD' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
            }`}
          >
            Armado de PC
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
        <div className="xl:col-span-2 space-y-4">
          <div className="bg-card border border-border rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex items-end gap-2">
              <label className="block text-xs font-medium text-muted-foreground mb-1 w-full">Cliente</label>
              <button
                type="button"
                onClick={() => setShowCreateClient(true)}
                className="px-3 py-2 text-sm font-medium rounded-lg border border-border bg-background hover:bg-muted transition text-primary disabled:opacity-60"
                disabled={creatingClient}
              >
                {creatingClient ? 'Creando...' : '+ Nuevo cliente'}
              </button>
            </div>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
            >
              {clientOptions.length === 0 && <option value="">No hay clientes registrados</option>}
              {clientOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} {c.doc_number ? `(${c.doc_number})` : ''}
                </option>
              ))}
            </select>

            {showCreateClient && (
              <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                <form onSubmit={handleCreateClient} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="col-span-full">
                      <label className="block text-xs font-medium text-muted-foreground mb-1">Nombre completo *</label>
                      <input
                        value={newClientForm.full_name}
                        onChange={(e) => setNewClientForm({ ...newClientForm, full_name: e.target.value })}
                        placeholder="Juan Pérez"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">
                        Tipo de documento
                      </label>
                      <select
                        value={newClientForm.doc_type}
                        onChange={(e) =>
                          setNewClientForm({
                            ...newClientForm,
                            doc_type: e.target.value as 'DNI' | 'CUIT' | 'PASAPORTE'
                          })
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                      >
                        <option value="DNI">DNI</option>
                        <option value="CUIT">CUIT</option>
                        <option value="PASAPORTE">Pasaporte</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">
                        Nro. de documento
                      </label>
                      <input
                        value={newClientForm.doc_number}
                        onChange={(e) => setNewClientForm({ ...newClientForm, doc_number: e.target.value })}
                        placeholder="12345678"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">
                        Teléfono / WhatsApp
                      </label>
                      <input
                        value={newClientForm.whatsapp}
                        onChange={(e) => setNewClientForm({ ...newClientForm, whatsapp: e.target.value })}
                        placeholder="351 1234567"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">
                      Correo electrónico
                    </label>
                    <input
                      type="email"
                      value={newClientForm.email}
                      onChange={(e) => setNewClientForm({ ...newClientForm, email: e.target.value })}
                      placeholder="cliente@email.com"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                    />
                  </div>
                  {newClientError && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                      {newClientError}
                    </div>
                  )}
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateClient(false)}
                      className="px-3 py-2 text-sm rounded-lg border border-border text-muted-foreground hover:bg-muted"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={creatingClient}
                      className="px-3 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground disabled:opacity-60"
                    >
                      {creatingClient ? 'Creando...' : 'Crear cliente'}
                    </button>
                  </div>
                </form>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Perfil comercial
              </label>
              <select
                value={profileId}
                onChange={(e) => setProfileId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {compatWarnings.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                <AlertTriangle className="w-4 h-4" />
                Alertas preventivas de compatibilidad
              </div>
              {compatWarnings.map((w, i) => (
                <div key={i} className="text-xs text-amber-900">
                  • {w.message}
                </div>
              ))}
            </div>
          )}

          <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Buscar productos</span>
              <span className="text-xs text-muted-foreground">ARS con IVA incluido</span>
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre o SKU..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {matches.length === 0 ? (
                <div className="col-span-full text-xs text-muted-foreground py-3 text-center">
                  {products.length === 0
                    ? 'No hay productos cargados en el sistema. Agregá productos primero.'
                    : 'No hay productos que coincidan con la búsqueda.'}
                </div>
              ) : (
                matches.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addItem(p)}
                    className="text-left p-2.5 rounded-lg border border-border hover:border-primary bg-background transition flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{p.name}</div>
                      <div className="text-xs text-muted-foreground font-mono">{p.sku}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-semibold tabular-nums">{formatARS(p.sale_list_price)}</div>
                      <div className="text-xs text-emerald-700 tabular-nums">
                        Cont. {formatARS(p.sale_cash_price)}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border text-sm font-semibold">
              {mode === 'PC_BUILD' ? 'Componentes seleccionados' : 'Productos'} ({items.length})
            </div>
            {items.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                Todavía no agregaste productos.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                      {mode === 'PC_BUILD' && <th className="px-3 py-2 font-medium">Categoría</th>}
                      <th className="px-3 py-2 font-medium">Producto</th>
                      <th className="px-3 py-2 font-medium text-center">Cant.</th>
                      <th className="px-3 py-2 font-medium text-right">Lista</th>
                      <th className="px-3 py-2 font-medium text-right">Contado</th>
                      <th className="px-2 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {items.map((it, idx) => (
                      <tr key={it.product.id}>
                        {mode === 'PC_BUILD' && (
                          <td className="px-3 py-2 text-xs text-muted-foreground">
                            {PC_SLOT_LABELS[it.pcSlot]}
                          </td>
                        )}
                        <td className="px-3 py-2">
                          <div className="font-medium text-xs sm:text-sm">{it.product.name}</div>
                          <div className="text-xs text-muted-foreground font-mono">{it.product.sku}</div>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="number"
                            min={1}
                            value={it.quantity}
                            onChange={(e) => {
                              const q = Math.max(1, Number(e.target.value) || 1);
                              setItems((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, quantity: q } : x))
                              );
                            }}
                            className="w-16 text-center px-1.5 py-1 text-xs rounded border border-border bg-background tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-xs sm:text-sm">
                          {formatARS(it.product.sale_list_price * it.quantity)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-xs sm:text-sm font-medium text-emerald-700">
                          {formatARS(it.product.sale_cash_price * it.quantity)}
                        </td>
                        <td className="px-2 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-muted-foreground hover:text-red-600"
                            aria-label="Quitar producto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-card border border-border rounded-xl p-4">
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Observaciones visibles en PDF y Excel
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
            />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 space-y-4 xl:sticky xl:top-6">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h2 className="text-sm font-semibold">Resumen</h2>
            <span className="text-xs text-muted-foreground">ARS IVA inc.</span>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal Lista</span>
              <span className="tabular-nums">{formatARS(subtotalList)}</span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-xs text-muted-foreground">
                Descuento % (máx {maxDiscount}%)
              </span>
              <input
                type="number"
                min={0}
                max={maxDiscount}
                value={discountPct}
                onChange={(e) => setDiscountPct(Math.min(maxDiscount, Math.max(0, Number(e.target.value) || 0)))}
                className="w-20 text-right px-2 py-1 text-xs rounded border border-border bg-background tabular-nums"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-background border border-border">
            <div className="text-xs text-muted-foreground">Total Lista / Tarjeta</div>
            <div className="text-xl font-bold tabular-nums">{formatARS(totalList)}</div>
          </div>

          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
            <div className="text-xs text-emerald-700 font-medium">
              Total Contado / Transferencia (-{activeProfile?.cash_discount_pct ?? 10}%)
            </div>
            <div className="text-xl font-bold tabular-nums text-emerald-700">
              {formatARS(totalCash)}
            </div>
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="w-full py-2.5 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:opacity-95 disabled:opacity-60"
          >
            {saving ? 'Guardando y generando documentos...' : 'Guardar y generar PDF + Excel'}
          </button>

          <p className="text-xs text-muted-foreground">
            Se programará automáticamente un seguimiento para las próximas 24 hs hábiles (horario ARG).
          </p>
        </div>
      </div>
    </div>
  );
}
