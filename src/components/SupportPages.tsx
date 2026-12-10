import { useState } from 'react';
import { ChevronDown, Instagram, Mail, MapPin, MessageCircle, Send } from 'lucide-react';
import type { PolicyKey } from '../types/store';

export function ContactView({ whatsappNumber }: { whatsappNumber: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('Custom Bulk / Wedding Gifting');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<{ type: 'idle' | 'ok' | 'err'; text: string }>({
    type: 'idle',
    text: '',
  });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setStatus({ type: 'idle', text: '' });
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'err', text: data.error || 'Could not send message.' });
      } else {
        setStatus({ type: 'ok', text: data.message });
        setName('');
        setEmail('');
        setPhone('');
        setMessage('');
      }
    } catch {
      setStatus({ type: 'err', text: 'Connection error. Please try again.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-5 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6E3A4D] mb-2">
            Gifting Concierge
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#49363E]">
            We Would Love to Hear From You
          </h1>
          <p className="text-sm sm:text-base text-[#49363E]/75 mt-3 leading-relaxed">
            Planning a surprise birthday delivery, bridesmaid boxes, or luxury festive corporate gifting?
            Our stylists are here seven days a week.
          </p>
        </div>

        <div className="space-y-3">
          <a
            href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent('Hi HAMPER MAKER! I would love help curating a gift hamper.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#E9A8BA]/40 hover:border-[#25D366] transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-[#25D366]/15 text-[#1B6E3A] flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#49363E]">WhatsApp Concierge</p>
              <p className="text-xs text-[#49363E]/65">Instant chat for custom hampers & urgent deliveries</p>
            </div>
          </a>

          <a
            href="mailto:concierge@hampermaker.in"
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#E9A8BA]/40 hover:border-[#6E3A4D] transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-[#F8DDE5] text-[#6E3A4D] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#49363E]">concierge@hampermaker.in</p>
              <p className="text-xs text-[#49363E]/65">Business & bridal enquiries replied within 2 hours</p>
            </div>
          </a>

          <a
            href="https://instagram.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#E9A8BA]/40 hover:border-[#6E3A4D] transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-[#F8DDE5] text-[#6E3A4D] flex items-center justify-center shrink-0">
              <Instagram className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#49363E]">@hampermaker.in</p>
              <p className="text-xs text-[#49363E]/65">Daily bespoke unboxings & seasonal collections</p>
            </div>
          </a>

          <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#E9A8BA]/40">
            <div className="w-10 h-10 rounded-full bg-[#F8DDE5] text-[#6E3A4D] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#49363E]">Bandra West Flagship Studio, Mumbai</p>
              <p className="text-xs text-[#49363E]/65">Pan-India temperature-controlled luxury courier</p>
            </div>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white rounded-3xl border border-[#E9A8BA]/40 p-7 sm:p-9 shadow-[0_14px_40px_rgba(73,54,62,0.05)] space-y-4"
      >
        <h2 className="font-serif text-3xl font-bold text-[#49363E]">Send Us a Message</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="contact-name" className="block text-xs font-semibold text-[#49363E] mb-1">
              Your Name *
            </label>
            <input
              id="contact-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
            />
          </div>
          <div>
            <label htmlFor="contact-email" className="block text-xs font-semibold text-[#49363E] mb-1">
              Email Address *
            </label>
            <input
              id="contact-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#49363E] mb-1">
              Phone / WhatsApp
            </label>
            <input
              id="contact-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
            />
          </div>
          <div>
            <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#49363E] mb-1">
              Topic
            </label>
            <select
              id="contact-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
            >
              <option>Custom Bulk / Wedding Gifting</option>
              <option>Order Status & Delivery</option>
              <option>Personalization Request</option>
              <option>Corporate Gifting</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="contact-message" className="block text-xs font-semibold text-[#49363E] mb-1">
            Message *
          </label>
          <textarea
            id="contact-message"
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share your occasion, desired delivery date, or bespoke idea..."
            className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D]"
        >
          <Send className="w-4 h-4" />
          {sending ? 'Sending...' : 'Send Message'}
        </button>

        {status.type !== 'idle' && (
          <p className={`text-xs font-medium ${status.type === 'ok' ? 'text-[#2C6B4F]' : 'text-[#A63446]'}`}>
            {status.text}
          </p>
        )}
      </form>
    </div>
  );
}

const FAQS = [
  {
    q: 'Can I customize every item inside my gift hamper?',
    a: 'Yes! Visit our interactive Custom Hampers studio to select your box style, colour, flowers, Belgian chocolates, perfume, jewellery, accessories, greeting cards, personalized gifts, and even upload a reference photo.',
  },
  {
    q: 'How fast do you deliver across India?',
    a: 'Metro cities (Mumbai, Delhi NCR, Bengaluru, Pune, Hyderabad, Chennai, Kolkata, Ahmedabad, Jaipur) enjoy 1–2 day express courier. Pan-India insulated deliveries arrive in 3–5 business days.',
  },
  {
    q: 'Are chocolates and fresh blooms safe during transit?',
    a: 'Every hamper containing chocolates or fresh roses ships with food-safe gel cool packs and hydration wraps inside cushioned corrugated sleeves so your gift arrives pristine.',
  },
  {
    q: 'Will the invoice or price tag be shown to the recipient?',
    a: 'Never. Every HAMPER MAKER shipment is dispatched as a surprise gift with zero price markings inside the box; your invoice is emailed exclusively to the buyer.',
  },
  {
    q: 'Which payment methods do you accept?',
    a: 'We accept direct UPI QR Scanner payments to nissujaat@ptyes via Google Pay, PhonePe, Paytm, or any BHIM UPI app with UTR verification, as well as Cash on Delivery.',
  },
];

export function FaqView() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div className="max-w-3xl mx-auto px-4 py-14 space-y-8">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6E3A4D] mb-2">
          Helpful Answers
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#49363E]">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="space-y-3">
        {FAQS.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={item.q} className="bg-white rounded-2xl border border-[#E9A8BA]/35 overflow-hidden">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenIdx(open ? null : idx)}
                className="w-full text-left px-6 py-4 flex items-center justify-between gap-4 font-semibold text-sm sm:text-base text-[#49363E]"
              >
                <span>{item.q}</span>
                <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>
              {open && (
                <div className="px-6 pb-5 text-sm text-[#49363E]/75 leading-relaxed border-t border-[#F8DDE5] pt-3">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const POLICIES: Record<PolicyKey, { title: string; sections: { heading: string; body: string }[] }> = {
  shipping: {
    title: 'Shipping & Delivery Policy',
    sections: [
      {
        heading: 'Dispatch & Scheduled Delivery',
        body: 'Curated hampers placed before 2:00 PM IST dispatch the same business day. Bespoke custom hampers require 24 hours for personalization, calligraphy, and ribbon assembly.',
      },
      {
        heading: 'Shipping Rates',
        body: 'Orders of ₹2,999 and above qualify for complimentary luxury courier across India. Orders below ₹2,999 carry a flat ₹149 insulated packaging and courier fee.',
      },
      {
        heading: 'Live Tracking',
        body: 'Every dispatched order receives an AWB tracking number accessible anytime on our Order Tracking page using your Order ID and mobile number.',
      },
    ],
  },
  returns: {
    title: 'Return & Refund Policy',
    sections: [
      {
        heading: 'Freshness & Arrival Guarantee',
        body: 'Because our hampers include fresh florals, gourmet chocolates, and personalized keepsakes, returns are not accepted for change of mind. However, if any item arrives damaged or incorrect, share unboxing photos within 24 hours for an immediate replacement or full refund.',
      },
      {
        heading: 'Order Cancellations',
        body: 'Unshipped standard orders can be cancelled within 4 hours of placement by contacting concierge@hampermaker.in or WhatsApp.',
      },
      {
        heading: 'Refund Timelines',
        body: 'Approved refunds for UPI QR orders are transferred back to your verified UPI ID within 3–5 business days.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        heading: 'Information We Protect',
        body: 'HAMPER MAKER collects only the name, phone, email, and delivery details required to handcraft and deliver your orders. We never sell or rent customer information.',
      },
      {
        heading: 'Payment Security',
        body: 'Online payments are completed directly inside your own UPI app (GPay, PhonePe, Paytm, BHIM) by scanning our dynamic QR code for nissujaat@ptyes. HAMPER MAKER never asks for or stores UPI PINs, card numbers, CVV codes, or bank passwords.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    sections: [
      {
        heading: 'Curated Substitutions',
        body: 'Fresh seasonal flowers may vary slightly in shade while preserving the blush, cream, and gold aesthetic and equal or higher stem value.',
      },
      {
        heading: 'Pricing & Coupons',
        body: 'All prices are listed in Indian Rupees (INR) inclusive of applicable taxes. Only one promotional coupon may be applied per order.',
      },
    ],
  },
};

export function PolicyView({ policy }: { policy: PolicyKey }) {
  const doc = POLICIES[policy];
  return (
    <div className="max-w-3xl mx-auto px-4 py-14 space-y-8">
      <div className="border-b border-[#E9A8BA]/40 pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6E3A4D] mb-2">
          HAMPER MAKER Policies
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#49363E]">{doc.title}</h1>
      </div>

      <div className="space-y-6">
        {doc.sections.map((s) => (
          <section key={s.heading} className="bg-white rounded-2xl border border-[#E9A8BA]/30 p-6 space-y-2">
            <h2 className="font-serif text-2xl font-bold text-[#49363E]">{s.heading}</h2>
            <p className="text-sm sm:text-[15px] text-[#49363E]/80 leading-relaxed">{s.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
