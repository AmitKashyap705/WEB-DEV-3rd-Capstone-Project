import { X, Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { formatCurrency } from '../lib/api.ts';
import type { Product } from '../types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({ product, onClose, onAddToCart }: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);

  if (!product) return null;

  const outOfStock = product.stock <= 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-3xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2">
        <div className="aspect-[4/3] md:aspect-auto md:h-full bg-slate-100 border-b md:border-b-0 md:border-r border-slate-200">
          <ProductVisual
            imageUrl={product.imageUrl}
            name={product.name}
            sku={product.sku}
            category={product.category}
          />
        </div>

        <div className="p-6 md:p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span>{product.vendorName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1 text-slate-400 hover:text-slate-900 rounded cursor-pointer"
                aria-label="Close product details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h2 id="pdp-title" className="font-display text-2xl font-bold text-slate-900 mt-2">
              {product.name}
            </h2>

            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-mono text-xl font-semibold tabular-nums text-slate-900">
                {formatCurrency(product.price)}
              </span>
              <span className={`text-xs font-medium tabular-nums ${outOfStock ? 'text-red-600' : 'text-emerald-700'}`}>
                {outOfStock ? 'Out of Stock' : `${product.stock} units available`}
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">{product.description}</p>

            <dl className="mt-6 border-t border-slate-200 pt-4 space-y-2.5 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Materials</dt>
                <dd className="text-slate-900 font-medium text-right">{product.materials}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Dimensions</dt>
                <dd className="font-mono text-slate-900 text-right tabular-nums">{product.dimensions}</dd>
              </div>
            </dl>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center gap-3">
            <div className="inline-flex items-center border border-slate-300 rounded-md">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={outOfStock}
                className="p-2.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-3 text-sm font-mono tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                disabled={outOfStock || quantity >= product.stock}
                className="p-2.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => {
                onAddToCart(product, quantity);
                onClose();
              }}
              className="flex-1 py-2.5 px-5 text-sm font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] disabled:bg-slate-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              {outOfStock ? 'Unavailable' : 'Add to Bag'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
