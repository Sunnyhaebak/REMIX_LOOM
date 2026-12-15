interface SkeletonBlockProps {
  className?: string;
}

export function SkeletonBlock({ className = '' }: SkeletonBlockProps) {
  return <div className={`skeleton-glass ${className}`} aria-hidden="true" />;
}

export function InlineSkeletonLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="liquid-glass rounded-2xl p-4 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="w-2 h-2 bg-[#1D1D1F]/70 animate-pulse" />
            <span className="w-2 h-2 bg-[#1D1D1F]/45 animate-pulse [animation-delay:120ms]" />
            <span className="w-2 h-2 bg-[#1D1D1F]/25 animate-pulse [animation-delay:240ms]" />
          </div>
          <SkeletonBlock className="h-4 w-32 rounded-none" />
        </div>
        <SkeletonBlock className="h-4 w-16 rounded-none" />
      </div>
      <SkeletonBlock className="h-2.5 w-full rounded-none" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function CatalogSkeletonScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading tote collection"
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8"
    >
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="liquid-glass-card rounded-3xl overflow-hidden flex flex-col"
        >
          <SkeletonBlock className="w-full aspect-[4/3] rounded-none" />
          <div className="p-6 space-y-4">
            <SkeletonBlock className="h-3.5 w-36 rounded-full" />
            <div className="flex items-center justify-between gap-4">
              <SkeletonBlock className="h-6 w-44 rounded-lg" />
              <SkeletonBlock className="h-6 w-14 rounded-lg" />
            </div>
            <div className="space-y-2">
              <SkeletonBlock className="h-4 w-full rounded-full" />
              <SkeletonBlock className="h-4 w-5/6 rounded-full" />
            </div>
            <div className="pt-2 flex items-center gap-3">
              <SkeletonBlock className="h-12 flex-1 rounded-full" />
              <SkeletonBlock className="h-12 w-24 rounded-full" />
            </div>
          </div>
        </div>
      ))}
      <span className="sr-only">Loading tote collection</span>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Loading product details"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8"
    >
      <SkeletonBlock className="h-12 w-44 rounded-full" />
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-7 space-y-4">
          <SkeletonBlock className="w-full aspect-[4/3] rounded-3xl" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[0, 1, 2, 3].map((tab) => (
              <SkeletonBlock key={tab} className="h-12 rounded-2xl" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 liquid-glass-card rounded-3xl p-6 space-y-5">
          <SkeletonBlock className="h-4 w-40 rounded-full" />
          <SkeletonBlock className="h-9 w-4/5 rounded-xl" />
          <SkeletonBlock className="h-7 w-24 rounded-lg" />
          <div className="space-y-2 pt-2">
            <SkeletonBlock className="h-4 w-full rounded-full" />
            <SkeletonBlock className="h-4 w-11/12 rounded-full" />
          </div>
          <div className="space-y-3 border-t border-b border-white/70 py-4">
            <SkeletonBlock className="h-4 w-full rounded-full" />
            <SkeletonBlock className="h-4 w-full rounded-full" />
            <SkeletonBlock className="h-4 w-3/4 rounded-full" />
          </div>
          <SkeletonBlock className="h-13 w-full rounded-full" />
          <SkeletonBlock className="h-12 w-full rounded-full" />
        </div>
      </div>
      <span className="sr-only">Loading product details</span>
    </section>
  );
}

export function DashboardSkeletonScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading your shipments and orders"
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/70 pb-5">
        <div className="space-y-2">
          <SkeletonBlock className="h-4 w-44 rounded-full" />
          <SkeletonBlock className="h-8 w-64 rounded-xl" />
        </div>
        <div className="flex items-center gap-3">
          <SkeletonBlock className="h-11 w-32 rounded-full" />
          <SkeletonBlock className="h-11 w-28 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <SkeletonBlock className="h-5 w-48 rounded-full" />
          <div className="liquid-glass rounded-2xl p-6 space-y-4">
            <div className="flex justify-between gap-4 border-b border-white/70 pb-3">
              <div className="space-y-2">
                <SkeletonBlock className="h-6 w-32 rounded-lg" />
                <SkeletonBlock className="h-4 w-36 rounded-full" />
              </div>
              <SkeletonBlock className="h-5 w-32 rounded-full" />
            </div>
            <div className="space-y-2.5">
              <SkeletonBlock className="h-4 w-full rounded-full" />
              <SkeletonBlock className="h-4 w-5/6 rounded-full" />
            </div>
            <div className="border-t border-white/70 pt-3 flex justify-between">
              <SkeletonBlock className="h-5 w-24 rounded-full" />
              <SkeletonBlock className="h-5 w-16 rounded-full" />
            </div>
          </div>
        </div>
        <div className="lg:col-span-4">
          <SkeletonBlock className="w-full aspect-square rounded-3xl" />
        </div>
      </div>
      <span className="sr-only">Loading your shipments and orders</span>
    </div>
  );
}
