import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Clock, CheckCircle2, Truck, PackageCheck, XCircle, AlertCircle } from 'lucide-react';
import { apiRequest, formatCurrency, formatDate } from '../lib/api.ts';
import type { Order, OrderStatus, User } from '../types.ts';

interface OrdersViewProps {
  user: User | null;
  token: string | null;
  onRequestSignIn: () => void;
  onUserUpdated: (user: User) => void;
  onOrderMutated: () => void;
}

export function StatusLabel({ status }: { status: OrderStatus }) {
  const config: Record<OrderStatus, { icon: typeof Clock; cls: string }> = {
    Pending: { icon: Clock, cls: 'text-amber-700' },
    Confirmed: { icon: CheckCircle2, cls: 'text-[#1D4ED8]' },
    Shipped: { icon: Truck, cls: 'text-indigo-700' },
    Delivered: { icon: PackageCheck, cls: 'text-emerald-700' },
    Cancelled: { icon: XCircle, cls: 'text-red-700' },
  };
  const { icon: Icon, cls } = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${cls}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function OrdersView({
  user,
  token,
  onRequestSignIn,
  onUserUpdated,
  onOrderMutated,
}: OrdersViewProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('All');

  // Profile form state
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(user?.shippingAddress || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone || '');
      setShippingAddress(user.shippingAddress || '');
    }
  }, [user]);

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<Order[]>('/api/orders/my-orders', { token });
      setOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      void fetchOrders();
    }
  }, [token, fetchOrders]);

  async function handleCancelOrder(orderId: string) {
    if (!token) return;
    setError(null);
    try {
      await apiRequest<Order>(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        token,
        body: { status: 'Cancelled' },
      });
      await fetchOrders();
      onOrderMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel order.');
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      const updated = await apiRequest<User>('/api/users/profile', {
        method: 'PUT',
        token,
        body: {
          fullName,
          phone: phone || null,
          shippingAddress: shippingAddress || null,
        },
      });
      onUserUpdated(updated);
      setProfileFeedback('Profile details saved.');
    } catch (err) {
      setProfileFeedback(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  if (!user || !token) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center max-w-xl mx-auto space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">My Orders &amp; Profile</h1>
        <p className="text-sm text-slate-600">
          Sign in with your Customer account to track active shipments, inspect order receipts, and manage default delivery details.
        </p>
        <button
          type="button"
          onClick={onRequestSignIn}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] rounded-md transition-colors cursor-pointer"
        >
          Sign In / Register
        </button>
      </div>
    );
  }

  const filteredOrders =
    statusFilter === 'All' ? orders : orders.filter((order) => order.status === statusFilter);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 8 cols: Order History */}
      <div className="lg:col-span-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Order History</h1>
            <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
              {orders.length} {orders.length === 1 ? 'order' : 'orders'} placed under {user.email}
            </p>
          </div>

          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-md w-fit">
            {['All', 'Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-lg p-6 animate-pulse space-y-3">
                <div className="h-4 w-36 bg-slate-200 rounded" />
                <div className="h-3 w-64 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-2">
            <p className="font-display text-base font-semibold text-slate-900">No orders found</p>
            <p className="text-sm text-slate-500">
              {statusFilter === 'All'
                ? 'Orders placed from your Shopping Bag will appear here with live tracking.'
                : `No orders currently have status "${statusFilter}".`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => (
              <article key={order.id} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {order.orderNumber}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-xs text-slate-500">{formatDate(order.createdAt)}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-xs text-slate-500">{order.paymentMethod}</span>
                  </div>

                  <StatusLabel status={order.status} />
                </div>

                <ul className="divide-y divide-slate-100">
                  {order.items.map((item) => (
                    <li key={item.id} className="py-2 flex items-center justify-between text-sm">
                      <span className="text-slate-800">
                        {item.productName}{' '}
                        <span className="text-slate-500 font-mono text-xs">× {item.quantity}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {formatCurrency(item.unitPrice * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-slate-500">
                    Ship to: <span className="text-slate-700">{order.shippingName}</span>, {order.shippingAddress}{' '}
                    ({order.postalCode})
                  </div>

                  <div className="flex items-center gap-4">
                    {order.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(order.id)}
                        className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Cancel Order
                      </button>
                    )}
                    <div className="text-right">
                      <span className="text-xs text-slate-500 mr-2">Total</span>
                      <span className="font-mono text-base font-semibold tabular-nums text-slate-900">
                        {formatCurrency(order.totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Right 4 cols: Account Profile Editor */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">Account Profile</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Role: <span className="capitalize font-medium text-slate-800">{user.role}</span>
          </p>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label htmlFor="prof-phone" className="block text-xs font-medium text-slate-700 mb-1">
              Phone Number
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 (212) 555-0174"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label htmlFor="prof-address" className="block text-xs font-medium text-slate-700 mb-1">
              Default Shipping Address
            </label>
            <textarea
              id="prof-address"
              rows={3}
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              placeholder="Street, Suite, City, State"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          {profileFeedback && <p className="text-xs text-[#1D4ED8] font-medium">{profileFeedback}</p>}

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full py-2 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
          >
            {savingProfile ? 'Saving...' : 'Update Profile'}
          </button>
        </form>
      </aside>
    </div>
  );
}
