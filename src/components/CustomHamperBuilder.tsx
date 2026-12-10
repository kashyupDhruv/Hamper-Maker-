import { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Gift,
  Heart,
  ImagePlus,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  calculateCustomHamperPrice,
  CUSTOM_HAMPER_ADDONS,
  formatInr,
  HAMPER_BOX_COLORS,
  HAMPER_BOX_STYLES,
  type CustomHamperCatalogOption,
} from '../lib/pricing';
import type { CartItem } from '../types/store';

interface CustomHamperBuilderProps {
  onAddCustomHamperToCart: (item: CartItem) => void;
  onHamperSaved?: () => void;
}

const ADDON_CATEGORIES: { id: CustomHamperCatalogOption['category']; label: string }[] = [
  { id: 'flowers', label: 'Flowers' },
  { id: 'chocolates', label: 'Chocolates' },
  { id: 'perfumes', label: 'Perfumes' },
  { id: 'jewellery', label: 'Jewellery' },
  { id: 'accessories', label: 'Accessories' },
  { id: 'cards', label: 'Greeting Cards' },
  { id: 'personalized', label: 'Personalized Gifts' },
];

export function CustomHamperBuilder({
  onAddCustomHamperToCart,
  onHamperSaved,
}: CustomHamperBuilderProps) {
  const [hamperName, setHamperName] = useState('My Signature Blush Hamper');
  const [boxStyleId, setBoxStyleId] = useState(HAMPER_BOX_STYLES[0].id);
  const [boxColorId, setBoxColorId] = useState(HAMPER_BOX_COLORS[0].id);
  const [activeCategory, setActiveCategory] = useState<CustomHamperCatalogOption['category']>('flowers');
  const [selectedQty, setSelectedQty] = useState<Record<string, number>>({
    'fl-blush-roses': 1,
    'ch-belgian-12': 1,
    'cd-gold-foil': 1,
  });
  const [customMessage, setCustomMessage] = useState('');
  const [referenceImageUrl, setReferenceImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'idle' | 'ok' | 'err'; text: string }>({
    type: 'idle',
    text: '',
  });

  const selectedBox = HAMPER_BOX_STYLES.find((b) => b.id === boxStyleId) || HAMPER_BOX_STYLES[0];
  const selectedColor = HAMPER_BOX_COLORS.find((c) => c.id === boxColorId) || HAMPER_BOX_COLORS[0];

  const selectedAddons = useMemo(() => {
    return Object.entries(selectedQty)
      .filter(([, qty]) => qty > 0)
      .map(([id, quantity]) => {
        const meta = CUSTOM_HAMPER_ADDONS.find((a) => a.id === id);
        return meta ? { ...meta, quantity } : null;
      })
      .filter((x): x is CustomHamperCatalogOption & { quantity: number } => Boolean(x));
  }, [selectedQty]);

  const totalPrice = useMemo(
    () =>
      calculateCustomHamperPrice(
        boxStyleId,
        selectedAddons.map((a) => ({ id: a.id, quantity: a.quantity })),
      ),
    [boxStyleId, selectedAddons],
  );

  const toggleOrAdjustAddon = (id: string, delta: number) => {
    setSelectedQty((prev) => {
      const next = Math.max(0, Math.min(5, (prev[id] || 0) + delta));
      const copy = { ...prev };
      if (next === 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });
  };

  const handleReferenceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      setStatusNotice({ type: 'err', text: 'Reference image must be under 2MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReferenceImageUrl(reader.result);
        setStatusNotice({ type: 'ok', text: 'Reference photo attached to your bespoke hamper.' });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveHamper = async () => {
    if (selectedAddons.length === 0) {
      setStatusNotice({ type: 'err', text: 'Please select at least one delight for your hamper.' });
      return;
    }
    setSaving(true);
    setStatusNotice({ type: 'idle', text: '' });
    try {
      const res = await authFetch('/api/custom-hampers', {
        method: 'POST',
        body: JSON.stringify({
          name: hamperName || 'My Custom Hamper',
          boxStyleId,
          boxColorId,
          customMessage,
          referenceImageUrl,
          addons: selectedAddons.map((a) => ({ id: a.id, quantity: a.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusNotice({ type: 'err', text: data.error || 'Could not save custom hamper.' });
      } else {
        setStatusNotice({
          type: 'ok',
          text: `Saved "${data.hamper.name}" (${formatInr(data.hamper.totalPriceInr)}) to our database!`,
        });
        onHamperSaved?.();
      }
    } catch {
      setStatusNotice({ type: 'err', text: 'Network error while saving hamper.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddToCart = () => {
    if (selectedAddons.length === 0) {
      setStatusNotice({ type: 'err', text: 'Please add at least one item before adding to cart.' });
      return;
    }
    const cartItem: CartItem = {
      key: `custom-${Date.now()}`,
      type: 'custom_hamper',
      title: hamperName.trim() || 'Custom Luxury Hamper',
      imageUrl: '/src/assets/images/hero_luxury_hamper_1796883681992.jpg',
      unitPriceInr: totalPrice,
      quantity: 1,
      sizeLabel: `${selectedBox.name} · ${selectedColor.name}`,
      personalMessage: customMessage,
      customizationSummary: selectedAddons.map((a) => `${a.name} × ${a.quantity}`),
      customHamperPayload: {
        boxStyleId: selectedBox.id,
        boxStyleName: selectedBox.name,
        boxColorId: selectedColor.id,
        boxColorName: selectedColor.name,
        customMessage,
        referenceImageUrl,
        addons: selectedAddons.map((a) => ({
          id: a.id,
          category: a.category,
          name: a.name,
          priceInr: a.priceInr,
          quantity: a.quantity,
        })),
      },
    };
    onAddCustomHamperToCart(cartItem);
    setStatusNotice({ type: 'ok', text: 'Customized hamper added to your shopping bag!' });
  };

  const visibleAddons = CUSTOM_HAMPER_ADDONS.filter((a) => a.category === activeCategory);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="max-w-3xl mb-10">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#6E3A4D] mb-2">
          Bespoke Gift Atelier
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#49363E]">
          Build Your Own Luxury Hamper
        </h1>
        <p className="text-sm sm:text-base text-[#49363E]/75 mt-3 leading-relaxed">
          Curate every layer from the keepsake box silhouette and ribbon colour to fresh garden roses,
          Belgian pralines, fine fragrance, jewellery, and your handwritten note.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Builder Controls */}
        <div className="lg:col-span-7 space-y-8">
          {/* Step 1: Hamper Name & Box Style */}
          <section className="bg-white rounded-3xl border border-[#E9A8BA]/30 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-serif text-2xl font-bold text-[#49363E]">
                01. Choose Your Keepsake Box
              </h2>
              <div className="sm:w-64">
                <label htmlFor="custom-hamper-name" className="sr-only">
                  Name your hamper
                </label>
                <input
                  id="custom-hamper-name"
                  type="text"
                  value={hamperName}
                  onChange={(e) => setHamperName(e.target.value)}
                  placeholder="Name your hamper..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs sm:text-sm text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {HAMPER_BOX_STYLES.map((style) => {
                const active = style.id === boxStyleId;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setBoxStyleId(style.id)}
                    className={`text-left p-4 rounded-2xl border transition-all ${
                      active
                        ? 'border-[#6E3A4D] bg-[#F8DDE5]/35 shadow-sm'
                        : 'border-[#E9A8BA]/35 bg-[#FFF9F5]/60 hover:border-[#6E3A4D]/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-serif text-lg font-semibold text-[#49363E]">
                        {style.name}
                      </span>
                      <span className="text-xs font-bold text-[#6E3A4D] tabular-nums shrink-0">
                        {formatInr(style.priceInr)}
                      </span>
                    </div>
                    <p className="text-xs text-[#49363E]/65 mt-1">{style.description}</p>
                  </button>
                );
              })}
            </div>

            {/* Box Colour Swatches */}
            <div className="pt-2">
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#49363E]/65 mb-3">
                Box Colour & Satin Ribbon — <span className="text-[#6E3A4D]">{selectedColor.name}</span>
              </span>
              <div className="flex flex-wrap gap-3">
                {HAMPER_BOX_COLORS.map((color) => {
                  const active = color.id === boxColorId;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => setBoxColorId(color.id)}
                      className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full border text-xs font-medium transition-all ${
                        active
                          ? 'border-[#6E3A4D] bg-[#FFF9F5] text-[#49363E] ring-2 ring-[#E9A8BA]/50'
                          : 'border-[#E9A8BA]/40 bg-white text-[#49363E]/80 hover:border-[#6E3A4D]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-[#49363E]/15 shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      {color.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Step 2: Select Delights Across 7 Categories */}
          <section className="bg-white rounded-3xl border border-[#E9A8BA]/30 p-6 space-y-5">
            <h2 className="font-serif text-2xl font-bold text-[#49363E]">
              02. Fill Your Hamper With Treasures
            </h2>

            <div className="flex flex-wrap gap-1.5 p-1 bg-[#FFF9F5] rounded-2xl border border-[#E9A8BA]/25">
              {ADDON_CATEGORIES.map((cat) => {
                const countInCat = selectedAddons
                  .filter((a) => a.category === cat.id)
                  .reduce((s, a) => s + a.quantity, 0);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      activeCategory === cat.id
                        ? 'bg-[#6E3A4D] text-white'
                        : 'text-[#49363E] hover:bg-[#F8DDE5]/60'
                    }`}
                  >
                    {cat.label}
                    {countInCat > 0 ? ` (${countInCat})` : ''}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {visibleAddons.map((addon) => {
                const qty = selectedQty[addon.id] || 0;
                return (
                  <div
                    key={addon.id}
                    className={`rounded-2xl p-4 border transition-all flex flex-col justify-between gap-3 ${
                      qty > 0
                        ? 'border-[#6E3A4D] bg-[#F8DDE5]/25'
                        : 'border-[#E9A8BA]/30 bg-[#FFF9F5]/45'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#49363E]">{addon.name}</h3>
                        <span className="text-xs font-bold text-[#6E3A4D] tabular-nums shrink-0">
                          {formatInr(addon.priceInr)}
                        </span>
                      </div>
                      <p className="text-xs text-[#49363E]/65 mt-1">{addon.subtitle}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E9A8BA]/20">
                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => toggleOrAdjustAddon(addon.id, 1)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E3A4D] hover:underline"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add to Hamper
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Remove one ${addon.name}`}
                            onClick={() => toggleOrAdjustAddon(addon.id, -1)}
                            className="w-7 h-7 rounded-full bg-white border border-[#E9A8BA] flex items-center justify-center text-[#49363E]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-bold tabular-nums w-5 text-center">{qty}</span>
                          <button
                            type="button"
                            aria-label={`Add one more ${addon.name}`}
                            onClick={() => toggleOrAdjustAddon(addon.id, 1)}
                            className="w-7 h-7 rounded-full bg-[#6E3A4D] text-white flex items-center justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      {qty > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2C6B4F]">
                          <Check className="w-3 h-3" /> Selected
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Step 3: Custom Message & Reference Image Upload */}
          <section className="bg-white rounded-3xl border border-[#E9A8BA]/30 p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-[#49363E]">
              03. Personal Note & Reference Photo
            </h2>
            <div>
              <label htmlFor="builder-message" className="block text-xs font-semibold text-[#49363E] mb-1.5">
                Custom Card Message
              </label>
              <textarea
                id="builder-message"
                rows={3}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                placeholder="Write your personalized note for our calligraphy artist..."
                className="w-full px-4 py-3 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
              />
            </div>

            <div>
              <label htmlFor="builder-reference-upload" className="block text-xs font-semibold text-[#49363E] mb-1.5">
                Upload Reference Image or Polaroid Photo (Optional)
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <label
                  htmlFor="builder-reference-upload"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-dashed border-[#6E3A4D]/50 text-xs font-semibold text-[#6E3A4D] cursor-pointer hover:bg-[#F8DDE5]/40 transition-colors"
                >
                  <ImagePlus className="w-4 h-4" />
                  Choose Image
                </label>
                <input
                  id="builder-reference-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleReferenceUpload}
                  className="sr-only"
                />
                {referenceImageUrl && (
                  <div className="flex items-center gap-2">
                    <img
                      src={referenceImageUrl}
                      alt="Uploaded hamper reference"
                      className="w-12 h-12 rounded-lg object-cover border border-[#E9A8BA]"
                    />
                    <button
                      type="button"
                      onClick={() => setReferenceImageUrl('')}
                      className="text-xs text-[#A63446] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Right Sticky Live Hamper Preview & Price Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-28 bg-white rounded-3xl border border-[#D6B16D]/45 shadow-[0_18px_48px_rgba(73,54,62,0.08)] overflow-hidden">
          {/* Interactive Live Hamper Visual Preview */}
          <div className="p-6 bg-gradient-to-b from-[#FFF9F5] to-[#F8DDE5]/35 border-b border-[#E9A8BA]/25">
            <div className="flex items-center justify-between text-xs text-[#6E3A4D] font-semibold mb-4">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D6B16D]" />
                Live Hamper Preview
              </span>
              <span>{selectedAddons.reduce((s, a) => s + a.quantity, 0)} items inside</span>
            </div>

            {/* Bespoke Illustrated Box Canvas */}
            <div
              data-testid="live-hamper-preview"
              className="relative rounded-2xl p-6 border-2 transition-colors duration-300 min-h-[210px] flex flex-col justify-between"
              style={{
                backgroundColor: selectedColor.hex,
                borderColor: selectedColor.ribbonHex,
              }}
            >
              {/* Satin Ribbon Cross Detail */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-3 opacity-35 pointer-events-none"
                style={{ backgroundColor: selectedColor.ribbonHex }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-3 opacity-35 pointer-events-none"
                style={{ backgroundColor: selectedColor.ribbonHex }}
              />

              <div className="relative z-10 flex items-center justify-between">
                <span className="font-serif text-lg font-bold text-[#49363E] bg-white/85 px-3 py-1 rounded-lg">
                  {selectedBox.name}
                </span>
                <Gift className="w-5 h-5 text-[#6E3A4D]" />
              </div>

              <div className="relative z-10 flex flex-wrap gap-1.5 my-4">
                {selectedAddons.length === 0 ? (
                  <p className="text-xs text-[#49363E]/70 bg-white/85 px-3 py-2 rounded-xl">
                    Select flowers, chocolates, perfume, or jewellery to see them curated inside.
                  </p>
                ) : (
                  selectedAddons.map((addon) => (
                    <span
                      key={addon.id}
                      className="text-[11px] font-medium text-[#49363E] bg-white/92 border border-[#D6B16D]/35 px-2.5 py-1 rounded-lg shadow-xs"
                    >
                      {addon.name}
                      {addon.quantity > 1 ? ` ×${addon.quantity}` : ''}
                    </span>
                  ))
                )}
              </div>

              <div className="relative z-10 flex items-center justify-between text-[11px] text-[#49363E] bg-white/85 px-3 py-1.5 rounded-lg">
                <span className="truncate">
                  {customMessage ? `Note: “${customMessage}”` : 'Handwritten card ready for your note'}
                </span>
                <Heart className="w-3.5 h-3.5 text-[#6E3A4D] fill-[#E9A8BA] shrink-0 ml-2" />
              </div>
            </div>
          </div>

          {/* Itemized Breakdown & Actions */}
          <div className="p-6 space-y-4">
            <h3 className="font-serif text-2xl font-bold text-[#49363E]">{hamperName || 'My Custom Hamper'}</h3>

            <div className="space-y-2 text-xs sm:text-sm max-h-52 overflow-y-auto pr-1">
              <div className="flex justify-between text-[#49363E]">
                <span>
                  {selectedBox.name} ({selectedColor.name})
                </span>
                <span className="font-semibold tabular-nums">{formatInr(selectedBox.priceInr)}</span>
              </div>
              {selectedAddons.map((a) => (
                <div key={a.id} className="flex justify-between text-[#49363E]/80">
                  <span className="pr-3">
                    {a.name} × {a.quantity}
                  </span>
                  <span className="font-medium tabular-nums shrink-0">
                    {formatInr(a.priceInr * a.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[#F8DDE5] flex items-baseline justify-between">
              <span className="text-sm font-semibold text-[#49363E]">Estimated Total</span>
              <span
                data-testid="custom-hamper-total"
                className="text-2xl font-bold text-[#6E3A4D] tabular-nums"
              >
                {formatInr(totalPrice)}
              </span>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handleAddToCart}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                Add Customized Hamper to Cart
              </button>

              <button
                type="button"
                onClick={handleSaveHamper}
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full bg-[#FFF9F5] text-[#6E3A4D] border border-[#D6B16D] text-sm font-semibold hover:bg-[#F8DDE5]/40 transition-colors disabled:opacity-60"
              >
                <Bookmark className="w-4 h-4" />
                {saving ? 'Saving Your Design...' : 'Save My Hamper'}
              </button>
            </div>

            {statusNotice.type !== 'idle' && (
              <p
                className={`text-xs font-medium text-center ${
                  statusNotice.type === 'ok' ? 'text-[#2C6B4F]' : 'text-[#A63446]'
                }`}
              >
                {statusNotice.text}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
