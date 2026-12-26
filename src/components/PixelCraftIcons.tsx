import meinCraftrLogo from '../assets/images/mein_craftr_logo.png';

interface PixelIconProps {
  className?: string;
}

/**
 * Official MEIN CRAFTR monogram emblem (transparent PNG cutout).
 */
export function PixelBrandMark({ className = 'w-10 h-10' }: PixelIconProps) {
  return (
    <img
      src={meinCraftrLogo}
      alt="MEIN CRAFTR logo"
      className={`${className} object-contain select-none`}
      draggable={false}
    />
  );
}

/**
 * Pixelated tote & craft-box emblem (18x18 crisp integer grid, zero background box).
 */
export function PixelToteMark({ className = 'w-10 h-10' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 18 18"
      shapeRendering="crispEdges"
      role="img"
      aria-label="Totes icon"
      className={className}
      fill="currentColor"
    >
      {/* Stepped pixel tote handle */}
      <rect x="6" y="1" width="6" height="1" />
      <rect x="5" y="2" width="1" height="3" />
      <rect x="12" y="2" width="1" height="3" />

      {/* Tote top rim & handle stitch tabs */}
      <rect x="2" y="5" width="14" height="1" />
      <rect x="5" y="6" width="1" height="1" opacity="0.55" />
      <rect x="12" y="6" width="1" height="1" opacity="0.55" />

      {/* Stepped pixel tote body */}
      <rect x="2" y="6" width="1" height="5" />
      <rect x="15" y="6" width="1" height="5" />
      <rect x="3" y="11" width="1" height="4" />
      <rect x="14" y="11" width="1" height="4" />
      <rect x="4" y="15" width="10" height="1" />

      {/* Pixelated craft-box emblem centered inside the tote */}
      <rect x="6" y="8" width="6" height="1" />
      <rect x="6" y="13" width="6" height="1" />
      <rect x="6" y="9" width="1" height="4" />
      <rect x="11" y="9" width="1" height="4" />
      {/* Voxel box inner bevel & craft seam */}
      <rect x="7" y="9" width="4" height="1" opacity="0.22" />
      <rect x="7" y="10" width="4" height="1" opacity="0.45" />
      <rect x="8" y="10" width="2" height="2" />
    </svg>
  );
}

/** 18x18 pixel wide-leg wrap trousers emblem */
export function PixelPantsMark({ className = 'w-10 h-10' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 18 18"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      {/* Waistband */}
      <rect x="5" y="2" width="8" height="1" />
      <rect x="4" y="3" width="1" height="1" />
      <rect x="13" y="3" width="1" height="1" />
      <rect x="4" y="4" width="10" height="1" />

      {/* Side-tie wrap bow & hanging tie */}
      <rect x="10" y="3" width="2" height="1" opacity="0.7" />
      <rect x="10" y="5" width="1" height="4" opacity="0.55" />
      <rect x="11" y="5" width="1" height="3" opacity="0.32" />

      {/* Subtle overlapping front panel drape */}
      <rect x="7" y="5" width="1" height="2" opacity="0.32" />
      <rect x="6" y="7" width="1" height="2" opacity="0.22" />

      {/* Outer wide legs */}
      <rect x="4" y="4" width="1" height="4" />
      <rect x="3" y="8" width="1" height="5" />
      <rect x="2" y="13" width="1" height="3" />
      <rect x="13" y="4" width="1" height="4" />
      <rect x="14" y="8" width="1" height="5" />
      <rect x="15" y="13" width="1" height="3" />

      {/* Inner inseam */}
      <rect x="8" y="9" width="2" height="1" />
      <rect x="7" y="10" width="1" height="6" />
      <rect x="10" y="10" width="1" height="6" />

      {/* Bottom hems */}
      <rect x="2" y="16" width="6" height="1" />
      <rect x="10" y="16" width="6" height="1" />
    </svg>
  );
}

/** 18x18 pixel boxy crewneck tee emblem */
export function PixelTeeMark({ className = 'w-10 h-10' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 18 18"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      {/* Shoulders & neckline */}
      <rect x="3" y="3" width="4" height="1" />
      <rect x="11" y="3" width="4" height="1" />
      <rect x="7" y="4" width="1" height="1" />
      <rect x="8" y="5" width="2" height="1" />
      <rect x="10" y="4" width="1" height="1" />

      {/* Sleeves */}
      <rect x="2" y="4" width="1" height="1" />
      <rect x="1" y="5" width="1" height="4" />
      <rect x="2" y="9" width="3" height="1" />
      <rect x="15" y="4" width="1" height="1" />
      <rect x="16" y="5" width="1" height="4" />
      <rect x="13" y="9" width="3" height="1" />

      {/* Torso & hem */}
      <rect x="4" y="9" width="1" height="6" />
      <rect x="13" y="9" width="1" height="6" />
      <rect x="4" y="15" width="10" height="1" />

      {/* Subtle chest pocket & hem stitch */}
      <rect x="10" y="8" width="2" height="2" opacity="0.3" />
      <rect x="5" y="14" width="8" height="1" opacity="0.22" />
    </svg>
  );
}

/** 18x18 pixel collared zip jacket emblem */
export function PixelJacketMark({ className = 'w-10 h-10' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 18 18"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      {/* Collar & lapel */}
      <rect x="6" y="2" width="2" height="1" />
      <rect x="10" y="2" width="2" height="1" />
      <rect x="7" y="3" width="1" height="2" />
      <rect x="10" y="3" width="1" height="2" />
      <rect x="8" y="4" width="2" height="1" />

      {/* Shoulders */}
      <rect x="2" y="3" width="4" height="1" />
      <rect x="12" y="3" width="4" height="1" />

      {/* Sleeves & cuffs */}
      <rect x="1" y="4" width="1" height="9" />
      <rect x="1" y="13" width="3" height="1" />
      <rect x="4" y="7" width="1" height="6" />
      <rect x="16" y="4" width="1" height="9" />
      <rect x="14" y="13" width="3" height="1" />
      <rect x="13" y="7" width="1" height="6" />

      {/* Torso & hem */}
      <rect x="4" y="13" width="1" height="2" />
      <rect x="13" y="13" width="1" height="2" />
      <rect x="4" y="15" width="10" height="1" />

      {/* Center zip */}
      <rect x="8" y="5" width="1" height="10" opacity="0.55" />
      <rect x="9" y="6" width="1" height="1" opacity="0.3" />
      <rect x="9" y="8" width="1" height="1" opacity="0.3" />
      <rect x="9" y="10" width="1" height="1" opacity="0.3" />
      <rect x="9" y="12" width="1" height="1" opacity="0.3" />

      {/* Subtle patch details */}
      <rect x="6" y="9" width="1" height="2" opacity="0.32" />
      <rect x="10" y="7" width="2" height="2" opacity="0.25" />
    </svg>
  );
}

export function PixelShoeMark({ className = 'w-10 h-10' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 18 18"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <rect x="3" y="4" width="2" height="5" />
      <rect x="5" y="8" width="2" height="2" />
      <rect x="7" y="9" width="2" height="2" />
      <rect x="9" y="10" width="2" height="2" />
      <rect x="11" y="11" width="3" height="1" />
      <rect x="2" y="10" width="2" height="3" />
      <rect x="4" y="12" width="10" height="2" />
      <rect x="3" y="14" width="12" height="1" />
      <rect x="12" y="9" width="2" height="2" opacity="0.65" />
    </svg>
  );
}

/** 18x18 pixel voxel craft-grid emblem for Pixel Edition */
export function PixelEditionMark({ className = 'w-10 h-10' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 18 18"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      {/* Outer chamfered pixel frame */}
      <rect x="4" y="2" width="10" height="1" />
      <rect x="4" y="15" width="10" height="1" />
      <rect x="2" y="4" width="1" height="10" />
      <rect x="15" y="4" width="1" height="10" />
      <rect x="3" y="3" width="1" height="1" />
      <rect x="14" y="3" width="1" height="1" />
      <rect x="3" y="14" width="1" height="1" />
      <rect x="14" y="14" width="1" height="1" />

      {/* Craft grid crossbars */}
      <rect x="5" y="6" width="8" height="1" opacity="0.45" />
      <rect x="5" y="11" width="8" height="1" opacity="0.45" />
      <rect x="6" y="5" width="1" height="8" opacity="0.45" />
      <rect x="11" y="5" width="1" height="8" opacity="0.45" />

      {/* Corner pixel nodes & core voxel */}
      <rect x="5" y="5" width="1" height="1" opacity="0.7" />
      <rect x="12" y="5" width="1" height="1" opacity="0.7" />
      <rect x="5" y="12" width="1" height="1" opacity="0.7" />
      <rect x="12" y="12" width="1" height="1" opacity="0.7" />
      <rect x="8" y="8" width="2" height="2" />
    </svg>
  );
}

/** 16x16 pixel tote bag icon */
export function PixelBagIcon({ className = 'w-4 h-4' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <rect x="5" y="1" width="6" height="1" />
      <rect x="4" y="2" width="1" height="3" />
      <rect x="11" y="2" width="1" height="3" />
      <rect x="2" y="5" width="12" height="1" />
      <rect x="2" y="6" width="1" height="6" />
      <rect x="13" y="6" width="1" height="6" />
      <rect x="3" y="12" width="1" height="2" />
      <rect x="12" y="12" width="1" height="2" />
      <rect x="4" y="14" width="8" height="1" />
      <rect x="7" y="8" width="2" height="2" opacity="0.65" />
    </svg>
  );
}

/** 16x16 pixel L-ruler icon */
export function PixelRulerIcon({ className = 'w-5 h-5' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <rect x="2" y="2" width="1" height="12" />
      <rect x="2" y="2" width="4" height="1" />
      <rect x="5" y="2" width="1" height="9" />
      <rect x="6" y="10" width="8" height="1" />
      <rect x="13" y="10" width="1" height="4" />
      <rect x="2" y="13" width="12" height="1" />
      {/* Measurement tick pixels */}
      <rect x="3" y="5" width="1" height="1" opacity="0.65" />
      <rect x="3" y="8" width="1" height="1" opacity="0.65" />
      <rect x="7" y="12" width="1" height="1" opacity="0.65" />
      <rect x="10" y="12" width="1" height="1" opacity="0.65" />
    </svg>
  );
}

/** 16x16 pixel shield icon */
export function PixelShieldIcon({ className = 'w-5 h-5' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <rect x="3" y="2" width="10" height="1" />
      <rect x="2" y="3" width="1" height="6" />
      <rect x="13" y="3" width="1" height="6" />
      <rect x="3" y="9" width="1" height="2" />
      <rect x="12" y="9" width="1" height="2" />
      <rect x="4" y="11" width="2" height="1" />
      <rect x="10" y="11" width="2" height="1" />
      <rect x="6" y="12" width="1" height="1" />
      <rect x="9" y="12" width="1" height="1" />
      <rect x="7" y="13" width="2" height="1" />
      {/* Inner pixel check/gem */}
      <rect x="5" y="6" width="1" height="2" opacity="0.7" />
      <rect x="6" y="8" width="2" height="1" opacity="0.7" />
      <rect x="8" y="6" width="1" height="2" opacity="0.7" />
      <rect x="9" y="5" width="2" height="1" opacity="0.7" />
    </svg>
  );
}

/** 16x16 pixel mailer crate / craft box icon */
export function PixelCrateIcon({ className = 'w-5 h-5' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <rect x="2" y="2" width="12" height="1" />
      <rect x="2" y="13" width="12" height="1" />
      <rect x="2" y="3" width="1" height="10" />
      <rect x="13" y="3" width="1" height="10" />
      {/* Crate seam & latch */}
      <rect x="3" y="6" width="10" height="1" opacity="0.55" />
      <rect x="7" y="6" width="2" height="2" />
      {/* Corner pixel braces */}
      <rect x="4" y="9" width="2" height="2" opacity="0.22" />
      <rect x="10" y="9" width="2" height="2" opacity="0.22" />
    </svg>
  );
}

/** 16x16 pixel globe icon */
export function PixelGlobeIcon({ className = 'w-5 h-5' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <rect x="5" y="2" width="6" height="1" />
      <rect x="3" y="3" width="2" height="1" />
      <rect x="11" y="3" width="2" height="1" />
      <rect x="2" y="4" width="1" height="8" />
      <rect x="13" y="4" width="1" height="8" />
      <rect x="3" y="12" width="2" height="1" />
      <rect x="11" y="12" width="2" height="1" />
      <rect x="5" y="13" width="6" height="1" />
      {/* Equator & meridian pixels */}
      <rect x="3" y="7" width="10" height="1" opacity="0.55" />
      <rect x="7" y="3" width="1" height="10" opacity="0.55" />
      <rect x="5" y="4" width="1" height="8" opacity="0.25" />
      <rect x="10" y="4" width="1" height="8" opacity="0.25" />
    </svg>
  );
}

/** 16x16 pixel delivery truck icon */
export function PixelTruckIcon({ className = 'w-6 h-6' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      {/* Cargo box */}
      <rect x="1" y="4" width="9" height="1" />
      <rect x="1" y="5" width="1" height="6" />
      <rect x="9" y="5" width="1" height="6" />
      <rect x="1" y="11" width="14" height="1" />
      {/* Cab */}
      <rect x="10" y="6" width="3" height="1" />
      <rect x="13" y="7" width="1" height="1" />
      <rect x="14" y="8" width="1" height="3" />
      <rect x="11" y="8" width="2" height="1" opacity="0.4" />
      {/* Pixel wheels */}
      <rect x="3" y="12" width="2" height="2" />
      <rect x="11" y="12" width="2" height="2" />
    </svg>
  );
}

/** 16x16 pixel care sparkle / gem icon */
export function PixelSparkleIcon({ className = 'w-6 h-6' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      {/* Main 4-point pixel star */}
      <rect x="7" y="2" width="2" height="2" />
      <rect x="6" y="4" width="4" height="2" opacity="0.7" />
      <rect x="2" y="7" width="12" height="2" />
      <rect x="6" y="10" width="4" height="2" opacity="0.7" />
      <rect x="7" y="12" width="2" height="2" />
      {/* Corner pixel glints */}
      <rect x="12" y="3" width="2" height="2" opacity="0.55" />
      <rect x="2" y="11" width="2" height="2" opacity="0.55" />
    </svg>
  );
}

/** 16x16 pixel Instagram camera icon */
export function PixelInstagramIcon({ className = 'w-4 h-4' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <rect x="3" y="2" width="10" height="1" />
      <rect x="3" y="13" width="10" height="1" />
      <rect x="2" y="3" width="1" height="10" />
      <rect x="13" y="3" width="1" height="10" />
      {/* Flash pixel */}
      <rect x="10" y="4" width="2" height="2" opacity="0.75" />
      {/* Center pixel lens */}
      <rect x="6" y="6" width="4" height="1" />
      <rect x="6" y="9" width="4" height="1" />
      <rect x="6" y="7" width="1" height="2" />
      <rect x="9" y="7" width="1" height="2" />
    </svg>
  );
}

/** 16x16 pixel X / Twitter mark */
export function PixelTwitterIcon({ className = 'w-4 h-4' }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      {/* Diagonal pixel X strokes */}
      <rect x="2" y="2" width="2" height="2" />
      <rect x="4" y="4" width="2" height="2" />
      <rect x="6" y="6" width="4" height="4" />
      <rect x="10" y="10" width="2" height="2" />
      <rect x="12" y="12" width="2" height="2" />

      <rect x="12" y="2" width="2" height="2" />
      <rect x="10" y="4" width="2" height="2" />
      <rect x="4" y="10" width="2" height="2" />
      <rect x="2" y="12" width="2" height="2" />
    </svg>
  );
}
