export type ProductLine = 'canvas' | 'microsuede' | 'pixel' | 'pants' | 'tee' | 'jacket';

export interface ProductGalleryImage {
  src: string;
  alt: string;
}

export interface ProductSizeOption {
  label: string;
  isAvailable: boolean;
}

export interface ProductDetailSpec {
  label: string;
  value: string;
}

export interface ProductDimensions {
  widthCm: number;
  heightCm: number;
  depthCm: number;
  strapDropCm: number;
  widthIn: number;
  heightIn: number;
  depthIn: number;
  strapDropIn: number;
  laptopFit: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  line: ProductLine;
  lineLabel: string;
  shortSpec: string;
  cardMeta?: string;
  description: string;
  fullDescription?: string[];
  priceUsd: number;
  priceInr: number;
  priceEur: number;
  colorName: string;
  swatchHex: string;
  materialSpec: string;
  closure: string;
  pocketSpec: string;
  weightGrams: number;
  careNote: string;
  dimensions: ProductDimensions;
  detailSpecs?: ProductDetailSpec[];
  sizeOptions?: ProductSizeOption[];
  image: string;
  cutoutImage: string;
  insideCutoutImage: string;
  galleryAlts?: [string, string];
  galleryImages?: ProductGalleryImage[];
  badgeText?: string;
  isPixelEdition?: boolean;
  pixelPrefix?: string;
  normalTitle?: string;
  isApparel?: boolean;
}

export const HERO_IMAGE = '/src/assets/images/hero_tote_collection_1796417870954.jpg';
export const ANIME_LEDGE_SITTER_CUTOUT =
  '/src/assets/images/anime_ledge_sitter_cutout.png';

export const PRODUCTS: Product[] = [
  {
    id: 'quiet-morning-canvas',
    slug: 'quiet-morning-canvas-tote',
    name: 'Quiet Morning Canvas Tote',
    line: 'canvas',
    lineLabel: 'Heavyweight Canvas',
    shortSpec: '14 oz Organic Cotton · 36 × 33 cm',
    description:
      'Stands upright on its own without sagging. Printed in crisp charcoal water-based ink with an inner zipped pocket for keys and reading glasses.',
    priceUsd: 38,
    priceInr: 1490,
    priceEur: 35,
    colorName: 'Natural Ecru / Olive Botanical',
    swatchHex: '#EDE9DF',
    materialSpec: '14 oz (475 gsm) unbleached organic cotton duck canvas',
    closure: 'Recessed brass magnetic snap',
    pocketSpec: 'Hanging interior zip pocket (19 × 15 cm) + key loop',
    weightGrams: 460,
    careNote: 'Spot clean with cool water and mild soap. Air dry flat.',
    dimensions: {
      widthCm: 36,
      heightCm: 33,
      depthCm: 12,
      strapDropCm: 26,
      widthIn: 14.2,
      heightIn: 13.0,
      depthIn: 4.7,
      strapDropIn: 10.2,
      laptopFit: 'Fits up to 15-inch laptop + notebook',
    },
    image: '/src/assets/images/canvas_morning_tote_1796417871000.jpg',
    cutoutImage: '/src/assets/images/tote_morning_isolated_1796420260282_cutout.png',
    insideCutoutImage: '/src/assets/images/tote_inside_canvas_ecru_cutout.png',
    badgeText: 'Core Line',
  },
  {
    id: 'sunday-market-canvas',
    slug: 'sunday-market-canvas-tote',
    name: 'Sunday Market Canvas Tote',
    line: 'canvas',
    lineLabel: 'Heavyweight Canvas',
    shortSpec: '14 oz Organic Cotton · 36 × 33 cm',
    description:
      'Reinforced double-layer base and brass rivet webbing handles built to carry weekly produce, hardcover books, or a daily laptop comfortably.',
    priceUsd: 38,
    priceInr: 1490,
    priceEur: 35,
    colorName: 'Natural Ecru / Serif Print',
    swatchHex: '#EAE5DA',
    materialSpec: '14 oz (475 gsm) unbleached organic cotton duck canvas',
    closure: 'Recessed brass magnetic snap',
    pocketSpec: 'Full-width interior zip pocket (20 × 15 cm)',
    weightGrams: 480,
    careNote: 'Spot clean with cool water and mild soap. Air dry flat.',
    dimensions: {
      widthCm: 36,
      heightCm: 33,
      depthCm: 12,
      strapDropCm: 26,
      widthIn: 14.2,
      heightIn: 13.0,
      depthIn: 4.7,
      strapDropIn: 10.2,
      laptopFit: 'Fits up to 15-inch laptop + groceries',
    },
    image: '/src/assets/images/canvas_market_tote_1796417871465.jpg',
    cutoutImage: '/src/assets/images/tote_market_isolated_1796420260433_cutout.png',
    insideCutoutImage: '/src/assets/images/tote_inside_canvas_ecru_cutout.png',
    badgeText: 'Core Line',
  },
  {
    id: 'archival-grid-canvas',
    slug: 'archival-grid-canvas-tote',
    name: 'Archival Grid Canvas Tote',
    line: 'canvas',
    lineLabel: 'Heavyweight Canvas',
    shortSpec: '16 oz Heavy Duck · 38 × 35 cm',
    description:
      'Our roomiest structured canvas tote with muted sage architectural lines, wide shoulder webbing, and crisp boxed gussets that hold shape all day.',
    priceUsd: 42,
    priceInr: 1690,
    priceEur: 39,
    colorName: 'Natural Ecru / Sage Grid',
    swatchHex: '#E7E4DC',
    materialSpec: '16 oz (540 gsm) heavyweight cotton canvas',
    closure: 'Recessed brass magnetic snap',
    pocketSpec: 'Divided interior zip pocket + bottle sleeve',
    weightGrams: 520,
    careNote: 'Spot clean with cool water and mild soap. Air dry flat.',
    dimensions: {
      widthCm: 38,
      heightCm: 35,
      depthCm: 13,
      strapDropCm: 27,
      widthIn: 15.0,
      heightIn: 13.8,
      depthIn: 5.1,
      strapDropIn: 10.6,
      laptopFit: 'Fits up to 16-inch laptop + sweater',
    },
    image: '/src/assets/images/canvas_grid_tote_1796417872483.jpg',
    cutoutImage: '/src/assets/images/tote_grid_isolated_1796420261565_cutout.png',
    insideCutoutImage: '/src/assets/images/tote_inside_canvas_ecru_cutout.png',
    badgeText: 'Core Line',
  },
  {
    id: 'zia-microsuede-sand',
    slug: 'zia-microsuede-warm-sand',
    name: 'Zia Microsuede Tote — Warm Sand',
    line: 'microsuede',
    lineLabel: 'Microsuede Elevated',
    shortSpec: 'Water-Resistant Microsuede · 40 × 31 cm',
    description:
      'Velvety soft drape with zero loud logos. Crafted from water-resistant vegan microsuede that wipes clean easily and rests softly on the shoulder.',
    priceUsd: 68,
    priceInr: 2790,
    priceEur: 62,
    colorName: 'Warm Sand',
    swatchHex: '#CBBBA6',
    materialSpec: '380 gsm water-resistant matte vegan microsuede with cotton twill lining',
    closure: 'Concealed magnetic snap tab',
    pocketSpec: 'Zipped interior valuables pocket + padded tablet slip',
    weightGrams: 490,
    careNote: 'Brush suede gently with a soft dry cloth. Repels light rain droplets.',
    dimensions: {
      widthCm: 40,
      heightCm: 31,
      depthCm: 14,
      strapDropCm: 28,
      widthIn: 15.7,
      heightIn: 12.2,
      depthIn: 5.5,
      strapDropIn: 11.0,
      laptopFit: 'Fits 14–15 inch laptop comfortably',
    },
    image: '/src/assets/images/suede_sand_tote_1796417872138.jpg',
    cutoutImage: '/src/assets/images/tote_sand_isolated_1796420261903_cutout.png',
    insideCutoutImage: '/src/assets/images/tote_inside_suede_sand_cutout.png',
    badgeText: 'Elevated Line',
  },
  {
    id: 'zia-microsuede-stone',
    slug: 'zia-microsuede-stone-grey',
    name: 'Zia Microsuede Tote — Stone Grey',
    line: 'microsuede',
    lineLabel: 'Microsuede Elevated',
    shortSpec: 'Water-Resistant Microsuede · 40 × 31 cm',
    description:
      'Balanced neutral tone with clean tonal topstitching and wide comfort straps that never dig into your shoulder during long commutes or travel.',
    priceUsd: 68,
    priceInr: 2790,
    priceEur: 62,
    colorName: 'Stone Grey',
    swatchHex: '#92908C',
    materialSpec: '380 gsm water-resistant matte vegan microsuede with cotton twill lining',
    closure: 'Concealed magnetic snap tab',
    pocketSpec: 'Zipped interior valuables pocket + padded tablet slip',
    weightGrams: 490,
    careNote: 'Brush suede gently with a soft dry cloth. Repels light rain droplets.',
    dimensions: {
      widthCm: 40,
      heightCm: 31,
      depthCm: 14,
      strapDropCm: 28,
      widthIn: 15.7,
      heightIn: 12.2,
      depthIn: 5.5,
      strapDropIn: 11.0,
      laptopFit: 'Fits 14–15 inch laptop comfortably',
    },
    image: '/src/assets/images/suede_stone_tote_1796417873204.jpg',
    cutoutImage: '/src/assets/images/tote_stone_isolated_1796420262034_cutout.png',
    insideCutoutImage: '/src/assets/images/tote_inside_suede_stone_cutout.png',
    badgeText: 'Elevated Line',
  },
  {
    id: 'pixel-voxel-canvas',
    slug: 'voxel-craft-grid-canvas-tote',
    name: 'VOXEL Craft Grid Canvas Tote',
    pixelPrefix: 'VOXEL',
    normalTitle: 'Craft Grid Canvas Tote',
    isPixelEdition: true,
    line: 'pixel',
    lineLabel: 'Pixel Edition',
    shortSpec: '15 oz Woven Canvas · 37 × 35 cm',
    description:
      'Signature MEIN CRAFTR pixel-weave canvas tote featuring a precision charcoal and warm stone craft-grid motif, reinforced gusset base, and recessed zip valuables pocket.',
    priceUsd: 44,
    priceInr: 1890,
    priceEur: 40,
    colorName: 'Natural Ecru / Charcoal Voxel',
    swatchHex: '#ECE7DC',
    materialSpec: '15 oz (500 gsm) organic cotton duck canvas with woven pixel-craft print',
    closure: 'Recessed brass magnetic snap',
    pocketSpec: 'Hanging pixel-bound interior zip pocket (20 × 15 cm)',
    weightGrams: 500,
    careNote: 'Spot clean with cool water and mild soap. Air dry flat.',
    dimensions: {
      widthCm: 37,
      heightCm: 35,
      depthCm: 12,
      strapDropCm: 27,
      widthIn: 14.6,
      heightIn: 13.8,
      depthIn: 4.7,
      strapDropIn: 10.6,
      laptopFit: 'Fits up to 16-inch laptop + sketchbook',
    },
    image: '/src/assets/images/tote_pixel_canvas_isolated_1796421438637.jpg',
    cutoutImage: '/src/assets/images/tote_pixel_canvas_cutout.png',
    insideCutoutImage: '/src/assets/images/tote_inside_pixel_canvas_cutout.png',
    badgeText: 'Pixel Edition',
  },
  {
    id: 'pixel-block-suede',
    slug: 'block-quilt-microsuede-tote',
    name: 'BLOCK Quilt Microsuede Tote',
    pixelPrefix: 'BLOCK',
    normalTitle: 'Quilt Microsuede Tote',
    isPixelEdition: true,
    line: 'pixel',
    lineLabel: 'Pixel Edition',
    shortSpec: 'Pixel-Quilt Microsuede · 40 × 32 cm',
    description:
      'Tonal debossed pixel-block quilting across water-resistant Warm Pearl microsuede. Softly padded handles and architectural square geometry built for daily carry.',
    priceUsd: 72,
    priceInr: 2990,
    priceEur: 66,
    colorName: 'Warm Pearl / Block Quilt',
    swatchHex: '#D5C7B5',
    materialSpec: '380 gsm water-resistant vegan microsuede with debossed pixel quilting',
    closure: 'Concealed magnetic snap tab',
    pocketSpec: 'Zipped interior valuables pocket + padded 15-inch laptop sleeve',
    weightGrams: 510,
    careNote: 'Brush microsuede gently with a soft dry cloth. Repels light rain droplets.',
    dimensions: {
      widthCm: 40,
      heightCm: 32,
      depthCm: 14,
      strapDropCm: 28,
      widthIn: 15.7,
      heightIn: 12.6,
      depthIn: 5.5,
      strapDropIn: 11.0,
      laptopFit: 'Fits 14–16 inch laptop comfortably',
    },
    image: '/src/assets/images/tote_pixel_suede_isolated_1796421439259.jpg',
    cutoutImage: '/src/assets/images/tote_pixel_suede_cutout.png',
    insideCutoutImage: '/src/assets/images/tote_inside_pixel_suede_cutout.png',
    badgeText: 'Pixel Edition',
  },
  {
    id: 'distressed-denim-jacket',
    slug: 'distressed-denim-jacket',
    name: 'Distressed Denim Jacket',
    line: 'jacket',
    lineLabel: 'Jackets',
    shortSpec: 'Cotton Denim · Size M',
    cardMeta: 'Size M',
    description:
      'Cotton denim jacket with a distressed finish and hand-worked graphic details.',
    fullDescription: [
      'A statement jacket in cotton denim, finished with layered graphic details and a worn-in look.',
      'Available in size M.',
    ],
    priceUsd: 64.99,
    priceInr: 3200,
    priceEur: 32.21,
    colorName: 'Dark Denim',
    swatchHex: '#343438',
    materialSpec: 'Cotton Denim',
    closure: '',
    pocketSpec: '',
    weightGrams: 0,
    careNote: 'Follow the garment care label.',
    dimensions: {
      widthCm: 0,
      heightCm: 0,
      depthCm: 0,
      strapDropCm: 0,
      widthIn: 0,
      heightIn: 0,
      depthIn: 0,
      strapDropIn: 0,
      laptopFit: 'Size M',
    },
    detailSpecs: [
      { label: 'Fabric', value: 'Cotton Denim' },
      { label: 'Size', value: 'M' },
    ],
    sizeOptions: [
      { label: 'S', isAvailable: false },
      { label: 'M', isAvailable: true },
      { label: 'L', isAvailable: false },
    ],
    image: '/src/assets/images/distressed_denim_jacket_front_cutout.png',
    cutoutImage: '/src/assets/images/distressed_denim_jacket_front_cutout.png',
    insideCutoutImage: '/src/assets/images/distressed_denim_jacket_back_cutout.png',
    galleryAlts: [
      'Distressed Denim Jacket front view',
      'Distressed Denim Jacket back view',
    ],
    galleryImages: [
      {
        src: '/src/assets/images/distressed_denim_jacket_front_cutout.png',
        alt: 'Distressed Denim Jacket front view',
      },
      {
        src: '/src/assets/images/distressed_denim_jacket_back_cutout.png',
        alt: 'Distressed Denim Jacket back view',
      },
      {
        src: '/src/assets/images/distressed_denim_jacket_detail_cutout.png',
        alt: 'Distressed Denim Jacket graphic detail',
      },
    ],
    badgeText: 'Cotton Denim',
    isApparel: true,
  },
  {
    id: 'wrap-trousers-chocolate',
    slug: 'wrap-trousers-chocolate-brown',
    name: 'The Wrap Trousers — Chocolate Brown',
    line: 'pants',
    lineLabel: 'All Pants',
    shortSpec: 'Linen-Cotton Blend · Waist 30–36',
    cardMeta: 'Waist 30–36 · Unisex',
    description:
      'Relaxed wide-leg wrap trousers in a breathable linen-cotton blend with an overlapping front panel, extended fabric ties, and a side-tie bow.',
    fullDescription: [
      'A distinctive silhouette built around movement, comfort and versatility.',
      'The MEIN CRAFTR Wrap Trousers combine a relaxed wide-leg silhouette with an adjustable wrap-around construction. Featuring an overlapping front panel, extended fabric ties and a side-tie bow, the design brings a contemporary interpretation to traditional wrap trousers.',
      'Crafted from a linen-cotton blend, these trousers offer a breathable feel and a naturally flowing drape.',
      'Designed as a unisex piece, they bring together comfort and individual expression without being restricted by conventional gendered styling.',
    ],
    priceUsd: 59.99,
    priceInr: 3200,
    priceEur: 55,
    colorName: 'Chocolate Brown',
    swatchHex: '#5E341D',
    materialSpec: 'Linen-Cotton Blend',
    closure: 'Adjustable Fabric Ties (Wrap Closure)',
    pocketSpec: 'Overlapping Wrap Panel with Side-Tie Bow',
    weightGrams: 420,
    careNote: 'Hand wash or gentle cold wash. Line dry in shade to preserve natural linen-cotton drape.',
    dimensions: {
      widthCm: 36,
      heightCm: 105,
      depthCm: 0,
      strapDropCm: 0,
      widthIn: 36,
      heightIn: 41.3,
      depthIn: 0,
      strapDropIn: 0,
      laptopFit: 'Adjustable Waist 30–36 · Full Length',
    },
    detailSpecs: [
      { label: 'Fabric', value: 'Linen-Cotton Blend' },
      { label: 'Colour', value: 'Chocolate Brown' },
      { label: 'Fit', value: 'Relaxed Wide Leg' },
      { label: 'Waist', value: 'Adjustable Wrap Closure (30–36)' },
      { label: 'Design', value: 'Overlapping Wrap Panel' },
      { label: 'Closure', value: 'Adjustable Fabric Ties' },
      { label: 'Detail', value: 'Side-Tie Bow' },
      { label: 'Construction', value: 'Hand-Stitched' },
      { label: 'Gender', value: 'Unisex' },
      { label: 'Length', value: 'Full Length' },
    ],
    sizeOptions: [
      { label: '30', isAvailable: true },
      { label: '31', isAvailable: true },
      { label: '32', isAvailable: true },
      { label: '33', isAvailable: true },
      { label: '34', isAvailable: true },
      { label: '35', isAvailable: true },
      { label: '36', isAvailable: true },
    ],
    image: '/src/assets/images/wrap_trousers_chocolate_front_tie_cutout.png',
    cutoutImage: '/src/assets/images/wrap_trousers_chocolate_front_cutout.png',
    insideCutoutImage: '/src/assets/images/wrap_trousers_chocolate_side_cutout.png',
    galleryAlts: [
      'The Wrap Trousers — Chocolate Brown front view',
      'The Wrap Trousers — Chocolate Brown side view',
    ],
    galleryImages: [
      {
        src: '/src/assets/images/wrap_trousers_chocolate_front_tie_cutout.png',
        alt: 'The Wrap Trousers — Chocolate Brown front with side tie',
      },
      {
        src: '/src/assets/images/wrap_trousers_chocolate_back_cutout.png',
        alt: 'The Wrap Trousers — Chocolate Brown back view',
      },
      {
        src: '/src/assets/images/wrap_trousers_chocolate_side_reference_cutout.png',
        alt: 'The Wrap Trousers — Chocolate Brown side view',
      },
    ],
    badgeText: 'Hand-Stitched',
    isApparel: true,
  },
];

export type PolicyKey = 'shipping' | 'returns' | 'privacy' | 'terms';

export interface PolicyDocument {
  key: PolicyKey;
  title: string;
  updated: string;
  sections: { heading: string; body: string }[];
}

export const POLICIES: Record<PolicyKey, PolicyDocument> = {
  shipping: {
    key: 'shipping',
    title: 'Shipping Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: 'Prepaid Tracked Dispatch',
        body: 'All orders are 100% prepaid and insured from our workshop to your door. We do not offer Cash on Delivery (COD) so every parcel travels via priority tracked courier with instant WhatsApp and email tracking links.',
      },
      {
        heading: 'Transit Times & Packaging',
        body: 'Bags ship flat inside plastic-free recyclable mailer boxes with an archival care card. Domestic India orders arrive in 2–4 business days; international orders across North America, Europe, and APAC arrive in 5–9 business days.',
      },
      {
        heading: 'Free Shipping Thresholds',
        body: 'Orders of $75 USD / ₹2,500 INR / €70 EUR or more qualify for complimentary insured shipping worldwide.',
      },
    ],
  },
  returns: {
    key: 'returns',
    title: 'Return & Refund Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '7-Day Easy Returns',
        body: 'If your tote does not suit your daily routine, request a return within 7 days of delivery. Unused bags in original flat packaging qualify for a full refund to your original payment method.',
      },
      {
        heading: 'Fast Prepaid Refunds',
        body: 'Once our courier scans your return pickup, refunds are initiated within 48 hours back to your UPI ID, card, Apple Pay, Google Pay, or PayPal account.',
      },
    ],
  },
  privacy: {
    key: 'privacy',
    title: 'Privacy Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'We collect only the name, shipping address, email, and phone number required to fulfill your order and deliver automated tracking updates.',
      },
      {
        heading: 'Payment Security',
        body: 'Payment credentials are processed by Razorpay Checkout. MEIN CRAFTR never stores raw card numbers. Available payment methods and currencies depend on your location and Razorpay account configuration.',
      },
    ],
  },
  terms: {
    key: 'terms',
    title: 'Terms of Service',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: 'Order Acceptance & Pricing',
        body: 'Prices are displayed transparently in USD, INR, and EUR with taxes shown prior to payment. Orders are confirmed immediately upon successful prepaid authorization.',
      },
      {
        heading: 'Craftsmanship Warranty',
        body: 'Every MEIN CRAFTR tote carries a 1-year guarantee covering handle stitching and magnetic snap hardware under normal everyday carry.',
      },
    ],
  },
};
