import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, AlertCircle } from 'lucide-react';
import { apiRequest, formatCurrency, formatDate } from '../lib/api.ts';
import type {
  AdminClaimStatus,
  AdminOverview,
  Order,
  OrderStatus,
  Product,
  User,
  UserRole,
  UserStatus,
} from '../types.ts';
import { StatusLabel } from './OrdersView.tsx';

interface AdminPortalViewProps {
  user: User | null;
  token: string | null;
  onAdminAuthenticated: (token: string, user: User) => void;
  onCatalogChanged: () => void;
}

export function AdminPortalView({
  user,
  token,
  onAdminAuthenticated,
  onCatalogChanged,
}: AdminPortalViewProps) {
  const [claimStatus, setClaimStatus] = useState<AdminClaimStatus | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'products' | 'orders'>('users');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Claim / Login form state
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('Platform Administrator');
  const [adminPassword, setAdminPassword] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const isAdmin = Boolean(user && user.role === 'admin' && token);

  const loadClaimStatus = useCallback(async () => {
    try {
      const status = await apiRequest<AdminClaimStatus>('/api/admin/claim-status');
      setClaimStatus(status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check admin status.');
    }
  }, []);

  const loadGovernanceData = useCallback(async () => {
    if (!token || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [ov, usrList, prdList, ordList] = await Promise.all([
        apiRequest<AdminOverview>('/api/admin/overview', { token }),
        apiRequest<User[]>('/api/admin/users', { token }),
        apiRequest<Product[]>('/api/products?includeInactive=true', { token }),
        apiRequest<Order[]>('/api/orders', { token }),
      ]);
      setOverview(ov);
      setUsers(usrList);
      setProducts(prdList);
      setOrders(ordList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [token, isAdmin]);

  useEffect(() => {
    void loadClaimStatus();
  }, [loadClaimStatus]);

  useEffect(() => {
    if (isAdmin) {
      void loadGovernanceData();
    }
  }, [isAdmin, loadGovernanceData]);

  async function handleClaimAdmin(e: FormEvent) {
    e.preventDefault();
    setSubmittingAuth(true);
    setError(null);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/admin/claim', {
        method: 'POST',
        body: {
          email: adminEmail,
          fullName: adminName,
          password: adminPassword,
        },
      });
      onAdminAuthenticated(res.token, res.user);
      await loadClaimStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim admin account.');
    } finally {
      setSubmittingAuth(false);
    }
  }

  async function handleAdminLogin(e: FormEvent) {
    e.preventDefault();
    setSubmittingAuth(true);
    setError(null);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/admin/login', {
        method: 'POST',
        body: {
          email: claimStatus?.configuredViaEnv ? undefined : adminEmail,
          password: adminPassword,
        },
      });
      onAdminAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid admin credentials.');
    } finally {
      setSubmittingAuth(false);
    }
  }

  async function handleUpdateUser(targetId: string, role: UserRole, status: UserStatus) {
    if (!token) return;
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${targetId}`, {
        method: 'PATCH',
        token,
        body: { role, status },
      });
      await loadGovernanceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user.');
    }
  }

  async function handleModerateProduct(productId: string, updates: { featured?: boolean; active?: boolean }) {
    if (!token) return;
    setError(null);
    try {
      await apiRequest(`/api/admin/products/${productId}/moderate`, {
        method: 'PATCH',
        token,
        body: updates,
      });
      await loadGovernanceData();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to moderate product.');
    }
  }

  async function handleOrderStatus(orderId: string, status: OrderStatus) {
    if (!token) return;
    setError(null);
    try {
      await apiRequest(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        token,
        body: { status },
      });
      await loadGovernanceData();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status.');
    }
  }

  if (!isAdmin) {
    const needsFirstRunClaim = claimStatus !== null && !claimStatus.claimed && !claimStatus.configuredViaEnv;

    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-lg p-8 space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#1D4ED8]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>{needsFirstRunClaim ? 'First-Run Admin Setup' : 'Admin Governance Access'}</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {needsFirstRunClaim ? 'Claim Platform Admin' : 'Admin Sign In'}
          </h1>
          <p className="text-sm text-slate-600">
            {needsFirstRunClaim
              ? 'No administrator account exists yet. Set your initial governance credentials to lock setup and unlock platform oversight.'
              : claimStatus?.configuredViaEnv
              ? 'Enter the server ADMIN_PASSCODE configured in your environment.'
              : 'Sign in with your claimed administrator email and password.'}
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {needsFirstRunClaim ? (
          <form onSubmit={handleClaimAdmin} className="space-y-4">
            <div>
              <label htmlFor="adm-name" className="block text-xs font-medium text-slate-700 mb-1">
                Administrator Name
              </label>
              <input
                id="adm-name"
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="adm-claim-email" className="block text-xs font-medium text-slate-700 mb-1">
                Administrator Email
              </label>
              <input
                id="adm-claim-email"
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@kanso.example"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="adm-claim-pass" className="block text-xs font-medium text-slate-700 mb-1">
                Choose Admin Password (min 8 chars)
              </label>
              <input
                id="adm-claim-pass"
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <button
              type="submit"
              disabled={submittingAuth}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
            >
              {submittingAuth ? 'Claiming Admin...' : 'Claim & Activate Admin'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleAdminLogin} className="space-y-4">
            {!claimStatus?.configuredViaEnv && (
              <div>
                <label htmlFor="adm-login-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Administrator Email
                </label>
                <input
                  id="adm-login-email"
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@kanso.example"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            )}
            <div>
              <label htmlFor="adm-login-pass" className="block text-xs font-medium text-slate-700 mb-1">
                {claimStatus?.configuredViaEnv ? 'Environment Admin Passcode' : 'Admin Password'}
              </label>
              <input
                id="adm-login-pass"
                type="password"
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <button
              type="submit"
              disabled={submittingAuth}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
            >
              {submittingAuth ? 'Verifying...' : 'Sign In to Governance'}
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs text-slate-500">Platform Governance Console</p>
        <h1 className="font-display text-2xl font-bold text-slate-900 mt-0.5">
          Kanso Market Operations
        </h1>
      </div>

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Gross Merchandise Value</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {overview ? formatCurrency(overview.grossMerchandiseValue) : '—'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Total Orders ({overview?.pendingOrders ?? 0} pending)</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {overview?.totalOrders ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Active Catalog</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {overview ? `${overview.activeProducts} / ${overview.totalProducts}` : '—'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Registered Accounts</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {overview ? `${overview.totalUsers} (${overview.totalVendors} vendors)` : '—'}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'users' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Users &amp; Roles ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'products' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Catalog Moderation ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'orders' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          All Orders ({orders.length})
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-sm text-slate-500">
          Loading platform metrics...
        </div>
      ) : activeTab === 'users' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Studio</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-slate-900">{u.fullName}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{u.email}</td>
                  <td className="py-3 px-4 text-slate-600">{u.storeName || '—'}</td>
                  <td className="py-3 px-4">
                    <select
                      aria-label={`Role for ${u.fullName}`}
                      value={u.role}
                      disabled={u.id === user?.id}
                      onChange={(e) => handleUpdateUser(u.id, e.target.value as UserRole, u.status)}
                      className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white disabled:opacity-50 cursor-pointer"
                    >
                      <option value="customer">customer</option>
                      <option value="vendor">vendor</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      aria-label={`Status for ${u.fullName}`}
                      value={u.status}
                      disabled={u.id === user?.id}
                      onChange={(e) => handleUpdateUser(u.id, u.role, e.target.value as UserStatus)}
                      className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white disabled:opacity-50 cursor-pointer"
                    >
                      <option value="active">active</option>
                      <option value="suspended">suspended</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : activeTab === 'products' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Studio</th>
                <th className="py-3 px-4 text-right">Price</th>
                <th className="py-3 px-4 text-right">Stock</th>
                <th className="py-3 px-4 text-right">Featured</th>
                <th className="py-3 px-4 text-right">Catalog Visibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">{p.sku}</td>
                  <td className="py-3 px-4 font-medium text-slate-900">{p.name}</td>
                  <td className="py-3 px-4 text-slate-600">{p.vendorName}</td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums">{formatCurrency(p.price)}</td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums">{p.stock}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleModerateProduct(p.id, { featured: !p.featured })}
                      className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                        p.featured
                          ? 'border-[#1D4ED8] text-[#1D4ED8] bg-[#1D4ED8]/5'
                          : 'border-slate-300 text-slate-600'
                      }`}
                    >
                      {p.featured ? 'Featured' : 'Standard'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleModerateProduct(p.id, { active: !p.active })}
                      className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                        p.active
                          ? 'border-emerald-300 text-emerald-700 bg-emerald-50'
                          : 'border-red-200 text-red-700 bg-red-50'
                      }`}
                    >
                      {p.active ? 'Published' : 'Hidden'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Governance Override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums">{order.orderNumber}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">{formatDate(order.createdAt)}</td>
                  <td className="py-3 px-4 text-slate-700">{order.shippingName}</td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums">{formatCurrency(order.totalAmount)}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={order.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <select
                      aria-label={`Override status for ${order.orderNumber}`}
                      value={order.status}
                      disabled={order.status === 'Cancelled'}
                      onChange={(e) => handleOrderStatus(order.id, e.target.value as OrderStatus)}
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
