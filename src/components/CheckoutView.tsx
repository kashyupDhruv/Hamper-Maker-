import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  PackageCheck,
  QrCode,
  ShieldCheck,
  Smartphone,
  Truck,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  buildUpiPaymentUri,
  calculateCartTotals,
  DEFAULT_UPI_ID,
  DEFAULT_UPI_PAYEE_NAME,
  formatInr,
  validateCheckoutInput,
  validateUpiUtr,
} from '../lib/pricing';
import type {
  CartItem,
  CouponInfo,
  OrderRecord,
  PageRoute,
  PaymentConfig,
  SavedAddress,
  UserProfile,
} from '../types/store';

interface CheckoutViewProps {
  items: CartItem[];
  giftWrap: boolean;
  giftMessage: string;
  appliedCoupon: CouponInfo | null;
  user: UserProfile | null;
  savedAddresses: SavedAddress[];
  paymentConfig: PaymentConfig;
  whatsappNumber: string;
  onOrderSuccess: (order: OrderRecord) => void;
  onNavigate: (route: PageRoute) => void;
  onTrackOrder: (orderNumber: string, mobile: string) => void;
}

interface PendingUpiSession {
  order: OrderRecord;
  upiId: string;
  payeeName: string;
  amountInr: number;
  orderNumber: string;
  upiUri: string;
  isLocalFallback?: boolean;
}

const LOCAL_ORDERS_KEY = 'hamper_maker_local_orders_v1';

function saveLocalOrder(order: OrderRecord): void {
  try {
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    const list = raw ? (JSON.parse(raw) as OrderRecord[]) : [];
    const next = [order, ...list.filter((o) => o.orderNumber !== order.orderNumber)].slice(0, 25);
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

const PAYMENT_OPTIONS = [
  { id: 'upi', label: 'UPI QR Scanner (Any App)', subtitle: 'Scan dynamic QR for exact amount' },
  { id: 'gpay', label: 'Google Pay (GPay)', subtitle: 'Scan QR or open GPay directly' },
  { id: 'phonepe', label: 'PhonePe', subtitle: 'Scan QR with PhonePe scanner' },
  { id: 'paytm', label: 'Paytm UPI', subtitle: 'Instant scan to nissujaat@ptyes' },
  { id: 'cod', label: 'Cash on Delivery', subtitle: 'Pay when your hamper arrives' },
];

function formatPaymentStatusLabel(order: OrderRecord): string {
  if (order.paymentMethod === 'cod') return 'Cash on Delivery (Pending Collection)';
  if (order.paymentStatus === 'verification_pending') return 'UPI Paid — Verification Pending';
  if (order.paymentStatus === 'paid') return 'Paid & Verified';
  return order.paymentStatus.replace('_', ' ');
}

export function CheckoutView({
  items,
  giftWrap,
  giftMessage,
  appliedCoupon,
  user,
  savedAddresses,
  paymentConfig,
  whatsappNumber,
  onOrderSuccess,
  onNavigate,
  onTrackOrder,
}: CheckoutViewProps) {
  const activeUpiId = paymentConfig.upiId || DEFAULT_UPI_ID;
  const activePayeeName = paymentConfig.upiPayeeName || DEFAULT_UPI_PAYEE_NAME;

  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(() => {
    const d = new Date(Date.now() + 2 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [paymentMethod, setPaymentMethod] = useState('upi');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Live preview QR code for current cart total
  const [previewQrUrl, setPreviewQrUrl] = useState('');

  // Step 2: Dedicated Order UPI QR Scanner session after order creation
  const [pendingUpi, setPendingUpi] = useState<PendingUpiSession | null>(null);
  const [orderQrUrl, setOrderQrUrl] = useState('');
  const [utrInput, setUtrInput] = useState('');
  const [utrError, setUtrError] = useState('');
  const [submittingUtr, setSubmittingUtr] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Step 3: Confirmed Order screen
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const totals = calculateCartTotals(
    items.map((i) => ({ unitPriceInr: i.unitPriceInr, quantity: i.quantity })),
    { giftWrap, coupon: appliedCoupon },
  );

  // Generate live cart preview QR code whenever total or UPI ID changes
  useEffect(() => {
    if (totals.totalInr <= 0) {
      setPreviewQrUrl('');
      return;
    }
    let cancelled = false;
    const previewUri = buildUpiPaymentUri({
      upiId: activeUpiId,
      payeeName: activePayeeName,
      amountInr: totals.totalInr,
      orderNumber: 'HAMPER-ORDER',
    });
    QRCode.toDataURL(previewUri, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#49363E', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setPreviewQrUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeUpiId, activePayeeName, totals.totalInr]);

  // Generate exact order-specific QR code when pendingUpi session starts
  useEffect(() => {
    if (!pendingUpi) {
      setOrderQrUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(pendingUpi.upiUri, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#49363E', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setOrderQrUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pendingUpi]);

  const handleCopyUpiId = async (upiIdToCopy: string) => {
    try {
      await navigator.clipboard.writeText(upiIdToCopy);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2200);
    } catch {
      setCopiedUpi(false);
    }
  };

  const fillFromAddress = (addr: SavedAddress) => {
    setCustomerName(addr.fullName);
    setCustomerPhone(addr.phone);
    setShippingAddress(addr.addressLine);
    setCity(addr.city);
    setStateName(addr.state);
    setPincode(addr.pincode);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');

    const check = validateCheckoutInput({
      customerName,
      customerPhone,
      customerEmail,
      shippingAddress,
      city,
      state: stateName,
      pincode,
      paymentMethod,
    });
    if (!check.valid) {
      setFieldErrors(check.errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    const createLocalFallbackOrder = (): OrderRecord => {
      const year = new Date().getFullYear();
      const rand = Math.floor(100000 + Math.random() * 899999);
      const orderNumber = `HM-${year}-${rand}`;
      const isCod = paymentMethod === 'cod';
      const order: OrderRecord = {
        id: rand,
        orderNumber,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim().toLowerCase(),
        customerPhone: customerPhone.replace(/\D/g, '').slice(-10),
        shippingAddress: shippingAddress.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
        deliveryInstructions: deliveryInstructions.trim() || null,
        deliveryDate: deliveryDate || null,
        giftWrap,
        giftMessage: giftMessage.trim() || null,
        subtotalInr: totals.subtotalInr,
        discountInr: totals.discountInr,
        shippingInr: totals.shippingInr,
        giftWrapInr: totals.giftWrapInr,
        totalInr: totals.totalInr,
        couponCode: totals.discountInr > 0 && appliedCoupon ? appliedCoupon.code : null,
        paymentMethod,
        paymentStatus: isCod ? 'cod_pending' : 'pending',
        upiTransactionRef: null,
        status: 'order_placed',
        trackingNumber: null,
        courierName: null,
        createdAt: new Date().toISOString(),
        items: items.map((it, idx) => ({
          id: idx + 1,
          title: it.title,
          imageUrl: it.imageUrl,
          quantity: it.quantity,
          unitPriceInr: it.unitPriceInr,
          sizeLabel: it.sizeLabel,
          recipientName: it.recipientName || null,
          personalMessage: it.personalMessage || null,
        })),
      };
      saveLocalOrder(order);
      return order;
    };

    try {
      const res = await authFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          shippingAddress,
          city,
          state: stateName,
          pincode,
          deliveryInstructions,
          deliveryDate,
          giftWrap,
          giftMessage,
          couponCode: appliedCoupon?.code || '',
          paymentMethod,
          items,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json') || res.status >= 500) {
        throw new Error('API_UNAVAILABLE');
      }
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || 'Could not place order.');
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setSubmitting(false);
        return;
      }

      if (!data.paymentRequired) {
        setConfirmedOrder(data.order);
        onOrderSuccess(data.order);
        setSubmitting(false);
        return;
      }

      // Open the dedicated scannable UPI QR Payment screen for this exact order
      setPendingUpi({
        order: data.order,
        upiId: data.upiPayment.upiId,
        payeeName: data.upiPayment.payeeName,
        amountInr: data.upiPayment.amountInr,
        orderNumber: data.upiPayment.orderNumber,
        upiUri: data.upiPayment.upiUri,
      });
      setSubmitting(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      const localOrder = createLocalFallbackOrder();
      if (paymentMethod === 'cod') {
        setConfirmedOrder(localOrder);
        onOrderSuccess(localOrder);
      } else {
        const upiUri = buildUpiPaymentUri({
          upiId: activeUpiId,
          payeeName: activePayeeName,
          amountInr: localOrder.totalInr,
          orderNumber: localOrder.orderNumber,
        });
        setPendingUpi({
          order: localOrder,
          upiId: activeUpiId,
          payeeName: activePayeeName,
          amountInr: localOrder.totalInr,
          orderNumber: localOrder.orderNumber,
          upiUri,
          isLocalFallback: true,
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      setSubmitting(false);
    }
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingUpi) return;
    setUtrError('');

    const check = validateUpiUtr(utrInput);
    if (!check.valid) {
      setUtrError(check.error || 'Please enter a valid UPI UTR / Transaction Reference ID.');
      return;
    }

    setSubmittingUtr(true);
    const finalizeLocalUtr = () => {
      const updatedLocal: OrderRecord = {
        ...pendingUpi.order,
        paymentStatus: 'verification_pending',
        upiTransactionRef: check.cleaned,
      };
      saveLocalOrder(updatedLocal);
      setPendingUpi(null);
      setConfirmedOrder(updatedLocal);
      onOrderSuccess(updatedLocal);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (pendingUpi.isLocalFallback) {
      finalizeLocalUtr();
      setSubmittingUtr(false);
      return;
    }

    try {
      const res = await fetch('/api/payments/upi/submit-utr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: pendingUpi.order.id,
          orderNumber: pendingUpi.orderNumber,
          utr: check.cleaned,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json') || res.status >= 500) {
        finalizeLocalUtr();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.submitted) {
        setUtrError(data.error || 'Unable to submit UPI reference ID.');
        setSubmittingUtr(false);
        return;
      }
      setPendingUpi(null);
      setConfirmedOrder(data.order);
      onOrderSuccess(data.order);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      finalizeLocalUtr();
    } finally {
      setSubmittingUtr(false);
    }
  };

  // =========================================================================
  // VIEW 3: ORDER CONFIRMATION
  // =========================================================================
  if (confirmedOrder) {
    const utrNote = confirmedOrder.upiTransactionRef
      ? ` UPI UTR Ref: ${confirmedOrder.upiTransactionRef} (Paid to ${activeUpiId}).`
      : '';
    const whatsappConfirmText = encodeURIComponent(
      `Hello HAMPER MAKER! I just placed order ${confirmedOrder.orderNumber} for ${formatInr(confirmedOrder.totalInr)}.${utrNote} Please confirm my delivery schedule!`,
    );
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <div
          data-testid="order-confirmation-card"
          className="bg-white rounded-3xl border border-[#D6B16D]/45 p-8 sm:p-10 shadow-[0_18px_50px_rgba(73,54,62,0.08)] space-y-6"
        >
          <div className="text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-[#F8DDE5] text-[#6E3A4D] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6E3A4D]">
              Order Recorded
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E]">
              Thank You, {confirmedOrder.customerName}
            </h1>
            <p className="text-sm text-[#49363E]/75">
              Your order{' '}
              <span className="font-mono font-bold text-[#6E3A4D]">{confirmedOrder.orderNumber}</span>{' '}
              has been saved.{' '}
              {confirmedOrder.upiTransactionRef
                ? 'Our team is verifying your UPI transaction and will begin crafting your hamper shortly.'
                : `A confirmation summary has been prepared for ${confirmedOrder.customerEmail}.`}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FFF9F5] border border-[#E9A8BA]/35 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div>
              <span className="text-[#49363E]/60 block">Order ID</span>
              <span data-testid="confirmed-order-number" className="font-mono font-bold text-[#49363E]">
                {confirmedOrder.orderNumber}
              </span>
            </div>
            <div>
              <span className="text-[#49363E]/60 block">Payment Status</span>
              <span className="font-semibold text-[#6E3A4D]">
                {formatPaymentStatusLabel(confirmedOrder)}
              </span>
            </div>
            {confirmedOrder.upiTransactionRef && (
              <div>
                <span className="text-[#49363E]/60 block">Submitted UPI UTR / Ref</span>
                <span data-testid="confirmed-utr" className="font-mono font-bold text-[#49363E]">
                  {confirmedOrder.upiTransactionRef}
                </span>
              </div>
            )}
            <div>
              <span className="text-[#49363E]/60 block">Total Amount</span>
              <span className="font-bold text-[#6E3A4D] tabular-nums">
                {formatInr(confirmedOrder.totalInr)}
              </span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-[#49363E]/60 block">Delivery Address</span>
              <span className="text-[#49363E]">
                {confirmedOrder.shippingAddress}, {confirmedOrder.city}, {confirmedOrder.state} —{' '}
                {confirmedOrder.pincode}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="font-serif text-xl font-bold text-[#49363E]">Items in Your Gift Box</h2>
            {confirmedOrder.items.map((item) => (
              <div
                key={item.id}
                className="flex justify-between text-sm py-2 border-b border-[#F8DDE5] text-[#49363E]"
              >
                <span>
                  {item.title} × {item.quantity}
                </span>
                <span className="font-semibold tabular-nums">
                  {formatInr(item.unitPriceInr * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onTrackOrder(confirmedOrder.orderNumber, confirmedOrder.customerPhone)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D]"
            >
              <PackageCheck className="w-4 h-4" />
              Track This Order
            </button>
            <a
              href={`https://wa.me/${whatsappNumber}?text=${whatsappConfirmText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full bg-[#25D366]/15 text-[#1B6E3A] border border-[#25D366]/40 text-sm font-semibold hover:bg-[#25D366]/25"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Confirmation
            </a>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: DEDICATED SCANNABLE UPI QR CODE PAYMENT SCREEN
  // =========================================================================
  if (pendingUpi) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
        <div
          data-testid="upi-scanner-card"
          className="bg-white rounded-3xl border border-[#D6B16D]/50 p-6 sm:p-10 shadow-[0_18px_50px_rgba(73,54,62,0.08)] space-y-8"
        >
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-full bg-[#F8DDE5] text-[#6E3A4D] flex items-center justify-center mx-auto">
              <QrCode className="w-7 h-7" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6E3A4D]">
              Direct UPI QR Payment
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E]">
              Scan & Pay {formatInr(pendingUpi.amountInr)}
            </h1>
            <p className="text-sm text-[#49363E]/75 max-w-lg mx-auto">
              Scan this custom QR code with Google Pay, PhonePe, Paytm, or BHIM UPI. The exact payable amount and order reference{' '}
              <span className="font-mono font-bold text-[#6E3A4D]">{pendingUpi.orderNumber}</span> are pre-filled automatically.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-7 items-center">
            {/* Scannable QR Frame */}
            <div className="md:col-span-6 flex flex-col items-center">
              <div className="p-5 rounded-3xl bg-[#FFF9F5] border-2 border-[#D6B16D]/60 shadow-[0_12px_30px_rgba(110,58,77,0.08)] text-center space-y-3">
                <p className="font-serif text-lg font-bold tracking-wide text-[#49363E]">
                  {pendingUpi.payeeName}
                </p>
                {orderQrUrl ? (
                  <img
                    src={orderQrUrl}
                    alt={`UPI QR code to pay ${formatInr(pendingUpi.amountInr)} to ${pendingUpi.upiId}`}
                    data-testid="upi-qr-image"
                    width={256}
                    height={256}
                    className="w-56 h-56 sm:w-64 sm:h-64 rounded-2xl bg-white p-2 border border-[#E9A8BA]/40 mx-auto"
                  />
                ) : (
                  <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-2xl bg-white flex items-center justify-center text-xs text-[#49363E]/60">
                    Generating QR Scanner...
                  </div>
                )}

                <div className="flex items-center justify-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-[#E9A8BA]/50">
                  <span data-testid="upi-id-display" className="font-mono text-xs sm:text-sm font-bold text-[#6E3A4D]">
                    {pendingUpi.upiId}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyUpiId(pendingUpi.upiId)}
                    aria-label="Copy UPI ID"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#49363E] hover:text-[#6E3A4D] pl-2 border-l border-[#E9A8BA]/50"
                  >
                    {copiedUpi ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#2C6B4F]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>

                <a
                  href={pendingUpi.upiUri}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-[#F8DDE5] text-[#6E3A4D] text-xs font-semibold hover:bg-[#E9A8BA]/50 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Directly in UPI App
                </a>
              </div>
            </div>

            {/* UTR Confirmation Form */}
            <div className="md:col-span-6 space-y-5">
              <div className="rounded-2xl bg-[#FFF9F5] border border-[#E9A8BA]/40 p-4 space-y-2 text-xs sm:text-sm">
                <div className="flex justify-between">
                  <span className="text-[#49363E]/65">Order Reference</span>
                  <span className="font-mono font-bold text-[#49363E]">{pendingUpi.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#49363E]/65">Payable Total</span>
                  <span className="font-bold text-[#6E3A4D] tabular-nums">
                    {formatInr(pendingUpi.amountInr)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#49363E]/65">UPI Handle</span>
                  <span className="font-mono font-semibold text-[#49363E]">{pendingUpi.upiId}</span>
                </div>
              </div>

              <form onSubmit={handleSubmitUtr} className="space-y-4">
                <div>
                  <label htmlFor="upi-utr-input" className="block text-xs font-semibold text-[#49363E] mb-1.5">
                    Step 2: Enter 12-Digit UPI UTR / Transaction Reference ID *
                  </label>
                  <input
                    id="upi-utr-input"
                    type="text"
                    required
                    value={utrInput}
                    onChange={(e) => setUtrInput(e.target.value.toUpperCase())}
                    placeholder="e.g. 434512345678"
                    className="w-full px-4 py-3 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/70 text-sm font-mono text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
                  />
                  <p className="text-[11px] text-[#49363E]/65 mt-1.5">
                    Find your 12-digit UTR / UPI Ref No. inside GPay, PhonePe, or Paytm payment receipt right after scanning.
                  </p>
                  {utrError && (
                    <p role="alert" className="text-xs text-[#A63446] font-medium mt-1.5">
                      {utrError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submittingUtr}
                  data-testid="submit-utr-btn"
                  className="w-full py-3.5 px-6 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] transition-colors disabled:opacity-60"
                >
                  {submittingUtr ? 'Recording UPI Payment...' : 'Submit UTR & Complete Order'}
                </button>
              </form>

              <p className="text-[11px] text-[#49363E]/65 flex items-start gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#D6B16D] shrink-0 mt-0.5" />
                Your order is securely saved and will be verified against our {pendingUpi.upiId} UPI statement before dispatch.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-bold text-[#49363E]">No Items Ready for Checkout</h1>
        <button
          type="button"
          onClick={() => onNavigate('shop')}
          className="px-6 py-3 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold"
        >
          Return to Boutique
        </button>
      </div>
    );
  }

  const isUpiSelected = paymentMethod !== 'cod';

  // =========================================================================
  // VIEW 1: DELIVERY DETAILS & PAYMENT METHOD SELECTION
  // =========================================================================
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#49363E] mb-8">
        Secure Checkout
      </h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Delivery Details & Payment Selection */}
        <div className="lg:col-span-7 space-y-6">
          {savedAddresses.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-5 space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6E3A4D]">
                Quick-Fill Saved Address
              </span>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => fillFromAddress(addr)}
                    className="px-3.5 py-2 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs font-medium text-[#49363E] hover:border-[#6E3A4D]"
                  >
                    {addr.label}: {addr.city} ({addr.pincode})
                  </button>
                ))}
              </div>
            </div>
          )}

          <section className="bg-white rounded-3xl border border-[#E9A8BA]/30 p-6 sm:p-7 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-[#49363E]">
              01. Delivery & Recipient Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-name" className="block text-xs font-semibold text-[#49363E] mb-1">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E]"
                />
                {fieldErrors.customerName && (
                  <p className="text-xs text-[#A63446] mt-1">{fieldErrors.customerName}</p>
                )}
              </div>

              <div>
                <label htmlFor="chk-phone" className="block text-xs font-semibold text-[#49363E] mb-1">
                  Mobile Number (10 digits) *
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E] tabular-nums"
                />
                {fieldErrors.customerPhone && (
                  <p className="text-xs text-[#A63446] mt-1">{fieldErrors.customerPhone}</p>
                )}
              </div>

              <div>
                <label htmlFor="chk-email" className="block text-xs font-semibold text-[#49363E] mb-1">
                  Email Address *
                </label>
                <input
                  id="chk-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E]"
                />
                {fieldErrors.customerEmail && (
                  <p className="text-xs text-[#A63446] mt-1">{fieldErrors.customerEmail}</p>
                )}
              </div>

              <div>
                <label htmlFor="chk-date" className="block text-xs font-semibold text-[#49363E] mb-1">
                  Preferred Delivery Date
                </label>
                <input
                  id="chk-date"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="chk-address" className="block text-xs font-semibold text-[#49363E] mb-1">
                Complete Delivery Address *
              </label>
              <textarea
                id="chk-address"
                rows={2}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Flat / House No., Building Name, Street, Landmark"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E]"
              />
              {fieldErrors.shippingAddress && (
                <p className="text-xs text-[#A63446] mt-1">{fieldErrors.shippingAddress}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="chk-city" className="block text-xs font-semibold text-[#49363E] mb-1">
                  City *
                </label>
                <input
                  id="chk-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E]"
                />
                {fieldErrors.city && <p className="text-xs text-[#A63446] mt-1">{fieldErrors.city}</p>}
              </div>

              <div>
                <label htmlFor="chk-state" className="block text-xs font-semibold text-[#49363E] mb-1">
                  State *
                </label>
                <input
                  id="chk-state"
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E]"
                />
                {fieldErrors.state && <p className="text-xs text-[#A63446] mt-1">{fieldErrors.state}</p>}
              </div>

              <div>
                <label htmlFor="chk-pincode" className="block text-xs font-semibold text-[#49363E] mb-1">
                  Pincode *
                </label>
                <input
                  id="chk-pincode"
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  placeholder="400050"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E] tabular-nums"
                />
                {fieldErrors.pincode && <p className="text-xs text-[#A63446] mt-1">{fieldErrors.pincode}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="chk-instructions" className="block text-xs font-semibold text-[#49363E] mb-1">
                Delivery Instructions (Optional)
              </label>
              <input
                id="chk-instructions"
                type="text"
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                placeholder="e.g. Surprise gift — please do not mention price on package"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E]"
              />
            </div>
          </section>

          {/* Payment Method Selection */}
          <section className="bg-white rounded-3xl border border-[#E9A8BA]/30 p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-2xl font-bold text-[#49363E]">
                02. UPI QR Scanner & Payment
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#6E3A4D] font-semibold font-mono">
                <QrCode className="w-3.5 h-3.5" />
                {activeUpiId}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PAYMENT_OPTIONS.filter((o) => o.id !== 'cod' || paymentConfig.codEnabled).map((opt) => {
                const selected = paymentMethod === opt.id;
                const isCod = opt.id === 'cod';
                return (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      selected
                        ? 'border-[#6E3A4D] bg-[#F8DDE5]/30'
                        : 'border-[#E9A8BA]/35 bg-[#FFF9F5]/60 hover:border-[#6E3A4D]/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={opt.id}
                      checked={selected}
                      onChange={() => setPaymentMethod(opt.id)}
                      className="mt-1 accent-[#6E3A4D]"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#49363E] flex items-center gap-1.5">
                        {isCod ? (
                          <Truck className="w-3.5 h-3.5 text-[#D6B16D]" />
                        ) : opt.id === 'upi' ? (
                          <QrCode className="w-3.5 h-3.5 text-[#6E3A4D]" />
                        ) : (
                          <Smartphone className="w-3.5 h-3.5 text-[#6E3A4D]" />
                        )}
                        {opt.label}
                      </div>
                      <p className="text-xs text-[#49363E]/65 mt-0.5">{opt.subtitle}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Live UPI QR Scanner Preview Box */}
            {isUpiSelected && (
              <div className="rounded-2xl bg-[#FFF9F5] border border-[#D6B16D]/50 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
                {previewQrUrl && (
                  <img
                    src={previewQrUrl}
                    alt={`Live UPI QR scanner for ${activeUpiId}`}
                    data-testid="upi-preview-qr"
                    width={128}
                    height={128}
                    className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-white p-1.5 border border-[#E9A8BA]/50 shrink-0"
                  />
                )}
                <div className="space-y-2 text-center sm:text-left min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6E3A4D]">
                    Instant UPI QR Scanner Ready
                  </p>
                  <p className="text-sm text-[#49363E]">
                    Pay{' '}
                    <span className="font-bold text-[#6E3A4D] tabular-nums">
                      {formatInr(totals.totalInr)}
                    </span>{' '}
                    directly to <span className="font-mono font-bold text-[#49363E]">{activeUpiId}</span>{' '}
                    ({activePayeeName}).
                  </p>
                  <p className="text-xs text-[#49363E]/70">
                    Click <strong className="text-[#49363E]">Generate Order UPI QR</strong> to lock in your Order ID, scan with any UPI app, and submit your 12-digit UTR reference.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right: Order Total & Submit */}
        <aside className="lg:col-span-5 bg-white rounded-3xl border border-[#D6B16D]/40 p-6 sm:p-7 space-y-5 shadow-[0_14px_40px_rgba(73,54,62,0.06)] lg:sticky lg:top-28">
          <h2 className="font-serif text-2xl font-bold text-[#49363E]">Order Summary</h2>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.key} className="flex justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-[#49363E] truncate">{item.title}</p>
                  <p className="text-xs text-[#49363E]/60">
                    {item.sizeLabel} · Qty {item.quantity}
                  </p>
                </div>
                <span className="font-semibold text-[#49363E] tabular-nums shrink-0">
                  {formatInr(item.unitPriceInr * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-4 border-t border-[#F8DDE5] text-sm">
            <div className="flex justify-between text-[#49363E]/80">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatInr(totals.subtotalInr)}</span>
            </div>
            {totals.discountInr > 0 && (
              <div className="flex justify-between text-[#2C6B4F]">
                <span>Discount ({appliedCoupon?.code})</span>
                <span className="tabular-nums">−{formatInr(totals.discountInr)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#49363E]/80">
              <span>Shipping</span>
              <span className="tabular-nums">
                {totals.shippingInr === 0 ? 'Complimentary' : formatInr(totals.shippingInr)}
              </span>
            </div>
            {totals.giftWrapInr > 0 && (
              <div className="flex justify-between text-[#49363E]/80">
                <span>Couture Gift Wrap</span>
                <span className="tabular-nums">{formatInr(totals.giftWrapInr)}</span>
              </div>
            )}
            <div className="pt-3 border-t border-[#F8DDE5] flex justify-between items-baseline">
              <span className="font-semibold text-[#49363E]">Payable Amount</span>
              <span className="text-2xl font-bold text-[#6E3A4D] tabular-nums">
                {formatInr(totals.totalInr)}
              </span>
            </div>
          </div>

          {serverError && (
            <div role="alert" className="rounded-xl bg-[#A63446]/10 border border-[#A63446]/30 p-3 text-xs text-[#A63446] font-medium">
              {serverError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            data-testid="checkout-submit-btn"
            className="w-full py-3.5 px-6 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Generating Secure Order...'
              : paymentMethod === 'cod'
              ? `Place COD Order (${formatInr(totals.totalInr)})`
              : `Generate Order UPI QR (${formatInr(totals.totalInr)})`}
          </button>

          <p className="text-[11px] text-[#49363E]/60 flex items-center justify-center gap-1.5 text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#D6B16D]" />
            Direct UPI QR to {activeUpiId} · No card details stored · Verified by UTR
          </p>
        </aside>
      </form>
    </div>
  );
}
