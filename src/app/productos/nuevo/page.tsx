import Link from 'next/link';
import { createProductAction } from '@/modules/simple/actions';

export default function NewProductPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/productos" className="text-xs text-muted-foreground hover:text-foreground">
            ← Volver a productos
          </Link>
          <h1 className="text-xl font-semibold tracking-tight mt-0.5">Nuevo producto</h1>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-6 max-w-md">
        <form action={createProductAction as any} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">SKU *</label>
            <input
              name="sku"
              required
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
              placeholder="PC-001"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Nombre *</label>
            <input
              name="name"
              required
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
              placeholder="Notebook Lenovo IdeaPad 3"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Marca</label>
            <input
              name="brand"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
              placeholder="Lenovo"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Precio Lista *</label>
              <input
                name="price_list"
                type="number"
                step="0.01"
                required
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Precio Contado *</label>
              <input
                name="price_cash"
                type="number"
                step="0.01"
                required
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                placeholder="0"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Link
              href="/productos"
              className="px-4 py-2 rounded-lg text-sm border border-border text-muted-foreground hover:bg-muted"
            >
              Cancelar
            </Link>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground"
            >
              Guardar producto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
