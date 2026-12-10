import { useState } from 'react';
import { Instagram, Mail, MessageCircle, ShieldCheck } from 'lucide-react';
import type { Category, PageRoute, PolicyKey } from '../types/store';

interface FooterProps {
  categories: Category[];
  whatsappNumber: string;
  onNavigate: (route: PageRoute, opts?: { category?: string; policy?: PolicyKey }) => void;
}

export function Footer({ categories, whatsappNumber, onNavigate }: FooterProps) {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setMsg(data.message || data.error || 'Subscribed!');
      if (res.ok) setEmail('');
    } catch {
      setMsg('Please try again shortly.');
    }
  };

  return (
    <>
      <footer className="bg-[#49363E] text-[#FFF9F5] mt-16 border-t border-[#D6B16D]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <h2 className="font-serif text-3xl font-bold tracking-[0.14em] text-[#FFF9F5]">
              HAMPER MAKER
            </h2>
            <p className="font-serif italic text-lg text-[#F8DDE5]">
              “Little Boxes, Big Happiness ❤️”
            </p>
            <p className="text-xs sm:text-sm text-[#FFF9F5]/75 leading-relaxed max-w-sm">
              Luxury customized gift hampers thoughtfully curated in blush, cream, and champagne gold
              for birthdays, anniversaries, weddings, and cherished moments across India.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="HAMPER MAKER on Instagram"
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-[#E9A8BA] hover:text-[#49363E] flex items-center justify-center transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href={`https://wa.me/${whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat on WhatsApp"
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-[#25D366] hover:text-white flex items-center justify-center transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
              <a
                href="mailto:concierge@hampermaker.in"
                aria-label="Email HAMPER MAKER"
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-[#D6B16D] hover:text-[#49363E] flex items-center justify-center transition-colors"
              >
                <Mail className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D6B16D]">
              Quick Links
            </h3>
            <ul className="space-y-2 text-sm text-[#FFF9F5]/80">
              <li>
                <button type="button" onClick={() => onNavigate('home')} className="hover:text-[#F8DDE5]">
                  Home
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('shop', { category: 'all' })} className="hover:text-[#F8DDE5]">
                  Shop All
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('builder')} className="hover:text-[#F8DDE5]">
                  Build Your Hamper
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('tracking')} className="hover:text-[#F8DDE5]">
                  Track Order
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#F8DDE5]">
                  Contact Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('faq')} className="hover:text-[#F8DDE5]">
                  FAQs
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#F8DDE5]">
                  Admin Portal
                </button>
              </li>
            </ul>
          </div>

          {/* Shop Categories */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D6B16D]">
              Shop Categories
            </h3>
            <ul className="grid grid-cols-1 gap-2 text-sm text-[#FFF9F5]/80">
              {categories.slice(0, 8).map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('shop', { category: c.slug })}
                    className="hover:text-[#F8DDE5] text-left"
                  >
                    {c.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Policies & Newsletter */}
          <div className="lg:col-span-3 space-y-5">
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D6B16D]">
                Policies & Care
              </h3>
              <ul className="space-y-2 text-sm text-[#FFF9F5]/80">
                <li>
                  <button type="button" onClick={() => onNavigate('policy', { policy: 'shipping' })} className="hover:text-[#F8DDE5]">
                    Shipping Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('policy', { policy: 'returns' })} className="hover:text-[#F8DDE5]">
                    Return & Refund Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('policy', { policy: 'privacy' })} className="hover:text-[#F8DDE5]">
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('policy', { policy: 'terms' })} className="hover:text-[#F8DDE5]">
                    Terms & Conditions
                  </button>
                </li>
              </ul>
            </div>

            <form onSubmit={handleSubscribe} className="space-y-2">
              <label htmlFor="footer-newsletter" className="block text-xs font-semibold text-[#F8DDE5]">
                Atelier Newsletter
              </label>
              <div className="flex gap-2">
                <input
                  id="footer-newsletter"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/50 focus:outline-none focus:border-[#D6B16D]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-[#D6B16D] text-[#49363E] text-xs font-bold hover:bg-[#E4C27D] shrink-0"
                >
                  Join
                </button>
              </div>
              {msg && <p className="text-[11px] text-[#F8DDE5]">{msg}</p>}
            </form>
          </div>
        </div>

        {/* Bottom Bar: Payment Methods & Copyright */}
        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#FFF9F5]/65">
            <p>© {new Date().getFullYear()} HAMPER MAKER. All rights reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <span className="inline-flex items-center gap-1 text-[#D6B16D]">
                <ShieldCheck className="w-3.5 h-3.5" /> Direct UPI QR Verified
              </span>
              <span>·</span>
              <span>UPI Scanner (nissujaat@ptyes) · GPay · PhonePe · Paytm · COD</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Concierge Button */}
      <a
        href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent('Hi HAMPER MAKER! I need help choosing a luxury gift hamper.')}`}
        target="_blank"
        rel="noopener noreferrer"
        title="Chat with HAMPER MAKER on WhatsApp"
        aria-label="Chat with HAMPER MAKER on WhatsApp"
        className="fixed bottom-4 right-4 z-30 w-12 h-12 rounded-full bg-[#25D366] text-white shadow-[0_10px_28px_rgba(37,211,102,0.35)] hover:bg-[#1FB858] transition-transform hover:-translate-y-0.5 flex items-center justify-center"
      >
        <MessageCircle className="w-5 h-5" />
      </a>
    </>
  );
}
