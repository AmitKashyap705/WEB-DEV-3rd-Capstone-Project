import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, AlertCircle } from 'lucide-react';
import { apiRequest, formatCurrency, formatDate } from '../lib/api.ts';
import type { Order, OrderStatus, Product, ProductCategory, User } from '../types.ts';
import { StatusLabel } from './OrdersView.tsx';

interface VendorPortalViewProps {
  user: User | null;
  token: string | null;
  onRequestSignIn: () => void;
  onCatalogChanged: () => void;
}

const IMAGE_PRESETS = [
  { label: 'Studio Brass Lamp', value: '/src/assets/images/product_brass_desk_lamp_1796373694840.jpg' },
  { label: 'Stoneware Carafe Set', value: '/src/assets/images/product_ceramic_carafe_1796373694960.jpg' },
  { label: 'Walnut Monitor Riser', value: '/src/assets/images/product_walnut_monitor_stand_1796373695685.jpg' },
  { label: 'Aluminum Desk Clock', value: '/src/assets/images/product_analog_studio_clock_1796373695789.jpg' },
  { label: 'Oak Acoustic Speaker', value: '/src/assets/images/product_modular_acoustic_speaker_1796373696471.jpg' },
  { label: 'Drafting Blueprint Schematic', value: 'schematic:valet-tray' },
];

export function VendorPortalView({
  user,
  token,
  onRequestSignIn,
  onCatalogChanged,
}: VendorPortalViewProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'inventory' | 'fulfillment'>('inventory');

  // Create / Edit product form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Workspace');
  const [price, setPrice] = useState('145');
  const [stock, setStock] = useState('12');
  const [materials, setMaterials] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(IMAGE_PRESETS[0].value);
  const [saving, setSaving] = useState(false);

  const isAuthorized = Boolean(user && (user.role === 'vendor' || user.role === 'admin'));

  const loadVendorWorkspace = useCallback(async () => {
    if (!token || !user || !isAuthorized) return;
    setLoading(true);
    setError(null);
    try {
      const productQuery =
        user.role === 'admin'
          ? '/api/products?includeInactive=true'
          : `/api/products?vendorId=${encodeURIComponent(user.id)}&includeInactive=true`;

      const [vendorProducts, vendorOrders] = await Promise.all([
        apiRequest<Product[]>(productQuery, { token }),
        apiRequest<Order[]>('/api/orders/vendor-orders', { token }),
      ]);
      setProducts(vendorProducts);
      setOrders(vendorOrders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load vendor data.');
    } finally {
      setLoading(false);
    }
  }, [token, user, isAuthorized]);

  useEffect(() => {
    if (isAuthorized) {
      void loadVendorWorkspace();
    }
  }, [isAuthorized, loadVendorWorkspace]);

  function openCreateForm() {
    setEditingId(null);
    setSku(`KNS-${Math.floor(100 + Math.random() * 899)}`);
    setName('');
    setCategory('Workspace');
    setPrice('160');
    setStock('15');
    setMaterials('Brushed Aluminum, Oiled Oak');
    setDimensions('260 × 140 × 80 mm');
    setDescription('');
    setImageUrl(IMAGE_PRESETS[0].value);
    setShowForm(true);
  }

  function openEditForm(product: Product) {
    setEditingId(product.id);
    setSku(product.sku);
    setName(product.name);
    setCategory(product.category);
    setPrice(String(product.price));
    setStock(String(product.stock));
    setMaterials(product.materials);
    setDimensions(product.dimensions);
    setDescription(product.description);
    setImageUrl(product.imageUrl);
    setShowForm(true);
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);

    const payload = {
      sku,
      name,
      category,
      price: Number(price),
      stock: Number(stock),
      materials,
      dimensions,
      description,
      imageUrl,
    };

    try {
      if (editingId) {
        await apiRequest<Product>(`/api/products/${editingId}`, {
          method: 'PUT',
          token,
          body: payload,
        });
      } else {
        await apiRequest<Product>('/api/products', {
          method: 'POST',
          token,
          body: payload,
        });
      }
      setShowForm(false);
      await loadVendorWorkspace();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(id: string) {
    if (!token) return;
    setError(null);
    try {
      await apiRequest(`/api/products/${id}`, { method: 'DELETE', token });
      await loadVendorWorkspace();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete product.');
    }
  }

  async function handleAdvanceStatus(orderId: string, status: OrderStatus) {
    if (!token) return;
    setError(null);
    try {
      await apiRequest(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        token,
        body: { status },
      });
      await loadVendorWorkspace();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order status.');
    }
  }

  if (!user || !token) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center max-w-xl mx-auto space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">Vendor Studio Portal</h1>
        <p className="text-sm text-slate-600">
          Sign in with a Vendor account (or register a new studio) to publish objects, manage SKU inventory, and fulfill customer orders.
        </p>
        <button
          type="button"
          onClick={onRequestSignIn}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] rounded-md transition-colors cursor-pointer"
        >
          Sign In as Vendor
        </button>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center max-w-xl mx-auto space-y-4">
        <h1 className="font-display text-xl font-bold text-slate-900">Vendor Role Required</h1>
        <p className="text-sm text-slate-600">
          You are currently signed in as <span className="font-medium text-slate-900">{user.fullName}</span> (Customer). Switch to a Vendor studio account to access inventory and fulfillment tools.
        </p>
        <button
          type="button"
          onClick={onRequestSignIn}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] rounded-md transition-colors cursor-pointer"
        >
          Switch Account
        </button>
      </div>
    );
  }

  const activeListings = products.filter((p) => p.active).length;
  const totalUnits = products.reduce((sum, p) => sum + p.stock, 0);
  const vendorRevenue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">Vendor Studio Workspace</p>
          <h1 className="font-display text-2xl font-bold text-slate-900 mt-0.5">
            {user.storeName || user.fullName}
          </h1>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New Product</span>
        </button>
      </div>

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Active Listings</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">{activeListings}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Units in Stock</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">{totalUnits}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Vendor Orders</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">{orders.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Studio Revenue</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {formatCurrency(vendorRevenue)}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSaveProduct} className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {editingId ? 'Edit Product Specification' : 'Publish New Studio Object'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="prd-sku" className="block text-xs font-medium text-slate-700 mb-1">SKU</label>
              <input
                id="prd-sku"
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="prd-name" className="block text-xs font-medium text-slate-700 mb-1">Object Name</label>
              <input
                id="prd-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Precision Drafting Lamp"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="prd-cat" className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                id="prd-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="Lighting">Lighting</option>
                <option value="Tableware">Tableware</option>
                <option value="Workspace">Workspace</option>
                <option value="Acoustics">Acoustics</option>
              </select>
            </div>
            <div>
              <label htmlFor="prd-price" className="block text-xs font-medium text-slate-700 mb-1">Price (USD)</label>
              <input
                id="prd-price"
                type="number"
                step="0.01"
                min="1"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="prd-stock" className="block text-xs font-medium text-slate-700 mb-1">Stock Units</label>
              <input
                id="prd-stock"
                type="number"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="prd-materials" className="block text-xs font-medium text-slate-700 mb-1">Materials</label>
              <input
                id="prd-materials"
                type="text"
                required
                value={materials}
                onChange={(e) => setMaterials(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="prd-dimensions" className="block text-xs font-medium text-slate-700 mb-1">Dimensions</label>
              <input
                id="prd-dimensions"
                type="text"
                required
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prd-img" className="block text-xs font-medium text-slate-700 mb-1">Studio Image Asset</label>
              <select
                id="prd-img"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1D4ED8]"
              >
                {IMAGE_PRESETS.map((preset) => (
                  <option key={preset.value} value={preset.value}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prd-desc" className="block text-xs font-medium text-slate-700 mb-1">Description</label>
              <input
                id="prd-desc"
                type="text"
                required
                minLength={10}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe fabrication, finish, and studio application..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Product'}
            </button>
          </div>
        </form>
      )}

      {/* Segmented View Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'inventory' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Catalog Inventory ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('fulfillment')}
          className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'fulfillment' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Fulfillment Queue ({orders.length})
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-sm text-slate-500">
          Loading studio records...
        </div>
      ) : activeTab === 'inventory' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Price</th>
                <th className="py-3 px-4 text-right">Stock</th>
                <th className="py-3 px-4">State</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {products.map((product) => (
                <tr key={product.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">{product.sku}</td>
                  <td className="py-3 px-4 font-medium text-slate-900">{product.name}</td>
                  <td className="py-3 px-4 text-slate-600">{product.category}</td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-900">
                    {formatCurrency(product.price)}
                  </td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-700">{product.stock}</td>
                  <td className="py-3 px-4 text-xs font-medium">
                    <span className={product.active ? 'text-emerald-700' : 'text-slate-400'}>
                      {product.active ? 'Active' : 'Archived'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditForm(product)}
                        className="p-1.5 text-slate-600 hover:text-[#1D4ED8] rounded cursor-pointer"
                        aria-label={`Edit ${product.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(product.id)}
                        className="p-1.5 text-slate-600 hover:text-red-600 rounded cursor-pointer"
                        aria-label={`Delete ${product.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          No customer orders have arrived for your products yet.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4 text-right">Subtotal</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Update Fulfillment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums text-slate-900">
                    {order.orderNumber}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">{formatDate(order.createdAt)}</td>
                  <td className="py-3 px-4 text-slate-700">{order.shippingName}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {order.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                  </td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-900">
                    {formatCurrency(order.totalAmount)}
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={order.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <select
                      aria-label={`Update status for ${order.orderNumber}`}
                      value={order.status}
                      disabled={order.status === 'Cancelled'}
                      onChange={(e) => handleAdvanceStatus(order.id, e.target.value as OrderStatus)}
                      className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white disabled:opacity-50 cursor-pointer"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Confirmed">Confirmed</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
