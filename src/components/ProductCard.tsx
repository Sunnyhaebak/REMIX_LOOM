import { useState } from 'react';
import { Product } from '../data/products';
import { CurrencyCode, formatMoney, getUnitPrice } from '../utils/storeLogic';
import { PixelBagIcon } from './PixelCraftIcons';

interface ProductCardProps {
  product: Product;
  currency: CurrencyCode;
  onSelectProduct: (product: Product) => void;
  onAddToBag: (product: Product) => void;
}

export function ProductCard({
  product,
  currency,
  onSelectProduct,
  onAddToBag,
}: ProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const price = getUnitPrice(product, currency);

  return (
    <article className="liquid-glass-card rounded-3xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onSelectProduct(product)}
        aria-label={`View details for ${product.name}`}
        className={`w-full aspect-[4/3] ${
          product.isApparel ? 'p-3' : 'p-5'
        } flex items-center justify-center overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1D1D1F]`}
      >
        {imageFailed ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#1D1D1F]">
            <PixelBagIcon className="w-10 h-10 mb-2 text-[#6E6E73]" />
            <span className="font-display text-lg font-medium">{product.name}</span>
          </div>
        ) : (
          <img
            src={product.cutoutImage}
            alt={`${product.name} — ${product.colorName}`}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="max-h-full max-w-full object-contain drop-shadow-[0_14px_18px_rgba(29,29,31,0.14)] transition-transform duration-200 hover:scale-[1.03]"
          />
        )}
      </button>

      <div className="p-6 flex-1 flex flex-col justify-between gap-5">
        <div>
          <p className="text-[13px] font-medium text-[#6E6E73] tracking-normal">
            <span className={product.isPixelEdition ? 'font-pixel text-[11px] text-[#1D1D1F]' : ''}>
              {product.lineLabel}
            </span>
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">
              {product.cardMeta ?? `${product.dimensions.widthCm} × ${product.dimensions.heightCm} cm`}
            </span>
          </p>

          <div className="mt-2 flex items-baseline justify-between gap-3">
            <h3 className="font-display text-[19px] font-medium leading-snug text-[#1D1D1F]">
              <button
                type="button"
                onClick={() => onSelectProduct(product)}
                className="text-left hover:text-[#6E6E73] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
              >
                {product.isPixelEdition && product.pixelPrefix && product.normalTitle ? (
                  <>
                    <span className="font-pixel text-[0.88em]">{product.pixelPrefix}</span>{' '}
                    <span>{product.normalTitle}</span>
                  </>
                ) : (
                  product.name
                )}
              </button>
            </h3>
            <span className="text-[17px] font-semibold text-[#1D1D1F] tabular-nums shrink-0">
              {formatMoney(price, currency)}
            </span>
          </div>

          <p className="mt-2 text-[15px] leading-relaxed text-[#6E6E73]">
            {product.description}
          </p>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={() =>
              product.isApparel ? onSelectProduct(product) : onAddToBag(product)
            }
            disabled={
              Boolean(product.isApparel) &&
              Boolean(product.sizeOptions?.length) &&
              !product.sizeOptions?.some((option) => option.isAvailable)
            }
            className="w-full min-h-[48px] px-5 rounded-full liquid-glass-btn text-[#1D1D1F] text-[16px] font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
          >
            {product.isApparel
              ? product.sizeOptions?.some((option) => option.isAvailable)
                ? 'Choose Size'
                : 'Sold Out'
              : 'Add to Bag'}
          </button>
        </div>
      </div>
    </article>
  );
}
