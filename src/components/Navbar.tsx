import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { PixelBagIcon } from './PixelCraftIcons';

export type ActivePage = 'home' | 'shop' | 'product' | 'shipping-care' | 'admin';

interface NavbarProps {
  activePage: ActivePage;
  cartCount: number;
  onNavigate: (page: ActivePage, sectionId?: string) => void;
  onOpenBag: () => void;
}

export function Navbar({ activePage, cartCount, onNavigate, onOpenBag }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (page: ActivePage, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(page, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 liquid-glass-nav">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home', 'top');
          }}
          className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#1D1D1F] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D1D1F]"
        >
          MEIN <span className="font-pixel">CRAFTR</span>
        </a>

        {/* Primary navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8 text-[16px] font-medium text-[#57534E]"
        >
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('home', 'top');
            }}
            className={`min-h-[48px] inline-flex items-center whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] ${
              activePage === 'home'
                ? 'border-[#1D1D1F] text-[#1D1D1F]'
                : 'border-transparent hover:text-[#1D1D1F] hover:border-[#D6D0C4]'
            }`}
          >
            Home
          </a>
          <a
            href="#shop"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('shop');
            }}
            className={`min-h-[48px] inline-flex items-center whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] ${
              activePage === 'shop' || activePage === 'product'
                ? 'border-[#1D1D1F] text-[#1D1D1F]'
                : 'border-transparent hover:text-[#1D1D1F] hover:border-[#D6D0C4]'
            }`}
          >
            Shop All
          </a>
          <a
            href="#shipping-care"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('shipping-care');
            }}
            className={`min-h-[48px] inline-flex items-center whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] ${
              activePage === 'shipping-care'
                ? 'border-[#1D1D1F] text-[#1D1D1F]'
                : 'border-transparent hover:text-[#1D1D1F] hover:border-[#D6D0C4]'
            }`}
          >
            Shipping &amp; Care
          </a>
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('admin');
            }}
            className={`min-h-[48px] inline-flex items-center whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] ${
              activePage === 'admin'
                ? 'border-[#1D1D1F] text-[#1D1D1F]'
                : 'border-transparent hover:text-[#1D1D1F] hover:border-[#D6D0C4]'
            }`}
          >
            Admin
          </a>
        </nav>

        {/* Zone 3: Translucent Liquid Glass Bag button */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl liquid-glass-btn text-[15px] font-medium text-[#1D1D1F] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>

          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Open shopping bag with ${cartCount} items`}
            className="min-h-[44px] px-4 sm:px-5 inline-flex items-center gap-2 rounded-full liquid-glass-btn text-[#1D1D1F] text-[15px] sm:text-[16px] font-semibold whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
          >
            <PixelBagIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>Bag</span>
            <span className="tabular-nums font-semibold">({cartCount})</span>
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden liquid-glass border-t border-white/75 px-4 py-3 flex flex-col gap-1.5"
        >
          <button
            type="button"
            onClick={() => handleLinkClick('home', 'top')}
            className="min-h-[48px] px-4 text-left text-[17px] font-medium text-[#1D1D1F] rounded-2xl liquid-glass-btn cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('shop')}
            className="min-h-[48px] px-4 text-left text-[17px] font-medium text-[#1D1D1F] rounded-2xl liquid-glass-btn cursor-pointer"
          >
            Shop All
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('shipping-care')}
            className="min-h-[48px] px-4 text-left text-[17px] font-medium text-[#1D1D1F] rounded-2xl liquid-glass-btn cursor-pointer"
          >
            Shipping &amp; Care
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('admin')}
            className="min-h-[48px] px-4 text-left text-[17px] font-medium text-[#1D1D1F] rounded-2xl liquid-glass-btn cursor-pointer"
          >
            Admin
          </button>
        </nav>
      )}
    </header>
  );
}
