import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Plus, Minus, Check } from 'lucide-react';
import { Product } from '../data/products';
import {
  CurrencyCode,
  formatMoney,
  getProductSizeLabel,
  getUnitPrice,
} from '../utils/storeLogic';
import { PixelBagIcon, PixelShieldIcon } from './PixelCraftIcons';

interface ProductDetailViewProps {
  product: Product;
  currency: CurrencyCode;
  onBack: () => void;
  onAddToBag: (product: Product, quantity: number, size?: string) => void;
  onBuyNow: (product: Product, quantity: number, size?: string) => void;
}

export function ProductDetailView({
  product,
  currency,
  onBack,
  onAddToBag,
  onBuyNow,
}: ProductDetailViewProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [failedSlides, setFailedSlides] = useState<Record<number, boolean>>({});
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');

  const dragStartX = useRef<number | null>(null);
  const lastWheelStepAt = useRef(0);

  useEffect(() => {
    setSlideIndex(0);
    setDragOffset(0);
    setFailedSlides({});
    setQuantity(1);
    setJustAdded(false);
    setSelectedSize(product.sizeOptions?.find((option) => option.isAvailable)?.label ?? '');
  }, [product.id, product.sizeOptions]);

  const unitPrice = getUnitPrice(product, currency);
  const isPixel = Boolean(product.isPixelEdition);
  const availableSize = product.sizeOptions?.find(
    (option) => option.label === selectedSize && option.isAvailable
  );
  const canPurchase = !product.isApparel || Boolean(availableSize);

  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.productJsonLd = product.id;
    const rawImage = product.galleryImages?.[0]?.src ?? product.cutoutImage;
    const imageUrl = /^https?:\/\//i.test(rawImage)
      ? rawImage
      : new URL(rawImage, window.location.origin).toString();
    const isInStock = !product.isApparel || Boolean(product.sizeOptions?.some((option) => option.isAvailable));
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      image: [imageUrl],
      brand: {
        '@type': 'Brand',
        name: 'MEIN CRAFTR',
      },
      sku: product.id,
      color: product.colorName,
      material: product.materialSpec,
      offers: {
        '@type': 'Offer',
        priceCurrency: currency,
        price: Number(unitPrice.toFixed(2)),
        availability: isInStock
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
        url: window.location.origin + window.location.pathname,
      },
    };
    script.textContent = JSON.stringify(jsonLd);
    document.head.append(script);
    return () => {
      script.remove();
    };
  }, [product, currency, unitPrice]);

  const photos = product.galleryImages?.length
    ? product.galleryImages
    : [
        {
          src: product.cutoutImage,
          alt: product.galleryAlts?.[0] ?? `${product.name} exterior front studio photograph`,
        },
        {
          src: product.insideCutoutImage,
          alt: product.galleryAlts?.[1] ?? `${product.name} interior pocket studio photograph`,
        },
      ];

  const stepSlide = (direction: 'prev' | 'next') => {
    setSlideIndex((prev) =>
      direction === 'next'
        ? (prev + 1) % photos.length
        : (prev + photos.length - 1) % photos.length
    );
  };

  const handlePointerDown = (clientX: number) => {
    dragStartX.current = clientX;
  };

  const handlePointerMove = (clientX: number) => {
    if (dragStartX.current === null) return;
    const delta = clientX - dragStartX.current;
    setDragOffset(Math.max(-120, Math.min(120, delta * 0.65)));
  };

  const handlePointerEnd = (clientX: number) => {
    if (dragStartX.current === null) return;
    const delta = clientX - dragStartX.current;
    dragStartX.current = null;
    setDragOffset(0);
    if (Math.abs(delta) > 32) {
      stepSlide(delta < 0 ? 'next' : 'prev');
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 20) {
      const now = Date.now();
      if (now - lastWheelStepAt.current > 340) {
        lastWheelStepAt.current = now;
        stepSlide(e.deltaX > 0 ? 'next' : 'prev');
      }
    }
  };

  const handleAdd = () => {
    if (!canPurchase) return;
    onAddToBag(product, quantity, availableSize?.label);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <section
      aria-label={product.name}
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-[72px] sm:pt-[76px] pb-10 sm:pb-12"
    >
      <button
        type="button"
        onClick={onBack}
        className="min-h-[48px] px-4 inline-flex items-center gap-2 rounded-full liquid-glass-btn text-[16px] font-medium text-[#1D1D1F] transition-all cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Collection</span>
      </button>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left: Swipeable product image gallery */}
        <div className="lg:col-span-7">
          <div
            role="region"
            aria-roledescription="carousel"
            aria-label={`Swipeable gallery for ${product.name}`}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                stepSlide('next');
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                stepSlide('prev');
              }
            }}
            onWheel={handleWheel}
            onPointerDown={(e) => handlePointerDown(e.clientX)}
            onPointerMove={(e) => handlePointerMove(e.clientX)}
            onPointerUp={(e) => handlePointerEnd(e.clientX)}
            onPointerCancel={() => {
              dragStartX.current = null;
              setDragOffset(0);
            }}
            onPointerLeave={() => {
              dragStartX.current = null;
              setDragOffset(0);
            }}
            onTouchStart={(e) => {
              if (e.touches[0]) handlePointerDown(e.touches[0].clientX);
            }}
            onTouchMove={(e) => {
              if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
            }}
            onTouchEnd={(e) => {
              if (e.changedTouches[0]) handlePointerEnd(e.changedTouches[0].clientX);
            }}
            className="relative liquid-glass-card rounded-3xl overflow-hidden aspect-[4/3] select-none touch-pan-y cursor-grab active:cursor-grabbing outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
          >
            {isPixel && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-4 left-4 z-10 w-3 h-3 border-t-2 border-l-2 border-[#1D1D1F]/40"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-4 right-4 z-10 w-3 h-3 border-t-2 border-r-2 border-[#1D1D1F]/40"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-4 left-4 z-10 w-3 h-3 border-b-2 border-l-2 border-[#1D1D1F]/40"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-4 right-4 z-10 w-3 h-3 border-b-2 border-r-2 border-[#1D1D1F]/40"
                />
              </>
            )}

            <div
              className="flex w-full h-full"
              style={{
                transform: `translateX(calc(${-slideIndex * 100}% + ${dragOffset}px))`,
                transition:
                  dragOffset === 0
                    ? 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'none',
              }}
            >
              {photos.map((photo, idx) => (
                <div
                  key={photo.src}
                  className={`w-full h-full shrink-0 flex items-center justify-center ${
                    product.isApparel ? 'p-3 sm:p-5' : 'p-6 sm:p-8'
                  }`}
                >
                  {failedSlides[idx] ? (
                    <div className="w-full h-full flex flex-col items-center justify-center text-center text-[#1D1D1F]">
                      <PixelBagIcon className="w-12 h-12 mb-2 text-[#6E6E73]" />
                      <span className="font-display text-lg font-medium">{product.name}</span>
                    </div>
                  ) : (
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedSlides((prev) => ({ ...prev, [idx]: true }))
                      }
                      className="max-h-full max-w-full object-contain select-none drop-shadow-[0_18px_22px_rgba(29,29,31,0.14)]"
                    />
                  )}
                </div>
              ))}
            </div>
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => stepSlide('prev')}
                  className="absolute left-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-[#1D1D1F] shadow-md backdrop-blur transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => stepSlide('next')}
                  className="absolute right-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-[#1D1D1F] shadow-md backdrop-blur transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
          {photos.length > 1 && (
            <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Product images">
              {photos.map((photo, index) => (
                <button
                  key={photo.src}
                  type="button"
                  aria-label={`Show image ${index + 1}: ${photo.alt}`}
                  aria-pressed={slideIndex === index}
                  onClick={() => {
                    setSlideIndex(index);
                    setDragOffset(0);
                  }}
                  className={`h-16 w-16 overflow-hidden rounded-xl border-2 bg-white/40 p-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] ${
                    slideIndex === index
                      ? 'border-[#1D1D1F]'
                      : 'border-transparent hover:border-[#A8A29A]'
                  }`}
                >
                  {!failedSlides[index] && (
                    <img
                      src={photo.src}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      onError={() => setFailedSlides((prev) => ({ ...prev, [index]: true }))}
                      className="h-full w-full object-contain"
                    />
                  )}
                </button>
              ))}
              <span aria-live="polite" className="ml-auto text-sm tabular-nums text-[#57534E]">
                {slideIndex + 1} / {photos.length}
              </span>
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 liquid-glass-card rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <p className="text-[14px] font-medium text-[#57534E]">
              <span className={isPixel ? 'font-pixel text-[12px] text-[#1D1D1F]' : ''}>
                {product.lineLabel}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{product.colorName}</span>
            </p>
            <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-medium text-[#1D1D1F] leading-tight">
              {isPixel && product.pixelPrefix && product.normalTitle ? (
                <>
                  <span className="font-pixel text-[0.9em]">{product.pixelPrefix}</span>{' '}
                  <span>{product.normalTitle}</span>
                </>
              ) : (
                product.name
              )}
            </h1>
            <p
              className={`mt-2 text-2xl font-semibold text-[#1D1D1F] tabular-nums ${
                isPixel ? 'font-pixel text-[22px]' : ''
              }`}
            >
              {formatMoney(unitPrice, currency)}
            </p>
          </div>

          {product.fullDescription && product.fullDescription.length > 0 ? (
            <div className="space-y-2.5 text-[15.5px] leading-relaxed text-[#57534E]">
              {product.fullDescription.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          ) : (
            <p className="text-[16px] leading-relaxed text-[#57534E]">
              {product.description}
            </p>
          )}

          {product.isApparel && (
            <div>
              <label
                htmlFor="product-size"
                className="mb-1.5 block text-[14px] font-semibold text-[#1D1D1F]"
              >
                Choose {getProductSizeLabel(product).toLocaleLowerCase()}
              </label>
              {product.sizeOptions?.length ? (
                <>
                  <select
                    id="product-size"
                    value={selectedSize}
                    onChange={(event) => setSelectedSize(event.target.value)}
                    className="min-h-[48px] w-full rounded-xl border border-[#D6D3CD] bg-white/80 px-3 text-[15px] text-[#1D1D1F]"
                  >
                    <option value="">Choose a size / fit</option>
                    {product.sizeOptions.map((option) => (
                      <option
                        key={option.label}
                        value={option.label}
                        disabled={!option.isAvailable}
                      >
                        {option.label}{option.isAvailable ? '' : ' — Sold out'}
                      </option>
                    ))}
                  </select>
                  {!availableSize && (
                    <p className="mt-1.5 text-sm text-[#9A3412]" role="status">
                      {product.sizeOptions.some((option) => option.isAvailable)
                        ? 'Choose an available size to continue.'
                        : 'All sizes are currently sold out.'}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-[#9A3412]" role="status">
                  Size options are not available for this item yet.
                </p>
              )}
            </div>
          )}

          {/* Apparel Details or Bag Exact Dimensions */}
          <div className="border-t border-b border-[#E7E2D8] py-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-[14px] font-semibold text-[#1D1D1F]">
                {product.detailSpecs ? 'Details' : 'Exact Dimensions (cm & inches)'}
              </h2>
              {isPixel && (
                <div className="flex items-center gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 bg-[#1D1D1F]/70" />
                  <span className="w-1.5 h-1.5 bg-[#1D1D1F]/35" />
                  <span className="w-1.5 h-1.5 bg-[#1D1D1F]/70" />
                </div>
              )}
            </div>
            {product.detailSpecs ? (
              <dl className="grid grid-cols-2 gap-y-2 gap-x-3 text-[14px]">
                {product.detailSpecs
                  .filter(
                    (spec) =>
                      !product.sizeOptions?.length ||
                      !['size', 'waist', 'fit'].includes(spec.label.toLocaleLowerCase())
                  )
                  .map((spec) => (
                  <div key={spec.label} className="contents">
                    <dt className="text-[#57534E]">{spec.label}</dt>
                    <dd className="text-right font-medium text-[#1D1D1F]">
                      {spec.value}
                    </dd>
                  </div>
                  ))}
              </dl>
            ) : (
              <dl className="grid grid-cols-2 gap-y-2 gap-x-3 text-[14px]">
                <dt className="text-[#57534E]">Width × Height</dt>
                <dd className="text-right font-medium text-[#1D1D1F] tabular-nums">
                  {product.dimensions.widthCm} × {product.dimensions.heightCm} cm ({product.dimensions.widthIn}&quot; × {product.dimensions.heightIn}&quot;)
                </dd>

                <dt className="text-[#57534E]">Base Gusset Depth</dt>
                <dd className="text-right font-medium text-[#1D1D1F] tabular-nums">
                  {product.dimensions.depthCm} cm ({product.dimensions.depthIn}&quot;)
                </dd>

                <dt className="text-[#57534E]">Shoulder Strap Drop</dt>
                <dd className="text-right font-medium text-[#1D1D1F] tabular-nums">
                  {product.dimensions.strapDropCm} cm ({product.dimensions.strapDropIn}&quot;)
                </dd>

                <dt className="text-[#57534E]">Capacity &amp; Weight</dt>
                <dd className="text-right font-medium text-[#1D1D1F] tabular-nums">
                  {product.weightGrams} g · {product.dimensions.laptopFit}
                </dd>
              </dl>
            )}
          </div>

          {/* Quantity Stepper */}
          <div className="flex items-center justify-between">
            <span className="text-[16px] font-medium text-[#1D1D1F]">Quantity</span>
            <div className="inline-flex items-center rounded-full liquid-glass p-0.5">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#1D1D1F] hover:bg-white/40 rounded-full cursor-pointer transition-colors"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span
                aria-live="polite"
                className={`w-12 text-center text-[17px] font-semibold text-[#1D1D1F] tabular-nums ${
                  isPixel ? 'font-pixel text-[15px]' : ''
                }`}
              >
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#1D1D1F] hover:bg-white/40 rounded-full cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Separate Transparent Liquid Glass Action Buttons */}
          <div className="flex flex-col gap-3 pt-1">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!canPurchase}
              className="w-full min-h-[52px] px-6 rounded-full liquid-glass-btn text-[#1D1D1F] text-[17px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
            >
              {justAdded ? (
                <>
                  <Check className="w-5 h-5" aria-hidden="true" />
                  <span>Added to Bag</span>
                </>
              ) : isPixel ? (
                <>
                  <PixelBagIcon className="w-4 h-4 shrink-0" />
                  <span>Add to Bag —</span>
                  <span className="font-pixel text-[0.9em]">
                    {formatMoney(unitPrice * quantity, currency)}
                  </span>
                </>
              ) : (
                <span>
                  Add to Bag — {formatMoney(unitPrice * quantity, currency)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onBuyNow(product, quantity, availableSize?.label)}
              disabled={!canPurchase}
              className="w-full min-h-[48px] px-6 rounded-full liquid-glass-btn text-[#1D1D1F] text-[16px] font-medium transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
            >
              Quick Checkout
            </button>
          </div>

          {/* Prepaid Trust Badge */}
          <div className="flex items-start gap-2.5 text-[14px] text-[#57534E] pt-1">
            <PixelShieldIcon className="w-5 h-5 text-[#1D1D1F] shrink-0 mt-0.5" />
            <span>
              <strong className="font-semibold text-[#1D1D1F]">
                100% Prepaid · Insured Tracked Shipping · 7-Day Easy Returns
              </strong>
              <br />
              Instant WhatsApp &amp; email tracking link sent on dispatch.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
