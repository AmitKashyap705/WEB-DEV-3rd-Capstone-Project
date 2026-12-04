import { Search, ArrowRight, Plus } from 'lucide-react';
import type { Product } from '../types.ts';
import { formatCurrency } from '../lib/api.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface StorefrontViewProps {
  products: Product[];
  loading: boolean;
  search: string;
  onSearchChange: (val: string) => void;
  category: string;
  onCategoryChange: (cat: string) => void;
  sort: string;
  onSortChange: (sort: string) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onOpenVendor: () => void;
}

const CATEGORIES = ['All', 'Lighting', 'Tableware', 'Workspace', 'Acoustics'];

export function StorefrontView({
  products,
  loading,
  search,
  onSearchChange,
  category,
  onCategoryChange,
  sort,
  onSortChange,
  onSelectProduct,
  onAddToCart,
  onOpenVendor,
}: StorefrontViewProps) {
  function scrollToCatalog() {
    document.getElementById('catalog-grid')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="space-y-16">
      {/* Section 1: Storefront Split Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="lg:col-span-5 p-8 lg:p-12 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-medium text-slate-500">
              Architectural Objects · Independent Workshops
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.12] text-balance">
              Precision hardware and quiet forms for the modern studio.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-md">
              Curated lighting, tactile workspace tools, and small-batch tableware sourced directly from independent fabrication studios.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={scrollToCatalog}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Browse Collection</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenVendor}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900 border border-slate-300 hover:border-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sell on Kanso
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 min-h-[280px] lg:min-h-[440px] bg-slate-100">
          <img
            src="/src/assets/images/hero_architectural_studio_1796373694892.jpg"
            alt="Minimalist architectural studio table with cantilevered lamp, stoneware vase, and walnut tray"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
        </div>
      </section>

      {/* Section 2: Search, Category Filter Strip & Product Grid */}
      <section id="catalog-grid" className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onCategoryChange(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search objects, materials, SKU..."
                aria-label="Search catalog"
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <select
              value={sort}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort products"
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
            >
              <option value="featured">Featured Order</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Arrivals</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-lg overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-28 bg-slate-200 rounded" />
                  <div className="h-5 w-48 bg-slate-200 rounded" />
                  <div className="h-4 w-20 bg-slate-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-3">
            <p className="font-display text-base font-semibold text-slate-900">No objects match your filters</p>
            <p className="text-sm text-slate-500">Try clearing the search query or switching back to All categories.</p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryChange('All');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {products.map((product) => {
              const outOfStock = product.stock <= 0;
              return (
                <article
                  key={product.id}
                  className="group bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="aspect-[4/3] w-full bg-slate-100 overflow-hidden text-left cursor-pointer"
                  >
                    <ProductVisual
                      imageUrl={product.imageUrl}
                      name={product.name}
                      sku={product.sku}
                      category={product.category}
                      className="transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{product.vendorName}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="mt-1.5 text-left font-display text-base font-semibold text-slate-900 hover:text-[#1D4ED8] transition-colors block cursor-pointer"
                      >
                        {product.name}
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                          {formatCurrency(product.price)}
                        </span>
                        <span className={`text-xs tabular-nums ${outOfStock ? 'text-red-600' : 'text-slate-500'}`}>
                          {outOfStock ? 'Sold Out' : `${product.stock} left`}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => onAddToCart(product)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 hover:text-white bg-slate-100 hover:bg-slate-900 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Studio Provenance & Craftsmanship Note */}
      <section className="bg-white border border-slate-200 rounded-lg p-8 lg:p-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">Direct Studio Fulfillment</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Every order routes straight to the fabricating workshop with real-time inventory locking and verifiable order tracking.
          </p>
        </div>
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">Verified Materials</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Listings specify exact dimensions, solid timber origins, alloy grades, and stoneware firing specs before checkout.
          </p>
        </div>
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">Transparent Terms</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Flexible Cash on Delivery or Studio Net-15 invoicing with instant cancellation while orders remain in Pending review.
          </p>
        </div>
      </section>
    </div>
  );
}
