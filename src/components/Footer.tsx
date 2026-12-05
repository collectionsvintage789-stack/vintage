import React from 'react';
import { MessageCircle } from 'lucide-react';
import { CATEGORY_FILTERS, STORE_LOGO, WHATSAPP_DISPLAY, WHATSAPP_NUMBER } from '../data/products';
import { CategoryId } from '../types';

interface FooterProps {
  categories?: { id: string; label: string }[];
  onSelectCategory: (cat: CategoryId) => void;
}

export const TrustAndFooter: React.FC<FooterProps> = ({ categories, onSelectCategory }) => {
  const scrollToCatalog = (cat: CategoryId) => {
    onSelectCategory(cat);
    const el = document.getElementById('catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const footerCats =
    categories && categories.length > 0
      ? [{ id: 'all', label: 'All Categories' }, ...categories]
      : CATEGORY_FILTERS;

  return (
    <footer id="contact" className="bg-[#0B0B0C] text-zinc-300">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-zinc-800">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <img
              src={STORE_LOGO}
              alt="Seasons Vintage — Find Your Flair"
              referrerPolicy="no-referrer"
              className="h-16 w-auto object-contain"
            />
          </div>

          {/* Categories Column */}
          <div className="md:col-span-3">
            <h4 className="font-display font-semibold text-sm text-white uppercase tracking-wider mb-4">
              Categories
            </h4>
            <ul className="space-y-2.5 text-sm">
              {footerCats.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => scrollToCatalog(cat.id)}
                    className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  >
                    {cat.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* WhatsApp Direct Column */}
          <div className="md:col-span-4 space-y-4">
            <h4 className="font-display font-semibold text-sm text-white uppercase tracking-wider mb-4">
              Order &amp; Styling Support
            </h4>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Have a question about colors, waist measurements, or delivery rates? Message us directly on WhatsApp.
            </p>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                'Hello Seasons Vintage! I have an inquiry about your clothing collection.'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 px-5 py-3 rounded-lg bg-[#25D366] hover:bg-[#1ebe5c] text-zinc-950 text-sm font-bold transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp {WHATSAPP_DISPLAY}</span>
            </a>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} Seasons Vintage. All rights reserved.</p>
          <p>Find Your Flair · WhatsApp Orders: {WHATSAPP_DISPLAY}</p>
        </div>
      </div>
    </footer>
  );
};
