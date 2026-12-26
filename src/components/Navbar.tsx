import { useState } from 'react';
import { Menu, User, X } from 'lucide-react';
import { PixelBagIcon, PixelBrandMark } from './PixelCraftIcons';

export type ActivePage = 'home' | 'shop' | 'product' | 'shipping-care' | 'admin';

interface NavbarProps {
  activePage: ActivePage;
  cartCount: number;
  isSignedIn?: boolean;
  onNavigate: (page: ActivePage, sectionId?: string) => void;
  onOpenBag: () => void;
}

export function Navbar({
  activePage,
  cartCount,
  isSignedIn = false,
  onNavigate,
  onOpenBag,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (page: ActivePage, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(page, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 liquid-glass-nav">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Brand Logo & Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home', 'top');
          }}
          className="inline-flex items-center gap-2.5 font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#1D1D1F] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D1D1F]"
        >
          <PixelBrandMark className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
          <span>
            MEIN <span className="font-pixel">CRAFTR</span>
          </span>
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
            Orders &amp; Care
          </a>
        </nav>

        {/* Zone 3: Account + Bag buttons */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick('shipping-care')}
            aria-label={isSignedIn ? 'View my orders and account' : 'Sign in to view your orders'}
            className="hidden sm:inline-flex min-h-[44px] px-4 items-center gap-1.5 rounded-full liquid-glass-btn text-[#1D1D1F] text-[15px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
          >
            <User className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isSignedIn ? 'My Orders' : 'Sign In'}</span>
          </button>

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
            className="min-h-[48px] px-4 text-left text-[17px] font-medium text-[#1D1D1F] rounded-2xl liquid-glass-btn cursor-pointer flex items-center gap-2"
          >
            <User className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isSignedIn ? 'My Orders & Care' : 'Sign In / My Orders'}</span>
          </button>
        </nav>
      )}
    </header>
  );
}
