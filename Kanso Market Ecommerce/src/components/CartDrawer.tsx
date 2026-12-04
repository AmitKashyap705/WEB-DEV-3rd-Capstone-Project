import { X, Minus, Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatCurrency } from '../lib/api.ts';
import type { CartItem, Order, User } from '../types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  user: User | null;
  token: string | null;
  onClose: () => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onOrderPlaced: (order: Order) => void;
  onRequestSignIn: () => void;
}

export function CartDrawer({
  open,
  items,
  user,
  token,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderPlaced,
  onRequestSignIn,
}: CartDrawerProps) {
  const [shippingName, setShippingName] = useState(user?.fullName || '');
  const [shippingPhone, setShippingPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(user?.shippingAddress || '');
  const [postalCode, setPostalCode] = useState('10012');
  const [paymentMethod, setPaymentMethod] = useState<'Cash on Delivery' | 'Studio Invoice'>('Cash on Delivery');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Order | null>(null);

  useEffect(() => {
    if (user) {
      setShippingName((prev) => prev || user.fullName || '');
      setShippingPhone((prev) => prev || user.phone || '');
      setShippingAddress((prev) => prev || user.shippingAddress || '');
    }
  }, [user]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const freeShippingThreshold = 250;
  const qualifiesFreeShipping = subtotal >= freeShippingThreshold;

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    if (!token || !user) {
      onRequestSignIn();
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const created = await apiRequest<Order>('/api/orders', {
        method: 'POST',
        token,
        body: {
          items: items.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
          })),
          shippingName: shippingName || user.fullName,
          shippingPhone,
          shippingAddress,
          postalCode,
          paymentMethod,
        },
      });
      setReceipt(created);
      onClearCart();
      onOrderPlaced(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div className="bg-white w-full max-w-md h-full flex flex-col border-l border-slate-200 shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Shopping Bag</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {items.reduce((sum, i) => sum + i.quantity, 0)} items · Free studio courier over $250
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              onClose();
            }}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
            aria-label="Close bag"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {receipt ? (
            <div className="border border-emerald-200 bg-emerald-50/60 rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-display font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Order {receipt.orderNumber} Confirmed — Pending Fulfillment</span>
              </div>
              <p className="text-xs text-slate-600">
                Shipping to {receipt.shippingName}, {receipt.shippingAddress} ({receipt.postalCode}) via {receipt.paymentMethod}.
              </p>
              <div className="border-t border-emerald-200/70 pt-3 space-y-1.5">
                {receipt.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-xs text-slate-700">
                    <span>
                      {item.productName} × {item.quantity}
                    </span>
                    <span className="font-mono tabular-nums">{formatCurrency(item.unitPrice * item.quantity)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-sm font-semibold text-slate-900 pt-2 border-t border-emerald-200/70">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{formatCurrency(receipt.totalAmount)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  onClose();
                }}
                className="w-full py-2 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] rounded-md transition-colors cursor-pointer"
              >
                Continue Browsing
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="font-display text-sm font-semibold text-slate-900">Your bag is empty</p>
              <p className="text-xs text-slate-500">Select objects from the catalog to start an order.</p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-slate-200">
                {items.map(({ product, quantity }) => (
                  <li key={product.id} className="py-4 flex gap-4">
                    <div className="w-20 h-16 rounded-md overflow-hidden border border-slate-200 shrink-0 bg-slate-100">
                      <ProductVisual
                        imageUrl={product.imageUrl}
                        name={product.name}
                        sku={product.sku}
                        category={product.category}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 truncate">{product.name}</h3>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          className="text-slate-400 hover:text-red-600 p-0.5 cursor-pointer"
                          aria-label={`Remove ${product.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{product.vendorName}</p>
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center border border-slate-200 rounded-md">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, quantity - 1)}
                            className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 text-xs font-mono tabular-nums text-slate-900">{quantity}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, Math.min(product.stock, quantity + 1))}
                            disabled={quantity >= product.stock}
                            className="p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-sm font-mono font-medium tabular-nums text-slate-900">
                          {formatCurrency(product.price * quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Courier Dispatch</span>
                  <span className="font-mono tabular-nums">{qualifiesFreeShipping ? 'Complimentary' : '$0.00 (COD)'}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Order Total</span>
                  <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
                </div>
              </div>

              {!user ? (
                <div className="border border-slate-200 bg-slate-50 rounded-md p-4 space-y-3">
                  <p className="text-xs text-slate-700">
                    Sign in or create a Customer account to verify your shipping details and place this order.
                  </p>
                  <button
                    type="button"
                    onClick={onRequestSignIn}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
                  >
                    Sign In to Checkout
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCheckout} className="border-t border-slate-200 pt-5 space-y-3.5">
                  <h3 className="font-display text-xs font-semibold text-slate-900">
                    Shipping Verification &amp; Payment Terms
                  </h3>

                  {error && (
                    <div className="flex items-start gap-2 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="chk-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Recipient Name
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      required
                      value={shippingName}
                      onChange={(e) => setShippingName(e.target.value)}
                      placeholder={user.fullName}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="chk-phone" className="block text-xs font-medium text-slate-700 mb-1">
                        Phone
                      </label>
                      <input
                        id="chk-phone"
                        type="tel"
                        required
                        value={shippingPhone}
                        onChange={(e) => setShippingPhone(e.target.value)}
                        placeholder="+1 212 555 0174"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="chk-postal" className="block text-xs font-medium text-slate-700 mb-1">
                        Postal Code
                      </label>
                      <input
                        id="chk-postal"
                        type="text"
                        required
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="10012"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="chk-address" className="block text-xs font-medium text-slate-700 mb-1">
                      Delivery Address
                    </label>
                    <input
                      id="chk-address"
                      type="text"
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="88 Mercer Street, New York, NY"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label htmlFor="chk-payment" className="block text-xs font-medium text-slate-700 mb-1">
                      Payment Method
                    </label>
                    <select
                      id="chk-payment"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as 'Cash on Delivery' | 'Studio Invoice')}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1D4ED8]"
                    >
                      <option value="Cash on Delivery">Cash on Delivery (COD)</option>
                      <option value="Studio Invoice">Studio Net-15 Invoice</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-[#1D4ED8] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                  >
                    {submitting ? 'Submitting Order...' : `Place Order (${formatCurrency(subtotal)})`}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
