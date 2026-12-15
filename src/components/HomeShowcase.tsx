import { useRef, useState } from 'react';
import { Product } from '../data/products';
import { getNextShowcaseIndex } from '../utils/storeLogic';
import { PixelBagIcon } from './PixelCraftIcons';

interface HomeShowcaseProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
}

export function HomeShowcase({ products, onSelectProduct }: HomeShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [dragOffset, setDragOffset] = useState(0);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({
    rx: 0,
    ry: 0,
  });
  const dragStartX = useRef<number | null>(null);
  const movedDuringDrag = useRef(false);
  const lastWheelStepAt = useRef(0);

  if (products.length === 0) return null;

  const product = products[activeIndex % products.length];
  const failed = failedIds[product.id];

  const step = (direction: 'prev' | 'next') => {
    setActiveIndex((prev) => getNextShowcaseIndex(prev, direction, products.length));
  };

  const handlePointerDown = (clientX: number) => {
    dragStartX.current = clientX;
    movedDuringDrag.current = false;
  };

  const handlePointerMove = (clientX: number) => {
    if (dragStartX.current === null) return;
    const delta = clientX - dragStartX.current;
    if (Math.abs(delta) > 8) {
      movedDuringDrag.current = true;
    }
    setDragOffset(Math.max(-90, Math.min(90, delta * 0.45)));
  };

  const handlePointerUp = (clientX: number) => {
    if (dragStartX.current === null) return;
    const delta = clientX - dragStartX.current;
    dragStartX.current = null;
    setDragOffset(0);
    if (Math.abs(delta) > 36) {
      movedDuringDrag.current = true;
      step(delta < 0 ? 'next' : 'prev');
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 22) {
      const now = Date.now();
      if (now - lastWheelStepAt.current > 340) {
        lastWheelStepAt.current = now;
        step(e.deltaX > 0 ? 'next' : 'prev');
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragStartX.current !== null) {
      handlePointerMove(e.clientX);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const ry = (nx - 0.5) * 16;
    const rx = (0.5 - ny) * 11;
    setTilt({ rx, ry });
  };

  const handleMouseLeave = () => {
    dragStartX.current = null;
    setDragOffset(0);
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <section
      aria-label="Product Showcase"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-12 sm:pb-16"
    >
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="Swipeable 3D product showcase"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            step('next');
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            step('prev');
          }
        }}
        onWheel={handleWheel}
        onPointerDown={(e) => handlePointerDown(e.clientX)}
        onPointerUp={(e) => handlePointerUp(e.clientX)}
        onTouchStart={(e) => {
          if (e.touches[0]) handlePointerDown(e.touches[0].clientX);
        }}
        onTouchMove={(e) => {
          if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
        }}
        onTouchEnd={(e) => {
          if (e.changedTouches[0]) handlePointerUp(e.changedTouches[0].clientX);
        }}
        className="relative outline-none touch-pan-y flex flex-col items-center cursor-grab active:cursor-grabbing"
      >
        {/* Pure Floating Tote Cutout — Zero Background, Zero Box, Zero Arrows */}
        <div
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="relative w-full max-w-[460px] flex flex-col items-center py-2"
          style={{ perspective: '1100px' }}
        >
          <button
            type="button"
            onClick={() => {
              if (!movedDuringDrag.current) {
                onSelectProduct(product);
              }
            }}
            aria-label={`View ${product.name}`}
            className="group relative w-full h-[310px] sm:h-[380px] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D1D1F] animate-holo-float"
            style={{
              transform: `translateX(${dragOffset}px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transformStyle: 'preserve-3d',
              transition:
                dragOffset === 0
                  ? 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'none',
            }}
          >
            {failed ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-[#1D1D1F]">
                <PixelBagIcon className="w-12 h-12 mb-2 text-[#6E6E73]" />
                <span className="font-display text-lg font-medium">{product.name}</span>
              </div>
            ) : (
              <img
                src={product.cutoutImage}
                alt={product.name}
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() =>
                  setFailedIds((prev) => ({ ...prev, [product.id]: true }))
                }
                className="max-h-full max-w-full object-contain select-none transition-transform duration-300 group-hover:scale-[1.03] drop-shadow-[0_26px_28px_rgba(29,29,31,0.16)]"
              />
            )}
          </button>

          {/* Subtle floating floor contact shadow */}
          <div
            aria-hidden="true"
            className="pointer-events-none -mt-2 h-4 w-[48%] rounded-full blur-md opacity-40"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(29,29,31,0.24) 0%, rgba(29,29,31,0) 74%)',
            }}
          />
        </div>
      </div>
    </section>
  );
}
