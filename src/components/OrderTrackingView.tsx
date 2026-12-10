import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Package, Search, Truck } from 'lucide-react';
import { SEED_SAMPLE_ORDER } from '../data/catalogSeed';
import { formatInr, getOrderStepIndex, ORDER_TRACKING_STEPS } from '../lib/pricing';
import type { OrderRecord } from '../types/store';

const LOCAL_ORDERS_KEY = 'hamper_maker_local_orders_v1';

function findLocalFallbackOrder(orderNum: string, phone: string): OrderRecord | null {
  const normalizedOrder = orderNum.trim().toUpperCase();
  const normalizedPhone = phone.replace(/\D/g, '').slice(-10);
  try {
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    const saved = raw ? (JSON.parse(raw) as OrderRecord[]) : [];
    const match = saved.find(
      (o) =>
        o.orderNumber.toUpperCase() === normalizedOrder &&
        o.customerPhone.replace(/\D/g, '').slice(-10) === normalizedPhone,
    );
    if (match) return match;
  } catch {
    // ignore storage errors
  }
  if (
    SEED_SAMPLE_ORDER.orderNumber === normalizedOrder &&
    SEED_SAMPLE_ORDER.customerPhone === normalizedPhone
  ) {
    return SEED_SAMPLE_ORDER;
  }
  return null;
}

interface OrderTrackingViewProps {
  initialOrderNumber?: string;
  initialMobile?: string;
}

export function OrderTrackingView({
  initialOrderNumber = '',
  initialMobile = '',
}: OrderTrackingViewProps) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [mobile, setMobile] = useState(initialMobile);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<OrderRecord | null>(null);

  const performTrack = async (num: string, phone: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(num.trim())}&mobile=${encodeURIComponent(phone.trim())}`,
      );
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json') || res.status >= 500) {
        throw new Error('API_UNAVAILABLE');
      }
      const data = await res.json();
      if (!res.ok) {
        const localMatch = findLocalFallbackOrder(num, phone);
        if (localMatch) {
          setOrder(localMatch);
        } else {
          setOrder(null);
          setError(data.error || 'Order not found.');
        }
      } else {
        setOrder(data.order);
      }
    } catch {
      const localMatch = findLocalFallbackOrder(num, phone);
      if (localMatch) {
        setOrder(localMatch);
      } else {
        setOrder(null);
        setError('No order matched that Order ID and mobile number.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber && initialMobile) {
      setOrderNumber(initialOrderNumber);
      setMobile(initialMobile);
      performTrack(initialOrderNumber, initialMobile);
    }
  }, [initialOrderNumber, initialMobile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performTrack(orderNumber, mobile);
  };

  const activeIdx = order ? getOrderStepIndex(order.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <div className="text-center max-w-2xl mx-auto">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#6E3A4D] mb-2">
          Live Order Concierge
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#49363E]">
          Track Your Luxury Hamper
        </h1>
        <p className="text-sm sm:text-base text-[#49363E]/75 mt-3">
          Enter your unique HAMPER MAKER Order ID and the 10-digit mobile number used at checkout.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-[#E9A8BA]/40 p-6 sm:p-8 shadow-[0_12px_36px_rgba(73,54,62,0.05)] space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="track-order-id" className="block text-xs font-semibold text-[#49363E] mb-1.5">
              Order ID
            </label>
            <input
              id="track-order-id"
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
              placeholder="e.g. HM-2026-1042"
              className="w-full px-4 py-3 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm font-mono text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
            />
          </div>

          <div>
            <label htmlFor="track-mobile" className="block text-xs font-semibold text-[#49363E] mb-1.5">
              Registered Mobile Number
            </label>
            <input
              id="track-mobile"
              type="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="e.g. 9876543210"
              className="w-full px-4 py-3 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm tabular-nums text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              setOrderNumber('HM-2026-1042');
              setMobile('9876543210');
              performTrack('HM-2026-1042', '9876543210');
            }}
            className="text-xs font-medium text-[#6E3A4D] hover:underline"
          >
            Try sample order: HM-2026-1042 / 9876543210
          </button>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] transition-colors disabled:opacity-60"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Looking Up...' : 'Track Order'}
          </button>
        </div>

        {error && (
          <p role="alert" className="text-xs sm:text-sm text-[#A63446] font-medium pt-1">
            {error}
          </p>
        )}
      </form>

      {order && (
        <div
          data-testid="tracked-order-result"
          className="bg-white rounded-3xl border border-[#D6B16D]/45 p-6 sm:p-8 shadow-[0_14px_40px_rgba(73,54,62,0.06)] space-y-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#F8DDE5]">
            <div>
              <span className="text-xs text-[#49363E]/60">Order Reference</span>
              <h2 className="font-mono text-2xl font-bold text-[#6E3A4D]">{order.orderNumber}</h2>
              <p className="text-xs text-[#49363E]/70 mt-1">
                Recipient: {order.customerName} · {order.city}, {order.state} ({order.pincode})
              </p>
            </div>
            <div className="sm:text-right">
              <span className="text-xs text-[#49363E]/60 block">Order Total</span>
              <span className="text-2xl font-bold text-[#49363E] tabular-nums">
                {formatInr(order.totalInr)}
              </span>
              <p className="text-xs font-medium text-[#6E3A4D] capitalize mt-0.5">
                Payment: {order.paymentStatus.replace('_', ' ')} ({order.paymentMethod.toUpperCase()})
              </p>
              {order.upiTransactionRef && (
                <p className="text-xs font-mono text-[#49363E]/75 mt-0.5">
                  UPI UTR: {order.upiTransactionRef}
                </p>
              )}
            </div>
          </div>

          {order.status === 'cancelled' || order.status === 'refunded' ? (
            <div className="rounded-2xl bg-[#A63446]/10 border border-[#A63446]/30 p-5 text-sm text-[#A63446] font-medium">
              This order is currently marked as <span className="capitalize font-bold">{order.status}</span>.
              Reach out to our concierge on WhatsApp if you need assistance.
            </div>
          ) : (
            <ol className="space-y-4">
              {ORDER_TRACKING_STEPS.map((step, idx) => {
                const completed = activeIdx >= idx;
                const isCurrent = activeIdx === idx;
                return (
                  <li key={step.key} className="flex items-start gap-4">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        completed
                          ? 'bg-[#6E3A4D] text-white'
                          : 'bg-[#F8DDE5]/60 text-[#49363E]/40'
                      }`}
                    >
                      {completed ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex-1 pb-4 border-b border-[#F8DDE5]/70 last:border-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3
                          className={`text-sm font-semibold ${
                            completed ? 'text-[#49363E]' : 'text-[#49363E]/45'
                          }`}
                        >
                          {step.label}
                        </h3>
                        {isCurrent && (
                          <span className="text-xs font-semibold text-[#6E3A4D]">Current Stage</span>
                        )}
                      </div>
                      <p className="text-xs text-[#49363E]/65 mt-0.5">{step.description}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          {(order.courierName || order.trackingNumber) && (
            <div className="rounded-2xl bg-[#FFF9F5] border border-[#E9A8BA]/35 p-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-2 text-[#49363E]">
                <Truck className="w-4 h-4 text-[#D6B16D]" />
                <span>
                  Courier: <strong className="font-semibold">{order.courierName || 'Luxury Express'}</strong>
                </span>
              </div>
              {order.trackingNumber && (
                <span className="font-mono font-semibold text-[#6E3A4D]">
                  AWB: {order.trackingNumber}
                </span>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="font-serif text-xl font-bold text-[#49363E] flex items-center gap-2">
              <Package className="w-4 h-4 text-[#D6B16D]" />
              Ordered Hampers
            </h3>
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex justify-between items-center text-sm py-2 border-b border-[#F8DDE5] last:border-0"
              >
                <div>
                  <p className="font-medium text-[#49363E]">
                    {item.title} × {item.quantity}
                  </p>
                  {item.sizeLabel && <p className="text-xs text-[#49363E]/60">{item.sizeLabel}</p>}
                </div>
                <span className="font-semibold text-[#6E3A4D] tabular-nums">
                  {formatInr(item.unitPriceInr * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
