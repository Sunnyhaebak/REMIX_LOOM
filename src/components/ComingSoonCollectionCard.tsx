import { PixelBrandMark } from './PixelCraftIcons';

interface CollectionImage {
  src: string;
  alt: string;
}

interface ComingSoonCollectionCardProps {
  title: string;
  description: string;
  images?: CollectionImage[];
  icon?: typeof PixelBrandMark;
}

export function ComingSoonCollectionCard({
  title,
  description,
  images = [],
  icon: Icon = PixelBrandMark,
}: ComingSoonCollectionCardProps) {
  return (
    <article className="liquid-glass-card overflow-hidden rounded-3xl">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#E9E5DC]">
        {images.length > 0 ? (
          <div className="grid h-full grid-cols-3 gap-1.5">
            {images.slice(0, 3).map((image) => {
              const isCutout = /\.png(\?|$)/i.test(image.src);
              return (
                <div
                  key={image.src}
                  className={`flex items-center justify-center overflow-hidden ${
                    isCutout ? '' : 'bg-white/35'
                  }`}
                >
                  <img
                    src={image.src}
                    alt={image.alt}
                    loading="lazy"
                    className={
                      isCutout
                        ? 'h-full w-full object-contain p-2 drop-shadow-[0_10px_14px_rgba(29,29,31,0.12)]'
                        : 'h-full w-full object-cover mix-blend-multiply'
                    }
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#EEEAE1] to-[#D9D4CA]">
            <Icon className="h-16 w-16 text-[#1D1D1F]/65" />
          </div>
        )}
        <span className="absolute left-4 top-4 rounded-full bg-white/85 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#57534E] backdrop-blur">
          Coming Soon
        </span>
      </div>
      <div className="p-5 sm:p-6">
        <h3 className="font-display text-xl font-medium text-[#1D1D1F]">{title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-[#6E6E73]">{description}</p>
      </div>
    </article>
  );
}
