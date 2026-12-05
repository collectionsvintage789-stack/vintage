import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { formatKsh, WHATSAPP_DISPLAY, WHATSAPP_NUMBER } from '../data/products';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { CartItem } from '../types';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onOpenAuth?: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOpenAuth,
}) => {
  const { userAccount } = useAuth();
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [copied, setCopied] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (userAccount) {
      setCustomerName((prev) => prev || userAccount.displayName || '');
      setCustomerPhone((prev) => prev || userAccount.phone || '');
      setDeliveryLocation((prev) => prev || userAccount.deliveryLocation || '');
    }
  }, [userAccount]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const buildOrderMessage = (refCode?: string) => {
    const lines: string[] = [
      `*SEASONS VINTAGE — NEW ORDER${refCode ? ` (${refCode})` : ''}*`,
      '',
      '*Items Ordered:*',
    ];

    items.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. ${item.name}`,
        `   Color: ${item.colorName} | Size: ${item.size} | Qty: ${item.quantity}`,
        `   Subtotal: ${formatKsh(item.price * item.quantity)}`
      );
    });

    lines.push('', `*Order Total: ${formatKsh(subtotal)}*`, '');
    lines.push('*Customer & Delivery Details:*');
    lines.push(`Name: ${customerName.trim() || 'Not provided'}`);
    if (customerPhone.trim()) {
      lines.push(`Phone: ${customerPhone.trim()}`);
    }
    lines.push(`Delivery Location: ${deliveryLocation.trim() || 'Not provided'}`);
    if (orderNotes.trim()) {
      lines.push(`Notes: ${orderNotes.trim()}`);
    }
    lines.push('', 'Please confirm availability and delivery fee. Thank you!');

    return lines.join('\n');
  };

  const whatsappHref = useMemo(() => {
    const msg = buildOrderMessage(submittedRef || undefined);
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  }, [items, subtotal, customerName, customerPhone, deliveryLocation, orderNotes, submittedRef]);

  const handleCheckoutClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!customerName.trim() || !deliveryLocation.trim()) {
      e.preventDefault();
      setFormError('Please enter your name and delivery location before sending your WhatsApp order.');
      return;
    }
    if (userAccount && userAccount.status === 'suspended') {
      e.preventDefault();
      setFormError('Your account is currently suspended. Please contact Seasons Vintage support.');
      return;
    }

    setFormError('');
    const ref = `SV-${Math.floor(1000 + Math.random() * 9000)}`;
    setSubmittedRef(ref);

    if (userAccount && userAccount.status === 'active') {
      const saleId = `wa-${Date.now()}`;
      const path = `sales/${saleId}`;
      try {
        await setDoc(doc(db, 'sales', saleId), {
          id: saleId,
          orderRef: ref,
          customerUid: userAccount.uid,
          customerName: customerName.trim().slice(0, 120),
          ...(customerPhone.trim()
            ? { customerPhone: customerPhone.trim().slice(0, 40) }
            : {}),
          deliveryLocation: deliveryLocation.trim().slice(0, 300),
          items: items.slice(0, 30).map((it) => ({
            productId: it.productId,
            name: it.name,
            colorName: it.colorName,
            size: it.size,
            quantity: it.quantity,
            unitPrice: it.price,
          })),
          totalAmount: subtotal,
          source: 'whatsapp',
          status: 'pending',
          ...(orderNotes.trim() ? { notes: orderNotes.trim().slice(0, 500) } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(buildOrderMessage(submittedRef || undefined));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and WhatsApp Checkout"
    >
      <div
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-zinc-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#E86C1C]" />
            <h2 className="font-display font-bold text-lg text-zinc-900">
              Your Bag <span className="text-zinc-400 font-medium tabular-nums">({totalCount})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {items.length === 0 ? (
            <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center px-4">
              <div className="w-14 h-14 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mb-4">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <h3 className="font-display font-semibold text-base text-zinc-900 mb-1">
                Your shopping bag is empty
              </h3>
              <p className="text-sm text-zinc-500 max-w-xs mb-6">
                Explore our lace bodysuits, seamless shapewear, tailored shorts, and graphic muscle tanks to start an order.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg bg-zinc-900 hover:bg-[#E86C1C] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <>
              {/* Itemized List */}
              <div className="space-y-4">
                {items.map((item) => (
                  <div
                    key={item.key}
                    className="flex gap-3.5 pb-4 border-b border-zinc-100 last:border-b-0 last:pb-0"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-18 h-24 rounded-lg object-cover object-top bg-zinc-100 shrink-0"
                    />
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-display font-semibold text-sm text-zinc-900 leading-snug line-clamp-2">
                            {item.name}
                          </h4>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.key)}
                            aria-label={`Remove ${item.name}`}
                            className="text-zinc-400 hover:text-red-600 transition-colors p-0.5 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-zinc-500 mt-1">
                          {item.colorName} · Size {item.size}
                        </p>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center border border-zinc-200 rounded-md bg-zinc-50">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, -1)}
                            aria-label="Decrease item quantity"
                            className="px-2 py-1 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, 1)}
                            aria-label="Increase item quantity"
                            className="px-2 py-1 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                          {formatKsh(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery & WhatsApp Checkout Form */}
              <div className="pt-4 border-t border-zinc-200 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-sm text-zinc-900">
                    WhatsApp Checkout Details
                  </h3>
                  <span className="text-xs text-zinc-500">{WHATSAPP_DISPLAY}</span>
                </div>

                {!userAccount && onOpenAuth && (
                  <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-700 flex items-center justify-between gap-2">
                    <span>Sign in with Google to save and track your order history.</span>
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="font-semibold text-[#E86C1C] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Log In
                    </button>
                  </div>
                )}

                {submittedRef && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1.5">
                    <p className="font-semibold">
                      Order {submittedRef} Prepared for WhatsApp
                    </p>
                    <p className="text-emerald-800 leading-relaxed">
                      If WhatsApp did not open automatically in a new tab, use the direct link or copy the order summary below and send it to {WHATSAPP_DISPLAY}.
                    </p>
                  </div>
                )}

                {formError && (
                  <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {formError}
                  </p>
                )}

                <div className="space-y-2.5">
                  <div>
                    <label htmlFor="wa-name" className="block text-xs font-medium text-zinc-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      id="wa-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="e.g. Faith Wanjiku"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#E86C1C]"
                    />
                  </div>

                  <div>
                    <label htmlFor="wa-phone" className="block text-xs font-medium text-zinc-700 mb-1">
                      Phone Number
                    </label>
                    <input
                      id="wa-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="e.g. 0712 345 678"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#E86C1C]"
                    />
                  </div>

                  <div>
                    <label htmlFor="wa-location" className="block text-xs font-medium text-zinc-700 mb-1">
                      Delivery Location / Town *
                    </label>
                    <input
                      id="wa-location"
                      type="text"
                      value={deliveryLocation}
                      onChange={(e) => {
                        setDeliveryLocation(e.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="e.g. Kilimani, Nairobi / CBD Pick-up"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#E86C1C]"
                    />
                  </div>

                  <div>
                    <label htmlFor="wa-notes" className="block text-xs font-medium text-zinc-700 mb-1">
                      Delivery Notes (Optional)
                    </label>
                    <textarea
                      id="wa-notes"
                      rows={2}
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Preferred delivery time or fit notes..."
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#E86C1C] resize-none"
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer Totals & WhatsApp Action */}
        {items.length > 0 && (
          <div className="px-6 py-4 border-t border-zinc-200 bg-zinc-50 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600">Subtotal ({totalCount} items)</span>
              <span className="font-display font-bold text-lg text-zinc-900 tabular-nums">
                {formatKsh(subtotal)}
              </span>
            </div>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleCheckoutClick}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5c] text-zinc-950 text-sm font-bold transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Checkout via WhatsApp ({WHATSAPP_DISPLAY})</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-75" />
            </a>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Order summary copied' : 'Copy order message'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClearCart();
                  setSubmittedRef(null);
                }}
                className="text-xs font-medium text-zinc-500 hover:text-red-600 transition-colors cursor-pointer"
              >
                Clear bag
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
