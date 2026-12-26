'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { formatARS } from '@/lib/money';

interface Product {
  id: string;
  sku: string;
  name: string;
  price_list: number;
  price_cash: number;
}

interface QuoteItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

interface QuoteItemSelectorProps {
  products: Product[];
  initialItems?: QuoteItem[];
}

export function QuoteItemSelector({ products, initialItems = [] }: QuoteItemSelectorProps) {
  const [items, setItems] = useState<QuoteItem[]>(initialItems);

  function addItem(product: Product) {
    const existing = items.find((i) => i.productId === product.id);
    if (existing) {
      setItems(
        items.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i
        )
      );
    } else {
      setItems([...items, { productId: product.id, productName: product.name, quantity: 1, unitPrice: product.price_list }]);
    }
  }

  function removeItem(index: number) {
    setItems(items.filter((_, i) => i !== index));
  }

  function updateQuantity(index: number, value: number) {
    const q = Math.max(1, value || 1);
    setItems(items.map((i, idx) => (idx === index ? { ...i, quantity: q } : i)));
  }

  const total = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);

  return (
    <div className="space-y-3">
      {items.length === 0 ? (
        <div className="text-xs text-muted-foreground text-center py-4">
          No hay productos seleccionados.
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={item.productId} className="flex items-center gap-2 bg-background border border-border rounded-lg p-2.5">
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium">{item.productName}</div>
                <div className="text-xs text-muted-foreground">
                  {formatARS(item.unitPrice)} c/u
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  value={item.quantity}
                  onChange={(e) => updateQuantity(index, Number(e.target.value))}
                  className="w-12 text-center px-1.5 py-1 text-xs rounded border border-border bg-background tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => removeItem(index)}
                  className="text-muted-foreground hover:text-red-600"
                  aria-label="Quitar producto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="text-right w-20 text-xs font-semibold tabular-nums">
                {formatARS(item.unitPrice * item.quantity)}
              </div>
            </div>
          ))}
          <div className="pt-2 border-t border-border flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total:</span>
            <span className="text-sm font-bold tabular-nums">{formatARS(total)}</span>
          </div>
        </div>
      )}
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <p className="text-xs text-muted-foreground">
        {items.length} producto{items.length !== 1 ? 's' : ''} · {formatARS(total)}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {products.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => addItem(p)}
            className="flex flex-col items-center p-3 rounded-lg border border-border bg-background hover:border-primary hover:bg-primary/5 transition text-left"
          >
            <div className="text-xs font-mono text-muted-foreground mb-1">{p.sku}</div>
            <div className="text-xs font-medium truncate" title={p.name}>{p.name}</div>
            <div className="text-xs text-right text-emerald-700 font-medium">
              {formatARS(Number(p.price_list))}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
